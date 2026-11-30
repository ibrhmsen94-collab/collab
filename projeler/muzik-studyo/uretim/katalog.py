#!/usr/bin/env python3
"""uygulama/sarkilar/index.json kataloğunu (uygulamanın Kütüphane sekmesi) yeniden yazar."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "uygulama" / "sarkilar"


def yaz():
    songs = json.loads((HERE / "sarkilar.json").read_text(encoding="utf-8"))
    items = [
        {k: s[k] for k in ("id", "baslik", "tarz", "language", "bpm", "keyscale", "lyrics")} | {"dosya": f"{s['id']}.mp3"}
        for s in songs if (OUT / f"{s['id']}.mp3").exists()
    ]
    (OUT / "index.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    return len(items)


if __name__ == "__main__":
    print(yaz(), "şarkı kataloglandı")
