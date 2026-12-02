#!/bin/bash
# Build manual MuseBox APK (tanpa Gradle, tanpa download Maven).
set -e
# JDK persisten di $HOME (apt hilang tiap VM diganti): pakai itu bila ada.
if [ -x "$HOME/jdk17/bin/javac" ]; then export PATH="$HOME/jdk17/bin:$PATH"; fi
APP=$HOME/workspace/muse-multi-account/app
SDK=$HOME/Android
BT=$SDK/build-tools/34.0.0
OUT=$HOME/workspace/muse-multi-account/build
AJAR=$SDK/platforms/android-34/android.jar

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/obj" "$OUT/dex"

echo "== 1. compile resources =="
"$BT/aapt2" compile --dir "$APP/src/main/res" -o "$OUT/compiled.zip"

echo "== 2. link =="
"$BT/aapt2" link -o "$OUT/app-unaligned.apk" -I "$AJAR" \
  --manifest "$APP/src/main/AndroidManifest.xml" \
  "$OUT/compiled.zip" --java "$OUT/gen" \
  --min-sdk-version 29 --target-sdk-version 34 \
  --version-code 5 --version-name 0.2.1

echo "== 3. javac =="
find "$APP/src/main/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -encoding UTF-8 -source 8 -target 8 -nowarn -cp "$AJAR" -d "$OUT/obj" @"$OUT/sources.txt"

echo "== 4. d8 =="
"$BT/d8" --lib "$AJAR" --output "$OUT/dex" $(find "$OUT/obj" -name '*.class')

echo "== 5. tambah classes.dex =="
python3 -c "import zipfile; z=zipfile.ZipFile('$OUT/app-unaligned.apk','a'); z.write('$OUT/dex/classes.dex','classes.dex'); z.close()"

echo "== 6. zipalign =="
"$BT/zipalign" -f 4 "$OUT/app-unaligned.apk" "$OUT/app-aligned.apk"

echo "== 7. sign =="
if [ ! -f "$HOME/.muse-debug.keystore" ]; then
  keytool -genkeypair -keystore "$HOME/.muse-debug.keystore" -storepass android \
    -keypass android -alias muse-debug -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Koncoku, OU=Muse Multi-Account, O=Koncoku, L=Jepara, C=ID" -noprompt
fi
"$BT/apksigner" sign --ks "$HOME/.muse-debug.keystore" --ks-pass pass:android \
  --key-pass pass:android --out "$OUT/MuseBox-v0.2.1.apk" "$OUT/app-aligned.apk"

echo "== 8. verify =="
"$BT/apksigner" verify --verbose "$OUT/MuseBox-v0.2.1.apk"
"$BT/aapt2" dump badging "$OUT/MuseBox-v0.2.1.apk" | head -6
ls -la "$OUT/MuseBox-v0.2.1.apk"
echo "BUILD OK"
