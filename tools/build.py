"""Checks the content, turns the finished pictures into small web photos and writes days.js.
Usage: python tools/build.py [folder with the renders]. Photo names say nothing about their order."""
import datetime, hashlib, io, json, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, str(Path(__file__).parent))
from content import DAYS, LAMPS, LAUNCH, TABLES
from stamp import stamp

HOME = Path(__file__).parent.parent
RENDERS = Path(sys.argv[1] if len(sys.argv) > 1 else "D:/Code/play-tests/studio/out")
KEPT = [RENDERS / f for f in ("final", "hard", "weekend", "friday", "lamp", "new", "newlamp")]
PHOTOS, SMALL = HOME / "photos", HOME / "photos" / "small"
SMALL.mkdir(parents=True, exist_ok=True)
used, pool = set(), ThreadPoolExecutor(4)

def find(name):
    found = [d / name for d in KEPT if (d / name).exists()]
    assert len(found) == 1, f"{name}: found {len(found)} times"
    return found[0]

def webp(image, quality):
    b = io.BytesIO(); image.save(b, "WEBP", quality=quality, method=6); return b.getvalue()

def photo(image, small=False):
    data = webp(image, 84); name = hashlib.sha1(b"table" + data).hexdigest()[:12]; used.add(name)
    (PHOTOS / f"{name}.webp").write_bytes(data)
    if small: (SMALL / f"{name}.webp").write_bytes(webp(image.resize((240, 180), Image.LANCZOS), 74))
    return name

def table(key):
    t = TABLES[key]; n = len(t["start"]); allowed = {"name", "start", "note", "hint", "clues", "rule", "film", "marks", "keep"}
    assert set(t) <= allowed, (key, set(t) - allowed)
    assert sorted(t["start"]) == list(range(n)) and 4 <= n <= 6, key
    assert all(v != i for i, v in enumerate(t["start"])), f"{key}: a photo starts in its right place"
    assert len(t["clues"]) == 2 and len(t["film"]) == n and t["rule"], key
    assert max(map(len, t["film"])) <= 64, f"{key}: caption too long"
    assert not t.get("marks") or len(t["marks"]) == n, key
    return dict(t, photos=list(pool.map(lambda i: photo(Image.open(find(f"{key}_{i}.png")).convert("RGB"), i == t["start"][0]), range(n))))

def lamp(key):
    """The question photo and the answer photo. If the question is only a cut-out, the rest is left as white paper."""
    g = json.loads(find(f"geometry_{key}.json").read_text()); ask, answer = (Image.open(find(f"{key}_{i}.png")).convert("RGB") for i in (0, 1))
    if g["crop"]:
        w, h = ask.size; box = [round(v * (w, h)[k % 2]) for k, v in enumerate(g["crop"])]
        paper = Image.new("RGB", ask.size, (240, 239, 235)); paper.paste(ask.crop(box), box[:2]); ask = paper
    return dict(LAMPS[key], H=g["H"], lamps=g["lamps"], photos=[photo(ask), photo(answer)])

