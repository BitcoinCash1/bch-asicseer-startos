#!/usr/bin/env bash
# Run a command whose `git push` must reach master.
#
#   AUTO_BUMP_DEPLOY_KEY=<private key> scripts/with-deploy-key.sh <command...>
#
# The repository ruleset requires a pull request on master and lets admins and
# deploy keys bypass it. A GITHUB_TOKEN push (github-actions[bot]) is rejected,
# so this points origin at SSH and pushes with the write deploy key
# "auto-bump", whose private half is the AUTO_BUMP_DEPLOY_KEY secret. A push
# made with a deploy key also starts the push-triggered workflows, which a
# GITHUB_TOKEN push does not.
set -euo pipefail

if [ -z "${AUTO_BUMP_DEPLOY_KEY:-}" ]; then
  echo "AUTO_BUMP_DEPLOY_KEY is required to push to master" >&2
  exit 1
fi

KEY_DIR=$(mktemp -d)
origin=$(git remote get-url origin)
cleanup() {
  git remote set-url origin "$origin"
  rm -rf "$KEY_DIR"
}
trap cleanup EXIT

(umask 077 && printf '%s\n' "$AUTO_BUMP_DEPLOY_KEY" > "$KEY_DIR/key")
# GitHub's published SSH host key (docs.github.com, "GitHub's SSH key fingerprints").
printf '%s\n' 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > "$KEY_DIR/known_hosts"

repo=$(sed -E 's#^(https://github.com/|git@github.com:)##; s#\.git$##' <<< "$origin")
git remote set-url origin "git@github.com:${repo}.git"
export GIT_SSH_COMMAND="ssh -i $KEY_DIR/key -o IdentitiesOnly=yes -o UserKnownHostsFile=$KEY_DIR/known_hosts -o StrictHostKeyChecking=yes"

"$@"
