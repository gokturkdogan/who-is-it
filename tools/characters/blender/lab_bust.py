# Faz 01 deneme büstleri. Blender + MPFB ile çevrimdışı üretim.
# Kullanım: blender -b --python lab_bust.py -- <karakterler.json> <cikti_klasoru> [id ...]
import bpy
import bmesh
import gzip
import json
import math
import os
import sys

import numpy as np
from mathutils import Matrix, Vector

from bl_ext.blender_org.mpfb.services.assetservice import AssetService
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService

ARGS = sys.argv[sys.argv.index("--") + 1:]
SPEC_YOLU, CIKTI = ARGS[0], ARGS[1]
SECILI = set(ARGS[2:])
SPEC = json.load(open(SPEC_YOLU, encoding="utf-8"))
STD = SPEC["standart"]
GOZ_HATTI = STD["goz_hatti"]
OMUZ = STD["omuz_yari_genislik"]
os.makedirs(CIKTI, exist_ok=True)

EKLEMLER = ["joint-l-eye", "joint-r-eye", "joint-neck", "joint-head", "joint-jaw", "joint-mouth"]


def temizle():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


def hedef_indisleri(ad):
    yol = TargetService.target_full_path(ad)
    acici = gzip.open if yol.endswith(".gz") else open
    with acici(yol, "rt") as f:
        return [int(s.split()[0]) for s in f if s.strip() and not s.startswith("#")]


def insan_kur(k):
    info = HumanService._create_default_human_info_dict()
    info["phenotype"].update(k["fenotip"])
    info["targets"] = [{"target": ad, "value": d} for ad, d in k["hedefler"].items()]
    info["eyes"] = "high-poly.mhclo"
    info["eyebrows"] = k["kas"]
    info["eyelashes"] = k["kirpik"]
    info["hair"] = k["sac"]
    info["clothes"] = list(k["giysi"])
    info["skin_mhmat"] = k["cilt"]
    info["skin_material_type"] = "GAMEENGINE"
    info["eyes_material_type"] = "GAMEENGINE"
    info["clothes_material_type"] = "GAMEENGINE"
    info["alternative_materials"] = {"2c12f43b-1303-432c-b7ce-d78346baf2e6": k["goz"]}
    ayar = HumanService.get_default_deserialization_settings()
    ayar.update({"subdiv_levels": 0, "override_rig": "NONE", "material_instances": "NEVER"})
    return HumanService.deserialize_from_dict(info, ayar)


def eklem_konumlari(govde):
    """Yardımcı geometri dahil şekil anahtarları uygulanmış köşe konumları."""
    for m in govde.modifiers:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = govde.evaluated_get(dg)
    me = ev.to_mesh()
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) @ np.array(govde.matrix_world.to_3x3()).T + np.array(govde.matrix_world.translation)
    ev.to_mesh_clear()
    for m in govde.modifiers:
        m.show_viewport = True
    grup = {g.index: g.name for g in govde.vertex_groups}
    toplam = {}
    govde_koseleri = []
    for v in govde.data.vertices:
        for g in v.groups:
            ad = grup[g.group]
            if ad in EKLEMLER:
                toplam.setdefault(ad, []).append(v.index)
            elif ad == "body":
                govde_koseleri.append(v.index)
    eklem = {ad: Vector(co[ix].mean(axis=0)) for ad, ix in toplam.items()}
    # Yüz işaretleri: MPFB hedeflerinin etkilediği köşe kümelerinden.
    dudak = co[hedef_indisleri("mouth-upperlip-volume-incr") + hedef_indisleri("mouth-lowerlip-volume-incr")]
    eklem["dudak"] = Vector((0.0, dudak[:, 1].min(), dudak[:, 2].mean()))
    cene = co[hedef_indisleri("chin-height-incr")]
    uc = cene[cene[:, 1].argmin()]  # en öndeki nokta: çene ucu
    eklem["cene"] = Vector((0.0, uc[1], uc[2]))
    return co, eklem, np.array(govde_koseleri)


