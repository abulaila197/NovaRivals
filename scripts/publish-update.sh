#!/usr/bin/env bash
# Send an over-the-air update. Usage: scripts/publish-update.sh test|production "what changed"
# test       = phones with "Get updates first" on (admin page) and preview builds
# production = every player on the same app version (runtimeVersion = app version)
set -euo pipefail
cd "$(dirname "$0")/.."
ch="${1:?channel: test or production}"
msg="${2:?message}"
case "$ch" in test|production) ;; *) echo "channel must be test or production"; exit 1;; esac
npx eas-cli update --channel "$ch" --environment production --message "$msg" --non-interactive
