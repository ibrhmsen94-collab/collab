#!/usr/bin/env python3
"""uygulama/ klasöründen claude.ai Artifact sürümünü (tek sayfa + şarkı dosyaları) üretir: artifact/dist/"""
import re, shutil, json
from pathlib import Path
A = Path(__file__).resolve().parent; U = A.parent / "uygulama"; D = A / "dist"
shutil.rmtree(D, ignore_errors=True); (D / "sarkilar").mkdir(parents=True)
html = (U / "index.html").read_text(encoding="utf-8")
body = re.search(r"<body>(.*)</body>", html, re.S).group(1)
body = body.replace('<script src="vendor/Tone.js"></script>', '<script src="https://cdn.jsdelivr.net/npm/tone@15.1.22/build/Tone.js"></script>')
body = body.replace('<script src="app.js"></script>', "<script>\n" + (U / "app.js").read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>")
body = body.replace('<img src="icon.svg" alt="" width="30" height="30">', (U / "icon.svg").read_text().strip().replace("<svg ", '<svg width="30" height="30" aria-hidden="true" '))
css = (U / "style.css").read_text(encoding="utf-8")
out = f'<title>Ses Atölyesi</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>\n{css}\n.top{{padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}}\n</style>\n{body}'
(D / "index.html").write_text(out, encoding="utf-8")
for f in (U / "sarkilar").iterdir():
    if f.suffix in (".mp3", ".json"): shutil.copy(f, D / "sarkilar" / f.name)
print(json.dumps(sorted(p.name for p in (D / "sarkilar").iterdir())))
