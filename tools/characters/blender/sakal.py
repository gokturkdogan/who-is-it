# Özgün kısa sakal: cilt dokusuna UV uzayında yoğun kıl gölgesi boyar.
import bpy
import numpy as np


def _yumusak(x, genislik):
    t = np.clip(x / genislik, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _biyik(p, e):
    """Yalnız üst dudakla burun tabanı arası, ağız köşelerinden hafif aşağı."""
    agiz = e["dudak"]
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    ax = np.abs(x)
    ust = agiz.z + 0.02 - 0.15 * np.maximum(ax - 0.015, 0.0)
    alt = agiz.z + 0.006 - 0.45 * np.maximum(ax - 0.018, 0.0)
    w = _yumusak(ust - z, 0.004) * _yumusak(z - alt, 0.003) * _yumusak(0.036 - ax, 0.006) * _yumusak(agiz.y + 0.02 - y, 0.006)
    return w


def _agirlik(p, e, bolge="sakal"):
    """Pivot koordinatında köşe başına sakal ağırlığı (0..1)."""
    if bolge == "biyik":
        return _biyik(p, e)
    agiz, cene, goz = e["dudak"], e["cene"], (e["joint-l-eye"] + e["joint-r-eye"]) / 2
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    ax = np.abs(x)
    # Bıyık burun tabanına kadar, yanak çizgisi ağız köşesinden kulağa doğru yükselir.
    ust = agiz.z + 0.016 + 0.4 * np.maximum(ax - 0.022, 0.0)
    # Favori: kulak önünde göz hattının biraz altına kadar.
    favori = (y > goz.y + 0.03) & (ax > 0.055)
    ust = np.where(favori, goz.z - 0.015, np.minimum(ust, goz.z - 0.035))
    # Çene altı: önde çene ucunun biraz altına, boyna doğru hızla söner.
    alt = cene.z - 0.022 - 0.15 * np.clip(y - cene.y, 0.0, 0.08)
    on = goz.y + 0.058  # kulak önü
    w = _yumusak(ust - z, 0.012) * _yumusak(z - alt, 0.012) * _yumusak(on - y, 0.01)
    dudak = (x / 0.027) ** 2 + ((z - agiz.z + 0.002) / 0.0095) ** 2
    w *= _yumusak(dudak - 1.0, 0.5)
    return w


def _tara(maske, uv, agirlik):
    """UV üçgenini maskeye en büyük değerle çizer."""
    H, W = maske.shape
    pts = uv * np.array([W - 1, H - 1])
    x0, y0 = np.floor(pts.min(axis=0)).astype(int)
    x1, y1 = np.ceil(pts.max(axis=0)).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W - 1), min(y1, H - 1)
    if x1 < x0 or y1 < y0:
        return
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    (ax, ay), (bx, by), (cx, cy) = pts
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9:
        return
    l1 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    l2 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    l3 = 1 - l1 - l2
    ic = (l1 >= -0.01) & (l2 >= -0.01) & (l3 >= -0.01)
    deger = l1 * agirlik[0] + l2 * agirlik[1] + l3 * agirlik[2]
    alan = maske[y0:y1 + 1, x0:x1 + 1]
    alan[ic] = np.maximum(alan[ic], deger[ic])


def _bulanik(a, r):
    for eksen in (0, 1):
        toplam = np.zeros_like(a)
        for k in range(-r, r + 1):
            toplam += np.roll(a, k, axis=eksen)
        a = toplam / (2 * r + 1)
    return a


def sakal_dokusu(baglam, nesneler, ayar):
    govde = next(o for o in nesneler if any(s.material and "body" in s.material.name for s in o.material_slots))
    mat = next(s.material for s in govde.material_slots if s.material and "body" in s.material.name)
    dugumler = [n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
    eski = dugumler[0].image
    W, H = eski.size
    px = np.empty(W * H * 4, dtype=np.float32)
    eski.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)

    me = govde.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    w = _agirlik(co, baglam["eklem"], ayar.get("bolge", "sakal"))
    uv_katman = me.uv_layers.active.data
    maske = np.zeros((H, W), dtype=np.float32)
    for poli in me.polygons:
        ix = list(poli.vertices)
        if w[ix].max() <= 0.001:
            continue
        lp = list(poli.loop_indices)
        uv = np.array([uv_katman[i].uv[:] for i in lp])
        for t in range(1, len(ix) - 1):
            sec = [0, t, t + 1]
            _tara(maske, uv[sec], w[np.array(ix)[sec]])

    rng = np.random.default_rng(7)
    ince = rng.random((H, W), dtype=np.float32)  # tek tek kıl
    kaba = _bulanik(rng.random((H, W), dtype=np.float32), 4)  # yoğunluk dalgası
    kaba = (kaba - kaba.min()) / (np.ptp(kaba) + 1e-6)
    maske = _bulanik(maske, 2)
    kil = np.clip((ince - (1.0 - maske * (0.75 + 0.35 * kaba))) * 3.0, 0.0, 1.0)
    yogunluk = np.clip(maske * ayar["yogunluk"] * (0.35 + 0.65 * kil), 0.0, 1.0)
    renk = np.array(ayar["renk"], dtype=np.float32)
    px[..., :3] = px[..., :3] * (1 - yogunluk[..., None]) + renk * yogunluk[..., None]

    yeni = bpy.data.images.new(eski.name + ".sakal", W, H, alpha=True)
    yeni.colorspace_settings.name = eski.colorspace_settings.name
    yeni.pixels.foreach_set(px.ravel())
    yeni.pack()
    for n in dugumler:
        if n.image == eski:
            n.image = yeni
    return float(maske.mean())
