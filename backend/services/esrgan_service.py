"""
ESRGANService — wraps Real-ESRGAN for async-safe enhancement.
"""
from __future__ import annotations

import asyncio
import cv2
import numpy as np
from pathlib import Path

from ai_models.model_loader import ModelLoader


class ESRGANService:
    """Stateless service; uses the singleton model from ModelLoader."""

    @classmethod
    def is_ready(cls) -> bool:
        return ModelLoader.get_esrgan() is not None

    @classmethod
    async def enhance(cls, input_path: Path, scale: int = 4) -> np.ndarray:
        """
        Enhance image at *input_path* using Real-ESRGAN.

        Returns the enhanced image as a BGR numpy array (as returned by OpenCV).
        The actual inference is run in a thread-pool to avoid blocking the event loop.
        """
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, cls._run_sync, input_path, scale)

    @classmethod
    def _run_sync(cls, input_path: Path, scale: int) -> np.ndarray:
        model = ModelLoader.get_esrgan()
        if model is None:
            raise RuntimeError("ESRGAN model is not loaded.")

        img = cv2.imread(str(input_path), cv2.IMREAD_UNCHANGED)
        if img is None:
            raise ValueError(f"Could not read image: {input_path}")

        # Real-ESRGAN returns (output, _) — output is BGR uint8
        output, _ = model.enhance(img, outscale=scale)
        return output
