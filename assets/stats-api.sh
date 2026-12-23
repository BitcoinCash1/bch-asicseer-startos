#!/bin/sh
# Reads pool stats from the daemon's log files and the node's RPC,
# then assembles JSON for the WebUI.
#
# The pool daemon writes its stats to:
#   {logdir}/pool/pool.status  — multi-line JSON with pool-wide stats
#   {logdir}/users/{address}   — per-user JSON with worker arrays
# logdir = /data/pool/log
# These files live on the shared /data volume, accessible to this container.

API_DIR="/var/www/html/api"
CONF="/data/pool/asicseer.conf"
# Sharelog files kept and counted: about four hours of block templates.
SHARELOG_KEEP=500
# Sharelog bytes kept and read, newest first.
SHARELOG_MAX_BYTES=$((16 * 1024 * 1024))
mkdir -p "$API_DIR"
rm -f "${API_DIR}"/sharelog-debug-*.json

# ── jq helper: parse hashrate suffix string ("1.234T") to numeric H/s ──
# Both asicseer-pool and ckpool use suffix_string() which produces
# uppercase single-char suffixes: "", "K", "M", "G", "T", "P", "E".
JQ_DEFS='def hr2n:
  if . == null or . == "" or . == "0" then 0
  elif endswith("E") then (.[:-1]|tonumber)*1e18
  elif endswith("P") then (.[:-1]|tonumber)*1e15
  elif endswith("T") then (.[:-1]|tonumber)*1e12
  elif endswith("G") then (.[:-1]|tonumber)*1e9
  elif endswith("M") then (.[:-1]|tonumber)*1e6
  elif endswith("K") then (.[:-1]|tonumber)*1e3
  else (tonumber // 0)
  end;'

# ── Helper: JSON-RPC call to BCHN ──────────────────────────────────
rpc_call() {
  METHOD="$1"
  if [ -z "$RPC_URL" ]; then return 1; fi
  curl -sf --max-time 5 -u "${RPC_USER}:${RPC_PASS}" \
    -d "{\"jsonrpc\":\"1.0\",\"id\":1,\"method\":\"${METHOD}\",\"params\":[]}" \
    -H "Content-Type: application/json" \
    "http://${RPC_URL}" 2>/dev/null | jq -c '.result // empty' 2>/dev/null
}

# ── Read pool.status and transform to WebUI-compatible stats object ──
# pool.status is multi-line JSON (3-4 lines); jq -s 'add' merges them.
# Fields: runtime, Users, Workers, Idle, Disconnected, hashrate1m-7d,
#         SPS1m-1h, diff, accepted, rejected, bestshare.
# WebUI expects: hashrate5m (numeric H/s), workers, accepted, bestshare.
read_pool_stats() {
  STATUS="/data/${1}/log/pool/pool.status"
  # asicseer-pool writes one file per block it found.
  # Orphaned blocks are renamed to N.orphaned and do not count. "diff" is the
  # work of the round that ended with the block, in percent of one block.
  SOLVED=0
  SOLVED_DIFF=0
  FOUND=$(find "/data/${1}/log/pool/blocks" -maxdepth 1 -type f \
            \( -name '*.confirmed' -o -name '*.unconfirmed' \) -exec cat {} + 2>/dev/null \
            | jq -rs '"\(length) \(map(.diff // 0) | add // 0)"' 2>/dev/null)
  if [ -n "$FOUND" ]; then
    SOLVED=${FOUND% *}
    SOLVED_DIFF=${FOUND#* }
  fi

  if [ -s "$STATUS" ]; then
    jq -s "$JQ_DEFS"'add | {
      hashrate5m:  ((.hashrate5m  // .Hashrate5m  // "0") | hr2n),
      hashrate1m:  ((.hashrate1m  // .Hashrate1m  // "0") | hr2n),
      hashrate1hr: ((.hashrate1hr // .Hashrate1hr // "0") | hr2n),
      hashrate1d:  ((.hashrate1d  // .Hashrate1d  // "0") | hr2n),
      hashrate7d:  ((.hashrate7d  // .Hashrate7d  // "0") | hr2n),
      workers:     (.Workers // .workers // 0),
      users:       (.Users // .users // 0),
      accepted:    (.accepted // 0),
      rejected:    (.rejected // 0),
      bestshare:   (.bestshare_alltime // .bestshare // 0),
      runtime:     (.runtime // 0),
      diff:        ((.diff // "0") | if type == "string" then (tonumber // 0) else (. // 0) end),
      SolvedBlocks: '"$SOLVED"',
      SolvedRounds: '"$SOLVED_DIFF"',
      status:      "ok",
      status_message: "Pool stats active"
    }' "$STATUS" 2>/dev/null || echo '{}'
  else
    if [ -d "/data/${1}/log/pool" ]; then
      echo '{"hashrate5m":0,"hashrate1m":0,"hashrate1hr":0,"hashrate1d":0,"hashrate7d":0,"workers":0,"users":0,"accepted":0,"rejected":0,"bestshare":0,"runtime":0,"diff":0,"SolvedBlocks":0,"status":"waiting_for_miners","status_message":"Waiting for first miner stats"}'
    else
      echo '{"hashrate5m":0,"hashrate1m":0,"hashrate1hr":0,"hashrate1d":0,"hashrate7d":0,"workers":0,"users":0,"accepted":0,"rejected":0,"bestshare":0,"runtime":0,"diff":0,"SolvedBlocks":0,"status":"initializing","status_message":"Pool status file not created yet"}'
    fi
  fi
}

# ── Read connected-client count from pool.status ──
read_users_data() {
  STATUS="/data/${1}/log/pool/pool.status"
  if [ -s "$STATUS" ]; then
    POOL_WORKERS=$(jq -sr 'add | (.Workers // .workers // 0)' "$STATUS" 2>/dev/null || echo 0)
    printf '%s' "{\"connectedclients\":${POOL_WORKERS}}"
  else
    echo '{"connectedclients":0}'
  fi
}

# ── Read workers from per-user log files ──
# Each user file has a "worker" array with per-worker stats.
# WebUI expects: {workers: [{worker, dsps5, dsps60, bestdiff, lastshare, idle}]}
#
# We also merge in per-worker current vardiff (client->diff) from
# /data/{mode}/log/clients.json (written by pool-entrypoint.sh via ckpmsg).
# That lets us derive a real integer accepted-share count from the
# diff-weighted `shares` sum that ckpool stores on disk:
#     accepted_count = round(shares / current_diff)
# which is the number an ASIC's own cgminer API reports as `Accepted`.
read_workers_data() {
  UDIR="/data/${1}/log/users"
  HDIR="/data/${1}/log/hidden"
  CLIENTS="/data/${1}/log/clients.json"
  NOW=$(date +%s)

  # Build a jq map { "<workername>": avg_diff } from clients.json if present.
  DIFF_MAP='{}'
  if [ -s "$CLIENTS" ]; then
    DIFF_MAP=$(jq -c '
      ((.clients // [])
       | map(select(.workername != null and .workername != "" and (.diff // 0) > 0))
       | group_by(.workername)
       | map({key: .[0].workername,
              value: ((map(.diff) | add) / length)})
       | from_entries) // {}
    ' "$CLIENTS" 2>/dev/null) || DIFF_MAP='{}'
    [ -z "$DIFF_MAP" ] && DIFF_MAP='{}'
  fi

  # Build jq maps { "<workername>": count } of accepted and rejected shares
  # from the pool's sharelog. asicseer-pool appends every share submission
  # (accepted OR rejected) as one JSON line to
  # /data/{mode}/log/{blockheight}/{workbase}.sharelog, one file per block
  # template (about every 30s); the pool itself never reads them back.
  # The counts cover the newest files, up to SHARELOG_KEEP of them and
  # SHARELOG_MAX_BYTES in all; older files are deleted here so the logdir does
  # not grow for as long as the pool runs. The newest file is always kept, and
  # read only up to the byte bound.
  REJECT_MAP='{}'
  ACCEPT_MAP='{}'
  SLLIST=$(find "/data/${1}/log" -mindepth 2 -maxdepth 2 -path "/data/${1}/log/[0-9a-f]*" \
              -name '*.sharelog' -type f -printf '%T@ %s %p\n' 2>/dev/null \
              | sort -rn \
              | awk -v keep="$SHARELOG_KEEP" -v max="$SHARELOG_MAX_BYTES" \
                  '{ total += $2; print ((NR == 1 || (NR <= keep && total <= max)) ? "keep" : "drop"), $3 }')
  printf '%s\n' "$SLLIST" | sed -n 's/^drop //p' | xargs -r rm -f
  # An hour untouched: the pool creates each height's directory before its first share.
  find "/data/${1}/log" -mindepth 1 -maxdepth 1 -type d -name '[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]' \
    -empty -mmin +60 -delete 2>/dev/null
  SLFILES=$(printf '%s\n' "$SLLIST" | sed -n 's/^keep //p')
  if [ -n "$SLFILES" ]; then
    # A line the byte bound cuts short fails fromjson and is skipped.
    # shellcheck disable=SC2086
    SHAREMAPS=$(cat $SLFILES 2>/dev/null | head -c "$SHARELOG_MAX_BYTES" \
      | jq -cnR '
          reduce (inputs | fromjson? | select((.workername // "") != "")) as $s
            ({acc: {}, rej: {}};
             if $s.result == true then .acc[$s.workername] += 1
             elif $s.result == false then .rej[$s.workername] += 1
             else . end)
        ' 2>/dev/null)
    if [ -n "$SHAREMAPS" ]; then
      ACCEPT_MAP=$(printf '%s' "$SHAREMAPS" | jq -c '.acc // {}' 2>/dev/null) || ACCEPT_MAP='{}'
      REJECT_MAP=$(printf '%s' "$SHAREMAPS" | jq -c '.rej // {}' 2>/dev/null) || REJECT_MAP='{}'
    fi
    [ -z "$ACCEPT_MAP" ] && ACCEPT_MAP='{}'
    [ -z "$REJECT_MAP" ] && REJECT_MAP='{}'
  fi

  if [ -d "$UDIR" ] && ls "$UDIR"/* >/dev/null 2>&1; then
    WORKERS='[]'
    for FILE in "$UDIR"/*; do
      [ -f "$FILE" ] || continue

      # Hidden check: skip an address hidden with the dashboard's Hide button
      # until it submits a new share. delete-worker.js writes the hide time to
      # hidden/<addr>. While the newest lastshare is not newer, leave it out;
      # once it is, the miner is back, so drop the marker.
      ADDR=$(basename "$FILE")
      MARK="$HDIR/$ADDR"
      if [ -f "$MARK" ]; then
        MARK_TS=$(tr -cd '0-9' < "$MARK" 2>/dev/null)
        MAX_LS=$(jq -r '[(.worker // .workers // [])[].lastshare // 0] | if length == 0 then 0 else max end' "$FILE" 2>/dev/null || echo 0)
        if [ -n "$MARK_TS" ] && [ "${MAX_LS:-0}" -le "${MARK_TS:-0}" ] 2>/dev/null; then
          continue
        fi
        rm -f "$MARK"
      fi

      PARSED=$(jq -c --argjson now "$NOW" --argjson diffmap "$DIFF_MAP" --argjson accmap "$ACCEPT_MAP" --argjson rejmap "$REJECT_MAP" "$JQ_DEFS"'
        [((.worker // .workers // []))[] |
          ((.lastshare // 0) as $ls |
          (.workername // "") as $wn |
          (($diffmap[$wn]) // 0) as $cdiff |
          (($accmap[$wn]) // 0) as $acount |
          (($rejmap[$wn]) // 0) as $rej |
          ((.shares // .accepted // 0) | tonumber? // 0) as $sacc |
          (if ($ls <= 0 or ($now - $ls) > 3600) then "dead"
           elif ($now - $ls) > 300 then "idle"
           else "alive" end) as $status |
          {
            worker:         $wn,
            dsps5:          (((.hashrate5m  // "0") | hr2n) / 4294967296),
            dsps60:         (((.hashrate1hr // "0") | hr2n) / 4294967296),
            accepted:       $sacc,
            accepted_count: $acount,
            rejected:       $rej,
            current_diff:   $cdiff,
            bestdiff:       (.bestshare_alltime // .bestshare // 0),
            lastshare:      $ls,
            idle:           ($status != "alive"),
            status:         $status
          })]
      ' "$FILE" 2>/dev/null) || continue

      WORKERS=$(printf '%s\n%s\n' "$WORKERS" "$PARSED" | jq -cs 'add' 2>/dev/null || echo "$WORKERS")
    done

    printf '%s' "{\"workers\":${WORKERS}}"
  else
    echo '{"workers":[]}'
  fi
}

# ── Read RPC credentials from ckpool config ────────────────────────
load_rpc_creds() {
  if [ -f "$CONF" ]; then
    RPC_URL=$(jq -r '.btcd[0].url // empty' "$CONF" 2>/dev/null)
    RPC_USER=$(jq -r '.btcd[0].auth // empty' "$CONF" 2>/dev/null)
    RPC_PASS=$(jq -r '.btcd[0].pass // empty' "$CONF" 2>/dev/null)
  fi
}

# ── Emit stratum ports for the WebUI ───────────────────────────────
# The dashboard reads /api/config.json instead of hard-coding ports.
# The port comes from the generated config (serverurl "0.0.0.0:PORT"), which
# main.ts derives from the package's declared interface.
write_config() {
  PP=$(jq -r '.serverurl[0] // empty' "$CONF" 2>/dev/null | sed 's/.*://')
  printf '%s' "{\"poolPort\":${PP:-0}}" \
    > "${API_DIR}/config.json.tmp" && mv "${API_DIR}/config.json.tmp" "${API_DIR}/config.json"
}

load_rpc_creds

while true; do
  load_rpc_creds
  write_config

  # ── Pool mode stats (from /data/pool/log/)
  POOL_STATS=$(read_pool_stats pool)
  POOL_USERS=$(read_users_data pool)
  POOL_WORKERS=$(read_workers_data pool)

  # ── Blockchain stats from BCHN RPC ──────────────────────────────
  CHAIN_INFO=$(rpc_call getblockchaininfo || echo '{}')
  MINING_INFO=$(rpc_call getmininginfo || echo '{}')
  NET_INFO=$(rpc_call getnetworkinfo || echo '{}')
  MEMPOOL_INFO=$(rpc_call getmempoolinfo || echo '{}')
  RPC_STATUS="ok"

  [ -z "$CHAIN_INFO" ] && CHAIN_INFO='{}'
  [ -z "$MINING_INFO" ] && MINING_INFO='{}'
  [ -z "$NET_INFO" ] && NET_INFO='{}'
  [ -z "$MEMPOOL_INFO" ] && MEMPOOL_INFO='{}'
  [ "$CHAIN_INFO" = '{}' ] && RPC_STATUS='unavailable'

  # ── Write JSON files atomically ──────────────────────────────────
  printf '%s' "{\"stats\":${POOL_STATS},\"users\":${POOL_USERS},\"workers\":${POOL_WORKERS}}" \
    > "${API_DIR}/pool-stats.json.tmp" && mv "${API_DIR}/pool-stats.json.tmp" "${API_DIR}/pool-stats.json"

  # Only the fields the dashboard shows.
  jq -cn --argjson bc "$CHAIN_INFO" --argjson mining "$MINING_INFO" \
    --argjson net "$NET_INFO" --argjson mem "$MEMPOOL_INFO" '{
      blockchain: ($bc | {chain, blocks, headers, verificationprogress, difficulty, size_on_disk}),
      mining: ($mining | {difficulty, networkhashps}),
      network: ($net | {subversion, connections}),
      mempool: ($mem | {bytes})
    }' > "${API_DIR}/node-stats.json.tmp" 2>/dev/null \
    && mv "${API_DIR}/node-stats.json.tmp" "${API_DIR}/node-stats.json"

  printf '%s' "{\"pool\":${POOL_STATS},\"node_rpc\":\"${RPC_STATUS}\"}" \
    > "${API_DIR}/service-status.json.tmp" && mv "${API_DIR}/service-status.json.tmp" "${API_DIR}/service-status.json"

  sleep 5
done
