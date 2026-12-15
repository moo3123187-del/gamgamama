#!/usr/bin/env python3
"""Tidelock Forge asset packer.

Reads the Tidelock Forge model kit from files.zip (OBJ + MTL), picks the
models the game uses (occlusion-culled / LOD versions where the kit provides
them), and writes one compact binary + JSON manifest for the browser:

    games/tidelock-forge/models/tidelock.bin
    games/tidelock-forge/models/tidelock.json

Each triangle stores 3 quantised vertices (int16 x,y,z over the model bounds)
and one palette byte (19 bytes per triangle). Glow parts (lamps, screens,
eyes) are flagged in the palette so the game can make them emissive. Cheap
grounding ambient occlusion is baked into the palette colours.

It also crops the machine cards used by the in-game Forge menu from the
kit's gallery sheets into games/tidelock-forge/img/.

Run from the repo root:  python3 tools/tidelock-pack.py
"""
import io
import json
import os
import struct
import tempfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIP_PATH = os.path.join(ROOT, "files.zip")
OUT_DIR = os.path.join(ROOT, "games", "tidelock-forge", "models")
IMG_DIR = os.path.join(ROOT, "games", "tidelock-forge", "img")

# model id -> quality ("full" = occlusion-culled kit model, "lod1"/"lod2" = lighter variants)
SELECT = {
    # characters
    "ines": "full", "sextant": "full", "orlov": "full", "dov": "full", "keeper": "full",
    # creatures
    "skitter": "lod1", "plodder": "lod1", "needlebeak": "full", "gulp_eel": "full",
    "tideray": "lod1", "lumen_hunter": "lod1", "brinejaw": "lod1", "warden": "lod1",
    "ridge_stalker": "full",
    "glowmoth": "full", "bloom_drifter": "lod1", "conduit_eel": "lod1",
    # forge machines
    "drill_t1": "full", "drill_t2": "lod1", "floodlight": "full",
    "arc_smelter_t2": "lod1", "arc_smelter_t3": "lod1", "bioreactor_t1": "lod1",
    "tidal_t3": "full", "ember_t4": "lod1", "grid_battery_t3": "full", "solar_t1": "full",
    # hand tools
    "cutter": "full", "stun_prod": "full",
    # camp and world props
    "foundation_t0": "full", "corridor_t0": "full", "hab_room_t0": "full",
    "airlock_t0": "full", "outpost_pod_t0": "full", "locker_t0": "full", "bed_t0": "full",
    "chest_t1": "full", "tank_small_t1": "full", "tank_large_t2": "lod1",
    "fabricator_t0": "full", "furnace_t1": "full", "silo_t2": "lod1", "pipe_t1": "full",
    "power_pole_t1": "full", "wind_t1": "full", "refinery_t2": "lod1",
    "observatory_t1": "full", "mule_t2": "full", "dart_t1": "full", "kite_t2": "full",
    "needle_t2": "full", "plunge_t3": "full", "ropeway_t2": "full", "water_filter_t1": "full",
}

# Models whose bright colours are all light (the glowing pillar and lamp lenses).
GLOW_WHITE = {"keeper", "floodlight"}

# Gallery crop map: id -> (gallery file, cols, cell w, cell h, title height, index)
GALLERY_CELLS = {
    "drill_t1": ("gallery_01_extraction.png", 3, 600, 500, 70, 0),
    "drill_t2": ("gallery_01_extraction.png", 3, 600, 500, 70, 1),
    "arc_smelter_t2": ("gallery_02_advanced.png", 3, 600, 520, 70, 0),
    "arc_smelter_t3": ("gallery_02_advanced.png", 3, 600, 520, 70, 1),
    "solar_t1": ("gallery_03_power.png", 3, 600, 520, 70, 1),
    "bioreactor_t1": ("gallery_03_power.png", 3, 600, 520, 70, 3),
    "tidal_t3": ("gallery_03_power.png", 3, 600, 520, 70, 5),
    "ember_t4": ("gallery_03_power.png", 3, 600, 520, 70, 6),
    "grid_battery_t3": ("gallery_03_power.png", 3, 600, 520, 70, 8),
    "floodlight": ("gallery_08_tools.png", 3, 520, 440, 70, 10),
    "ines": ("gallery_09_characters.png", 3, 520, 600, 70, 0),
    "sextant": ("gallery_09_characters.png", 3, 520, 600, 70, 3),
    "keeper": ("gallery_09_characters.png", 3, 520, 600, 70, 4),
    "warden": ("gallery_07_creatures.png", 3, 600, 480, 70, 12),
    "skitter": ("gallery_07_creatures.png", 3, 600, 480, 70, 1),
    "brinejaw": ("gallery_07_creatures.png", 3, 600, 480, 70, 11),
}
CARD_IDS = {"drill_t1", "drill_t2", "arc_smelter_t2", "arc_smelter_t3", "solar_t1",
            "bioreactor_t1", "tidal_t3", "ember_t4", "grid_battery_t3", "floodlight"}


