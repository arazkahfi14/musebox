#!/bin/bash

# Build manual MuseBox APK v0.3.1 (tanpa Gradle, tanpa download Maven).
#
# Path diturunkan dari lokasi script ini (android/build.sh), bukan
# dari $HOME yang hardcode:
#   REPO_ROOT = folder di atas android/
#   SDK       = $ANDROID_HOME, atau $ANDROID_SDK_ROOT, atau $HOME/Android
#   JDK       = $JAVA_HOME/bin, atau $HOME/jdk17/bin, atau PATH
# Output: android/build/MuseBox-v0.3.1.apk (versionCode 7).
#
# Sebelum build, jalankan dulu (satu kali per clone):
#   cd android && python3 tools/gen_voxel_assets.py
# (butuh Pillow: pip install pillow)

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# JDK: hormati JAVA_HOME, lalu $HOME/jdk17 (persisten di VM lama), lalu PATH.
if [ -n "$JAVA_HOME" ] && [ -x "$JAVA_HOME/bin/javac" ]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi
if [ -x "$HOME/jdk17/bin/javac" ]; then
  export PATH="$HOME/jdk17/bin:$PATH"
fi

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android}}"
BT="$SDK/build-tools/34.0.0"
AJAR="$SDK/platforms/android-34/android.jar"

APP="$REPO_ROOT/android/app"
OUT="$REPO_ROOT/android/build"

# Avatar voxel harus sudah di-generate (tidak di-commit ke repo).
if [ ! -f "$APP/src/main/res/drawable/avatar_a.png" ]; then
  echo "ERROR: avatar voxel belum ada."
  echo "Jalankan dulu dari folder android/: python3 tools/gen_voxel_assets.py"
  echo "(butuh Pillow: python3 -m pip install pillow)"
  exit 1
fi

# Observer JS harus ada (res/raw dibaca runtime oleh WebActivity).
if [ ! -f "$APP/src/main/res/raw/musebox_observer.js" ]; then
  echo "ERROR: $APP/src/main/res/raw/musebox_observer.js tidak ditemukan."
  exit 1
fi

if [ ! -x "$BT/aapt2" ]; then
  echo "ERROR: aapt2 tidak ditemukan di $BT"
  echo "Install dulu: sdkmanager \"platform-tools\" \"platforms;android-34\" \"build-tools;34.0.0\""
  echo "dengan ANDROID_HOME=$SDK"
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/obj" "$OUT/dex"

echo "== 1. compile resources =="
"$BT/aapt2" compile --dir "$APP/src/main/res" -o "$OUT/compiled.zip"

echo "== 2. link =="
"$BT/aapt2" link -o "$OUT/app-unaligned.apk" -I "$AJAR" \
  --manifest "$APP/src/main/AndroidManifest.xml" \
  "$OUT/compiled.zip" --java "$OUT/gen" \
  --min-sdk-version 29 --target-sdk-version 34 \
  --version-code 7 --version-name 0.3.1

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
  --key-pass pass:android --out "$OUT/MuseBox-v0.3.1.apk" "$OUT/app-aligned.apk"

echo "== 8. verify =="
"$BT/apksigner" verify --verbose "$OUT/MuseBox-v0.3.1.apk"
"$BT/aapt2" dump badging "$OUT/MuseBox-v0.3.1.apk" | head -6
ls -la "$OUT/MuseBox-v0.3.1.apk"

echo "BUILD OK"
