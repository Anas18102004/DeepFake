from __future__ import annotations

import io
import os
from typing import Tuple

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import numpy as np
from PIL import Image, ImageOps
import tensorflow as tf

# App setup
app = Flask(
    __name__,
    static_folder="web",
    static_url_path="/web"
)
CORS(app)

MODEL_PATH = os.getenv("MODEL_PATH", "model.hdf5")  # existing model file in repo
IMG_SIZE: Tuple[int, int] = (32, 32)
ALLOWED_EXT = {"jpg", "jpeg", "png","webp"}

# Load model once at startup
try:
    model = tf.keras.models.load_model(MODEL_PATH)
except Exception as e:
    app.logger.error(f"Failed to load model at '{MODEL_PATH}': {e}")
    model = None


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXT


def preprocess_image(file_bytes: bytes) -> np.ndarray:
    """Load image bytes, center-crop/fit to 32x32, normalize to [0,1], add batch dim."""
    img = Image.open(io.BytesIO(file_bytes)).convert("RGB")
    img = ImageOps.fit(img, IMG_SIZE, Image.LANCZOS)
    arr = np.asarray(img).astype(np.float32) / 255.0
    arr = np.expand_dims(arr, axis=0)  # (1, 32, 32, 3)
    return arr


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "model_loaded": bool(model),
        "model_path": MODEL_PATH
    })


@app.route("/api/predict", methods=["POST"]) 
def predict():
    if model is None:
        return jsonify({"error": f"Model not loaded from '{MODEL_PATH}'"}), 500

    if "image" not in request.files:
        return jsonify({"error": "Missing file field 'image'"}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"error": "Empty filename"}), 400
    if not allowed_file(file.filename):
        return jsonify({"error": "Unsupported file type. Use JPG/PNG/JPEG."}), 400

    try:
        data = file.read()
        x = preprocess_image(data)
        preds = model.predict(x)
        probs = preds[0].tolist()
        # Based on existing Streamlit app: class_names = ['Fake','Real']
        idx = int(np.argmax(preds[0]))
        label = "FAKE" if idx == 0 else "REAL"
        confidence = float(np.max(preds[0]))

        return jsonify({
            "label": label,
            "confidence": confidence,
            "probs": {"FAKE": float(preds[0][0]), "REAL": float(preds[0][1])}
        })
    except Exception as e:
        app.logger.exception("Prediction failed")
        return jsonify({"error": str(e)}), 500


# Serve the frontend (single-page)
@app.route("/")
def index():
    return send_from_directory("web", "index.html")


@app.route("/<path:path>")
def serve_static(path):
    # Allow direct access to assets under web/
    return send_from_directory("web", path)


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