def glow_amount(r, g, b, model):
    mx = max(r, g, b)
    mn = min(r, g, b)
    if model in GLOW_WHITE and mn > 0.62 and mx > 0.8:
        return 1.0
    if r > 0.95 and g > 0.35 and b < 0.32 and g < 0.8:          # amber / fire lamps
        return 1.0
    if r > 0.9 and g < 0.5 and b < 0.5:                         # red eyes, warnings
        return 1.0
    if r < 0.45 and g > 0.55 and b > 0.88:                      # cyan screens and strips
        return 1.0 if g > 0.75 else 0.82
    if r < 0.45 and g > 0.78 and 0.35 < b < 0.72:               # green reactor glow
        return 0.9
    if b > 0.9 and 0.45 < r < 0.8 and g < 0.5:                  # violet lure
        return 0.9
    if mn > 0.86:                                               # white lamps
        return 0.7
    return 0.0


def read_mtl(text):
    cols = {}
    cur = None
    for line in text.splitlines():
        if line.startswith("newmtl"):
            cur = line.split()[1]
        elif line.startswith("Kd") and cur:
            p = line.split()
            cols[cur] = (float(p[1]), float(p[2]), float(p[3]))
    return cols


def parse_obj(text):
    verts = []
    tris = []
    cur = None
    for line in text.splitlines():
        if line.startswith("v "):
            p = line.split()
            verts.append((float(p[1]), float(p[2]), float(p[3])))
        elif line.startswith("usemtl"):
            cur = line.split()[1]
        elif line.startswith("f "):
            idx = [int(t.split("/")[0]) - 1 for t in line.split()[1:]]
            for k in range(1, len(idx) - 1):
                tris.append((idx[0], idx[k], idx[k + 1], cur))
    return verts, tris


