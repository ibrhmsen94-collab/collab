#!/bin/sh
# Builds dist/sandik-devir.apk from ../sandik-devir.html without Gradle.
# Needs: aapt, dalvik-exchange, zipalign, apksigner, libandroid-23-java (apt) and a JDK.
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
B=build; rm -rf $B; mkdir -p $B/assets $B/classes $B/gen ../dist
# index.html: full document, libraries loaded from local assets (works offline)
{
  printf '<!doctype html><html lang="tr"><head><meta charset="utf-8">'
  printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
  printf '<style>body{margin:0}[hidden]{display:none!important}</style></head><body>'
  sed -e '/fonts.googleapis.com/d' \
      -e 's|https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/||' \
      -e 's|https://cdnjs.cloudflare.com/ajax/libs/cannon.js/0.6.2/||' ../sandik-devir.html
  printf '</body></html>'
} > $B/assets/index.html
cp libs/three.min.js libs/cannon.min.js $B/assets/
aapt package -f -m -J $B/gen -M AndroidManifest.xml -S res -I "$JAR"
javac -nowarn --release 8 -cp "$JAR" -d $B/classes $B/gen/com/sandikdevir/R.java src/com/sandikdevir/*.java 2>/dev/null \
  || javac -source 8 -target 8 -bootclasspath "$JAR" -d $B/classes $B/gen/com/sandikdevir/R.java src/com/sandikdevir/*.java
dalvik-exchange --dex --output=$B/classes.dex $B/classes
aapt package -f -M AndroidManifest.xml -S res -A $B/assets -I "$JAR" -F $B/u.apk
(cd $B && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 $B/u.apk $B/a.apk
KS=${KEYSTORE:-debug.keystore}
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass android -keypass android -alias debug \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Debug" >/dev/null 2>&1
apksigner sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out ../dist/sandik-devir.apk $B/a.apk
rm -f ../dist/*.idsig
apksigner verify ../dist/sandik-devir.apk && ls -l ../dist/sandik-devir.apk
