'use strict'
// Tiny HTTP server: handles POST /api/delete-worker?address=<addr>
// Hides an address's workers in the dashboard. It writes a marker that
// stats-api.sh reads; it never deletes or changes anything the pool wrote.
// Listens on 127.0.0.1:8181 only; nginx proxies /api/delete-worker to it.
var http = require('http')
var fs = require('fs')
var path = require('path')
var url = require('url')

// The pool keeps each address's shares and unpaid payout credit (accumulated,
// postponed, herp, lns) in /data/pool/log/users/<address> and reads that file
// back only when it starts, so the markers live outside that directory.
var HIDE_DIR = '/data/pool/log/hidden'

// Accept cashaddr with the prefix of any chain the pool mines (bitcoincash:,
// bchtest: on testnet and chipnet, bchreg: on regtest) or without one, and
// legacy base58 (1.../3... on mainnet, m.../n.../2... on the test chains).
// The pool names each user file after the address exactly as the miner sent it.
var SAFE_ADDR =
  /^((bitcoincash|bchtest|bchreg):)?[pq][a-z0-9]{41,50}$|^[13mn2][a-zA-Z0-9]{25,34}$/i

// Only the dashboard itself may hide. A browser sends Origin on every POST;
// when present it must name the host the request was sent to (nginx passes the
// client's Host through). The custom header can't be set by a cross-site form
// or simple request, and with no CORS headers here its preflight fails.
function sameOrigin(req) {
  var origin = req.headers.origin
  if (origin === undefined) return true
  var host = req.headers.host
  if (!host) return false
  try {
    return new URL(origin).host === host.toLowerCase()
  } catch (e) {
    return false
  }
}

http
  .createServer(function (req, res) {
    res.setHeader('Content-Type', 'application/json')

    if (req.method !== 'POST') {
      res.writeHead(405)
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }))
      return
    }

    var parsed = url.parse(req.url, true)
    if (parsed.pathname !== '/api/delete-worker') {
      res.writeHead(404)
      res.end(JSON.stringify({ ok: false, error: 'Not found' }))
      return
    }

    if (
      !sameOrigin(req) ||
      req.headers['x-requested-with'] !== 'asicseer-dashboard'
    ) {
      res.writeHead(403)
      res.end(JSON.stringify({ ok: false, error: 'Forbidden' }))
      return
    }

    var address = String(parsed.query.address || '').trim()

    if (!SAFE_ADDR.test(address)) {
      res.writeHead(400)
      res.end(JSON.stringify({ ok: false, error: 'Invalid address format' }))
      return
    }

    // path.basename strips any directory traversal attempts
    var markPath = path.join(HIDE_DIR, path.basename(address))
    var nowSec = Math.floor(Date.now() / 1000)

    // stats-api.sh leaves the address out of the worker list while its newest
    // share is not newer than this time, and removes the marker once it is.
    fs.mkdir(HIDE_DIR, { recursive: true }, function (dirErr) {
      if (dirErr) {
        res.writeHead(500)
        res.end(JSON.stringify({ ok: false, error: dirErr.message }))
        return
      }
      fs.writeFile(markPath, String(nowSec), function (markErr) {
        if (markErr) {
          res.writeHead(500)
          res.end(JSON.stringify({ ok: false, error: markErr.message }))
          return
        }
        res.writeHead(200)
        res.end(JSON.stringify({ ok: true, address: address }))
      })
    })
  })
  .listen(8181, '127.0.0.1')
