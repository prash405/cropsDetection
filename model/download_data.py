"""Download datasets with kagglehub and build model/data/disease/{train,val}.

Sources (all merged into one class list):
  1. PlantVillage (vipoooool/new-plant-diseases-dataset)       38 classes, lab photos
  2. Indian crops (kamal01/top-agriculture-crop-disease)       rice, wheat, sugarcane
     (its corn and potato folders are skipped: they are copies of PlantVillage)
  3. PlantDoc (nirmalsankalana/plantdoc-dataset)               real field photos,
     mapped onto the PlantVillage class names

Run from the model/ folder:  python download_data.py
"""
import random
import re
import shutil
from pathlib import Path

import kagglehub

DEST = Path(__file__).resolve().parent / "data" / "disease"
IMG = {".jpg", ".jpeg", ".png"}
random.seed(42)

# PlantDoc folder name -> PlantVillage class name
PLANTDOC_MAP = {
    "Apple_Scab_Leaf": "Apple___Apple_scab",
    "Apple_leaf": "Apple___healthy",
    "Apple_rust_leaf": "Apple___Cedar_apple_rust",
    "Bell_pepper_leaf": "Pepper,_bell___healthy",
    "Bell_pepper_leaf_spot": "Pepper,_bell___Bacterial_spot",
    "Blueberry_leaf": "Blueberry___healthy",
    "Cherry_leaf": "Cherry_(including_sour)___healthy",
    "Corn_Gray_leaf_spot": "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_leaf_blight": "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_rust_leaf": "Corn_(maize)___Common_rust_",
    "Peach_leaf": "Peach___healthy",
    "Potato_leaf_early_blight": "Potato___Early_blight",
    "Potato_leaf_late_blight": "Potato___Late_blight",
    "Raspberry_leaf": "Raspberry___healthy",
    "Soyabean_leaf": "Soybean___healthy",
    "Squash_Powdery_mildew_leaf": "Squash___Powdery_mildew",
    "Strawberry_leaf": "Strawberry___healthy",
    "Tomato_Early_blight_leaf": "Tomato___Early_blight",
    "Tomato_Septoria_leaf_spot": "Tomato___Septoria_leaf_spot",
    "Tomato_leaf": "Tomato___healthy",
    "Tomato_leaf_bacterial_spot": "Tomato___Bacterial_spot",
    "Tomato_leaf_late_blight": "Tomato___Late_blight",
    "Tomato_leaf_mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "Tomato_leaf_yellow_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato_mold_leaf": "Tomato___Leaf_Mold",
    "Tomato_two_spotted_spider_mites_leaf": "Tomato___Spider_mites Two-spotted_spider_mite",
    "grape_leaf_black_rot": "Grape___Black_rot",
    "grape_leaf": "Grape___healthy",
}


def images(folder: Path):
    return [p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMG]


def copy_files(files, dest_dir: Path, prefix: str):
    dest_dir.mkdir(parents=True, exist_ok=True)
    for f in files:
        shutil.copy2(f, dest_dir / f"{prefix}{f.name}")


def find_dir(root: Path, name: str) -> Path:
    for p in root.rglob(name):
        if p.is_dir() and any(c.is_dir() for c in p.iterdir()):
            return p
    raise SystemExit(f"Could not find a '{name}' folder under {root}")


def normalize(name: str) -> str:
    """'Sugarcane__Red_Rot' / 'Sugarcane__Bacterial Blight' -> 'Sugarcane___Red_Rot' style."""
    name = name.strip().replace(" ", "_")
    return re.sub(r"(?<!_)__(?!_)", "___", name)


# 1. PlantVillage
print("\n[1/3] PlantVillage")
pv = Path(kagglehub.dataset_download("vipoooool/new-plant-diseases-dataset"))
for src_name, dest_name in [("train", "train"), ("valid", "val")]:
    src = find_dir(pv, src_name)
    dest = DEST / dest_name
    if dest.exists():
        shutil.rmtree(dest)
    print(f"  copying {src} -> {dest}")
    shutil.copytree(src, dest)

# 2. Indian crops (rice, wheat, sugarcane)
print("\n[2/3] Indian crops (rice, wheat, sugarcane)")
kd = Path(kagglehub.dataset_download("kamal01/top-agriculture-crop-disease"))
root = find_dir(kd, "Crop Diseases")
for cls_dir in sorted(p for p in root.iterdir() if p.is_dir()):
    if cls_dir.name.lower().startswith(("corn", "potato")):
        continue
    cls = normalize(cls_dir.name)
    files = images(cls_dir)
    random.shuffle(files)
    cut = int(len(files) * 0.8)
    copy_files(files[:cut], DEST / "train" / cls, "in_")
    copy_files(files[cut:], DEST / "val" / cls, "in_")
    print(f"  {cls}: {cut} train, {len(files) - cut} val")

# 3. PlantDoc (real field photos), mapped to PlantVillage names
print("\n[3/3] PlantDoc")
pd_root = Path(kagglehub.dataset_download("nirmalsankalana/plantdoc-dataset"))
for split_src, split_dest in [("train", "train"), ("test", "val")]:
    try:
        src = find_dir(pd_root, split_src)
    except SystemExit:
        print(f"  no '{split_src}' folder found, skipping")
        continue
    added = skipped = 0
    for cls_dir in sorted(p for p in src.iterdir() if p.is_dir()):
        target = PLANTDOC_MAP.get(cls_dir.name)
        if target is None:
            skipped += 1
            print(f"  skipped unmapped PlantDoc class: {cls_dir.name}")
            continue
        files = images(cls_dir)
        copy_files(files, DEST / split_dest / target, "pd_")
        added += len(files)
    print(f"  {split_src} -> {split_dest}: {added} images added, {skipped} classes skipped")

n_train = len([p for p in (DEST / "train").iterdir() if p.is_dir()])
n_val = len([p for p in (DEST / "val").iterdir() if p.is_dir()])
print(f"\nDone. train classes: {n_train}, val classes: {n_val}")
