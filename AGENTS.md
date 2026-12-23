# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

**Start every task at the recipe index** — `../start-technologies/projects/start-sdk/docs/src/recipes.md`
(or <https://docs.start9.com/packaging/recipes.html>). It maps an intent ("prompt the user to create
admin credentials", "expose a web UI") to the constructs, the reference pages, and a named production
package to copy. Find the recipe before you read this package's neighbours: a package you reach by
grepping may be non-conformant, and the recipe outranks it.

Freshly scaffolded? Work the
[New Package Checklist](../start-technologies/projects/start-sdk/docs/src/new-package-checklist.md)
(or <https://docs.start9.com/packaging/new-package-checklist.html>) from top to bottom. It is a
guide page, not a file in this repo — read it, don't copy it in.

Keep `README.md` (technical reference for an AI support or administering agent) and
`instructions.md` (end-user docs) in sync with your changes. This file restates neither:
whoever changes the package has both, so it carries only what they don't — repo mechanics,
a change that looks right and is not, where the next thing gets added, a naming trap, a
build or test invocation particular to this repo.

**Fix a defect you spot rather than reporting it** — you have the package open and the
context to be sure. File **a GitHub issue on this repo** only when the call isn't yours to
make: you can't pin the cause down, two defensible fixes exist, or it's too large to ride on
the work in hand. An open issue is a report, not a queue — implement one when you're asked
to or when it's labelled `Approved`, then close it with `Closes #<n>`.

Don't record work in the repo instead: no `TODO.md`, no `NOTES.md`, no `PLAN.md`. What you
verified, tried, and decided belongs in the commit message and the PR body.

## This repo

- **`Dockerfile` builds asicseer-pool from source.** Don't go back to copying binaries out of a prebuilt image: the one this repo used was amd64-only while the manifest claimed aarch64.
- **Keep the `pool_fee` placeholder substitution in `fileModels/asicseer.conf.ts`.** asicseer-pool reads the fee with jansson's `json_is_real`, which rejects a whole number and falls back to 1%, so plain `JSON.stringify` turns a 0% fee into 1%.
- **Don't let `main` throw for a user-fixable problem, and don't reduce the `mining` check to a port probe.** A thrown `main` crash-loops and leaks a mount set each cycle; asicseer-pool holds the stratum port open while it has no block template.
- **Wipe statistics in `main` before the daemons launch, and chain-check the payout address by prefix.** The pool reloads its totals from `pool.status` at start, and Flowee's `validateaddress` calls every CashAddr invalid.

## Repository conventions

This repo is the original the Start9-Community copy is imported from. Keep it a
near-replica of that copy: every difference must be one of those listed below.

- **Syncing with Start9-Community:** `git merge` their `master` into ours, never
  rebase or force-push. Take their side for packaging, layout, docs and CI;
  keep only the deliberate differences below.
- **Branches:** `master` is released — every push to it runs Tag and Release,
  including the auto-bump's deploy-key push. The ruleset on `master`
  rejects a `GITHUB_TOKEN` push; only admins and deploy keys bypass it.
  `next` is kept on purpose: Start9's Sync Next workflow mirrors `master` into
  it, so do not delete it.
- **Versions:** `<upstream>:<revision>` in the single `startos/versions/current.ts`.
  Never change the upstream part by hand; a new upstream starts at `:0` (the
  auto-bump does this). The revision is bumped only when the maintainer
  decides — never for alignment, template, docs, CI or archive changes. `ALLOW_DOWNGRADE` stays `false` unless a
  release is known to be reversible.
- **Stay close to upstream asicseer-pool.** `patches/apply.py` only adapts the
  pool to the nodes; never patch difficulty handling (`maxdiff` stays `0`, upstream's
  default) — a custom cap once left miners idle.
- **`assets/` vs `archive/`:** `assets/` is packed into the s9pk as a whole. Here
  it holds Start9's runtime files (nginx config, entrypoints, the stats API and
  worker scripts) that the service uses; leave them as Start9 has them.
  `archive/` holds reference material (`ABOUT.md`, logos, picture variants) and
  is not packed. Never delete anything in `archive/`.
- **What StartOS shows:** name from `title` in `startos/manifest/index.ts`,
  description and About text from `short`/`long` in `startos/manifest/i18n.ts`,
  Instructions tab from `instructions.md` (required), logo from `icon.svg`.
- **Commit and PR hygiene:** no session links, `Co-Authored-By` trailers or
  "Generated with" footers in commit messages, PR descriptions or comments.
  The Session Link Guard workflow fails any PR or push that carries one.
  Commits are authored by the maintainer, and all repository text (code
  comments, docs, commit messages, PR text) is written in the maintainer's
  voice, without naming the tools used to produce it.
- **Toolchain:** always follow the latest Start9 tooling — the newest
  `@start9labs/start-sdk` on npm (pinned exactly, with the `overrides` entry),
  the newest `start-cli` release, and the latest package template. Its
  boilerplate files (workflows, `Makefile`, `tsconfig.json`, `.gitignore`,
  `.dockerignore`, `CLAUDE.md`, `startos/index.ts`, `startos/sdk.ts`,
  `startos/i18n/index.ts`, `startos/versions/index.ts`) stay byte-identical to
  it unless a difference is listed below. When the template, SDK or CLI moves,
  update every package. Where the template and the Start9-Community copy
  disagree, the template wins.
- **Deliberate differences from Start9-Community:** Knuth (`knuth-bch`, from
  `BitcoinCash1/knuth-bch-startos`) as a fourth node backend, read like the
  others from its `public/rpc/rpc.json` (floor `1.10.0:1`, the first Knuth
  that publishes it) with a recurring autoconfig task on Knuth for JSON-RPC and
  full database mode (utils, dependencies, selectNode, manifest i18n, i18n);
  polling for new blocks (`notify: false`), the timed node checks in `main.ts`, the kept `pool.log.1`, and the block count, Luck and share log bound of the dashboard; `ALLOW_DOWNGRADE` in `current.ts`; `check-upstream.yml` + `scripts/auto-bump.sh`
  (daily upstream tag check; sets `ASICSEER_REF` and `ASICSEER_COMMIT`, commits
  the bump to `master` through `scripts/with-deploy-key.sh`, whose push starts Tag and Release); `dependabot.yml`; `session-link-guard.yml`;
  `scripts/setup-vm-forwarding*` (LAN port forwarding for StartOS in a
  libvirt/KVM VM); `archive/` (including the old `icon.png`); the matching
  README/instructions notes.
