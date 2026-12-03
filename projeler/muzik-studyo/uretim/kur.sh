#!/usr/bin/env bash
# Tek komutla kurulum ve üretim:  bash kur.sh          (tüm şarkılar)
#                                 bash kur.sh 02-neon-heart   (tek şarkı)
# GPU (NVIDIA) varsa otomatik kullanılır; yoksa CPU (~9 dk/şarkı, 16 GB RAM).
set -euo pipefail
cd "$(dirname "$0")"
command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
[ -d ACE-Step-1.5 ] || git clone --depth 1 https://github.com/ace-step/ACE-Step-1.5.git
[ -d .venv ] || uv venv -p 3.12 .venv
. .venv/bin/activate
python -c "import torch" 2>/dev/null || uv pip install torch==2.7.1 torchaudio==2.7.1
uv pip install -q safetensors "transformers>=4.51.0,<4.58.0" diffusers scipy soundfile loguru einops accelerate \
  numba vector-quantize-pytorch toml modelscope "torchao>=0.11,<0.12" matplotlib huggingface_hub peft
python - <<'PY'
from huggingface_hub import snapshot_download
snapshot_download('ACE-Step/Ace-Step1.5', local_dir='ACE-Step-1.5/checkpoints', ignore_patterns=['acestep-5Hz-lm-1.7B/*'])
snapshot_download('ACE-Step/acestep-5Hz-lm-0.6B', local_dir='ACE-Step-1.5/checkpoints/acestep-5Hz-lm-0.6B')
PY
GPU=$(python -c "import torch;print(int(torch.cuda.is_available()))")
if [ "$GPU" = 1 ]; then export LM=1; else export LM=0 VAE_CHUNK=48 ACESTEP_SAVE_MEMORY=1 CPU_BF16=$(grep -qE "avx512_bf16|amx_bf16" /proc/cpuinfo && echo 1 || echo 0); fi
ACESTEP_GENERATION_TIMEOUT=7200 ACESTEP_DOWNLOAD_SOURCE=huggingface HF_HUB_OFFLINE=1 python uret.py "$@"
