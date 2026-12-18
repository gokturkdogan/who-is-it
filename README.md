# who-is-it · Kim Saklı?

İki oyuncu, iki telefon ve gizli birer yüz. Soru ve cevaplar yüz yüze söylenir. Oyuncular 3B tablada kartları kapatır, sırayı devreder ve kesin tahmin yapar.

Faz 00 tamam: Nuxt 4 temeli, ana ekran, `/api/health` ve test komutları kurulu. Faz 01: Blender + MPFB ile 6 deneme büstü ve `/lab/portre`. Faz 02: 500 tariflik katalog ve sunucu dağıtıcısı. Claude Code ayarları, 14 faz ve çevrimdışı dağıtım deneyi yerinde. Üretim modelleri, oda sunucusu ve canlı yayın sonraki fazlardadır.

## Geliştirme

Gerekenler: Node 24 (`.nvmrc`), pnpm 10.28 (`packageManager` alanı, `corepack enable` ile).

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium   # yalnız ilk e2e öncesi
pnpm dev                                # http://localhost:3000
```

| Komut | İşlev |
|---|---|
| `pnpm check` | ESLint, Nuxt typecheck ve Vitest birim testleri |
| `pnpm build` | Üretim derlemesi (`.output/`) |
| `pnpm test:e2e` | Derleyip 390×844 ve 360×740 mobil Chromium ile Playwright testleri |
| `pnpm dev` | Geliştirme sunucusu |
| `pnpm test:lab` | Yerel oyun akışı, 4 ekran boyutu (dev sunucusu, `/lab/yerel`) |
| `pnpm test:db` | PostgreSQL entegrasyon ve yarış testleri (`DATABASE_URL_TEST`, yerel) |
| `pnpm db:migrate` / `db:clean` | Migration'ı direct adresle uygular / süresi geçen kayıtları temizler |
| `pnpm test:deal` | 10.000 el dağıtım testi ve rapor (`docs/ilerleme/kanit/02`) |
| `pnpm catalog:build` / `catalog:check` | 500 tariflik kataloğu üretir / güncelliğini denetler |
| `pnpm characters:build -- --from 1 --to 20` | Katalog karakterlerini üretir (`--id k0042`, `--zorla`); güncel olanları atlar, kaldığı yerden devam eder |
| `pnpm characters:verify` | 500 kimliği doğrular, `server/katalog/model-manifest.v1.json` yazar |
| `pnpm characters:review [grup…]` | 25 inceleme sayfasını (20'lik, küçük / büyük önden / büyük çapraz) `tools/characters/output/inceleme/` altına çeker; sayfa `/lab/inceleme?grup=N` (yalnız dev) |
| `pnpm characters:similarity` | 124 750 çiftte yüz geometrisi ve kostümlü portre benzerliği, 10.000 elde tabla içi karışma; `docs/ilerleme/kanit/09` |
| `node tools/characters/onayla.mjs` | İnceleme notlarından `tools/characters/katalog/onay.v1.json` yazar; sonra `catalog:build` onaylıları oyuna açar |
| `pnpm perf:measure -- <etiket> [--hizli]` | Faz 10 kaynak ölçümü (soğuk/sıcak açılış, ağ kaydı, kare ve dokunma p95, 10 el, gizli sekme, bağlam kaybı, yavaş ağ, başarısız dosya); `docs/ilerleme/kanit/10/olcum-<etiket>.json`. Masaüstü Chromium + mobil emülasyonu |
| `pnpm models:publish` | Onaylı karakterlerin GLB'lerini ve dokularını manifest özetiyle doğrulayıp `.yayin/modeller/v1`'e kopyalar; üretim derlemesi bunları `/modeller/v1` altında sunar |
| `pnpm verify:release` | Yayın öncesi tek otomatik doğrulama (kurallar, dağıtım, 3B bütünlük, DB, build, paket ve günlük taraması, Chromium + WebKit, lab, bağımlılıklar). Manuel kanıtlar ayrı listelenir. Bkz. `docs/yayin-kontrol.md` |
| `KS_ORTAM_DOSYASI=.env.neon.local pnpm db:migrate` | Migration'ı uzak (Neon) veritabanına direct adresle uygular; değerler yazdırılmaz |
| `KS_ORTAM_DOSYASI=.env.neon.local node tools/yayin/db-duman.mjs` | Yerel üretim derlemesiyle uzak veritabanına karşı iki oturumlu duman eli; yalnız kendi odasını siler. Vercel adımları: `docs/vercel-onizleme.md` |
| `pnpm models:setup` | Blender MPFB eklentisi ve CC0 varlık paketini hazırlar (Blender 5.3 gerekir) |
| `pnpm models:lab` | Faz 01 deneme büstlerini üretir, `/lab/portre` (yalnız dev) |
| `pnpm models:measure` | Lab ölçümü ve kanıt görüntüleri (masaüstü Chromium) |

### Yerel PostgreSQL

`.env.example` dosyasını `.env.local` olarak kopyala ve değerleri doldur. Yerel deneme için izole konteyner:

```bash
docker start kimsakli-pg   # ilk kurulum için docs/ilerleme/05.md
pnpm db:migrate            # konteyner verisi geçicidir (tmpfs); her başlatmada yeniden uygula
pnpm test:db
```

Kararlar: [docs/kararlar.md](docs/kararlar.md) · Varlıklar: [docs/varliklar.md](docs/varliklar.md).

## Başlangıç

1. Bu dosya, `.claude/`, `CLAUDE.md` ve `tools/` aynı kökte kalmalı. Mevcut Git deposunda bu dosyaların yanında `.git/` bulunmalı. Arşiv Git geçmişi veya anahtar içermez.
2. Terminalde bu dizindeyken Node 24 ile aşağıdaki doğrulamayı çalıştır. Paket kurulumu gerekmez.

```bash
node tools/claude/butce.mjs
```

3. Claude Code’da doğrudan **who-is-it** klasörünü aç. Önce `/ks-kontrol ayar` ile kontrol et. Ardından `/kim-sakli 00` ile ilk fazı başlat. Her komut yalnızca bir fazı uygular.

Başka bir projeye ek dizin olarak eski indirme klasörünü tanımlaman gerekmez. Eski toplu promptu ve ayrı yamayı kullanma. Komutlar görünmüyorsa [başlangıç rehberine](BASLA.md) bak.

## Yerel yardımcılar

| Komut | İşlev |
|---|---|
| `pnpm ks:check` | Kuralları, fazları ve başlangıç metni boyutlarını kontrol eder. |
| `pnpm ks:deal` | Örnek özellik verileriyle 10.000 el dağıtır. |
| `/kim-sakli durum` | Son faz kaydını özetler. |
| `/ks-incele` | Yerel kodu değiştirmeden inceleme yapar. |

[Ürün sözleşmesi](oyun-plani/URUN.md) · [Teknik kararlar](oyun-plani/UYGULAMA.md) · [İlerleme](docs/ilerleme/DURUM.md) · [Kaynaklar](oyun-plani/KAYNAKLAR.md)
