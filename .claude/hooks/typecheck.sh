#!/bin/bash
# PostToolUse (Edit|Write): controllo dei tipi dopo una modifica a un file .ts/.tsx del progetto.
path=$(jq -r '.tool_input.file_path // empty')
root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
case "$path" in
  "$root"/node_modules/*) exit 0 ;;
  "$root"/*.ts|"$root"/*.tsx) ;;
  *) exit 0 ;;
esac
cd "$root" || exit 0
[ -x node_modules/.bin/tsc ] || exit 0
if ! out=$(node_modules/.bin/tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/claude-tsc.tsbuildinfo -p . 2>&1); then
  { echo "Errori TypeScript (se la modifica è a metà, completala):"; printf '%s\n' "$out" | head -30; } >&2
  exit 2
fi
exit 0
