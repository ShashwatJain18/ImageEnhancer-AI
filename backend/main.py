"""
AI Image Enhancer — FastAPI Backend
Real-ESRGAN + GFPGAN powered upscaling & face restoration
"""
import os
import time
import uuid
import base64
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import aiofiles

from ai_models.model_loader import ModelLoader
from services.esrgan_service import ESRGANService
from services.gfpgan_service import GFPGANService
from routes.enhance import router as enhance_router

# ---------------------------------------------------------------------------
# Directories
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "outputs"
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

# ---------------------------------------------------------------------------
# Lifespan — warm up models on startup
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🚀  Loading AI models (this may take a minute on first run)…")
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, ModelLoader.load_all)
    print("✅  Models ready.")
    yield
    print("🛑  Shutting down.")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="AI Image Enhancer",
    description="Real-ESRGAN × GFPGAN image upscaling & face restoration API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(enhance_router)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
@app.get("/health", tags=["System"])
async def health():
    """Returns server health and model load status."""
    return {
        "status": "ok",
        "models_loaded": ModelLoader.are_loaded(),
        "esrgan_ready": ESRGANService.is_ready(),
        "gfpgan_ready": GFPGANService.is_ready(),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
