# Vercel önizleme yönergesi

Vercel adımları proje sahibince yapılacak; bu belge onlar için yazıldı. Hiçbir sır bu belgeye, sohbete ya da URL'ye yazılmaz.

## 1. Veritabanı (hazır)

- **Neon:** tek dal (production), AWS eu-central-1 (Frankfurt), PostgreSQL 18.7, `neondb`.
- **Şema:** migration `0000_oda_temeli` + `0001_api_oturum` uygulandı. 5 tablo, 50 kısıt, 12 indeks.
- **Yerel bağlantı dosyası:** `.env.local` (Git dışı, yalnız sahibi okuyabilir). Tek veritabanı: geliştirme, önizleme ve canlı aynı Neon veritabanını kullanır; yalnız testler (`DATABASE_URL_TEST`) yerel kalır.
  - `DATABASE_URL`: pooled adres.
  - `DATABASE_URL_DIRECT`: direct adres, yalnız migration için.
  - `sslmode=verify-full`.
- **Sonraki migration'lar** yerelden, kontrollü uygulanır: `pnpm db:migrate`. Vercel build'i migration çalıştırmaz.
- **Karar (proje sahibi):** önizleme ayrı Neon dalı kullanmaz. Önizlemede açılan odalar canlıyla aynı veritabanına yazılır. Odalar süreyle kapanır, ama silinmeleri için `pnpm db:clean` çalıştırılmalı; Vercel'de zamanlanmış temizlik yok.

## 2. Vercel proje ayarları

| Ayar | Değer |
|---|---|
| Framework | Nuxt (otomatik). Build komutu `pnpm build`. Çıktı Nitro `vercel` preset'i (otomatik). |
| Kök dizin | depo kökü |
| Node / pnpm | `package.json` → `engines.node >=24 <25` (fonksiyon `nodejs24.x`), `packageManager: pnpm@10.28.2` |
| Bölge | `vercel.json` → `fra1` (Neon ile aynı bölge) |
| Önizleme koruması | **Açık kalsın** (Vercel Authentication). Kapatılmaz. |

## 3. Ortam değişkenleri (Vercel → Settings → Environment Variables)

| Değişken | Preview | Production | Not |
|---|---|---|---|
| `DATABASE_URL` | Neon **pooled** adres | Aynı (tek dal kararı) | Sır. Public runtime config'e konmaz. |
| `KS_SITE_KOKENI` | **boş bırak** | `https://<canlı alan adı>` | Önizleme adresleri değişken; Vercel Host'u kendisi belirler. Canlıda sabit köken zorunlu. |
| `DATABASE_URL_DIRECT` | ekleme | ekleme | Yalnız yerel migration. |
| `KS_CEREZ_GUVENLI` | **ekleme** | **ekleme** | Yalnız yerel http testi içindir. Vercel'de `__Host-` + `Secure` çerez kullanılır. |
| `DATABASE_URL_TEST` | ekleme | ekleme | Yalnız yerel testler. |

## 4. 3B modeller (karar gerekli)

Modeller 1 512 dosya ve 126,4 MB tutuyor: tabla 32 MB, yakın 76 MB, doku 18 MB. `.yayin/` Git dışında olduğu için Vercel'in Git build'i modelleri bulamaz; Vercel build'i modelleri yeniden üretmemeli.

**Seçenekler**

| Yol | Durum |
|---|---|
| **A. Git ile (önerilen, ücretsiz)** | `pnpm models:publish -- --hedef public` → `public/modeller/v1`. Bu klasör commit edilir ve Git ile dağıtılır. Vercel Git build çıktısı için açık bir boyut sınırı belgelenmemiş. Depo bu kadar büyür; dosyaların hepsi 1 MB'tan küçük. |
| B. `vercel deploy` (CLI) | Hobby'de kaynak yükleme sınırı 100 MB → **sığmaz**. Pro'da 1 GB (ücretli). |
| C. Harici depolama (Blob/R2) | Yeni servis, ücret ve CSP/CORS değişikliği gerekir. Onay olmadan yapılmaz. |

**A yolunun işleyişi**

- `public/modeller` varsa derleme onu kullanır, `.yayin` kopyasını sunmaz.
- `/modeller/**` için `immutable` başlığı `routeRules` ile Vercel CDN'e de geçiyor (yerel `NITRO_PRESET=vercel` derlemesinde `config.json`'da doğrulandı).

## 5. Yerel Vercel benzetimi (yapıldı, dağıtım yok)

**`NITRO_PRESET=vercel pnpm build`**

- Tek sunucu fonksiyonu `__fallback.func`: 5,4 MB, `nodejs24.x`.
- Statik: 1 537 dosya, 1 000 GLB.
- `/modeller` ve `/_nuxt` için `public, max-age=31536000, immutable`.

**Tarama (568 metin dosyası)**

- `.env.local` ve o sırada ayrı duran Neon dosyasının değerleri, parolalar, Neon host adı: 0.
- Lab yolu, test DB adı: 0.
- Kaynak haritası: 0.

## 6. Önizleme kabul akışı (iki kişi, ~2 dakika)

**Hazırlık**

- İki telefon önizleme URL'sine erişebilmeli. Önizleme koruması açık olduğu için iki yol var:
  - Her iki kişi de Vercel takımına üye olup giriş yapar.
  - Vercel'in "Shareable Link" özelliği kullanılır.
- Önizleme anahtarı URL'ye yazılmaz, sohbete yapıştırılmaz.
- Biri iPhone Safari, diğeri Android Chrome olsun.

**Adımlar**

1. **Telefon 1:** Ana sayfa → "Oda kur". QR kodu göster.
2. **Telefon 2:** QR'ı okut → "Odaya katıl" → "Hazırım". **Telefon 1:** "Hazırım".
3. Her iki telefonda 20 kart ve yüzler görünüyor; "görsel yüklenemedi" yok.
4. Sırası gelen: "Karakterime bak" basılı tut (yüz açılır), bırak (gizlenir).
5. Beş kart kapat. Sayfayı yenile → kapalılar korunuyor (15 / 20).
6. Telefonu **yan çevir**, düzen 5×4 veya 10×2'ye geçiyor; geri çevir.
7. "Sırayı ver". Karşı telefonda "Sıra sende" çıkıyor. Ekranın üstündeki sayı kendi tablasını gösterir.
8. Bir telefonu **arka plana al** (ana ekrana dön), 10 sn sonra geri gel: oyun güncel.
9. Sırası gelen "Tahmin et" → bir kart → onay. İki telefonda tutarlı sonuç.
10. İkisi de "Tekrar oyna" → yeni el, başlama sırası değişmiş.

**Kayıt**

- Her telefonda Safari/Chrome sürümü, cihaz modeli, sorunsuz adımlar ve sorunlu adım numarası not edilir.
- Sonuçlar `docs/ilerleme/kanit/12/telefon/` altına yazılır.
- Yalnız bu kayıt gerçek cihaz onayıdır.

## 7. Önizlemede ayrıca kontrol edilecekler (TLS ile)

- **Çerez:** `__Host-ks` çerezi `Secure; HttpOnly; SameSite=Lax; Path=/`. Safari'de oturum korunuyor.
- **Davet bağlantısı:** önizleme alan adıyla aynı köken.
- **Sıkıştırma:** `/_nuxt/*.js` brotli/gzip ile geliyor. Model URL'leri `?v=` ile, `immutable` başlığıyla dönüyor.
- **Build kimliği:** sayfa kaynağında `buildId` var. Bu kimlik, katalog `v1` ve şema `0001_api_oturum` rapora yazılır.
