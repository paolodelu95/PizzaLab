#!/bin/bash
# Verifica il bundle prima del caricamento. Uscita 0 solo se tutto torna.
# Va lanciato dopo build.sh: confronta il bundle con dist/.
set -uo pipefail
cd "$(dirname "$0")/../../../.."
aab=${1:-android/app/build/outputs/bundle/release/app-release.aab}
cert=E3:21:8B:1C:D0:8D:54:54:05:34:B0:54:9D:13:8E:D0:DE:AA:DD:F8:BB:97:5F:E5:96:20:3E:18:E1:20:BC:DA
allowed="DUMP INTERNET POST_NOTIFICATIONS RECEIVE_BOOT_COMPLETED SCHEDULE_EXACT_ALARM WAKE_LOCK"
bad=0
ok() { echo "OK    $1"; }
ko() { echo "ERRORE $1"; bad=1; }

[ -f "$aab" ] || { echo "ERRORE bundle assente: $aab"; exit 1; }

v=$(node -p "require('./package.json').version")
lock=$(node -p "const l=require('./package-lock.json'); l.version===l.packages[''].version ? l.version : 'incoerente'")
gradle=$(sed -nE 's/.*versionName "([^"]+)".*/\1/p' android/app/build.gradle)
app=$(sed -nE 's/.*APP_VERSION = "([^"]+)".*/\1/p' src/App.tsx)
code=$(sed -nE 's/.*versionCode ([0-9]+).*/\1/p' android/app/build.gradle)
if [ "$v" = "$lock" ] && [ "$v" = "$gradle" ] && [ "$v" = "$app" ]; then ok "versione $v (versionCode $code) uguale nei quattro file"
else ko "versioni diverse: package.json=$v package-lock=$lock build.gradle=$gradle App.tsx=$app"; fi

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
unzip -q "$aab" -d "$tmp" || { ko "bundle illeggibile"; exit 1; }
manifest=$(strings "$tmp/base/manifest/AndroidManifest.xml")

grep -qF "$v" <<<"$manifest" && ok "il manifest contiene $v" || ko "il manifest non contiene $v: bundle vecchio?"

perms=$(grep -oE 'android\.permission\.[A-Z_]+' <<<"$manifest" | sed 's/.*\.//' | sort -u)
[ -n "$perms" ] || ko "nessun permesso letto dal manifest"
for p in $perms; do
  case " $allowed " in *" $p "*) ;; *) ko "permesso nuovo: $p" ;; esac
done
ok "permessi letti: $(echo $perms)"

jarsigner -verify "$aab" 2>&1 | grep -q '^jar verified' && ok "firma valida" || ko "firma non valida"
keytool -printcert -jarfile "$aab" 2>/dev/null | grep -qF "$cert" && ok "chiave di firma di PizzaLab" || ko "firmato con un'altra chiave"

# cap sync aggiunge al bundle solo questi file; tutto il resto deve coincidere con dist/.
d=$(diff -rq dist "$tmp/base/assets/public" | grep -vE ': (cordova(_plugins)?\.js|plugins|\.DS_Store)$')
[ -z "$d" ] && ok "contenuto web identico a dist/" || ko "contenuto web diverso da dist/: $d"

exit $bad
