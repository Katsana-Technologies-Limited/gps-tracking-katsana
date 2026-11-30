#!/usr/bin/env bash
# Build and upload as a new release, then switch to it.
#   VPS=root@138.252.125.236 deploy/deploy-vps.sh            deploy
#   VPS=root@138.252.125.236 deploy/deploy-vps.sh rollback   previous release
set -euo pipefail
cd "$(dirname "$0")/.."
: "${VPS:?Set VPS=user@138.252.125.236}"
BASE=/var/www/katsana-tracking

if [[ "${1:-deploy}" == rollback ]]; then
  ssh "$VPS" bash -s -- "$BASE" <<'REMOTE'
set -euo pipefail
cd "$1"
now=$(basename "$(readlink current)")
prev=$(ls -1 releases | sort | awk -v n="$now" '$0 < n' | tail -1)
[[ -n "$prev" ]] || { echo "No older release to roll back to" >&2; exit 1; }
ln -sfn "releases/$prev" current.new && mv -T current.new current
echo "Now serving $prev"
REMOTE
  exit
fi

npm ci
npm run build:vps
release=$(date -u +%Y%m%d%H%M%S)
ssh "$VPS" "mkdir -p $BASE/releases/$release"
tar -C dist -czf - . | ssh "$VPS" "tar --no-same-owner -C $BASE/releases/$release -xzf -"
ssh "$VPS" bash -s -- "$BASE" "$release" <<'REMOTE'
set -euo pipefail
cd "$1"
test -s "releases/$2/index.html"
chmod -R a+rX "releases/$2"
ln -sfn "releases/$2" current.new && mv -T current.new current
# Keep the five newest releases
ls -1 releases | sort | head -n -5 | while read -r old; do
  [[ "releases/$old" == "$(readlink current)" ]] || rm -rf -- "releases/$old"
done
echo "Now serving $2"
REMOTE
