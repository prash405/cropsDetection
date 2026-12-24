"""Download the PlantVillage dataset with kagglehub and copy it to model/data/disease.

Run from the model/ folder:  python download_data.py
"""
import shutil
from pathlib import Path

import kagglehub

DEST = Path(__file__).resolve().parent / "data" / "disease"


def find_dir(root: Path, name: str) -> Path:
    for p in root.rglob(name):
        if p.is_dir() and any(c.is_dir() for c in p.iterdir()):
            return p
    raise SystemExit(f"Could not find a '{name}' folder under {root}")


path = Path(kagglehub.dataset_download("vipoooool/new-plant-diseases-dataset"))
print("Downloaded to:", path)

for src_name, dest_name in [("train", "train"), ("valid", "val")]:
    src = find_dir(path, src_name)
    dest = DEST / dest_name
    if dest.exists():
        shutil.rmtree(dest)
    print(f"Copying {src} -> {dest}")
    shutil.copytree(src, dest)

print("Done.")