def pisir(obj):
    """Değiştiricileri ve şekil anahtarlarını uygulanmış bağımsız mesh nesnesi döndürür."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), preserve_all_data_layers=False)
    yeni = bpy.data.objects.new(obj.name + ".pis", me)
    yeni.matrix_world = obj.matrix_world.copy()
    bpy.context.scene.collection.objects.link(yeni)
    return yeni


def birlestir(nesneler, ad):
    bpy.ops.object.select_all(action="DESELECT")
    for o in nesneler:
        o.select_set(True)
    bpy.context.view_layer.objects.active = nesneler[0]
    bpy.ops.object.join()
    sonuc = bpy.context.view_layer.objects.active
    sonuc.name = ad
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return sonuc


def _zincirler(kenarlar):
    komsu = {}
    for e in kenarlar:
        a, b = e.verts
        komsu.setdefault(a, []).append(b)
        komsu.setdefault(b, []).append(a)
    gorulen, sonuc = set(), []
    for v in komsu:
        if v in gorulen:
            continue
        yigin, parca = [v], []
        while yigin:
            u = yigin.pop()
            if u in gorulen:
                continue
            gorulen.add(u)
            parca.append(u)
            yigin.extend(komsu[u])
        sonuc.append([u for u in parca if len(komsu[u]) == 1])
    return sonuc


def kes(obj, kapak_rolleri):
    """Kesim düzlemlerinde böler, opak parçaların kesitini mat kapakla kapatır."""
    kapak = malzeme("kesit", (0.86, 0.80, 0.70), puruz=0.9)
    obj.data.materials.append(kapak)
    kapak_ix = len(obj.data.materials) - 1
    duzlemler = [((0, 0, 0), (0, 0, 1)), ((OMUZ, 0, 0), (-1, 0, 0)), ((-OMUZ, 0, 0), (1, 0, 0))]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for co, no in duzlemler:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_inner=True, dist=1e-5)
    kapak_sayisi = 0
    for co, no in duzlemler:
        d = lambda v: abs((v.co - Vector(co)).dot(Vector(no)))
        kenarlar = [e for e in bm.edges if e.is_boundary and d(e.verts[0]) < 1e-4 and d(e.verts[1]) < 1e-4
                    and all(f.material_index in kapak_rolleri for f in e.link_faces)]
        # Açık zincirlerin iki ucunu düzlem üzerinde birleştir.
        for uclar in _zincirler(kenarlar):
            if len(uclar) == 2 and bm.edges.get(uclar) is None:
                kenarlar.append(bm.edges.new(uclar))
        if not kenarlar:
            continue
        yeni = bmesh.ops.holes_fill(bm, edges=kenarlar, sides=100000)
        for f in yeni["faces"]:
            f.material_index = kapak_ix
            f.smooth = False
            if f.normal.dot(Vector(no)) > 0:
                f.normal_flip()
        kapak_sayisi += len(yeni["faces"])
    bm.to_mesh(obj.data)
    bm.free()
    return kapak_sayisi


def rol(k, ad):
    kok = lambda dosya: dosya.rsplit(".", 1)[0]
    if kok(k["sac"]) in ad or "fedora" in ad:
        return "maske"
    if "high-poly" in ad:
        return "goz"
    if kok(k["kas"]) in ad or kok(k["kirpik"]) in ad:
        return "harman"
    return "opak"


def malzemeleri_duzenle(k, nesneler):
    """glTF alfa kipi: cilt ve giysi opak, saç ve göz kesimli, kaş ve kirpik harmanlı."""
    for o in nesneler:
        r = rol(k, o.name)
        for slot in o.material_slots:
            m = slot.material
            if not m or not m.node_tree:
                continue
            agac = m.node_tree
            p = next((n for n in agac.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if p is None:
                continue
            girdi = p.inputs["Alpha"]
            kaynak = girdi.links[0].from_socket if girdi.links else None
            for l in list(girdi.links):
                agac.links.remove(l)
            girdi.default_value = 1.0
            if r == "opak":
                m.surface_render_method = "DITHERED"
                m.use_backface_culling = "body" in m.name
            elif r in ("maske", "goz") and kaynak is not None:
                esik = agac.nodes.new("ShaderNodeMath")
                esik.operation = "GREATER_THAN"
                esik.inputs[1].default_value = 0.5 if r == "goz" else k.get("sac_esik", 0.3)
                agac.links.new(kaynak, esik.inputs[0])
                agac.links.new(esik.outputs[0], girdi)
                m.surface_render_method = "DITHERED"
                m.use_backface_culling = r == "goz"
            elif kaynak is not None:
                agac.links.new(kaynak, girdi)
                m.surface_render_method = "BLENDED"
            if r == "opak":
                p.inputs["Roughness"].default_value = max(p.inputs["Roughness"].default_value, 0.55)
            elif r == "goz":
                p.inputs["Roughness"].default_value = 0.18  # ıslak göz yansıması


def sac_boya(k, nesneler):
    """Saç dokusunu parlaklığı koruyarak verilen renge boyar. Alfa değişmez."""
    renk = k.get("sac_rengi")
    sac = next((o for o in nesneler if k["sac"].rsplit(".", 1)[0] in o.name), None)
    if not renk or not sac:
        return
    hedef = np.array(renk, dtype=np.float32)
    for slot in sac.material_slots:
        dugumler = [n for n in slot.material.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
        if not dugumler:
            continue
        eski = dugumler[0].image
        W, H = eski.size
        px = np.empty(W * H * 4, dtype=np.float32)
        eski.pixels.foreach_get(px)
        px = px.reshape(-1, 4)
        parlak = px[:, :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
        dolu = px[:, 3] > 0.2
        ort = float(parlak[dolu].mean()) if dolu.any() else 0.5
        px[:, :3] = np.clip(hedef[None, :] * (0.55 + 0.45 * parlak / max(ort, 1e-3))[:, None], 0.0, 1.0)
        yeni = bpy.data.images.new(eski.name + ".boya", W, H, alpha=True)
        yeni.colorspace_settings.name = eski.colorspace_settings.name
        yeni.pixels.foreach_set(px.ravel())
        yeni.pack()
        for n in dugumler:
            if n.image == eski:
                n.image = yeni


def sapka_altini_temizle(k, nesneler):
    """Şapka tepesinin içinden taşan saç yüzlerini siler."""
    sapka = next((o for o in nesneler if "fedora" in o.name), None)
    sac = next((o for o in nesneler if k["sac"].rsplit(".", 1)[0] in o.name), None)
    if not sapka or not sac:
        return
    sco = np.array([v.co[:] for v in sapka.data.vertices])
    kenar_z = np.percentile(sco[:, 2], 8)
    merkez = sco[:, :2].mean(axis=0)
    yaricap = np.percentile(np.linalg.norm(sco[:, :2] - merkez, axis=1), 60)
    bm = bmesh.new()
    bm.from_mesh(sac.data)
    sil = [v for v in bm.verts if v.co.z > kenar_z + 0.004 and np.linalg.norm(np.array(v.co[:2]) - merkez) < yaricap]
    bmesh.ops.delete(bm, geom=sil, context="VERTS")
    bm.to_mesh(sac.data)
    bm.free()


def ucgen_sayisi(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def dokulari_kucult(obj, boyut):
    """LOD kopyası için malzemeleri ve görselleri küçültülmüş kopyalarla değiştirir."""
    gorseller = {}
    for slot in obj.material_slots:
        if not slot.material:
            continue
        mat = slot.material.copy()
        slot.material = mat
        if not mat.node_tree:
            continue
        for n in mat.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                img = n.image
                if img.name not in gorseller:
                    kopya = img.copy()
                    w, h = kopya.size
                    if max(w, h) > boyut:
                        olcek = boyut / max(w, h)
                        kopya.scale(max(1, int(w * olcek)), max(1, int(h * olcek)))
                    gorseller[img.name] = kopya
                n.image = gorseller[img.name]
    return {ad: list(g.size) for ad, g in gorseller.items()}


def disa_aktar(obj, yol):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=yol, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_tangents=False, export_materials="EXPORT",
        export_image_format="WEBP", export_image_quality=80, export_animations=False, export_skins=False,
        export_morph=False, export_cameras=False, export_lights=False, export_extras=False,
    )


def uret(k):
    temizle()
    govde = insan_kur(k)
    co, eklem, govde_ix = eklem_konumlari(govde)
    goz = (eklem["joint-l-eye"] + eklem["joint-r-eye"]) / 2
    pivot = Vector((goz.x, eklem["joint-neck"].y, goz.z - GOZ_HATTI))
    baglam = {"co": co - np.array(pivot), "eklem": {a: v - pivot for a, v in eklem.items()}, "govde_ix": govde_ix}

    parcalar = [o for o in bpy.data.objects if o.type == "MESH"]
    pisik = [pisir(o) for o in parcalar]
    for o in parcalar:
        bpy.data.objects.remove(o, do_unlink=True)
    for o in pisik:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        o.data.transform(Matrix.Translation(-pivot))

    malzemeleri_duzenle(k, pisik)
    sac_boya(k, pisik)
    sapka_altini_temizle(k, pisik)
    ek = ozgun_parcalar(k, baglam)  # gözlük, küpe vb.
    sakal_uygula(k, baglam, pisik)

    sonuc = {"id": k["id"], "lod": {}}
    for lod, ayar in STD["lod"].items():
        kopyalar = []
        for o in pisik + ek:
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            kopyalar.append(c)
        if ayar["oran"] < 1.0:
            for c in kopyalar:
                if len(c.data.polygons) > 400:
                    m = c.modifiers.new("lod", "DECIMATE")
                    m.ratio = ayar["oran"]
                    m.use_collapse_triangulate = True
        bust = birlestir(kopyalar, f"{k['id']}-{lod}")
        bpy.context.view_layer.objects.active = bust
        for m in list(bust.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
        kapak = kes(bust, {i for i, s in enumerate(bust.material_slots) if s.material and rol(k, s.material.name) == "opak"})
        gorseller = dokulari_kucult(bust, ayar["doku"])
        yol = os.path.join(CIKTI, f"{k['id']}-{lod}.glb")
        disa_aktar(bust, yol)
        boyut = bust.dimensions
        sonuc["lod"][lod] = {
            "dosya": os.path.basename(yol), "ucgen": ucgen_sayisi(bust), "kapak_yuzu": kapak, "malzeme": len(bust.material_slots),
            "gorseller": gorseller, "olcu_m": [round(boyut.x, 4), round(boyut.z, 4), round(boyut.y, 4)],
        }
        bpy.data.objects.remove(bust, do_unlink=True)
    return sonuc


# --- Özgün parçalar -------------------------------------------------------

def malzeme(ad, renk, puruz=0.5, metal=0.0):
    m = bpy.data.materials.new(ad)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*renk, 1.0)
    p.inputs["Roughness"].default_value = puruz
    p.inputs["Metallic"].default_value = metal
    return m


def egri_nesnesi(ad, noktalar, kalinlik, kapali, mat):
    cu = bpy.data.curves.new(ad, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = kalinlik
    cu.bevel_resolution = 2
    cu.resolution_u = 4
    sp = cu.splines.new("POLY")
    sp.points.add(len(noktalar) - 1)
    for p, n in zip(sp.points, noktalar):
        p.co = (*n, 1.0)
    sp.use_cyclic_u = kapali
    ob = bpy.data.objects.new(ad, cu)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh_ob = bpy.data.objects.new(ad + ".mesh", me)
    bpy.context.scene.collection.objects.link(mesh_ob)
    bpy.data.objects.remove(ob, do_unlink=True)
    return mesh_ob


def bant(baglam, z, genislik=0.012):
    """Verilen yükseklikte gövde köşeleri."""
    co = baglam["co"][baglam["govde_ix"]]
    return co[np.abs(co[:, 2] - z) < genislik]


def gozluk(baglam, ayar):
    e = baglam["eklem"]
    sol, sag = e["joint-l-eye"], e["joint-r-eye"]
    mat = malzeme("gozluk", ayar["renk"], puruz=0.35, metal=0.6 if ayar["bicim"] == "dikdortgen" else 0.0)
    yuz = bant(baglam, sol.z)
    on_y = yuz[:, 1].min()  # Blender'da yüz -Y yönüne bakar
    kulak_y = sol.y + 0.075
    bas_yari = np.abs(yuz[(yuz[:, 1] < kulak_y - 0.02)][:, 0]).max()
    parcalar = []
    rx, rz = (0.021, 0.019) if ayar["bicim"] == "yuvarlak" else (0.025, 0.016)
    us = 2.0 if ayar["bicim"] == "yuvarlak" else 5.0
    kenar = []
    for merkez in (sol, sag):
        m = Vector((merkez.x, on_y - 0.012, merkez.z + 0.002))
        noktalar = []
        for i in range(28):
            t = 2 * math.pi * i / 28
            c, s = math.cos(t), math.sin(t)
            x = rx * math.copysign(abs(c) ** (2 / us), c)
            z = rz * math.copysign(abs(s) ** (2 / us), s)
            noktalar.append((m.x + x, m.y + 0.004 * (abs(x) / rx) ** 2, m.z + z))
        parcalar.append(egri_nesnesi("cerceve", noktalar, 0.0016, True, mat))
        kenar.append((m.x + math.copysign(rx, m.x), m.y + 0.004, m.z + rz * 0.4))
    ic_sol = (sol.x - math.copysign(rx, sol.x), on_y - 0.012, sol.z + 0.006)
    ic_sag = (sag.x - math.copysign(rx, sag.x), on_y - 0.012, sag.z + 0.006)
    parcalar.append(egri_nesnesi("kopru", [ic_sol, (0, on_y - 0.014, sol.z + 0.01), ic_sag], 0.0014, False, mat))
    for (x, y, z) in kenar:
        isaret = math.copysign(1, x)
        arka = (isaret * (bas_yari + 0.004), kulak_y, z - 0.004)
        parcalar.append(egri_nesnesi("sap", [(x, y, z), (isaret * (bas_yari + 0.005), y + 0.02, z), arka, (arka[0] - isaret * 0.004, arka[1] + 0.012, z - 0.018)], 0.0013, False, mat))
    return parcalar


def kupe(baglam, ayar):
    co = baglam["co"]
    mat = malzeme("kupe", ayar["renk"], puruz=0.25, metal=1.0)
    parcalar = []
    for taraf in ("l", "r"):
        ix = hedef_indisleri(f"{taraf}-ear-lobe-incr")
        lob = co[ix]
        alt = lob[lob[:, 2].argmin()]
        dis = lob[np.abs(lob[:, 0]).argmax()]
        isaret = math.copysign(1, dis[0])
        p = Vector((alt[0] + isaret * 0.002, alt[1], alt[2] + 0.003))
        if ayar["bicim"] == "halka":
            r = 0.012
            noktalar = [(p.x + isaret * 0.001, p.y + r * math.sin(2 * math.pi * i / 24), p.z - r + r * math.cos(2 * math.pi * i / 24)) for i in range(24)]
            parcalar.append(egri_nesnesi("halka", noktalar, 0.0016, True, mat))
        else:
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.0038, matrix=Matrix.Translation((p.x + isaret * 0.0025, p.y, p.z + 0.002)))
            me = bpy.data.meshes.new("tas")
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new("tas", me)
            me.materials.append(mat)
            for f in me.polygons:
                f.use_smooth = True
            bpy.context.scene.collection.objects.link(ob)
            parcalar.append(ob)
    return parcalar


def ozgun_parcalar(k, baglam):
    oz = k.get("ozgun", {})
    parcalar = []
    if "gozluk" in oz:
        parcalar += gozluk(baglam, oz["gozluk"])
    if "kupe" in oz:
        parcalar += kupe(baglam, oz["kupe"])
    return parcalar


def sakal_uygula(k, baglam, pisik):
    ayar = k.get("ozgun", {}).get("sakal")
    if not ayar:
        return
    from sakal import sakal_dokusu  # aynı klasörde
    sakal_dokusu(baglam, pisik, ayar)


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    rapor = []
    for k in SPEC["karakterler"]:
        if SECILI and k["id"] not in SECILI:
            continue
        print("URET", k["id"], flush=True)
        rapor.append(uret(k))
    with open(os.path.join(CIKTI, "blender-rapor.json"), "w", encoding="utf-8") as f:
        json.dump({"blender": bpy.app.version_string, "karakterler": rapor}, f, ensure_ascii=False, indent=2)
    print("TAMAM", len(rapor), flush=True)