def pack_one(name, obj_text, mtl):
    verts, tris = parse_obj(obj_text)
    xs = [v[0] for v in verts]; ys = [v[1] for v in verts]; zs = [v[2] for v in verts]
    mn = (min(xs), min(ys), min(zs)); mx = (max(xs), max(ys), max(zs))
    rng = [max(1e-6, mx[i] - mn[i]) for i in range(3)]
    pal = []
    pal_map = {}
    out = bytearray()
    for (a, b, c, mname) in tris:
        A, B, C = verts[a], verts[b], verts[c]
        col = mtl.get(mname, (0.6, 0.6, 0.6))
        ux, uy, uz = B[0] - A[0], B[1] - A[1], B[2] - A[2]
        vx, vy, vz = C[0] - A[0], C[1] - A[1], C[2] - A[2]
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        ln = (nx * nx + ny * ny + nz * nz) ** 0.5 or 1.0
        ny /= ln
        cy = (A[1] + B[1] + C[1]) / 3.0
        hfrac = (cy - mn[1]) / rng[1]
        ao = 0.80 + 0.20 * min(1.0, max(0.0, hfrac / 0.16))
        if ny < 0:
            ao *= 0.84 + 0.16 * (1.0 + ny)              # undersides darker
        ao *= 1.0 + 0.06 * max(0.0, ny)                 # top faces catch a little sky
        r, g, bcol = col
        glow = glow_amount(r, g, bcol, name)
        q = (int(round(min(1.0, r * ao) * 255)), int(round(min(1.0, g * ao) * 255)),
             int(round(min(1.0, bcol * ao) * 255)), int(round(glow * 255)))
        if q not in pal_map:
            if len(pal) >= 256:
                best = 0; bd = 1e9
                for i, p in enumerate(pal):
                    d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
                    if d < bd: bd = d; best = i
                pal_map[q] = best
            else:
                pal_map[q] = len(pal)
                pal.append(list(q))
        pi = pal_map[q]
        for P in (A, B, C):
            qx = int(round((P[0] - mn[0]) / rng[0] * 65534 - 32767))
            qy = int(round((P[1] - mn[1]) / rng[1] * 65534 - 32767))
            qz = int(round((P[2] - mn[2]) / rng[2] * 65534 - 32767))
            out += struct.pack("<hhh", qx, qy, qz)
        out.append(pi)
    return bytes(out), {
        "tris": len(tris),
        "min": [round(v, 3) for v in mn],
        "max": [round(v, 3) for v in mx],
        "pal": pal,
    }


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(IMG_DIR, exist_ok=True)
    zf = zipfile.ZipFile(ZIP_PATH)
    tmp = tempfile.mkdtemp(prefix="tidelock-")
    for n in ("tidelock_models_optimized_obj.zip", "tidelock_models_lod_obj.zip",
              "tidelock_models_obj.zip"):
        zipfile.ZipFile(io.BytesIO(zf.read(n))).extractall(tmp)
    members = set()
    for dp, _, fns in os.walk(tmp):
        for fn in fns:
            members.add(os.path.relpath(os.path.join(dp, fn), tmp).replace("\\", "/"))

    blob = bytearray()
    manifest = {"version": 1, "stride": 19, "models": {}}
    total_tris = 0
    missing = []
    for name, quality in SELECT.items():
        cand = []
        if quality == "lod1":
            cand += [f"lod1/{name}.obj", f"obj_lod1/{name}.obj"]
        elif quality == "lod2":
            cand += [f"lod2/{name}.obj", f"obj_lod2/{name}.obj"]
        cand += [f"full/{name}.obj", f"obj/{name}.obj"]
        member = next((c for c in cand if c in members), None)
        if not member:
            missing.append(name)
            continue
        obj_text = open(os.path.join(tmp, member), encoding="utf-8").read()
        mtl_member = member[:-4] + ".mtl"
        mtl = {}
        if mtl_member in members:
            mtl = read_mtl(open(os.path.join(tmp, mtl_member), encoding="utf-8").read())
        data, info = pack_one(name, obj_text, mtl)
        info["off"] = len(blob)
        info["src"] = member
        blob += data
        manifest["models"][name] = info
        total_tris += info["tris"]
    manifest["totalTris"] = total_tris
    manifest["bytes"] = len(blob)
    manifest["missing"] = missing
    with open(os.path.join(OUT_DIR, "tidelock.bin"), "wb") as f:
        f.write(blob)
    with open(os.path.join(OUT_DIR, "tidelock.json"), "w") as f:
        json.dump(manifest, f, separators=(",", ":"))
    print(f"packed {len(manifest['models'])} models, {total_tris} triangles, "
          f"{len(blob) / 1024:.0f} KB; missing: {missing}")

    # ---- crop machine cards and a few portraits from the gallery sheets ----
    try:
        from PIL import Image
        cache = {}
        for mid, (gfile, cols, cw, ch, top, idx) in GALLERY_CELLS.items():
            if gfile not in cache:
                cache[gfile] = Image.open(io.BytesIO(zf.read(gfile))).convert("RGB")
            im = cache[gfile]
            x = (idx % cols) * cw
            y = top + (idx // cols) * (ch + 54)
            cell = im.crop((x, y, x + cw, y + ch)).resize((420, int(420 * ch / cw)), Image.LANCZOS)
            out = os.path.join(IMG_DIR, f"{'card' if mid in CARD_IDS else 'art'}-{mid}.jpg")
            cell.save(out, "JPEG", quality=84, optimize=True)
        print("cropped", len(GALLERY_CELLS), "gallery images ->", IMG_DIR)
    except Exception as e:  # PIL missing: cards are optional
        print("gallery crop skipped:", e)


if __name__ == "__main__":
    main()
