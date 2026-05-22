"""
GFPGANService — face detection and restoration.
"""
from __future__ import annotations

import asyncio
import cv2
import numpy as np
from pathlib import Path

from ai_models.model_loader import ModelLoader


class GFPGANService:
    """Stateless service; uses the singleton model from ModelLoader."""

    @classmethod
    def is_ready(cls) -> bool:
        return ModelLoader.get_gfpgan() is not None

    @classmethod
    async def restore(cls, img_bgr: np.ndarray) -> np.ndarray:
        """
        Run GFPGAN face restoration on an in-memory BGR numpy image.

        Returns the restored BGR numpy array.
        The inference is run in a thread-pool to avoid blocking the event loop.
        """
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, cls._run_sync, img_bgr)

    @classmethod
    def _run_sync(cls, img_bgr: np.ndarray) -> np.ndarray:
        model = ModelLoader.get_gfpgan()
        if model is None:
            raise RuntimeError("GFPGAN model is not loaded.")

        # enhance() returns (cropped_faces, restored_faces, output)
        _, _, output = model.enhance(
            img_bgr,
            has_aligned=False,
            only_center_face=False,
            paste_back=True,
            weight=0.5,  # blend factor between original & restored face
        )
        return output
