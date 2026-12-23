<p align="center">
  <img src="icon.png" alt="ASICSeer Logo" width="21%">
</p>

# ASICSeer on StartOS

> Everything not listed in this document should behave the same as upstream
> ASICSeer. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[ASICSeer](https://github.com/cculianu/asicseer-pool) is a Bitcoin Cash mining pool: hardware connects to it over stratum, it builds block templates from your own node, and a block it finds is paid out in its own coinbase — split between the miners that worked on it, straight to the addresses they connected with. This package runs the pool and its dashboard against whichever of the four Bitcoin Cash nodes you choose.

- **Upstream repo:** <https://github.com/cculianu/asicseer-pool>
- **Wrapper repo:** <https://github.com/Start9-Community/bch-asicseer-startos>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Upstream Updates](#upstream-updates)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

One image, built here, running twice.

| Property      | Value                                        |
| ------------- | -------------------------------------------- |
| Image         | Built from this repo's `Dockerfile`          |
| Architectures | x86_64, aarch64                              |
| Command       | Two entrypoints: the pool, and the dashboard |

| Subcontainer | Purpose                                       |
| ------------ | --------------------------------------------- |
| `pool-sub`   | The pool itself — attach here for mining logs |
| `ui-sub`     | The dashboard, from the same image            |

The build clones asicseer-pool's pinned release tag and fails unless the tag resolves to the pinned commit and that commit carries a valid signature from Calin Culianu's key (kept in `assets/release-signing-key.asc`).

Both mount the same volumes; the dashboard reads what the pool writes.

## Volume and Data Layout

One volume, plus a read-only view of what the selected node publishes for its dependents.

| Volume                   | Mount Point                           | Purpose                                                    |
| ------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| `main`                   | `/data`                               | The pool's configuration and logs                          |
| The node's `public` (ro) | `/mnt/node-public`, package code only | `rpc/rpc.json`: the node's chain, sync state and RPC login |

| Path                 | Written by    | Holds                                         |
| -------------------- | ------------- | --------------------------------------------- |
| `pool/asicseer.conf` | `main`        | The pool configuration                        |
| `pool/log/`          | The pool      | Share and block history, and the totals       |
| `pool/log/hidden/`   | The dashboard | Addresses hidden from the worker list by Hide |
| `store.json`         | Actions       | Everything the user configures                |

**Share-log retention is bounded.** The dashboard keeps and counts the newest 500 share-log files and removes empty height directories untouched for an hour. The entrypoint refreshes the current and next two height directories every 30 seconds to protect live logging paths from that cleanup.

**Only what the node publishes for its dependents is mounted, and only into the package's own container** — no subcontainer sees any of the node's files. What is read from it is which chain the node is on, whether it reports itself synced, and — for three of the four nodes — the RPC credentials it published there. The chain and credentials are read reactively, so a node that switches chains or changes its RPC login restarts the service onto it. Nothing about the blockchain is read from disk.

**The pool's totals live in its log directory**, which is why wiping statistics means clearing that directory rather than a database.

## File Models

Two models.

| File            | Format | Modelled                | Written by         |
| --------------- | ------ | ----------------------- | ------------------ |
| `asicseer.conf` | JSON   | Yes                     | `main`             |
| `store.json`    | JSON   | Yes — `FileHelper.json` | Actions and `main` |

**The pool's own configuration is generated, never edited.** `main` writes it in full at every start from the stored settings plus the node address it resolved, so a hand-edit does not survive.

The store holds the node selection, the payout address, the pool fee, identifier and starting difficulty, the developer-donation switch, the Flowee credential, and two pieces of bookkeeping.

**Two of the store's fields are deliberately outside the reactive read**: the "wipe on next start" flag and the last-seen chain. `main` writes both itself, and including them would make `main` restart itself every time it did.

## Dependencies

Four optional dependencies, **exactly one enabled** — whichever node you select.

| Dependency          | Required         | Minimum version | Health checks required | Why                            |
| ------------------- | ---------------- | --------------- | ---------------------- | ------------------------------ |
| Bitcoin Cash Node   | Only if selected | `29.0.0:17`     | `primary`              | Block templates and submission |
| Bitcoin Cash Daemon | Only if selected | `0.22.2:8`      | `rpc-plaintext`        | The same                       |
| Flowee the Hub      | Only if selected | `2026.5.2:19`   | `primary`              | The same                       |
| Knuth               | Only if selected | `1.10.0:1`      | `primary`              | The same                       |

**They are gated on being up, not on being synced**, and that is a deliberate trade: a node's initial sync takes days, and refusing to start for that long is less useful than starting and _reporting_ that the chain is behind — which the Node health check does.

**Each node is dialed differently**, and the differences are real rather than cosmetic:

- **Bitcoin Cash Node and Knuth remap their RPC port per chain**, so the port to resolve depends on which chain the node is on. The other two are fixed.
- **Bitcoin Cash Daemon is dialed through its plaintext proxy** rather than its own TLS RPC, so no certificate has to be trusted here.
- **Flowee keeps only a hash of each RPC password** and cannot hand one back. So this package **mints its own credential** and asks Flowee to register it — see [Tasks](#tasks).
- **Knuth serves JSON-RPC only when it is turned on**, and builds block templates only in its full database mode, so selecting it raises a task on Knuth to set both.

A node you switch away from stops being a dependency, and StartOS hides any task still pending on it — Flowee's credential prompt and Knuth's configuration prompt included — until it is selected again.

## Network Access and Interfaces

Two interfaces.

| Interface | Id            | Type | Port | Description                       |
| --------- | ------------- | ---- | ---- | --------------------------------- |
| Pool      | `pool-mining` | p2p  | 3334 | Where mining hardware connects    |
| Dashboard | `web-ui`      | ui   | 81   | Hashrate, shares, workers, blocks |

**The stratum port is raw TCP and advertises itself as such.** Its addresses are shown with a `stratum+tcp://` scheme rather than an HTTP one, because that is what a miner is configured with — the scheme is overridden precisely so the address can be copied straight into hardware.

**Stratum is unencrypted, and that is the protocol, not a choice here.** Mining hardware speaks it in the clear.

**Neither interface is authenticated**, and for the stratum port that is how a pool works: a miner identifies itself by putting **its own** payout address in the username, and the password is ignored. Anyone who can reach the port can mine here and be paid to their own address, paying you the pool fee for the privilege — so exposure is a question of whether you want to run a public pool, not of whether someone can take your money. Anyone who can reach the dashboard sees your mining statistics and can hide an address from its worker list. Hide only writes a marker under `pool/log/hidden/` and never changes or deletes a file the pool wrote, so the address keeps its shares and unpaid payout credit, and it shows again with its next share. Another website open in your browser can do neither: the hide endpoint (`assets/delete-worker.js`) refuses a request whose `Origin` is not the dashboard's own host or that lacks the header the dashboard sends, and the dashboard serves no CORS headers.

## Installation and First-Run Flow

Install raises **two `critical` tasks**: choose the node, and set the payout address. Neither can be skipped — a pool with no node has no work, and the pool refuses to build a coinbase without a valid fee address.

Selecting **Flowee** raises a third task — on Flowee, not here — asking it to register the credential this package generated. Selecting **Knuth** raises one on Knuth instead, asking it to turn JSON-RPC on and use its full database mode; it is recurring, so turning either back off raises it again.

Once the node is running, the pool writes its configuration, starts, and accepts miners. Point hardware at the stratum address.

**The pool does not refuse to start for a fixable problem.** When the node is not installed, when there is no payout address, when the address belongs to the wrong chain, or when the node is unreachable, the service comes up with a single failing health check that says which.

## Actions

Four actions.

### Select Node Backend

Chooses which of the four Bitcoin Cash nodes the pool mines against. Nothing is preselected until a node has been chosen; after that the form opens on the current one.

- **What it changes:** the selection, and through it the dependency, the mount, and the RPC address.
- **Cost:** the pool restarts onto the new node.
- **Choosing Flowee raises the credential task on Flowee.** It is raised here rather than from the dependency declaration, which re-runs on every init and would keep asking.
- **Runnable at any status.**

### Configure

The address your **pool fee** is paid to, the size of that fee, the pool identifier written into blocks, the starting difficulty, and whether to disable the developer donation.

**This is not where miners are paid.** Each miner supplies its own Bitcoin Cash address as its stratum username, and the coinbase is split between them; the address configured here collects the fee.

- **What it changes:** the settings, and through them the generated configuration.
- **Cost:** the pool restarts.
- **The payout address is checked against the node's chain by its prefix**, locally. The node is not asked, because Flowee's address validation only understands the legacy format and rejects every modern Cash address as invalid.
- **The pool then validates every address it pays — the payout address and each miner's username — through the node.** On Flowee, whose `validateaddress` rejects every Cash address, the pool's own check stands in: a CashAddr address must carry the node's chain prefix (or none) and a valid checksum, a legacy address a valid Base58Check checksum and that chain's version byte, and anything else is refused.

### Wipe Mining State

Clears everything the pool keeps under its log directory: share and hashrate statistics, the found-blocks list (`pool/blocks/`), and each miner's accumulated and postponed payout credit (`users/`), so the next block pays only for shares submitted after the wipe.

- **What it changes:** sets a flag; the clearing happens on the next start, before the pool launches.
- **Why then:** the pool reloads its totals from its own status file at start, so clearing them underneath a running pool would achieve nothing.

### Connection Info

Shows what to type into mining hardware — the address, and the username and password convention.

- **Requires the service to be running.**

## Tasks

Up to four, and one of them lands on another package — Flowee or Knuth, whichever is selected.

| Task                    | Raised on    | Severity    | Raised when                                               | Cleared when                             |
| ----------------------- | ------------ | ----------- | --------------------------------------------------------- | ---------------------------------------- |
| Select Node Backend     | This package | `critical`  | Install                                                   | The action runs                          |
| Configure               | This package | `critical`  | Install                                                   | The action runs                          |
| Configure (fee address) | This package | `important` | A start with no payout address, or one on the wrong chain | The saved address passes the chain check |
| Register credential     | `flowee`     | `critical`  | Flowee is selected                                        | Flowee registers it                      |
| Auto-Configure          | `knuth-bch`  | `critical`  | Knuth is selected and its JSON-RPC or full mode is off    | Its settings match                       |

**The payout task raised at startup never blocks a start.** The pool clears it when the saved address passes its chain check, including after switching back to the right node.

## Health Checks

Three checks.

| Check         | Displayed as    | Method                                     |
| ------------- | --------------- | ------------------------------------------ |
| `pool`        | "Mining"        | The pool's own log, then the stratum port  |
| `ui`          | "Web Dashboard" | Port 81 is listening                       |
| `node-status` | "Node"          | The node's `rpc.json`, read from the mount |

**The mining check reads the log before it probes the port, and that is the important part.** ASICSeer holds the stratum port open even when it cannot get a block template — so a bare port check would report a healthy pool that mines nothing. The check looks for the two failures that produce exactly that: a payout address the node rejected, and a node that is not answering.

When the node reports it is still syncing, the Node check reports that as loading rather than blocking: **a block found on a stale tip would be orphaned**.

## Backups and Restore

The `main` volume is copied wholesale — `sdk.Backups.ofVolumes('main')`. That is the settings, the generated configuration, and the share and block history.

**There are no keys here.** Payouts happen in the coinbase of a found block, to addresses miners supply themselves; this service holds no wallet and custodies nothing. What the backup protects is your configuration and your history.

A restored instance comes back on the same node with the same fee address, re-resolves the node's address, and continues.

## Limitations and Differences

1. **One node at a time**, and switching restarts the pool.
2. **Neither interface is authenticated.** The stratum port accepts any miner; the dashboard shows your statistics to anyone who reaches it.
3. **Stratum is unencrypted** — that is the protocol. Miners are identified by the address in their username and nothing else.
4. **A node is required but not required to be synced.** Blocks found while it is behind would be orphaned, and the Node check says so.
5. **The pool configuration is regenerated at every start**; editing it directly does not survive.
6. **Changing chains wipes the statistics**, the found-blocks list and unpaid payout credit, because shares counted against one chain's difficulty mean nothing on another.
7. **The payout address is validated by prefix only.** An address with no prefix is not judged.
8. **Flowee needs a credential registered on it** before the pool can log in.
9. **Knuth needs JSON-RPC and its full database mode turned on** before the pool can get block templates from it.

---

## Upstream Updates

`check-upstream.yml` looks for a new ASICSeer release tag daily. When one appears, `scripts/auto-bump.sh` sets `startos/versions/current.ts` to `<upstream>:0`, resets `ALLOW_DOWNGRADE` to `false`, sets `ARG ASICSEER_REF` and `ARG ASICSEER_COMMIT` in the `Dockerfile` to the new tag and the commit it points to, commits the bump to `master` with the write deploy key in `AUTO_BUMP_DEPLOY_KEY` (`scripts/with-deploy-key.sh`; the ruleset rejects a `GITHUB_TOKEN` push), and that push starts Tag and Release. If that commit is not signed by `ASICSEER_SIGNING_KEY`, or a patch in `patches/apply.py` no longer applies to the new source, the build stops and nothing is released. Package-only fixes bump the revision after the colon by hand.

## Quick Reference for AI Consumers

```yaml
package_id: bch-asicseer
image: built from ./Dockerfile
architectures:
  - x86_64
  - aarch64
subcontainers:
  - pool-sub # asicseer-pool
  - ui-sub # the dashboard, same image, second entrypoint
volumes:
  main: /data # pool/asicseer.conf, pool/log/, store.json
  # the selected node's public volume is read-only at /mnt/node-public in the package container — rpc/rpc.json only
file_models:
  - pool/asicseer.conf # generated in full by main at every start
  - store.json # node selection, payout address, fee, identifier, difficulty, flowee creds
startos_managed_env_vars: [] # everything is asicseer.conf
dependencies: # all four optional; exactly one enabled at a time, from the stored selection
  - bitcoincashd # >=29.0.0:17; healthChecks: [primary]; RPC port varies per chain
  - bchd # >=0.22.2:8; healthChecks: [rpc-plaintext]; dialed via the plaintext proxy, no cert to trust
  - flowee # >=2026.5.2:19; healthChecks: [primary]; needs a credential registered via createTask
  - knuth-bch # >=1.10.0:1; healthChecks: [primary]; RPC port varies per chain; JSON-RPC + full mode via autoconfig task
interfaces:
  pool-mining: { type: p2p, port: 3334 } # raw TCP, schemeOverride stratum+tcp
  web-ui: { type: ui, port: 81 } # no authentication
actions:
  - select-node
  - configure
  - wipe-mining-state
  - connection-info # only-running
tasks:
  - { action: select-node, severity: critical } # install
  - { action: configure, severity: critical } # install
  - { action: configure, severity: important, replayId: payout-address } # raised from main
  - { on: flowee, action: create-dependent-credential, severity: critical } # when flowee selected
  - { on: knuth-bch, action: autoconfig, severity: critical, once: false } # when knuth selected
health_checks:
  - pool # displayed "Mining"; scrapes the log before probing the port
  - ui # displayed "Web Dashboard"
  - node-status # displayed "Node"; the node's sync state
```
