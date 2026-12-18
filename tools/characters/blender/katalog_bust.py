# Katalog büstlerini toplu üretir. Bir karakterin hatası grubu durdurmaz; her sonuç rapor.jsonl'e satır olarak yazılır.
# Kullanım: blender -b --python katalog_bust.py -- <tarifler.json> <ara_klasor>
import json
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bust  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
TARIF, ARA = ARGS[0], ARGS[1]
veri = json.load(open(TARIF, encoding="utf-8"))
bust.ayarla(veri["standart"])
os.makedirs(ARA, exist_ok=True)

with open(os.path.join(ARA, "rapor.jsonl"), "a", encoding="utf-8") as rapor:
    for k in veri["karakterler"]:
        print("URET", k["id"], flush=True)
        try:
            sonuc = bust.uret(k, ARA)
            sonuc["ok"] = True
        except Exception as e:  # karakter bazında yakala, sonraki karaktere geç
            sonuc = {"id": k["id"], "ok": False, "hata": f"{type(e).__name__}: {e}", "iz": traceback.format_exc()[-1500:]}
            print("HATA", k["id"], sonuc["hata"], flush=True)
        rapor.write(json.dumps(sonuc, ensure_ascii=False) + "\n")
        rapor.flush()
print("TAMAM", bpy.app.version_string, flush=True)
