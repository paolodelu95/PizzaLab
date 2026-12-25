#!/bin/bash
# PreToolUse (Edit|Write): blocca le modifiche alle chiavi di firma Android.
# Perse o alterate queste, non si possono più pubblicare aggiornamenti.
path=$(jq -r '.tool_input.file_path // empty') || exit 2
lower=$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')
case "$lower" in
  */keystore.properties|keystore.properties|*.jks|*.keystore|*/.pizzalab-signing/*)
    echo "Bloccato: $path fa parte della firma Android. Lo modifica solo l'utente, a mano." >&2
    exit 2 ;;
esac
exit 0
