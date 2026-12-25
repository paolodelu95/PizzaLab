#!/bin/bash
# Compila il bundle firmato. Si ferma al primo errore: mai caricare un .aab rimasto da una build precedente.
set -euo pipefail
cd "$(dirname "$0")/../../../.."
export JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
[ -d "$ANDROID_HOME/platforms/android-36" ] || { echo "SDK Android 36 non trovato in $ANDROID_HOME" >&2; exit 1; }
[ -f android/keystore.properties ] || { echo "Manca android/keystore.properties: il bundle non sarebbe firmato" >&2; exit 1; }
out=android/app/build/outputs/bundle/release/app-release.aab
rm -f "$out"
npm run build
npx cap sync android
(cd android && sh ./gradlew -q bundleRelease)
ls -l "$out"
