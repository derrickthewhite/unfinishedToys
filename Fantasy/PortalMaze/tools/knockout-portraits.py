"""Cut the flat white background out of talking portraits or obstacle pictures.

Portraits:  python tools/knockout-portraits.py
Obstacles:  python tools/knockout-portraits.py assets/obstacles --gaps
Items:      python tools/knockout-portraits.py assets/items --preview

--gaps also clears background showing through a frame, a tunnel, or between limbs.
--edges-only leaves every interior white alone.
A file that already has transparency is skipped, so replace it with the
new white-background PNG before cutting it out again.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SRC = Path(__file__).resolve().parents[1] / "assets" / "portraits"


def knockout(arr, fill_holes=True, gap_holes=False):
    h, w = arr.shape[:2]
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    mn = arr.min(axis=2)
    mx = arr.max(axis=2)
    chroma = mx - mn
    white = (mn >= 244) & (chroma <= 22)
    labels, n = ndimage.label(white, structure=np.ones((3, 3), dtype=int))
    border_ids = set(np.unique(np.concatenate([
        labels[0], labels[-1], labels[:, 0], labels[:, -1]
    ])).tolist())
    border_ids.discard(0)
    bg = np.isin(labels, list(border_ids))

    lum = arr.astype(np.int16).mean(axis=2)
    near_white = mn >= 230
    # Iris orange only, and only a blob the size of an eye. Skin matches the
    # color but comes in much larger pieces.
    iris_color = (r > 150) & (g > 70) & (g < 160) & (b < 70) & ((r - g) > 40) & ((r - b) > 110)
    iris_labels, iris_count = ndimage.label(iris_color, structure=np.ones((3, 3), dtype=int))
    iris = np.zeros((h, w), dtype=bool)
    for i in range(1, iris_count + 1):
        blob = iris_labels == i
        blob_area = int(blob.sum())
        if 80 <= blob_area <= 320:
            iris |= blob
    near_eye = ndimage.binary_dilation(iris, iterations=70)

    hole = np.zeros((h, w), dtype=bool)
    if fill_holes:
        for i in range(1, n + 1):
            if i in border_ids:
                continue
            mask = labels == i
            area = int(mask.sum())
            if area < 12:
                continue
            if area < 220 and near_eye[mask].any():
                continue
            ring = ndimage.binary_dilation(mask, iterations=3) & ~mask & ~near_white
            if ring.sum() < 8:
                continue
            if (lum[ring] < 90).mean() > 0.45:
                hole[mask] = True
    elif gap_holes:
        for i in range(1, n + 1):
            if i in border_ids:
                continue
            mask = labels == i
            area = int(mask.sum())
            if area < 400:
                continue
            ring = ndimage.binary_dilation(mask, iterations=3) & ~mask & ~near_white
            dark = (lum[ring] < 90).mean() if ring.sum() >= 8 else 0
            # Big open interiors (a tunnel mouth, the inside of a frame) and
            # smaller gaps framed by dark ink. Foam and water shine stay.
            if area >= 8000 or dark > 0.60:
                hole[mask] = True

    bg = bg | hole
    # Eat leftover white wedges that touch the cutout but missed the flood.
    very_white = (mn >= 236) & (chroma <= 28)
    for _ in range(8):
        grow = ndimage.binary_dilation(bg, structure=np.ones((3, 3), dtype=bool)) & ~bg & very_white
        if not grow.any():
            break
        bg = bg | grow
    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[bg] = 0

    struct = np.ones((3, 3), dtype=bool)
    touch = ndimage.binary_dilation(bg, structure=struct) & ~bg
    pale = touch & (mn >= 206) & (chroma <= 40)
    if pale.any():
        t = np.clip((mn.astype(np.float32) - 206) / 48.0, 0, 1)
        alpha[pale] = (255 * (1.0 - t[pale])).astype(np.uint8)

    solid = (alpha == 255) & (mn < 220)
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
        fringe = (alpha < 255) & (alpha > 0)
        if fringe.any():
            arr = arr.copy()
            arr[fringe] = arr[iy[fringe], ix[fringe]]

    return np.dstack([arr, alpha])


def main():
    preview = "--preview" in sys.argv
    edges_only = "--edges-only" in sys.argv
    gap_holes = "--gaps" in sys.argv
    root = Path(__file__).resolve().parents[1]
    src = SRC
    for arg in sys.argv[1:]:
        if arg.startswith("--"):
            continue
        src = Path(arg)
        if not src.is_absolute():
            src = root / arg
    out = src / "_preview" if preview else src
    if preview:
        out.mkdir(exist_ok=True)
    dark = np.array([22, 14, 12], dtype=np.float32)
    for path in sorted(src.glob("*.png")):
        source = Image.open(path)
        if source.mode == "RGBA":
            alpha = np.array(source.getchannel("A"))
            if alpha.min() < 250:
                print(f"{path.name:16} already transparent, skipped")
                continue
        rgba = knockout(
            np.array(source.convert("RGB")),
            fill_holes=not edges_only and not gap_holes,
            gap_holes=gap_holes,
        )
        Image.fromarray(rgba, "RGBA").save(out / path.name, optimize=True)
        ys, xs = np.where(rgba[:, :, 3] > 20)
        print(
            f"{path.name:16} y {ys.min()}-{ys.max()} x {xs.min()}-{xs.max()} "
            f"bottom {rgba.shape[0] - 1 - ys.max()}"
        )
        if preview:
            a = rgba[:, :, 3:4].astype(np.float32) / 255.0
            comp = (rgba[:, :, :3].astype(np.float32) * a + dark * (1 - a)).astype(np.uint8)
            Image.fromarray(comp, "RGB").resize((512, 512), Image.Resampling.LANCZOS).save(
                out / (path.stem + "-on-dark.jpg"), quality=86
            )


if __name__ == "__main__":
    main()
