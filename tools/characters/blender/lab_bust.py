# Faz 01 deneme büstleri. Blender + MPFB ile çevrimdışı üretim.
# Kullanım: blender -b --python lab_bust.py -- <karakterler.json> <cikti_klasoru> [id ...]
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bust  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
SPEC_YOLU, CIKTI = ARGS[0], ARGS[1]
SECILI = set(ARGS[2:])
SPEC = json.load(open(SPEC_YOLU, encoding="utf-8"))
bust.ayarla(SPEC["standart"])
os.makedirs(CIKTI, exist_ok=True)

rapor = []
for k in SPEC["karakterler"]:
    if SECILI and k["id"] not in SECILI:
        continue
    print("URET", k["id"], flush=True)
    rapor.append(bust.uret(k, CIKTI))
with open(os.path.join(CIKTI, "blender-rapor.json"), "w", encoding="utf-8") as f:
    json.dump({"blender": bpy.app.version_string, "karakterler": rapor}, f, ensure_ascii=False, indent=2)
print("TAMAM", len(rapor), flush=True)
