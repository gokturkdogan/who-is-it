# Gerçek telefon kontrol listesi (Faz 09)

Durum: **BEKLİYOR (insan incelemesi yapılmadı).** Aşağıdaki sonuçlar doldurulmadan "geçti" sayılmaz.

## Hazırlık

- İki gerçek telefon (biri orta sınıf Android, biri iPhone), tam parlaklık ve %50 parlaklık.
- `pnpm dev` + aynı Wi-Fi, ya da yayın önizlemesi. `/lab/inceleme?grup=N` (küçük ve büyük) ve gerçek bir el (`/lab/yerel` veya oda).
- Her denemede kişi ve telefon modeli not edilir.

## Sorular

| # | Kontrol | Nasıl | Sonuç |
|---|---|---|---|
| 1 | Küçük kartlardan iki belirgin soruya rahat yanıt | Rastgele bir tabla açılır. "Gözlük takıyor mu?" ve "Yüzünde bıyık ya da sakal var mı?" için 20 kartın her birine 10 sn içinde yanıt verilir. Hatalı kart sayısı yazılır. | ☐ |
| 2 | Yakınlaştırmada aynı yüz | 5 kartta uzun basışla inceleme açılır. Küçük karttaki kişiyle aynı kişi olduğu (saç, aksesuar, yaka, renk) doğrulanır. | ☐ |
| 3 | Üç farklı tablada benzer kişiler karışıyor mu | Üç ayrı el açılır. Her tablada "bu iki kişi karışabilir" denen çiftler yazılır. | ☐ |
| 4 | Gözlük biçimi | Yuvarlak ve köşeli çerçeve küçük kartta ayırt ediliyor mu? (Asistan incelemesinde ince bulundu.) | ☐ |
| 5 | Küçük aksesuar | Taş küpe ve bıyık küçük kartta görülüyor mu? Koyu tende koyu bıyık/sakal özellikle: k0049, k0067, k0102, k0200, k0215, k0223, k0300, k0375, k0405, k0446, k0485 (asistan incelemesinde düşük karşıtlık). | ☐ |
| 6 | Ten ve ışık | Koyu ve açık tenlerde yüz karanlık veya yanık görünüyor mu? %50 parlaklıkta tekrar. | ☐ |
| 7 | Renk ayrımı | Üst renkleri (kırmızı, mavi, yeşil, sarı, mor, gri) ve saç tonları gün ışığında ayırt ediliyor mu? | ☐ |
| 8 | Kapanan kart | Kapalı kartın arkasındaki sembol ve ad okunuyor mu? | ☐ |

## Kayıt

Sonuçlar ve fotoğraflar `docs/ilerleme/kanit/09/telefon/` altına; bulunan kusurlar kimlikleriyle `docs/ilerleme/09.md` "Açık" bölümüne yazılır.

## Faz 10 · Performans (gerçek cihaz)

Durum: **BEKLİYOR.** Masaüstü emülasyon sonuçları `docs/ilerleme/10.md` içindedir; telefon sonucu yerine geçmez.

| # | Kontrol | Nasıl | Sonuç |
|---|---|---|---|
| P1 | Kare süresi p95 ≤33 ms | Orta sınıf Android + Chrome uzaktan hata ayıklama, Performance kaydı: 7 kart kapat, incelemede döndür | ☐ |
| P2 | Dokunma p95 ≤100 ms | Aynı kayıtta INP / Event Timing | ☐ |
| P3 | Bellek | 10 ardışık el ve 2 dakikalık inceleme sonrası `chrome://inspect` bellek; sekme yeniden yükleniyor mu? | ☐ |
| P4 | Bağlam kaybı | Uygulamalar arası geçiş, ekran kilidi, düşük güç modu; tabla geri geliyor mu? | ☐ |
| P5 | Yavaş ağ | Gerçek 4G/3G'de ilk yüz ve tam tabla süresi | ☐ |
| P6 | iPhone Safari | Aynı ölçümler; `WEBGL_multi_draw` var mı (yoksa çağrı sayısı) | ☐ |
