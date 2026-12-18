# İşletim

Bu belge hiçbir gizli değer içermez. Değerler yalnız `.env.local` (yerel, Git dışı) ve Vercel ortam değişkenlerinde durur.

## Ortamlar

| Ortam | Veritabanı | Not |
|---|---|---|
| Yerel geliştirme (`pnpm dev`) | yok (`nuxt dev`, `.env.local`'i yüklemez) | Lab ekranları bellek içi hakemle çalışır. |
| Yerel testler | yerel Postgres (`DATABASE_URL_TEST` → `kimsakli_test`, `kimsakli_e2e`) | Araçlar yerel olmayan test adresini reddeder. |
| Yerel DB komutları ve araçlar | Neon (`.env.local` → `DATABASE_URL`, `DATABASE_URL_DIRECT`) | `db:migrate`, `db:clean`, `tools/yayin/db-ozet.mjs`, `db-duman.mjs` |
| Vercel Preview ve Production | Neon, tek dal (production), eu-central-1 | Sahibin kararı: önizleme de canlı veritabanını kullanır. |

## Yapılandırma (Vercel → Environment Variables)

| Ad | Production | Preview | Açıklama |
|---|---|---|---|
| `DATABASE_URL` | ✓ | ✓ | Neon **pooled** adres, `sslmode=verify-full&channel_binding=require`. Sır. |
| `KS_SITE_KOKENI` | ✓ `https://<alan adı>` | boş | Yazma isteklerinde tek güvenilir köken (CSRF). |
| `CRON_SECRET` | ✓ (≥16 karakter, rastgele) | boş | Vercel Cron bunu `Authorization: Bearer` olarak gönderir. Boşsa temizlik ucu 404 döner. |
| `KS_BAKIM` | boş (bakımda `1`) | boş | Bakım modu (aşağıda). |
| `DATABASE_URL_DIRECT`, `DATABASE_URL_TEST`, `KS_CEREZ_GUVENLI` | **ekleme** | **ekleme** | Yalnız yerel. `KS_CEREZ_GUVENLI` Vercel'de olursa `__Host-` çerez kapanır. |

**Diğer ayarlar**

- **Bölge:** `vercel.json` → `fra1`.
- **Zamanlanmış temizlik:** `vercel.json` → her gün 03:30 UTC'de `GET /api/cron/temizle`.
- **Çerez:** `__Host-ks`; `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. Dil çerezi `ks-dil` yalnız dil taşır.

## Yayın sırası

1. Gerekirse migration: `pnpm db:migrate` (yerelden, direct adresle). Migration geriye uyumlu olmalı: önce yeni kolon veya tablo eklenir, eski kod bozulmaz.
2. `pnpm verify:release` → `Otomatik: GEÇTİ`. Manuel kanıtlar ayrıca gerekir.
3. Modeller: `pnpm models:publish -- --hedef public` → `public/modeller/v1` commit edilir (126,4 MB).
4. Push → Vercel Preview. `docs/vercel-onizleme.md` §6'daki iki telefon kabul akışı uygulanır.
5. Production'a geçiş. **Bu adım açık yayın talebi ister.** Ardından canlı duman testi yapılır: iki bağımsız oturum, katılım, sıra, yenileme, tahmin, rövanş.

## Geri dönüş

- **Önceki sürüm varsa:** Vercel → Deployments → son çalışan sürüm → *Instant Rollback*. Kod anında döner.
- **İlk yayında ya da hızlı durdurma gerekince:** `KS_BAKIM=1` eklenip yeniden dağıtılır.
  - Bütün sayfalar iki dilli bakım sayfası (503, `Retry-After: 600`), API 503 döner.
  - `/api/health`, `/_nuxt` ve `/modeller` açık kalır. Oda verisine dokunulmaz.
  - Geri açmak için değişken kaldırılıp yeniden dağıtılır.
  - Doğrulama: `node tools/yayin/bakim-cron.mjs` (`verify:release` içinde).
- **Veritabanı geri dönmez.** Kod geri alınsa da şema ve veri olduğu gibi kalır. Bu yüzden migration'lar geriye uyumlu yazılır.
  - Migration'dan önce Neon'da zamanı not edin.
  - Gerekirse Neon'un *Restore / Branch from point in time* özelliği planın geçmiş penceresi içinde kullanılır.
- **Modeller:** eski sürüm modelleri (`/modeller/v1/...`) aktif odalar bitmeden silinmez. Oda ömrü her hamlede en çok 120 dakika uzar; yeni sürüm (`v2`) yayından sonra eskiler en az 24 saat korunur.

## 500 karakteri yeniden üretme

Yalnız geliştirici bilgisayarında. Vercel'de Blender çalışmaz.

```
pnpm models:setup                      # Blender 5.3 + MPFB 2.0.18 + CC0 varlıklar
pnpm characters:build -- --from 1 --to 500
pnpm characters:verify                 # GLB bütünlüğü, LOD, lisans, yüz tekilliği → manifest
pnpm characters:review                 # 25 inceleme sayfası; görsel inceleme
node tools/characters/onayla.mjs       # inceleme notlarından onay kaydı
pnpm catalog:build && pnpm catalog:check
pnpm characters:similarity             # benzerlik ve tabla içi karışma
pnpm models:publish -- --hedef public  # yayın kopyası (özet doğrulamalı)
```

- Model içeriği değişirse adres özeti (`?v=`) değişir ve önbellek kendiliğinden yenilenir.
- Kimlik veya katalog yapısı değişirse yeni sürüm `v2` yanına yazılır. Katalog sürümü değişince eski odalar 410 ile kapanır.

## Lisans kayıtları

- **3B parçalar:** `docs/varliklar.md`, ayrıca `server/katalog/model-manifest.v1.json` içinde parça başına lisans (CC0 MakeHuman sistem varlıkları + proje üretimi). Kaynağı belirsiz parça `characters:verify` ile 0.
- **Font:** Nunito (OFL-1.1).
- **Bağımlılıklar:** `pnpm licenses list --prod`. Copyleft zorunluluğu yok. `node-forge` için BSD-3-Clause seçilir.

## Temizlik

- **Otomatik:** Vercel Cron günde bir kez temizlik ucunu çağırır. Silinenler:
  - süresi 60 dakikadan uzun süre önce dolmuş odalar,
  - süresi geçmiş komut kayıtları ve davetler,
  - 1 saatten eski istek sınırı sayaçları.
  
  Silme sınırlı gruplarla, en çok ~8 saniye sürer.
- **Elle:** `pnpm db:clean`.

## Ölçüm (kişisel veri toplamadan)

| Ölçü | Nereden |
|---|---|
| Açık/oynanan oda, son 24 saatte oda ve komut, sınır sayaçları, bağlantı sayısı, veritabanı boyutu | `node tools/yayin/db-ozet.mjs` (salt okunur, yalnız sayılar) |
| Hata oranı | Vercel → Logs: 5xx oranı. Uygulama yalnız hata kodu yazar (`Beklenmeyen API hatası: <kod>`); istek yolu, çerez, davet veya hedef yazmaz. |
| Bağlantı sayısı | Fonksiyon örneği başına havuz en çok 3, Neon pooled (pgbouncer). `db-ozet` → `uygulama_baglantisi`. |
| Oda başı sorgu | Oynanan oda ≈ 40 sorgu/dk (bekleyen 34 + aktif 6). Gizli sekmede 0. 5 dk sessizlikte ×4 seyrek, 20 dk'da durur. |
| Model trafiği | Oyuncu-el başına ≈ 3 MB (ilk sahne ≈ 3,6 MB, sıcak açılış 0). Hobby aylık 100 GB ≈ 33 000 oyuncu-el (adil kullanım). Vercel → Usage → Fast Data Transfer. |

## Güvenlik notları

**Veritabanı rolü**

- Uygulama şu an veritabanı sahibi rolüyle (`neondb_owner`) bağlanıyor.
- Önerilen: yalnız gerekli tablolarda `SELECT, INSERT, UPDATE, DELETE` yetkisi olan ayrı bir uygulama rolü. Migration sahibi rolle yerelden yapılır.
- Bu, proje sahibinin onayıyla yapılacak bir değişikliktir.

**Parola ve başlık güveni**

- Neon parolası daha önce sohbete yapıştırıldı. Rolün parolası yenilenip `.env.local` ve Vercel'de güncellenmeli.
- `x-forwarded-for` yalnız Vercel arkasında güvenilirdir.
