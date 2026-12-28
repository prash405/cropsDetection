# Crop Detection AI: Setup and Training Guide

This guide explains what the project contains, how to train the model on Google Colab, and how to run everything on a new computer.

## 1. What the project does

Users upload a photo of a crop leaf in the web app. The app returns the top 3 predicted diseases with confidence scores.

The project is built in three stages:

| Stage | Task | Status |
|---|---|---|
| 1 | Leaf disease detection (about 48 classes: PlantVillage, rice, wheat, sugarcane, PlantDoc) | Built and retrained on the merged data (48 classes). The first model (38 classes, PlantVillage only) reached val_acc 0.98. |
| 2 | Crop type classification | Built. It needs no extra training: it adds up the disease-class probabilities for each crop. |
| 3 | Pest and weed detection (YOLOv8) | Built and trained on Colab. Pest: mAP50 0.78 on the test split. Weed: trained, mAP50 not recorded (section 11). |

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

## 10. Crop type (stage 2)

`POST /predict/crop` (backend: `/api/crop`). The disease model has class names like `Tomato___Late_blight`. The part before `___` is the crop. The service adds up the probabilities of all classes of each crop and returns the top 3 crops. No extra training or dataset is needed.
Limit: it only knows the crops the disease model knows (PlantVillage crops, rice, wheat, sugarcane).

## 11. Pest and weed detection (stage 3)

Two separate YOLOv8 detectors. They draw boxes around pests or weeds in a field photo.

| Task | Kaggle dataset | Size | Licence |
|---|---|---|---|
| pest | `rupankarmajumdar/crop-pests-dataset` (AgroPest-12, 12 classes, YOLO labels) | 563 MB | MIT |
| weed | `engineernuman/pakistani-cotton-weed-detection-dataset` (about 9,900 images, 22 classes, YOLO labels) | 1.7 GB | CC BY 4.0 |

The weed dataset covers weeds in Pakistani cotton fields. Weeds in other regions can differ.

Train on Colab (T4 GPU). Run each cell in order:
```python
%cd /content
!rm -rf cropsDetection
!git clone https://github.com/prash405/cropsDetection.git
%cd cropsDetection/model
```
```python
!pip install -q ultralytics kagglehub
!python pest_detection/train.py --task pest
```
```python
!python pest_detection/train.py --task weed
```
```python
from google.colab import files
files.download("pest_detection/weights/pest.pt")
files.download("pest_detection/weights/weed.pt")
```
Each run prints `mAP50` at the end. Options: `--epochs` (default 30), `--model yolov8n.pt` (faster) or `yolov8m.pt` (more accurate), `--batch`, `--imgsz`, and `--fraction 0.3` to test the whole pipeline on 30 percent of the images first.

On your computer put the files here and restart the model service:
```
model\pest_detection\weights\pest.pt
model\pest_detection\weights\weed.pt
```
Until they exist, the Pest / Weed tab shows "model not trained yet". The class names are stored inside the `.pt` files.

Endpoints: `POST /predict/pest` and `/predict/weed` on the model service, `/api/pest` and `/api/weed` on the backend. Each returns `detections` (label, confidence, box as fractions of the image width and height) and `count`.

### 11.1 Results and limits

- Pest model: mAP50 0.78, mAP50-95 0.46, precision 0.80, recall 0.73. Measured on the 546-image test split of AgroPest-12, on CPU, with the trained `pest.pt`.
- On 24 hand-picked photos (`test_images/pest`, 2 per class) the top detection had the correct class in 17 of 24. Beetles, weevils, bees, wasps and earwigs are often confused with each other.
- Weed model: 22 classes (for example bindweed, carpetweed, Cynodon dactylon). Its mAP50 was printed at the end of the Colab run and has not been written down. It has not been tested here on real weed photos.
- Neither dataset is specific to India. AgroPest-12 holds general insects (ants, bees, earthworms and so on), not the usual pests of one crop. The weed set comes from Pakistani cotton fields.
- Better-fitting datasets to consider later: `leonidkulyk/ip102-yolov5` (102 pest classes with boxes) and `rajni88/indianpotatoweed-dataset` (about 272 potato-field photos from Punjab, needs conversion to YOLO format).

## 12. Test results of the disease and crop models

- 38 sample photos in `test_images/samples` (one per class, from the PlantVillage validation part): the disease model got 37 of 38 right. The miss is `Strawberry___healthy`, predicted as `Apple___healthy`.
- Crop Type on the same photos: 37 of 38 right (same miss).
- Two real field photos of potato late blight (Wikimedia): both predicted as `Potato___Late_blight`, with low confidence (31 and 39 percent). The first 38-class model got both wrong.
- Rice, wheat and sugarcane have not been tested in the app. Sugarcane has only 80 training photos per class and is the weakest.

