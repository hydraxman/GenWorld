"""Rebuild the rover exhibits' analog-material maps from the fleet's tracked NASA GLBs.

Requires Pillow; run manually, not during a site build. GLB buffer views are used
as named by the export (some images named .jpg are actually PNG or WebP).
"""
from io import BytesIO
import json
from pathlib import Path
import struct

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "materials"
OUT.mkdir(exist_ok=True)


def image(glb, name, mime):
    blob = (ROOT / "models" / glb).read_bytes()
    length, = struct.unpack_from("<I", blob, 12)
    doc = json.loads(blob[20:20 + length])
    entry = next(item for item in doc["images"] if item.get("name") == name and item["mimeType"] == mime)
    view = doc["bufferViews"][entry["bufferView"]]
    start = 28 + length + view.get("byteOffset", 0)
    return blob[start:start + view["byteLength"]]


# Unmarked cell strings only, in top-left-origin source pixels. Preserve the
# alignment of the base and tangent-space normal. The MER dust colour is not
# a measurement of the Zhurong array: remap luminance to its blue-violet finish.
crop = (45, 12, 291, 174)
for name, dest in [("tex_panels.jpg", "mer-cells.png"), ("tex_panels_n.jpg", "mer-cells-normal.png")]:
    tile = Image.open(BytesIO(image("mer_spirit_opportunity.glb", name, "image/png"))).convert("RGB").crop(crop)
    if name == "tex_panels.jpg":
        tile = ImageOps.colorize(ImageOps.grayscale(tile), "#11121c", "#aba6a0", "#322e38",
                                 blackpoint=28, whitepoint=148, midpoint=65)
    tile.save(OUT / dest, optimize=True)

# Byte-for-byte JPEG fallback of the same foil normal as Perseverance's WebP.
(OUT / "blanket-normal.jpg").write_bytes(image("perseverance.glb", "foil_n.jpg", "image/jpeg"))

# Only the unmarked circular centre of the hub atlas is used on the teaching
# kit's driven wheel collars; the tyre, shaft and wheel web are original geometry.
for name, dest in [("mars_2020_hub", "school-hub"), ("mars_2020_hub_n", "school-hub-normal")]:
    patch = Image.open(BytesIO(image("perseverance.glb", name, "image/jpeg"))).convert("RGB")
    patch.crop((55, 55, 201, 201)).save(OUT / (dest + ".png"), optimize=True)
