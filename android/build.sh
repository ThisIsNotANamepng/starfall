#!/usr/bin/env bash
# Builds android/build/starfall.apk without Gradle: site/ -> assets, aapt2 + javac + d8 + zipalign + apksigner (debug key).
# Usage: android/build.sh   (needs the Android SDK at $ANDROID_HOME or ~/Android/Sdk, JDK 17+)
set -euo pipefail
cd "$(dirname "$0")"; A=$PWD
SDK=${ANDROID_HOME:-$HOME/Android/Sdk}
BT=$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)
JAR=$(ls -d "$SDK"/platforms/android-3[6-9]*/android.jar "$SDK"/platforms/android-*/android.jar 2>/dev/null | head -1)
B=$A/build; rm -rf "$B"; mkdir -p "$B"/res/mipmap "$B"/classes "$B"/dex "$B"/apk/assets
(cd .. && npm run site >/dev/null) && cp -r ../site "$B"/apk/assets/site
python3 -I icon.py "$B"/res/mipmap/ic_launcher.png
"$BT"/aapt2 compile --dir "$B"/res -o "$B"/res.zip
"$BT"/aapt2 link -I "$JAR" --manifest AndroidManifest.xml -R "$B"/res.zip -A "$B"/apk/assets -o "$B"/base.apk
javac -nowarn --release 17 -classpath "$JAR" -d "$B"/classes src/net/starfall/*.java
"$BT"/d8 --min-api 24 --lib "$JAR" --output "$B"/dex $(find "$B"/classes -name '*.class')
(cd "$B"/dex && zip -q "$B"/base.apk classes.dex)
"$BT"/zipalign -f -p 4 "$B"/base.apk "$B"/aligned.apk
KS=$HOME/.android/debug.keystore
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass android -alias androiddebugkey -keypass android -keyalg RSA -validity 10000 -dname CN=Android\ Debug
"$BT"/apksigner sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out "$B"/starfall.apk "$B"/aligned.apk
echo "$B/starfall.apk ($(du -h "$B"/starfall.apk | cut -f1))"
