"""Train a YOLOv8 detector for pests or weeds.

Run from the model/ folder (on Colab, with a GPU):
    python pest_detection/train.py --task pest
    python pest_detection/train.py --task weed

Result: model/pest_detection/weights/<task>.pt  (class names are stored inside the file)
"""
import argparse
import shutil
from pathlib import Path

import kagglehub
import torch
import yaml
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "weights"
DATA = ROOT.parent / "data"

DATASETS = {
    "pest": "rupankarmajumdar/crop-pests-dataset",
    "weed": "engineernuman/pakistani-cotton-weed-detection-dataset",
}


def find_split(root: Path, names):
    for n in names:
        for sub in (root / n / "images", root / n):
            if sub.is_dir() and any(p.suffix.lower() in {".jpg", ".jpeg", ".png"} for p in sub.iterdir()):
                return sub.relative_to(root).as_posix()
    return None


def build_yaml(task: str) -> Path:
    src = Path(kagglehub.dataset_download(DATASETS[task]))
    print("Downloaded to:", src)
    ymls = sorted(src.rglob("data.yaml")) or sorted(src.rglob("*.yaml"))
    if not ymls:
        raise SystemExit(f"No .yaml file found under {src}")
    cfg = yaml.safe_load(ymls[0].read_text(encoding="utf8"))
    root = ymls[0].parent

    train = find_split(root, ["train"])
    val = find_split(root, ["valid", "val"]) or find_split(root, ["test"])
    test = find_split(root, ["test"])
    if not train or not val:
        listing = [p.name for p in root.iterdir()]
        raise SystemExit(f"Could not find train/val image folders in {root}: {listing}")

    names = cfg["names"]
    new = {"path": str(root), "train": train, "val": val, "names": names}
    if test:
        new["test"] = test
    DATA.mkdir(exist_ok=True)
    out = DATA / f"{task}.yaml"
    out.write_text(yaml.safe_dump(new, allow_unicode=True), encoding="utf8")
    n = len(names)
    print(f"Dataset config: {out}  classes={n}  train={train}  val={val}")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", choices=["pest", "weed"], required=True)
    ap.add_argument("--epochs", type=int, default=30)
    ap.add_argument("--imgsz", type=int, default=640)
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--model", default="yolov8s.pt", help="yolov8n.pt (fast) / yolov8s.pt / yolov8m.pt")
    ap.add_argument("--fraction", type=float, default=1.0, help="use a fraction of train images, e.g. 0.3 for a quick test")
    args = ap.parse_args()

    data_yaml = build_yaml(args.task)
    device = 0 if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        print("WARNING: no GPU found. Training will be very slow.")

    model = YOLO(args.model)
    model.train(
        data=str(data_yaml),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        fraction=args.fraction,
        device=device,
        project=str(ROOT / "runs"),
        name=args.task,
        exist_ok=True,
        patience=10,
    )

    best = ROOT / "runs" / args.task / "weights" / "best.pt"
    OUT.mkdir(exist_ok=True)
    shutil.copy2(best, OUT / f"{args.task}.pt")

    m = YOLO(str(OUT / f"{args.task}.pt")).val(data=str(data_yaml), device=device)
    print(f"mAP50={m.box.map50:.4f}  mAP50-95={m.box.map:.4f}")
    print(f"Saved: {OUT / (args.task + '.pt')}")


if __name__ == "__main__":
    main()
