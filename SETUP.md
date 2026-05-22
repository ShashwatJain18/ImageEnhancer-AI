# AI Image Enhancer — Setup Guide

A Flutter mobile app + FastAPI backend using **Real-ESRGAN** (4× upscale) and **GFPGAN** (face restoration).

---

## Project Structure

```
.
├── flutter_app/          # Flutter frontend (Android / iOS)
│   ├── lib/
│   │   ├── main.dart
│   │   ├── app.dart
│   │   ├── themes/       # Dark Material 3 theme
│   │   ├── models/       # Data models
│   │   ├── providers/    # Riverpod state management
│   │   ├── services/     # API service (Dio)
│   │   ├── screens/      # Splash, Home, Result, Settings
│   │   └── widgets/      # UploadCard, BeforeAfterSlider, etc.
│   ├── android/          # Android-specific config
│   └── pubspec.yaml
│
└── backend/              # FastAPI backend
    ├── main.py
    ├── requirements.txt
    ├── routes/
    │   └── enhance.py    # POST /enhance
    ├── services/
    │   ├── esrgan_service.py
    │   └── gfpgan_service.py
    ├── ai_models/
    │   └── model_loader.py  # Auto-downloads weights
    ├── uploads/
    └── outputs/
```

---

## Backend Setup

### 1. Prerequisites

- Python 3.11
- (Optional) CUDA 12.1+ for GPU acceleration

### 2. Create virtual environment

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
```

### 3. Install dependencies

**CPU only (safe default):**
```bash
pip install -r requirements.txt
```

**GPU (CUDA 12.1):**
```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121
pip install -r requirements.txt
```

### 4. Run the server

```bash
python main.py
```

On first run the server **auto-downloads** model weights (~200 MB for ESRGAN, ~350 MB for GFPGAN) into `~/.cache/ai_enhancer/weights/`.

The server will be available at `http://localhost:8000`.

### 5. Test the API

```bash
# Health check
curl http://localhost:8000/health

# Enhance an image
curl -X POST http://localhost:8000/enhance \
  -F "file=@/path/to/photo.jpg" \
  -F "scale=4" \
  -F "restore_faces=true" \
  -o result.json
```

---

## Flutter App Setup

### 1. Prerequisites

- Flutter SDK ≥ 3.0.0  
  Install: https://docs.flutter.dev/get-started/install
- Android SDK + NDK (via Android Studio)

### 2. Install Flutter dependencies

```bash
cd flutter_app
flutter pub get
```

### 3. Add required assets directories

```bash
mkdir -p assets/animations assets/images
```

> If you don't have Lottie JSON files yet, the splash screen will still compile — just remove the `lottie` calls or add a placeholder JSON.

### 4. Run on Android emulator / device

```bash
# List available devices
flutter devices

# Run (debug mode)
flutter run -d <device-id>
```

### 5. Configure server URL

Open the app → tap **Settings** (⚙ top-right) → set **API Base URL**.

| Target              | URL to use                  |
|---------------------|-----------------------------|
| Android Emulator    | `http://10.0.2.2:8000`      |
| Physical device     | `http://<your-LAN-IP>:8000` |
| Remote server       | `https://your-domain.com`   |

---

## Build Release APK

```bash
cd flutter_app

# 1. Build
flutter build apk --release

# Output: build/app/outputs/flutter-apk/app-release.apk

# 2. Install directly to a connected device
flutter install --release
```

> For a production release, replace the debug signing config in `android/app/build.gradle` with your own keystore.

---

## API Reference

### `GET /health`

Returns server status and model load state.

```json
{
  "status": "ok",
  "models_loaded": true,
  "esrgan_ready": true,
  "gfpgan_ready": true
}
```

### `POST /enhance`

| Field           | Type   | Default | Description                        |
|-----------------|--------|---------|------------------------------------|
| `file`          | File   | —       | Image file (JPG/PNG/WEBP, max 10MB)|
| `scale`         | int    | `4`     | Upscale factor (1–4)               |
| `restore_faces` | string | `"true"`| Run GFPGAN face restoration        |

**Response:**

```json
{
  "job_id": "abc123",
  "enhanced_base64": "<base64-encoded PNG>",
  "enhanced_url": "/outputs/abc123_output.png",
  "original_width": 512,
  "original_height": 512,
  "enhanced_width": 2048,
  "enhanced_height": 2048,
  "scale": 4,
  "face_restoration": true,
  "processing_time_seconds": 8.34
}
```

---

## Tech Stack

| Layer     | Technology                     |
|-----------|-------------------------------|
| Mobile UI | Flutter 3 · Material 3        |
| State     | Riverpod 2                    |
| Networking| Dio 5                         |
| AI (SR)   | Real-ESRGAN x4plus            |
| AI (Face) | GFPGANv1.4                    |
| Backend   | FastAPI · Python 3.11         |
| Inference | PyTorch (CUDA / CPU)          |

---

## Troubleshooting

**`OSError: cannot load library 'libGL.so.1'`**  
Install system OpenGL: `sudo apt-get install libgl1`

**Android emulator can't reach `10.0.2.2`**  
Make sure the backend is listening on `0.0.0.0`, not `127.0.0.1`.

**CUDA out of memory**  
In `model_loader.py`, set `tile=400` on the `RealESRGANer` constructor to process images in tiles.

**First run is slow**  
Model weights are downloaded once and cached in `~/.cache/ai_enhancer/weights/`. Subsequent runs load in seconds.
