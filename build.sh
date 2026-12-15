#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-..}
tools=${BUILD_TOOLS:-"$sdk/build-tools/35.0.0"}
lib=${ANDROID_JAR:-"$sdk/platforms/android-35/android.jar"}
key=${KEY_DIR:-../signing}
mkdir -p "$key"
umask 077
if [ ! -e "$key/leaf.p12" ]; then
  openssl rand -hex 24 > "$key/password"
  keytool -genkeypair -keystore "$key/leaf.p12" -storetype PKCS12 -storepass:file "$key/password" -alias leaf -keyalg RSA -keysize 3072 -validity 18000 -dname "CN=Local Leaf"
fi
out=$(mktemp -d)
mkdir "$out/classes"
"$tools/aapt2" compile --dir res -o "$out/res.zip"
"$tools/aapt2" link -o "$out/unsigned.apk" -I "$lib" --manifest AndroidManifest.xml -A assets "$out/res.zip"
javac --release 8 -encoding UTF-8 -classpath "$lib" -d "$out/classes" MainActivity.java
"$tools/d8" --min-api 26 --lib "$lib" --output "$out" "$out"/classes/local/leaf/ledger/*.class
(cd "$out" && zip -q unsigned.apk classes.dex)
"$tools/zipalign" -f 4 "$out/unsigned.apk" "$out/aligned.apk"
"$tools/apksigner" sign --ks "$key/leaf.p12" --ks-pass "file:$key/password" --out ../Leaf.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose ../Leaf.apk
"$tools/aapt2" dump permissions ../Leaf.apk
