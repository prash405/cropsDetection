# Crop Detection AI: Setup and Training Guide

This guide explains what the project contains, how to train the model on Google Colab, and how to run everything on a new computer.

## 1. What the project does

Users upload a photo of a crop leaf in the web app. The app returns the top 3 predicted diseases with confidence scores.

The project is built in three stages:

| Stage | Task | Status |
|---|---|---|
| 1 | Leaf disease detection (about 48 classes: PlantVillage, rice, wheat, sugarcane, PlantDoc) | Built. The first model (38 classes, PlantVillage only) reached val_acc 0.98. Retraining on the merged data is pending. |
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
- Input: 224 x 224 images. Augmentation: random resized crop (50 to 100 percent), horizontal and vertical flip, 30 degree rotation, and color jitter (brightness, contrast, saturation, hue).
- The epoch with the best validation accuracy is saved.

The code is in `model/disease/train.py`.

## 5. Datasets

`model/download_data.py` downloads three public Kaggle datasets with `kagglehub` (no Kaggle login needed, about 8 GB in total) and merges them into one class list:

| # | Kaggle ID | Content | Size | Licence |
|---|---|---|---|---|
| 1 | `vipoooool/new-plant-diseases-dataset` | PlantVillage: 38 classes, lab photos, about 87,000 images | 2.7 GB | Original Authors |
| 2 | `kamal01/top-agriculture-crop-disease` | Rice (4 classes), wheat (3), sugarcane (3). Its corn and potato folders are skipped because they are copies of PlantVillage. | 4.6 GB | CC0 |
| 3 | `nirmalsankalana/plantdoc-dataset` | PlantDoc: real field photos. 26 folders are mapped onto the PlantVillage class names. Its `train` part goes to train, its `test` part goes to val. | 939 MB | CC0 |

Result: about 48 classes (38 PlantVillage plus 10 rice, wheat and sugarcane classes). The merged data is written to:
```
model/data/disease/train/<class_name>/*.jpg
model/data/disease/val/<class_name>/*.jpg
```
- Dataset 1: its `valid` folder becomes `val`.
- Dataset 2: each class is split 80% train and 20% val. Names like `Sugarcane__Red_Rot` are renamed to `Sugarcane___Red_Rot`.
- Dataset 3: the mapping from PlantDoc folder names to PlantVillage names is in the `PLANTDOC_MAP` dictionary in `download_data.py`. Unmapped folders are skipped and printed.

Considered and not used:
- `janmejaybhoi/cotton-disease-dataset`: only "diseased" and "fresh" classes, with leaves and whole plants mixed. Cannot identify specific diseases.
- `jawadali1045/20k-multi-class-crop-disease-images`: 2.5 GB, CC0, covers wheat, maize, cotton, sugarcane and rice. Not added yet. Some classes are pests, not diseases.
- `dhamur/cotton-plant-disease`: 5 cotton diseases, 4.3 GB. A candidate for adding cotton later.

Limits:
- PlantVillage photos are lab-style (one leaf, plain background). Accuracy on field photos is lower. PlantDoc is added to reduce this.
- The PlantDoc `train` folder names were assumed to match its `test` folder names. If the script prints "skipped unmapped", update `PLANTDOC_MAP`.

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

**Cell 3: download the datasets** (about 8 GB, may take 15 minutes or more. It ends with `Done. train classes: ..., val classes: ...`. Check that both numbers are equal.)
```python
!pip install -q kagglehub
!python download_data.py
```

**Cell 4: train** (prints one `val_acc` line per epoch)
```python
!python disease/train.py --epochs 5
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
