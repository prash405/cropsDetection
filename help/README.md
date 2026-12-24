# Crop Detection AI: Setup and Training Guide

This guide explains what the project contains, how to train the model on Google Colab, and how to run everything on a new computer.

## 1. What the project does

Users upload a photo of a crop leaf in the web app. The app returns the top 3 predicted diseases with confidence scores.

The project is built in three stages:

| Stage | Task | Status |
|---|---|---|
| 1 | Leaf disease detection (38 classes, PlantVillage) | Built, trained (val_acc 0.98) |
| 2 | Crop type classification | Not started |
| 3 | Pest and weed detection (YOLO) | Not started |

## 2. Architecture

```
Browser (React, :5173)
   -> Node.js / Express backend (:5000)   POST /api/disease
      -> Python FastAPI model service (:8000)   POST /predict/disease
         -> ResNet18 weights (model.pt)
```

Node cannot run a PyTorch model, so it forwards the uploaded image to the Python service.

## 3. Folder structure

```
cropDetection/
  frontend/            React + Vite + Tailwind CSS v4 + Framer Motion
  backend/             Express API (server.js)
  model/
    api.py             FastAPI inference service
    download_data.py   Downloads the dataset into model/data/disease
    requirements.txt   Python packages
    disease/
      train.py         Training script (stage 1)
      weights/         model.pt and classes.json (not in Git)
    crop_type/         Stage 2 (empty)
    pest_detection/    Stage 3 (empty)
    data/              Dataset (not in Git)
  help/                This guide
```

## 4. The algorithm

- Model: ResNet18 (CNN), pretrained on ImageNet.
- Method: transfer learning. The last layer is replaced with a new layer that has one output per disease class (38). The whole network is then fine-tuned.
- Loss: CrossEntropyLoss. Optimizer: Adam, learning rate 0.001.
- Input: 224 x 224 images. Augmentation: random horizontal flip and 15 degree rotation.
- The epoch with the best validation accuracy is saved.

The code is in `model/disease/train.py`.

## 5. Dataset

- Name: New Plant Diseases Dataset (Augmented), about 2.7 GB, about 87,000 images.
- Kaggle ID: `vipoooool/new-plant-diseases-dataset`
- `download_data.py` downloads it with `kagglehub` and copies it into:
  ```
  model/data/disease/train/<class_name>/*.jpg
  model/data/disease/val/<class_name>/*.jpg
  ```
  The dataset's `valid` folder becomes `val`.
- The dataset is public, so no Kaggle login is needed.

## 6. Training on Google Colab (recommended)

Training on a laptop CPU takes hours. A free Colab T4 GPU takes roughly 10 to 20 minutes for 3 epochs (estimate).

1. Open https://colab.research.google.com and sign in. Click **New notebook**.
2. Go to **Runtime > Change runtime type**, select **T4 GPU**, and click **Save**.
3. Run each cell below in order. Wait for one to finish before starting the next.

**Cell 1: check the GPU** (should print `True`)
```python
import torch
print(torch.cuda.is_available())
```

**Cell 2: clone the repo**
```python
!git clone https://github.com/prash405/cropsDetection.git
%cd cropsDetection/model
```

**Cell 3: download the dataset** (5 to 15 minutes, ends with `Done.`)
```python
!pip install -q kagglehub
!python download_data.py
```

**Cell 4: train** (prints one `val_acc` line per epoch)
```python
!python disease/train.py --epochs 3
```
Options: `--epochs`, `--batch` (default 32), `--lr` (default 0.001).

**Cell 5: download the trained files**
```python
from google.colab import files
files.download("disease/weights/model.pt")
files.download("disease/weights/classes.json")
```

Notes:
- Keep the Colab tab open while training. Closing it stops the run.
- If the repo is private, you need a GitHub personal access token to clone it, or make the repo public.
- Colab storage is temporary. Download the weights before the session ends.

## 7. Run the app on your computer

You do not need the dataset or any training on this machine. You only need the trained files.

### 7.0 Install the tools and clone the project

Install these first (once per computer):

| Tool | Version | Download | Check |
|---|---|---|---|
| Git | any | https://git-scm.com/downloads | `git --version` |
| Node.js | 18 or later | https://nodejs.org (LTS) | `node -v` |
| Python | 3.12 recommended | https://www.python.org/downloads | `py --version` |

When installing Python on Windows, tick **Add python.exe to PATH**.

Then clone the repo. Open a terminal in the folder where you want the project, for example `G:\`:
```
git clone https://github.com/prash405/cropsDetection.git
cd cropsDetection
```
This creates a `cropsDetection` folder with `frontend`, `backend`, `model` and `help`.
The clone does not include the dataset or the trained weights. Continue with 7.1.

### 7.1 Put the weights in place

Copy the two files from Colab into:
```
model/disease/weights/model.pt
model/disease/weights/classes.json
```
They are not stored in Git (see `.gitignore`), so every new clone needs them copied in. Options for sharing them: GitHub Releases, Google Drive, or a pen drive. The file is about 45 MB.

### 7.2 Install and start the three services

Use three terminals. Run each block from the project root (the `cropsDetection` folder).
The first run installs packages. Later runs only need the start command
(`uvicorn api:app --port 8000`, `npm start`, `npm run dev`).
Start the model service first, then the backend, then the frontend.

**Model service (Python)**
```
cd model
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn api:app --port 8000
```
If `pip install torch` fails, install Python 3.12 from python.org (tick "Add python.exe to PATH") and use `py -3.12 -m venv .venv`. PyTorch may not support the newest Python versions.

**Backend (Node 18 or later)**
```
cd backend
npm install
npm start
```

**Frontend**
```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, upload a JPEG or PNG leaf photo (up to 5 MB), and click **Analyze**.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| "Disease model not trained yet" | `model.pt` and `classes.json` are missing from `model/disease/weights/`. |
| "Model service unavailable" | The Python service is not running on port 8000. |
| `torch.cuda.is_available()` is `False` in Colab | Set Runtime type to T4 GPU and run again. |
| `python` or `pip` not recognized on Windows | Use `py` instead, or add Python to PATH. |
| Poor results on real field photos | PlantVillage photos are lab-style. Test with your own photos, or add PlantDoc data. |

## 9. What is not in Git

`.gitignore` excludes `model/data/`, `model/**/weights/`, `*.pt`, `*.pth`, `*.onnx`, `node_modules/`, `dist/`, `.env` and `.venv/`.

## 10. Next stages

- Stage 2: crop type classification. Datasets: Kaggle "Agriculture crop images", or group the PlantVillage class names by the part before `___`.
- Stage 3: pest and weed detection with YOLO. Datasets: IP102, or Roboflow Universe (export in YOLO format).
