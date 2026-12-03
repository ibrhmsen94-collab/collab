#!/usr/bin/env python3
"""ACE-Step 1.5 ile sarkilar.json'daki şarkıları üretir (GPU varsa GPU, yoksa CPU).

Kullanım:
  ACE_DIR=/yol/ACE-Step-1.5 python uret.py [id ...]   # id verilmezse hepsi
  LM=0  -> 5Hz dil modelini kapatır (daha hızlı, daha az RAM)
Çıktı: ../uygulama/sarkilar/<id>.mp3 (+ .txt söz, index.json katalog)
"""
import json, os, shutil, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ACE_DIR = Path(os.environ.get("ACE_DIR", HERE / "ACE-Step-1.5"))
OUT = HERE.parent / "uygulama" / "sarkilar"
sys.path.insert(0, str(ACE_DIR))

from acestep.handler import AceStepHandler  # noqa: E402
from acestep.llm_inference import LLMHandler  # noqa: E402
from acestep.inference import GenerationParams, GenerationConfig, generate_music  # noqa: E402

# Düşük RAM'li makinelerde (CPU, 16 GB) VAE çözmeyi küçük parçalarla yap.
if os.environ.get("VAE_CHUNK"):
    AceStepHandler._get_auto_decode_chunk_size = lambda self: int(os.environ["VAE_CHUNK"])


def main():
    songs = json.loads((HERE / "sarkilar.json").read_text(encoding="utf-8"))
    want = set(sys.argv[1:])
    if want:
        songs = [s for s in songs if s["id"] in want]
    OUT.mkdir(exist_ok=True)
    tmp = HERE / "_tmp"
    tmp.mkdir(exist_ok=True)

    dit = AceStepHandler()
    msg, ok = dit.initialize_service(project_root=str(ACE_DIR), config_path="acestep-v15-turbo",
                                     device="auto", offload_to_cpu=False)
    if not ok:
        sys.exit(f"DiT yüklenemedi: {msg}")
    if os.environ.get("CPU_BF16") == "1" and str(dit.device) == "cpu":
        # AMX/AVX512-BF16 destekli CPU'larda belleği yarıya indirir ve hızlandırır (VAE fp32 kalır).
        import torch
        dit.model = dit.model.to(torch.bfloat16)
        if getattr(dit, "text_encoder", None) is not None:
            dit.text_encoder = dit.text_encoder.to(torch.bfloat16)
        dit.dtype = torch.bfloat16
        import gc; gc.collect()
    llm = LLMHandler()
    use_lm = os.environ.get("LM", "1") == "1"
    if use_lm:
        msg, ok = llm.initialize(checkpoint_dir=str(ACE_DIR / "checkpoints"), lm_model_path="acestep-5Hz-lm-0.6B",
                                 backend="pt", device="auto", offload_to_cpu=False, dtype=None)
        if not ok:
            print(f"LM yüklenemedi, LM'siz devam: {msg}")
            use_lm = False

    for s in songs:
        mp3 = OUT / f"{s['id']}.mp3"
        if mp3.exists():
            print("var, atlandı:", mp3.name)
            continue
        t0 = time.time()
        params = GenerationParams(
            task_type="text2music", thinking=use_lm, caption=s["caption"], lyrics=s["lyrics"],
            instrumental=s["lyrics"].strip() == "[Instrumental]", bpm=s["bpm"], keyscale=s["keyscale"],
            timesignature="4", vocal_language=s["language"], duration=s["duration"],
            inference_steps=8, guidance_scale=1.0, seed=int(s.get("seed", 42)),
            use_cot_caption=False, use_cot_language=False,
        )
        res = generate_music(dit, llm if use_lm else None, params=params,
                             config=GenerationConfig(batch_size=1, audio_format="wav"), save_dir=str(tmp))
        if not res.success or not res.audios:
            print("HATA", s["id"], res.status_message)
            continue
        wav = res.audios[0]["path"]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-b:a", "192k",
                        "-metadata", f"title={s['baslik']}", "-metadata", "artist=Muzik Studyo",
                        "-metadata", "comment=AI ile uretildi (ACE-Step 1.5, MIT)", str(mp3)], check=True)
        (OUT / f"{s['id']}.txt").write_text(f"{s['baslik']} — {s['tarz']}\n\n{s['lyrics']}\n", encoding="utf-8")
        print(f"OK {s['id']} {time.time() - t0:.0f}s", flush=True)
    shutil.rmtree(tmp, ignore_errors=True)
    from katalog import yaz
    print(yaz(), "şarkı kataloglandı")


if __name__ == "__main__":
    main()
