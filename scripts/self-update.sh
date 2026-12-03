#!/usr/bin/env bash
# Selbst-Update der Factory. Startet der Runner (Config autoUpdate) als eigene systemd-Einheit, sobald keine
# Phase mehr läuft:  self-update.sh <commit> <dataDir> <image>
# Übernimmt den Commit per Fast-Forward, baut das Job-Image unter einem Probe-Namen, lässt die Runner-Tests
# darin laufen und startet erst dann den Runner neu. Schlägt ein Schritt fehl, bleibt die alte Version
# (Code und Image) aktiv, der Commit wird in <dataDir>/update-failed vermerkt und nicht erneut versucht.
# Log: /var/log/factory-update.log
set -uo pipefail
TARGET=${1:?Commit fehlt}
DATA_DIR=${2:-/var/lib/software-factory}
IMAGE=${3:-software-factory-job:latest}
DIR=$(cd "$(dirname "$0")/.." && pwd)
PENDING=$DATA_DIR/update-pending
FAILED=$DATA_DIR/update-failed
LOG=${FACTORY_UPDATE_LOG:-/var/log/factory-update.log}
SERVICE=software-factory
OLD=""

exec >>"$LOG" 2>&1
say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }
fail() {
  say "FEHLER: $*. Die bisherige Version läuft weiter."
  [ -n "$OLD" ] && git -C "$DIR" reset -q --hard "$OLD"
  echo "$TARGET" > "$FAILED"
  exit 1
}
trap 'rm -f "$PENDING"' EXIT   # Runner nimmt danach in jedem Fall die Arbeit wieder auf

[[ "$TARGET" =~ ^[0-9a-f]{40}$ ]] || fail "Ungültiger Commit: $TARGET"
cd "$DIR" || fail "Ordner $DIR fehlt"
OLD=$(git rev-parse HEAD) || fail "kein Git-Repo"
say "Update ${OLD:0:7} -> ${TARGET:0:7}"

git fetch -q origin || fail "git fetch"
git merge -q --ff-only "$TARGET" || fail "kein Fast-Forward auf ${TARGET:0:7}"
say "Code übernommen: $(git log -1 --format=%s)"

CANDIDATE="${IMAGE%:*}:candidate"
docker build -q -t "$CANDIDATE" -f image/Dockerfile . >/dev/null || fail "Image-Build"
if ! out=$(docker run --rm -v "$DIR:/src:ro" -w /src --entrypoint node "$CANDIDATE" --test runner/main.test.ts 2>&1); then
  echo "$out" | tail -30
  fail "Runner-Tests"
fi
say "Tests: $(echo "$out" | grep -E '^ℹ (pass|fail)' | tr '\n' ' ')"
docker tag "$CANDIDATE" "$IMAGE" || fail "Image-Tag"

rm -f "$FAILED" "$PENDING"
say "Fertig. Starte den Runner neu."
systemctl restart "$SERVICE"