def bits():
    """The desk behind everything and the small things on it. Returns how wide each thing is on the table, in metres, and its shape."""
    (HOME / "desk").mkdir(exist_ok=True); out = {}
    for name in ("night", "lamp"): (HOME / "desk" / f"{name}.webp").write_bytes(webp(Image.open(RENDERS / "desk" / f"desk_{name}.png").convert("RGB"), 82))
    for f in sorted((RENDERS / "desk").glob("bit_*.png")):
        i = Image.open(f).convert("RGBA"); i.putalpha(i.getchannel("A").point(lambda v: max(0, round((v - 26) * 255 / 229)))); i = i.crop(i.getchannel("A").point(lambda v: 255 * (v > 10)).getbbox()); w = i.width / 4000   # rendered at 4000 pixels per metre
        i = i.resize((i.width * 5 // 8, i.height * 5 // 8), Image.LANCZOS); out[f.stem[4:]] = round(w, 4); (HOME / "desk" / f"{f.stem[4:]}.webp").write_bytes(webp(i, 86))
    return out

def places(names, small):
    """Where each day's thing lies on the player's table: x and y in percent and a turn in degrees, so that nothing covers anything else.
    Tried on both shapes the table has on screen, a wide one and a square one with things 1.4 times as big (see .things in style.css)."""
    rng, shapes, gap = np.random.default_rng(7), ((240, 135, 1), (240, 240, 1.4)), 2
    def cut(name, turn):
        out = []
        for W, H, big in shapes:
            i = Image.open(HOME / "desk" / f"{name}.webp").getchannel("A"); w = max(3, round(small[name] / .56 * W * big)); i = i.resize((w, max(3, round(w * i.height / i.width))), Image.BOX).rotate(-turn, expand=True, resample=Image.BILINEAR)
            full = Image.new("L", (i.width + 2 * gap, i.height + 2 * gap)); full.paste(i, (gap, gap)); out.append(np.asarray(full.filter(ImageFilter.MaxFilter(2 * gap + 1))) > 70)
        return out
    def spot(k, x, y):                       # the part of each table a thing covers, on a table with a wide margin around it
        return [(slice(t := round(y / 100 * H - m.shape[0] / 2) + 60, t + m.shape[0]), slice(l := round(x / 100 * W - m.shape[1] / 2) + 60, l + m.shape[1])) for m, (W, H, _) in zip(k, shapes)]
    full = [np.full((H + 120, W + 120), 3) for W, H, _ in shapes]
    for f in full: f[63:-63, 63:-63] = 0
    def cost(k, x, y): return sum(int(f[s][m].sum()) for f, s, m in zip(full, spot(k, x, y), k))
    def lay(k, x, y, by):
        for f, s, m in zip(full, spot(k, x, y), k): f[s][m] += by
    turns = [[(t, cut(b, t)) for t in rng.integers(-24, 25, 5)] for b in names]; at = []
    for k in turns: x, y = rng.uniform(8, 92, 2); at.append([x, y, 0]); lay(k[0][1], x, y, 1)
    for step in range(400):
        worst = 0
        for n, (x, y, t) in enumerate(at):
            lay(turns[n][t][1], x, y, -1); best = (cost(turns[n][t][1], x, y), x, y, t)
            for _ in range(40):
                if not best[0]: break
                a, b, c = rng.uniform(6, 94), rng.uniform(6, 94), int(rng.integers(5)); best = min(best, (cost(turns[n][c][1], a, b), a, b, c))
            at[n] = list(best[1:]); lay(turns[n][best[3]][1], *best[1:3], 1); worst += best[0]
        if not worst: break
    print("my table: things covering each other:", worst, "after", step + 1, "rounds"); return [[round(x, 1), round(y, 1), int(turns[n][t][0])] for n, (x, y, t) in enumerate(at)]

assert datetime.date(*LAUNCH).weekday() == 0, "day 1 has to be a Monday"
assert len({t for _, t in DAYS}) == len(DAYS), "a table is used twice"
assert len({l for l, _ in DAYS[7:]} | {"supper", "gnomes", "outside", "twolamps"}) == len(DAYS) - 3, "a lamp photo is used twice after the first week"
assert len({(l["name"], t["name"]) for l in LAMPS.values() for t in TABLES.values()}) == len(LAMPS) * len(TABLES), "two puzzles have the same name"
tables = {t: table(t) for _, t in DAYS}; which = list(dict.fromkeys(l for l, _ in DAYS)); lamps = dict(zip(which, pool.map(lamp, which)))
for old in [*PHOTOS.glob("*.webp"), *SMALL.glob("*.webp")]:
    if old.stem not in used: old.unlink()
small = bits(); assert all(t["keep"][0] in small for t in tables.values()), "a table leaves something that has no picture"
days = [dict(lamp=lamps[l], table=tables[t]) for l, t in DAYS]
(HOME / "days.js").write_text("// Written by tools/build.py. Careful, this file holds the answers.\n"
    f"const LAUNCH = {json.dumps(LAUNCH)};\nconst BITS = {json.dumps(small)};\nconst PLACES = {json.dumps(places([t['keep'][0] for t in (tables[t] for _, t in DAYS)], small))};\nconst DAYS = {json.dumps(days, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
stamp()
desk = sum(f.stat().st_size for f in (HOME / "desk").glob("*.webp")); size = sum(f.stat().st_size for f in PHOTOS.rglob("*.webp"))
print(len(days), "days,", len(used), "photos,", round(size / 1e6, 1), "MB, about", round(size / 1e6 / len(days), 2), "MB a day, desk", round(desk / 1e3), "kB")
