"""
AI Image Enhancer — FastAPI Backend
====================================
Full pipeline:
  1. Exposure analysis  (PIL statistics)
  2. Adaptive pre-correction  (normalize exposure before SR)
  3. Real-ESRGAN super-resolution
  4. GFPGAN face restoration  (optional, when faces detected)
  5. Unsharp mask sharpening  (PIL ImageFilter)
  6. Adaptive post-correction  (balanced brightness/contrast/saturation)
  7. Final quality optimisation

Install requirements:
    pip install fastapi uvicorn[standard] pillow numpy opencv-python-headless \
                realesrgan gfpgan facexlib basicsr torch torchvision

Run:
    uvicorn server:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import base64
import io
import time
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
import torch
import uvicorn
from basicsr.archs.rrdbnet_arch import RRDBNet
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from gfpgan import GFPGANer
from PIL import Image, ImageEnhance, ImageFilter, ImageStat
from realesrgan import RealESRGANer

# ──────────────────────────────────────────────────────────────────────────────
# App & CORS
# ──────────────────────────────────────────────────────────────────────────────

app = FastAPI(title="AI Image Enhancer", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────────────────────────────────────────
# Model loading (lazy, cached)
# ──────────────────────────────────────────────────────────────────────────────

_realesrgan: Optional[RealESRGANer] = None
_gfpgan: Optional[GFPGANer] = None
_models_loaded = False


def load_models() -> None:
    global _realesrgan, _gfpgan, _models_loaded

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Loading models on {device}…")

    # ── Real-ESRGAN x4plus ──────────────────────────────────────────────────
    model = RRDBNet(
        num_in_ch=3,
        num_out_ch=3,
        num_feat=64,
        num_block=23,
        num_grow_ch=32,
        scale=4,
    )
    weights_path = Path("weights/RealESRGAN_x4plus.pth")
    weights_path.parent.mkdir(exist_ok=True)

    _realesrgan = RealESRGANer(
        scale=4,
        model_path=str(weights_path),
        dni_weight=None,
        model=model,
        tile=512,            # tile processing keeps VRAM/RAM low
        tile_pad=10,
        pre_pad=0,
        half=device == "cuda",
        device=device,
    )

    # ── GFPGANv1.4 ──────────────────────────────────────────────────────────
    gfpgan_path = Path("weights/GFPGANv1.4.pth")
    _gfpgan = GFPGANer(
        model_path=str(gfpgan_path),
        upscale=1,           # SR is handled by Real-ESRGAN; GFPGAN only restores faces
        arch="clean",
        channel_multiplier=2,
        bg_upsampler=_realesrgan,
    )

    _models_loaded = True
    print("Models loaded ✓")


# ──────────────────────────────────────────────────────────────────────────────
# Exposure & colour analysis
# ──────────────────────────────────────────────────────────────────────────────

def analyse_image(img: Image.Image) -> dict:
    """Return luminance, contrast and saturation statistics for an image."""
    rgb = img.convert("RGB")
    stat = ImageStat.Stat(rgb)
    r_mean, g_mean, b_mean = stat.mean[:3]
    avg_lum = 0.299 * r_mean + 0.587 * g_mean + 0.114 * b_mean  # 0-255

    # Saturation via HSV conversion
    hsv = np.array(rgb.convert("HSV") if hasattr(Image, "HSV") else rgb)
    # Use cv2 for reliable HSV
    bgr = cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2BGR)
    hsv_cv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(float)
    avg_sat = float(hsv_cv[:, :, 1].mean()) / 255.0   # 0-1

    return {
        "avg_lum": avg_lum,
        "avg_sat": avg_sat,
        "std_lum": float(stat.stddev[0] * 0.299 + stat.stddev[1] * 0.587 + stat.stddev[2] * 0.114),
    }


# ──────────────────────────────────────────────────────────────────────────────
# Adaptive corrections
# ──────────────────────────────────────────────────────────────────────────────

def adaptive_enhance(img: Image.Image, stats: dict) -> Image.Image:
    """
    Apply per-image adaptive corrections that preserve natural look.

    Rules:
    - Brightness only adjusted when image is clearly under/over-exposed.
    - Contrast lifted mildly; more when dynamic range is compressed.
    - Saturation only nudged when washed-out or over-vivid.
    - All values capped to avoid artificial HDR / glow / washed look.
    """
    avg_lum = stats["avg_lum"]
    avg_sat = stats["avg_sat"]

    # ── Brightness ──────────────────────────────────────────────────────────
    if avg_lum < 50:
        brt = 1.18       # Very dark image
    elif avg_lum < 85:
        brt = 1.10       # Dark
    elif avg_lum < 115:
        brt = 1.04       # Slightly dark
    elif avg_lum > 205:
        brt = 0.92       # Very bright / overexposed
    elif avg_lum > 175:
        brt = 0.96       # Slightly bright
    else:
        brt = 1.0        # Well-exposed — do not touch

    # ── Contrast ────────────────────────────────────────────────────────────
    deviation = abs(avg_lum - 128)
    if deviation > 60:
        ctr = 1.10       # Compressed range needs a lift
    else:
        ctr = 1.06       # Well-exposed: very mild lift

    # ── Saturation ──────────────────────────────────────────────────────────
    if avg_sat < 0.07:
        sat = 1.10       # Near-grayscale
    elif avg_sat < 0.18:
        sat = 1.05       # Low saturation
    elif avg_sat > 0.60:
        sat = 0.95       # Already vivid — gentle pull-back
    else:
        sat = 1.0        # Natural range — preserve as-is

    # ── Apply in order: brightness → contrast → saturation ──────────────────
    result = img
    if brt != 1.0:
        result = ImageEnhance.Brightness(result).enhance(brt)
    if ctr != 1.0:
        result = ImageEnhance.Contrast(result).enhance(ctr)
    if sat != 1.0:
        result = ImageEnhance.Color(result).enhance(sat)

    return result


def unsharp_mask(img: Image.Image, radius: float = 1.5, percent: int = 80, threshold: int = 3) -> Image.Image:
    """
    Natural unsharp mask — enhances edges and fine detail without halos.
    radius   : blur radius (smaller = finer detail)
    percent  : sharpening strength (keep ≤ 100 for natural look)
    threshold: minimum luminance difference to sharpen (avoids noise amplification)
    """
    return img.filter(ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=threshold))


# ──────────────────────────────────────────────────────────────────────────────
# Face detection helper
# ──────────────────────────────────────────────────────────────────────────────

_face_cascade: Optional[cv2.CascadeClassifier] = None

def has_faces(img_bgr: np.ndarray) -> bool:
    global _face_cascade
    if _face_cascade is None:
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        _face_cascade = cv2.CascadeClassifier(cascade_path)
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = _face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
    return len(faces) > 0


# ──────────────────────────────────────────────────────────────────────────────
# Main enhancement pipeline
# ──────────────────────────────────────────────────────────────────────────────

def enhance_image(
    image_bytes: bytes,
    scale: int = 4,
    restore_faces: bool = True,
) -> tuple[Image.Image, int, int, int, int]:
    """
    Full pipeline.  Returns (enhanced_PIL_image, orig_w, orig_h, enh_w, enh_h).
    """
    # ── 1. Load image ────────────────────────────────────────────────────────
    pil_orig = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    orig_w, orig_h = pil_orig.size

    # ── 2. Analyse original exposure ────────────────────────────────────────
    stats_before = analyse_image(pil_orig)

    # ── 3. Adaptive pre-correction (normalise before SR) ────────────────────
    pil_pre = adaptive_enhance(pil_orig, stats_before)

    # ── 4. Prepare BGR array for OpenCV / model input ───────────────────────
    img_bgr = cv2.cvtColor(np.array(pil_pre), cv2.COLOR_RGB2BGR)

    # ── 5. Super-resolution (Real-ESRGAN) ────────────────────────────────────
    if scale != 4 and _realesrgan is not None:
        _realesrgan.scale = scale
        _realesrgan.model.scale = scale  # type: ignore[attr-defined]

    if restore_faces and _gfpgan is not None and has_faces(img_bgr):
        # GFPGAN uses Real-ESRGAN as its bg_upsampler internally
        _, _, sr_bgr = _gfpgan.enhance(
            img_bgr,
            has_aligned=False,
            only_center_face=False,
            paste_back=True,
        )
    elif _realesrgan is not None:
        sr_bgr, _ = _realesrgan.enhance(img_bgr, outscale=scale)
    else:
        # Fallback: high-quality Lanczos resize
        sr_pil = pil_pre.resize(
            (orig_w * scale, orig_h * scale), Image.LANCZOS
        )
        sr_bgr = cv2.cvtColor(np.array(sr_pil), cv2.COLOR_RGB2BGR)

    # ── 6. Convert back to PIL ───────────────────────────────────────────────
    pil_sr = Image.fromarray(cv2.cvtColor(sr_bgr, cv2.COLOR_BGR2RGB))
    enh_w, enh_h = pil_sr.size

    # ── 7. Unsharp mask — natural edge sharpening ────────────────────────────
    pil_sharp = unsharp_mask(pil_sr, radius=1.5, percent=75, threshold=3)

    # ── 8. Post-analysis and final adaptive correction ───────────────────────
    stats_after = analyse_image(pil_sharp)
    pil_final = adaptive_enhance(pil_sharp, stats_after)

    return pil_final, orig_w, orig_h, enh_w, enh_h


# ──────────────────────────────────────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health() -> dict:
    if not _models_loaded:
        load_models()
    return {"status": "ok", "models_loaded": _models_loaded}


@app.post("/enhance")
async def enhance(
    file: UploadFile = File(...),
    scale: int = Form(4),
    restore_faces: bool = Form(True),
) -> JSONResponse:
    if not _models_loaded:
        load_models()

    if scale not in (2, 4):
        raise HTTPException(status_code=400, detail="scale must be 2 or 4")
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(status_code=400, detail="Unsupported image type")

    image_bytes = await file.read()
    t0 = time.perf_counter()

    try:
        pil_final, orig_w, orig_h, enh_w, enh_h = enhance_image(
            image_bytes, scale=scale, restore_faces=restore_faces
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    elapsed = time.perf_counter() - t0

    # Encode as JPEG base64
    buf = io.BytesIO()
    pil_final.save(buf, format="JPEG", quality=95, optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode()

    return JSONResponse(
        content={
            "enhanced_base64": b64,
            "original_width": orig_w,
            "original_height": orig_h,
            "enhanced_width": enh_w,
            "enhanced_height": enh_h,
            "processing_time_seconds": round(elapsed, 2),
            "scale": scale,
        }
    )


# ──────────────────────────────────────────────────────────────────────────────
# Entry point
# ──────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=False)
