"""Inference service. Run from the model/ folder:
    uvicorn api:app --port 8000
"""
import io
import json
from pathlib import Path

import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image
from torch import nn
from torchvision import models, transforms

WEIGHTS = Path(__file__).resolve().parent / "disease" / "weights"
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]

app = FastAPI(title="Crop Detection Model Service")
tf = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])

_model = None
_classes = []


def load():
    global _model, _classes
    if _model is not None:
        return
    if not (WEIGHTS / "model.pt").exists():
        raise HTTPException(503, "Disease model not trained yet. Run disease/train.py")
    _classes = json.loads((WEIGHTS / "classes.json").read_text())
    m = models.resnet18()
    m.fc = nn.Linear(m.fc.in_features, len(_classes))
    m.load_state_dict(torch.load(WEIGHTS / "model.pt", map_location="cpu"))
    m.eval()
    _model = m


@app.get("/health")
def health():
    return {"status": "ok"}


async def read_probs(file: UploadFile):
    load()
    try:
        img = Image.open(io.BytesIO(await file.read())).convert("RGB")
    except Exception:
        raise HTTPException(400, "Invalid image")
    with torch.no_grad():
        return torch.softmax(_model(tf(img).unsqueeze(0)), dim=1)[0].tolist()


def crop_of(label: str) -> str:
    """'Tomato___Late_blight' -> 'Tomato'; 'Sugarcane_Red_Rot' -> 'Sugarcane'."""
    name = label.split("___")[0] if "___" in label else label.split("_")[0]
    return name.replace("_", " ")


@app.post("/predict/disease")
async def predict_disease(file: UploadFile = File(...)):
    probs = await read_probs(file)
    top = sorted(range(len(probs)), key=lambda i: probs[i], reverse=True)[:3]
    return {
        "predictions": [
            {"label": _classes[i], "confidence": round(probs[i], 4)} for i in top
        ]
    }


YOLO_WEIGHTS = Path(__file__).resolve().parent / "pest_detection" / "weights"
_yolo = {}


def load_yolo(task: str):
    if task not in _yolo:
        path = YOLO_WEIGHTS / f"{task}.pt"
        if not path.exists():
            raise HTTPException(
                503, f"{task.capitalize()} model not trained yet. Run pest_detection/train.py --task {task}"
            )
        from ultralytics import YOLO

        _yolo[task] = YOLO(str(path))
    return _yolo[task]


async def detect(task: str, file: UploadFile):
    model = load_yolo(task)
    try:
        img = Image.open(io.BytesIO(await file.read())).convert("RGB")
    except Exception:
        raise HTTPException(400, "Invalid image")
    res = model.predict(img, conf=0.25, imgsz=640, verbose=False)[0]
    dets = []
    for b in res.boxes:
        x1, y1, x2, y2 = b.xyxyn[0].tolist()
        dets.append({
            "label": str(model.names[int(b.cls)]),
            "confidence": round(float(b.conf), 4),
            "box": [round(x1, 4), round(y1, 4), round(x2, 4), round(y2, 4)],
        })
    dets.sort(key=lambda d: d["confidence"], reverse=True)
    return {"detections": dets[:50], "count": len(dets)}


@app.post("/predict/pest")
async def predict_pest(file: UploadFile = File(...)):
    return await detect("pest", file)


@app.post("/predict/weed")
async def predict_weed(file: UploadFile = File(...)):
    return await detect("weed", file)


@app.post("/predict/crop")
async def predict_crop(file: UploadFile = File(...)):
    """Crop type = sum of the disease-class probabilities that belong to each crop."""
    probs = await read_probs(file)
    by_crop = {}
    for label, p in zip(_classes, probs):
        c = crop_of(label)
        by_crop[c] = by_crop.get(c, 0.0) + p
    top = sorted(by_crop.items(), key=lambda kv: kv[1], reverse=True)[:3]
    return {"predictions": [{"label": c, "confidence": round(p, 4)} for c, p in top]}
