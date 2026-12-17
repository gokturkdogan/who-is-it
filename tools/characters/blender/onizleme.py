# GLB büstleri önden ve çaprazdan çizer. Kanıt ve hızlı kontrol için.
# Kullanım: blender -b --python onizleme.py -- <cikti.png> <a.glb> [b.glb ...]
import bpy
import math
import sys

from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
CIKTI, DOSYALAR = ARGS[0], ARGS[1:]
ACILAR = [0, 30]
import os
YAKIN = os.environ.get("ONIZLEME_YAKIN") == "1"

bpy.ops.wm.read_factory_settings(use_empty=True)
sahne = bpy.context.scene
sahne.render.engine = "BLENDER_EEVEE"
sahne.render.resolution_x = 360 * len(ACILAR)
sahne.render.resolution_y = 420 * len(DOSYALAR)
sahne.render.film_transparent = False
sahne.view_settings.view_transform = "AgX"
dunya = bpy.data.worlds.new("w")
dunya.use_nodes = True
dunya.node_tree.nodes["Background"].inputs[0].default_value = (0.006, 0.045, 0.05, 1)
dunya.node_tree.nodes["Background"].inputs[1].default_value = 0.6
sahne.world = dunya

for satir, dosya in enumerate(DOSYALAR):
    for sutun, aci in enumerate(ACILAR):
        once = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=dosya)
        yeni = [o for o in bpy.data.objects if o not in once]
        kok = bpy.data.objects.new("kok", None)
        sahne.collection.objects.link(kok)
        for o in yeni:
            if o.parent is None:
                o.parent = kok
        kok.rotation_euler = (0, 0, math.radians(aci))
        A = 0.5 if YAKIN else 1.0
        kok.location = (sutun * 0.55 * A, 0, -satir * 0.62 * A)

kam = bpy.data.cameras.new("kam")
kam.type = "ORTHO"
kam_ob = bpy.data.objects.new("kam", kam)
sahne.collection.objects.link(kam_ob)
genis = 0.55 * len(ACILAR)
yuksek = 0.62 * len(DOSYALAR)
rx, ry = sahne.render.resolution_x, sahne.render.resolution_y
# ortho_scale büyük kenara uygulanır.
kam.ortho_scale = max(genis, yuksek * rx / ry) if rx >= ry else max(yuksek, genis * ry / rx)
if YAKIN:
    kam.ortho_scale *= 0.5
A = 0.5 if YAKIN else 1.0
kam_ob.location = ((len(ACILAR) - 1) * 0.275 * A, -3, (0.33 if YAKIN else 0.27) - (len(DOSYALAR) - 1) * 0.31 * A)
kam_ob.rotation_euler = (math.radians(90), 0, 0)
sahne.camera = kam_ob

for ad, guc, yon, renk in [("ana", 3.2, (55, 0, -35), (1.0, 0.95, 0.88)), ("dolgu", 1.2, (70, 0, 40), (0.85, 0.9, 1.0)), ("arka", 1.5, (120, 0, 180), (1, 1, 1))]:
    isik = bpy.data.lights.new(ad, "SUN")
    isik.energy = guc
    isik.color = renk
    isik.angle = math.radians(25)
    ob = bpy.data.objects.new(ad, isik)
    ob.rotation_euler = tuple(math.radians(a) for a in yon)
    sahne.collection.objects.link(ob)

sahne.render.filepath = CIKTI
bpy.ops.render.render(write_still=True)
print("ONIZLEME", CIKTI)
