"""Build the hero "patch field": DINOv2 patch features of the portrait, projected to 3D.

Usage:
    uv run --python .venv tools/build_patch_field.py SOURCE_PHOTO

Writes:
    assets/img/portrait.jpg           square portrait, 1024 px
    assets/data/patch-field.json      {grid, model, projection, points: [[x, y, z], ...]}

points are row-major (row 0 is the top of the picture), one per grid cell,
centred on the origin and scaled so the cloud fits in a unit sphere.
"""

import json
import sys
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from transformers import AutoModel

GRID = 24            # patches per side shown on the page
PATCH = 14           # DINOv2 patch size
OVERSAMPLE = 2       # run the model at 2x the grid and average-pool: smoother features
MODEL = "facebook/dinov2-small"
ROOT = Path(__file__).resolve().parent.parent
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def square_crop(img: Image.Image) -> Image.Image:
    img = ImageOps.exif_transpose(img).convert("RGB")
    side = min(img.size)
    left = (img.width - side) // 2
    top = (img.height - side) // 2
    return img.crop((left, top, left + side, top + side))


def patch_features(img: Image.Image) -> np.ndarray:
    n = GRID * OVERSAMPLE
    x = np.asarray(img.resize((n * PATCH, n * PATCH), Image.BICUBIC), dtype=np.float32) / 255.0
    x = torch.from_numpy(((x - MEAN) / STD).transpose(2, 0, 1)).unsqueeze(0)
    model = AutoModel.from_pretrained(MODEL).eval()
    with torch.no_grad():
        tokens = model(pixel_values=x).last_hidden_state[0, 1:]  # drop CLS -> (n*n, dim)
    fmap = tokens.reshape(n, n, -1).permute(2, 0, 1).unsqueeze(0)  # (1, dim, n, n)
    pooled = torch.nn.functional.avg_pool2d(fmap, OVERSAMPLE)[0]   # (dim, GRID, GRID)
    feats = pooled.permute(1, 2, 0).reshape(GRID * GRID, -1).numpy()
    return feats / np.linalg.norm(feats, axis=1, keepdims=True)


def project_3d(feats: np.ndarray) -> np.ndarray:
    reduced = PCA(n_components=50, random_state=0).fit_transform(feats)
    pts = TSNE(n_components=3, perplexity=30, init="pca", random_state=0).fit_transform(reduced)
    pts -= pts.mean(axis=0)
    # align axes by spread: widest spread on x/y (facing the camera), thinnest on z (depth)
    pts = PCA(n_components=3).fit_transform(pts)
    pts /= np.percentile(np.linalg.norm(pts, axis=1), 98)
    return pts


def main() -> None:
    src = Path(sys.argv[1])
    img = square_crop(Image.open(src))

    out_img = ROOT / "assets" / "img" / "portrait.jpg"
    img.resize((1024, 1024), Image.LANCZOS).save(out_img, quality=86, optimize=True, progressive=True)

    pts = project_3d(patch_features(img))
    out_json = ROOT / "assets" / "data" / "patch-field.json"
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps({
        "grid": GRID,
        "model": "DINOv2 ViT-S/14",
        "projection": "t-SNE",
        "points": [[round(float(v), 3) for v in p] for p in pts],
    }, separators=(",", ":")))
    print(f"wrote {out_img.relative_to(ROOT)} and {out_json.relative_to(ROOT)} ({len(pts)} patches)")


if __name__ == "__main__":
    main()