## 12.1 Online model (AgroScan Pro, Gemini)

The "Model" dropdown above the upload box switches between `AgroScan` (our own models, offline) and `AgroScan Pro` (Google Gemini, online). Pro works for all four tasks: disease, crop type, pest and weed. The key goes in `backend/.env` as `GEMINI_API_KEY=...`. That file is not in Git, so everyone who clones the repo must make their own:
1. Get a free key at https://aistudio.google.com/apikey (needs a Google account).
2. In the `backend` folder copy `.env.example` to `.env` (`copy .env.example .env`).
3. Open `.env` and paste the key after `GEMINI_API_KEY=`. No quotes and no spaces.
4. Restart the backend (`npm start`). The Model dropdown then lets you pick AgroScan Pro. Without a key it shows "API key not set" and the offline AgroScan model keeps working.

Never commit your key. The repo is public, and a key pushed to it can be found and used by others within minutes.
- The photo is sent to Google when Pro is selected. The local model keeps it on your computer.
- Pest and weed boxes from Pro come from the language model's own box output. The confidence value is what the model says about itself, not a measured probability.
- Pro names pests and weeds freely in English, so names outside the 12 trained pest classes are not translated into Marathi or Hindi.
- Free API keys have rate limits. When the limit is reached the app shows "limit reached, try later".
- Checked here: Pro returned results for disease, crop and pest on sample photos. The weed task returned a valid empty answer on a potato leaf photo that has no weeds. It has not been tested on a real weed photo.

## 13. Weather tab and languages

**Languages.** The language switch (EN, मराठी, हिंदी) in the top right changes all UI text and the names of crops, diseases and pests in the results. The choice is saved in the browser. The text is in `frontend/src/i18n/translations.js`. To add or fix a word, edit that file. Names that are not listed there (for example most weed names) stay in English. The Marathi and Hindi wording was written by an AI assistant and has not been reviewed by a farmer or an agronomist, so have a native speaker check it.

**Colour themes.** The row of colour dots at the top right switches the whole look: Neon Green, Ocean Blue, Royal Purple, Sunset Orange, Rose Pink, Golden Field and Deep Teal. The choice is saved in the browser. To add a theme, add an entry in `frontend/src/theme/themes.js` and a matching `[data-theme="id"]` block in `frontend/src/index.css`. Every theme is dark. There is no light theme yet.

**Weather tab.** It shows the current weather, a 7-day forecast and a few farm tips for a chosen place.
- "Use my location" asks the browser for permission. If it is refused, search for a village or city by name.
- The place name comes from BigDataCloud (reverse lookup) and Open-Meteo (search). Weather comes from Open-Meteo. None of them needs an API key. The browser calls them directly, so an internet connection is required. The chosen location is stored only in the browser (`localStorage`).
- Marathi place names come from the Hindi lookup, because the lookup has no Marathi data. The spelling of some names can differ from Marathi usage, for example Nashik appears as नासिक.
- Farm tips are simple rules in `frontend/src/weather/api.js` (`buildAdvice`):
  - Spray: avoid if today's wind is above 15 km/h, the rain chance is 50 percent or more, or rain is 2 mm or more.
  - Irrigation: skip if the next 3 days bring 10 mm of rain or more. Likely needed if the rain is less than half of the 3-day evapotranspiration.
  - Fungal disease risk: counts the hours in the next 72 h with humidity of 85 percent or more and 10 to 30 degrees C. 24 hours or more is high, 10 or more is medium.
  - Heat warning at 38 degrees C or more, cold warning at 8 degrees C or lower.
  These thresholds are rough guides, not tested against field data. Adjust them with local advice.
- After a disease result that is not "healthy", the Disease tab shows a short note with the 3-day rain chance and the fungal risk, once a location is set.

## 14. Sharing the trained models

`model/disease/weights/model.pt` and `classes.json` were added to Git with `git add -f`, so a clone already has them. `pest.pt` and `weed.pt` (about 21 MB each) are ignored by `.gitignore` unless they are added the same way:
```
git add -f model/pest_detection/weights/pest.pt model/pest_detection/weights/weed.pt
```
Without them, a fresh clone shows "model not trained yet" in the Pest / Weed tab. Other ways to share them: GitHub Releases, Google Drive, or a pen drive.
`model/disease/weights_backup_38classes/model.pt` is the old 38-class model. The app does not need it.
