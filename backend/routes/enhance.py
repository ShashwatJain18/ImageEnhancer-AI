"""
POST /enhance — upload an image, run Real-ESRGAN + optional GFPGAN, return result.
"""
from __future__ import annotations

import asyncio
import base64
import os
import time
import uuid
from pathlib import Path

import aiofiles
import cv2
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from ai_models.model_loader import ModelLoader
from services.esrgan_service import ESRGANService
from services.gfpgan_service import GFPGANService

router = APIRouter(tags=["Enhance"])

BASE_DIR = Path(__file__).parent.parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "outputs"

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/enhance")
async def enhance_image(
    file: UploadFile = File(..., description="Image file to enhance"),
    scale: int = Form(4, ge=1, le=4, description="Upscaling factor (1–4)"),
    restore_faces: str = Form("true", description="Run GFPGAN face restoration"),
):
    """
    Enhance an uploaded image with Real-ESRGAN (upscaling) and optionally
    GFPGAN (face restoration).

    Returns JSON with:
    - `enhanced_base64` — PNG-encoded enhanced image as base64 string
    - `enhanced_url`    — (placeholder; use base64 in the mobile app)
    - `original_width`, `original_height`
    - `enhanced_width`, `enhanced_height`
    - `processing_time_seconds`
    """
    # --- Validate -----------------------------------------------------------
    if not ModelLoader.are_loaded():
        raise HTTPException(503, detail="AI models are still loading. Try again shortly.")

    suffix = Path(file.filename or "upload").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            400,
            detail=f"Unsupported file type '{suffix}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    do_restore = restore_faces.lower() not in ("false", "0", "no")

    # --- Save upload --------------------------------------------------------
    job_id = uuid.uuid4().hex
    input_path = UPLOAD_DIR / f"{job_id}_input{suffix}"
    output_path = OUTPUT_DIR / f"{job_id}_output.png"

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(413, detail="File too large. Maximum size is 10 MB.")

    async with aiofiles.open(input_path, "wb") as f:
        await f.write(contents)

    # --- Process ------------------------------------------------------------
    t0 = time.perf_counter()
    try:
        # 1. Read original dimensions
        import cv2 as _cv2
        orig_img = _cv2.imread(str(input_path))
        if orig_img is None:
            raise HTTPException(422, detail="Could not decode the uploaded image.")
        oh, ow = orig_img.shape[:2]

        # 2. Real-ESRGAN upscale
        enhanced_bgr = await ESRGANService.enhance(input_path, scale=scale)

        # 3. GFPGAN face restoration (optional)
        if do_restore and GFPGANService.is_ready():
            enhanced_bgr = await GFPGANService.restore(enhanced_bgr)

        # 4. Save output
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, cv2.imwrite, str(output_path), enhanced_bgr)

        eh, ew = enhanced_bgr.shape[:2]
        elapsed = time.perf_counter() - t0

        # 5. Encode to base64 for direct mobile consumption
        _, png_buf = cv2.imencode(".png", enhanced_bgr)
        b64 = base64.b64encode(png_buf.tobytes()).decode()

        return JSONResponse(
            content={
                "job_id": job_id,
                "enhanced_base64": b64,
                "enhanced_url": f"/outputs/{output_path.name}",
                "original_width": ow,
                "original_height": oh,
                "enhanced_width": ew,
                "enhanced_height": eh,
                "scale": scale,
                "face_restoration": do_restore,
                "processing_time_seconds": round(elapsed, 2),
            }
        )

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(500, detail=f"Enhancement failed: {exc}") from exc

    finally:
        # Clean up the upload; keep outputs for potential re-download
        if input_path.exists():
            os.remove(input_path)
