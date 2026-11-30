#!/usr/bin/env bash
# Reels video hattı araçları: Chatterbox (ana ses) + Whisper denetimi, Piper TR / Kokoro EN (yedek), HyperFrames CLI.
# Tekrar çalıştırılabilir; kurulu olanı atlar. Kullanım: bash kur.sh
set -u
command -v ffmpeg >/dev/null || { apt-get update -qq && apt-get install -y -qq ffmpeg; }
command -v hyperframes >/dev/null || npm install -g hyperframes >/dev/null 2>&1 || echo "hyperframes CLI kurulamadı"
[ -x /opt/cb-venv/bin/python ] || python3 -m venv /opt/cb-venv
/opt/cb-venv/bin/pip install -q chatterbox-tts "setuptools<81" faster-whisper || echo "chatterbox pip hatası"
[ -x /opt/piper-venv/bin/piper ] || python3 -m venv /opt/piper-venv
/opt/piper-venv/bin/pip install -q piper-tts kokoro-onnx soundfile || echo "piper/kokoro pip hatası"
mkdir -p /opt/piper-voices
HF=https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/tr_TR-dfki-medium
for x in onnx onnx.json; do
  [ -s /opt/piper-voices/tr_TR-dfki-medium.$x ] || curl -sSfL -o /opt/piper-voices/tr_TR-dfki-medium.$x $HF.$x || echo "TR ses indirilemedi"
done
/opt/cb-venv/bin/python -c "import chatterbox, faster_whisper; print('ses hazır')"
