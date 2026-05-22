"""
Singleton model loader — downloads weights on first run and caches instances.
"""
from __future__ import annotations

import os
import torch
from pathlib import Path

# Models are stored in ~/.cache/ai_enhancer/ so they survive restarts
WEIGHTS_DIR = Path.home() / ".cache" / "ai_enhancer" / "weights"
WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)

ESRGAN_MODEL_PATH = WEIGHTS_DIR / "RealESRGAN_x4plus.pth"
GFPGAN_MODEL_PATH = WEIGHTS_DIR / "GFPGANv1.4.pth"

# Download URLs (official releases)
ESRGAN_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth"
GFPGAN_URL  = "https://github.com/TencentARC/GFPGAN/releases/download/v1.3.4/GFPGANv1.4.pth"


def _download(url: str, dest: Path) -> None:
    """Stream-download a file to *dest* with a simple progress log."""
    import urllib.request

    print(f"⬇  Downloading {dest.name} …")
    urllib.request.urlretrieve(url, dest)
    print(f"✅  Saved to {dest}")


class ModelLoader:
    """Singleton that holds loaded ESRGAN and GFPGAN model instances."""

    _esrgan_model = None
    _gfpgan_model = None
    _device: str = "cpu"

    @classmethod
    def _get_device(cls) -> str:
        if torch.cuda.is_available():
            print("🖥  CUDA detected — using GPU acceleration.")
            return "cuda"
        print("🖥  No CUDA detected — using CPU (slower).")
        return "cpu"

    @classmethod
    def load_all(cls) -> None:
        """Download weights if missing, then instantiate both models."""
        cls._device = cls._get_device()
        cls._load_esrgan()
        cls._load_gfpgan()

    @classmethod
    def _load_esrgan(cls) -> None:
        if not ESRGAN_MODEL_PATH.exists():
            _download(ESRGAN_URL, ESRGAN_MODEL_PATH)

        from realesrgan import RealESRGANer
        from basicsr.archs.rrdbnet_arch import RRDBNet

        model_arch = RRDBNet(
            num_in_ch=3,
            num_out_ch=3,
            num_feat=64,
            num_block=23,
            num_grow_ch=32,
            scale=4,
        )
        cls._esrgan_model = RealESRGANer(
            scale=4,
            model_path=str(ESRGAN_MODEL_PATH),
            model=model_arch,
            tile=0,               # set >0 (e.g. 400) if OOM on large images
            tile_pad=10,
            pre_pad=0,
            half=cls._device == "cuda",  # fp16 only on GPU
            device=cls._device,
        )
        print("✅  Real-ESRGAN loaded.")

    @classmethod
    def _load_gfpgan(cls) -> None:
        if not GFPGAN_MODEL_PATH.exists():
            _download(GFPGAN_URL, GFPGAN_MODEL_PATH)

        from gfpgan import GFPGANer

        cls._gfpgan_model = GFPGANer(
            model_path=str(GFPGAN_MODEL_PATH),
            upscale=4,
            arch="clean",
            channel_multiplier=2,
            bg_upsampler=cls._esrgan_model,  # use ESRGAN for background
            device=cls._device,
        )
        print("✅  GFPGAN loaded.")

    @classmethod
    def get_esrgan(cls):
        return cls._esrgan_model

    @classmethod
    def get_gfpgan(cls):
        return cls._gfpgan_model

    @classmethod
    def are_loaded(cls) -> bool:
        return cls._esrgan_model is not None and cls._gfpgan_model is not None
