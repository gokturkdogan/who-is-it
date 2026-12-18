# Varlık kaydı

Her haricî parça için kaynak, sürüm, lisans, web dağıtım koşulu ve özet. Tam dosya özetleri: [varliklar-ozet.json](varliklar-ozet.json).

## Araçlar (dağıtılmaz)

| Araç | Sürüm | Lisans | Not |
|---|---|---|---|
| Blender | 5.3.1 (Homebrew cask) | GPL-3.0 | Yalnız çevrimdışı üretim. Çıktı dosyaları GPL kapsamında değildir. |
| MPFB eklentisi | 2.0.18, extensions.blender.org | Kod GPL-3.0 | Kod dağıtılmaz. Taban mesh ve hedefler CC0. |

## Çekirdek varlıklar (CC0)

| Paket | Kaynak | Lisans | SHA-256 |
|---|---|---|---|
| MPFB taban mesh ve hedefler | MPFB 2.0.18 `data/3dobjs`, `data/targets` | CC0 | `base.obj` özeti JSON'da |
| makehuman_system_assets | files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | CC0 | `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107` |

Lisans dayanağı: [lisans sayfası](https://static.makehumancommunity.org/about/license.html) ("All core assets are shared under Creative Commons, CC0") ve [kapalı kaynak SSS](https://static.makehumancommunity.org/mpfb/faq/use_in_closed_source.html). Paket sayfası tüm içeriği CC0 listeler. Atıf veya ücret gerekmez, web dağıtımı serbesttir. Sayfalar dışa aktarılan GLB için GPL durumunu ayrıca yazmaz. GLB yalnız CC0 veri ve özgün parçalardan oluşur, MPFB kodu içermez.

Faz 01'de kullanılanlar (hepsi sistem paketinden, CC0):

| Tür | Varlıklar |
|---|---|
| Cilt dokusu | young_caucasian_female, middleage_caucasian_male, old_african_female, young_african_male, middleage_asian_male, middleage_asian_female |
| Saç | ponytail01, short04, short01, long01 |
| Kaş / kirpik | eyebrow001, 003, 006, 008, 010, 011 / eyelashes01–04 |
| Göz | high-poly mesh, brown ve brownlight dokuları |
| Giysi | female_casualsuit01, male_worksuit01, female_elegantsuit01, male_casualsuit05, male_elegantsuit01, female_sportsuit01, fedora01 |

Cilt dosya adlarındaki etiketler paketin kendi adlandırmasıdır. Oyun etiketleri yalnız görünen özellikleri kullanır.

## Özgün parçalar (proje üretimi)

| Parça | Üretici | Not |
|---|---|---|
| Gözlük (yuvarlak, dikdörtgen) | `tools/characters/blender/lab_bust.py` · `gozluk()` | Eğriden mesh, göz ve kulak noktalarına oturur |
| Küpe (halka, taş) | `lab_bust.py` · `kupe()` | Kulak memesi MPFB hedef köşelerinden bulunur |
| Kısa sakal | `tools/characters/blender/sakal.py` | Cilt dokusuna UV uzayında kıl gölgesi |
| Saç rengi | `lab_bust.py` · `sac_boya()` | CC0 saç dokusunun yeniden renklendirilmesi |
| Kesit kapağı | `lab_bust.py` · `kes()` | Fildişi, alçı büst görünümü |

## Topluluk paketleri

Kullanılmadı. CC-BY paketleri (ör. Glasses 02, Hats 03/04, Hair 02/03) ayrı kayıt ve atıf gerektirir. Eklenirse bu bölüme paket, yazar, sürüm, lisans ve özet yazılacak.

## Dağıtım durumu

Deneme GLB'leri `tools/characters/output/lab` altında, Git dışında. Yalnız geliştirmede `/lab-modeller/` üzerinden sunulur. Üretim derlemesinde rota 404 döner ve dosyalar pakete girmez. Ham kaynaklar `assets-source/` altında, Git dışında.

## Portre standardı

| Kural | Değer |
|---|---|
| Birim ve eksen | Metre. glTF +Y yukarı, yüz +Z |
| Pivot | X=0 göz ortası, Z=0 boyun eklemi, Y=0 kesim düzlemi |
| Göz hattı | Y = 0,30 m (tüm büstlerde aynı) |
| Kesim | Altta Y=0, yanlarda X = ±0,215 m, fildişi kapak |
| Ölçek | Gerçek insan ölçüsü, yeniden ölçeklenmez |
| Tabla LOD | Decimate 0,3 · doku ≤512 px · WebP q80 · ~4–6k üçgen |
| Yakın LOD | Tam mesh · doku ≤1024 px · WebP q80 · ~14–19k üçgen |
| Alfa | Cilt ve giysi opak; saç, göz ve fötr MASK; kaş ve kirpik BLEND |
| Yeniden üretim | `pnpm models:setup` bir kez, sonra `pnpm models:lab`. İki çalıştırmada 12/12 GLB bayt bayt aynı. |

## Faz 08 · Katalog üretimi (500 kimlik)

Ek CC0 varlıklar (aynı sistem paketi): bob02, short01/04, long01, ponytail01, male_casualsuit01, male_casualsuit06, male_elegantsuit01, female_casualsuit01, female_elegantsuit01, female_sportsuit01, fedora01, tüm eyebrow001–012, eyelashes01–04, göz dokuları (brown, brownlight, green, blue, grey), 18 cilt dokusu. Kullanılmayanlar: afro01 (alfa testinde bozuk), bob01/braid01/short02/short03 (gözü kapatır veya saç çizgisi bozuk).

Özgün üretim (proje, `tools/characters/blender/bust.py`):

| Parça | Yöntem |
|---|---|
| Kısa kıvırcık saç | Kafa derisi yüzlerinden türetilen kabarık kabuk + numpy ile üretilen kıvrım dokusu |
| Küt perçem | bob02 perçeminin kaş üstünde düz kesime sabitlenmesi (CC0 uyarlama) |
| Topuz | ponytail01 kuyruğu kırpılır, saç dokulu küre eklenir (CC0 uyarlama + özgün) |
| Balıkçı yaka | Boyun profilini izleyen halka mesh |
| Bıyık | `sakal.py` bıyık bölgesi, cilt dokusuna UV'de boyama |
| Giysi ve saç rengi | CC0 dokuların parlaklık korunarak renklendirilmesi |

Yayın dosyaları: `tools/characters/output/katalog/v1/kNNNN-{tabla,yakin}.glb` (meshopt + nicemleme) ve içerik özetli `dokular/*.webp`. Genel manifest `server/katalog/model-manifest.v1.json` parça başına lisans içerir; kaynak yolları ve üretim parametreleri yalnız yerel `durum.json` ve `uretim.v1.json` içindedir (Git dışı).

## Faz 09 · Görsel düzeltmeler

| Parça | Değişiklik |
|---|---|
| Sakal / bıyık | UV boyama yerine yüz bölgesinden (ağırlık ≥0,3) türetilen ince kabuk (`sakal.py sakal_kabugu`), özgün kıl dokusu; renk saç tonundan (`KIL_RGB`) |
| Gözlük | Çerçeve kalınlaştırıldı; renk tene göre koyu ya da parlak palet |
| Küpe | Halka ve taş büyütüldü |
| Balıkçı yaka | Boynu saran tüp, üst renginin koyu tonu |
| Fötr | Şapkalıda saç üretilmez (saç taşması giderildi) |
