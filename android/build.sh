#!/bin/sh
# Builds dist/sandik-devir.apk from ../sandik-devir.html without Gradle.
# Needs: aapt, dalvik-exchange, zipalign, apksigner, libandroid-23-java (apt) and a JDK.
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
SRC=../sandik-devir.html
B=build; rm -rf $B; mkdir -p $B/assets $B/classes $B/gen ../dist
# game.js: the page's module script, with library imports pointed at the bundled copies
awk '/<script type="module">/{f=1;next} f&&/<\/script>/{f=0} f' $SRC \
  | sed -e "s|https://cdn.jsdelivr.net/npm/three@[0-9.]*/build/|./|" -e "s|https://cdn.jsdelivr.net/npm/cannon-es@[0-9.]*/dist/|./|" > $B/assets/game.js
if grep -q 'https\?://' $B/assets/game.js; then echo "game.js still references a remote URL" >&2; exit 1; fi
# index.html: full document, no inline or remote script, locked down by CSP
{
  printf '<!doctype html><html lang="tr"><head><meta charset="utf-8">'
  printf '<meta http-equiv="Content-Security-Policy" content="default-src '"'none'"'; script-src '"'self'"'; style-src '"'unsafe-inline'"'; img-src '"'self'"' data: blob:; base-uri '"'none'"'; form-action '"'none'"'">'
  printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
  printf '<style>:root{padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>\n'
  awk '/<script type="module">/{f=1;print "<script type=\"module\" src=\"game.js\"></script>";next} f&&/<\/script>/{f=0;next} !f' $SRC \
    | sed -e '/fonts.googleapis.com/d' -e '/<script id="watchdog">/d'
  printf '</body></html>'
} > $B/assets/index.html
cp libs/three.module.min.js libs/cannon-es.js $B/assets/
aapt package -f -m -J $B/gen -M AndroidManifest.xml -S res -I "$JAR"
javac -nowarn --release 8 -cp "$JAR" -d $B/classes $B/gen/com/sandikdevir/R.java src/com/sandikdevir/*.java 2>$B/javac.log \
  || { cat $B/javac.log >&2; exit 1; }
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
