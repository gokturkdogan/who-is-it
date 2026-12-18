# Yayın kontrolü

Yayın öncesi tek otomatik komut: **`pnpm verify:release`**.

- Ön koşullar: yerel Postgres (`DATABASE_URL_TEST`), `pnpm models:publish` çıktısı, Playwright Chromium + WebKit.
- Sonuç dosyası: `docs/ilerleme/kanit/11/verify-release.json`. Adım günlükleri: `test-results/verify-release/NN.log`.
- Adımlar sırayla çalışır. Biri kırılsa da kalanlar çalışır, çıkış kodu 1 olur.
- Şunlar başarı sayılmaz: DB'nin olmaması, beklenmeyen gerekçeyle atlanan test, ağ yokken okunamayan bağımlılık denetimi.

## Otomatik adımlar

| # | Adım | Komut (yeniden test) | Ne kanıtlar |
|---|---|---|---|
| 1 | Kurallar, tip, lint, birim | `pnpm check` | Hakem kuralları, görünüm gizliliği (rakip gizlisi değişince görünüm aynı), katalog kuralları |
| 2 | Katalog | `pnpm catalog:check` | 500 tarif güncel, onaylı küme onay kaydıyla aynı |
| 3 | Dağıtım | `pnpm test:deal` | 10 000 el + 4×1 000 el geçerli, onaylı 500'ün hepsi seçilebilir |
| 4 | 3B bütünlük | `pnpm characters:verify` | 500/500 GLB geri okunuyor, iki LOD aynı parçalar, lisans kaydı, yüz tekilliği |
| 5 | Yayın modelleri | `pnpm models:publish` | Yalnız onaylı modeller ve dokular; her dosya manifestteki SHA-256 ile aynı; fazla dosya yok |
| 6 | DB | `pnpm test:db` | Eşzamanlı katılım ve devirde tek kazanan, işlem kimliği tekrarı ve çakışması, yarım transaction, süre |
| 7 | Build | `pnpm build` | Üretim derlemesi |
| 8 | Paket taraması | `node tools/yayin/paket-tara.mjs` | Yalnız izinli 9 API rotası (temizlik ucu dahil). Lab/debug yolu, test DB adı, test RNG'si, ölçüm kancası, `.env.local` değerleri, herkese açık kaynak haritası, özel üretim dosyaları yok |
| 9 | Sunucu günlüğü | `node tools/yayin/log-tara.mjs` | Tam el ve 400–415 hataları oynatılır. Günlükte ham davet, çerez değeri, gizli kişi, oda kimliği, istek yolu yok |
| 9b | Geri dönüş ve temizlik | `node tools/yayin/bakim-cron.mjs` | Bakım modu: sayfalar iki dilli 503, API 503, sağlık ve statik açık, oda verisi değişmez. Temizlik ucu: sırsız 404, yetkisiz 401, süresi geçmiş odayı siler, geçerli odaya dokunmaz. |
| 10 | Tarayıcı | `pnpm test:e2e` | Chromium + WebKit, 4 ekran, üretim derlemesi (aşağıdaki matris) |
| 11 | Lab | `pnpm test:lab` | Yüklenemeyen ve bozuk GLB, Tekrar yükle, bütçe, gizli sekme, bağlam kaybı, yerel tam el |
| 12 | Bağımlılıklar | `pnpm audit --prod --json` | Çalışan pakette (`.output/server/node_modules` ve istemci) yüksek/kritik açık 0 |

## Vaka matrisi (Faz 11)

**Tam oyun ve dokunma**

| Vaka | Test |
|---|---|
| Başlangıçtan çift rövanşa tam oyun; doğru ve yanlış tahmin; 8 proje | `tests/e2e/tam-oyun.spec.ts` |
| Tek kart kalması (otomatik sonuç yok), tümünü kapatma (tahmin kapalı) | `tam-oyun.spec.ts` |
| Önceki sırada kapatılanı geri açma, tahminden vazgeçme | `tam-oyun.spec.ts` |
| Dokunma iptali, odak kaybı, ekran kilidi (görünürlük) | `tam-oyun.spec.ts` |
| Mikrofon/kamera hiç istenmiyor, CSP ihlali 0, sayfa hatası 0 | `tam-oyun.spec.ts` |

**Yetki ve çakışma**

| Vaka | Test |
|---|---|
| Üçüncü katılımcı, kullanılmış davet, önizleme botu | `api.spec.ts`, `davet-akisi.spec.ts` |
| Aynı davetle aynı anda iki katılım | `yetki.spec.ts` (+ `tests/db`) |
| Oturum kaybı, üye olmayan oturum, başka oda kimliği | `yetki.spec.ts` |
| Yanlış sırada komut, bozuk gövde, şema dışı alan | `yetki.spec.ts` |
| Aynı işlem kimliğiyle farklı içerik | `yetki.spec.ts` (+ `tests/db`) |
| Süresi dolan oda, katalog sürümü değişen oda | `yetki.spec.ts` |
| Bu vakalarda oda kaydı (sürüm + oyun + koltuklar) değişmiyor | `yetki.spec.ts` (DB karşılaştırması) |
| Eşzamanlı iki sekme | `oyun-akisi.spec.ts` |

**Gizlilik**

| Vaka | Test |
|---|---|
| Rakip gizlisi değişince oyuncunun gördüğü her şey aynı: HTTP, SSR + Nuxt yükü, erişilebilirlik ağacı, data/aria nitelikleri, model URL'leri, istek sırası ve önceliği, hata gövdeleri | `gizlilik.spec.ts` → `kanit/11/gizlilik-karsilastirma.json` |

**Bağlantı ve kaynak**

| Vaka | Test |
|---|---|
| Çevrimdışı devir, kayıp yanıt, sayfa yenileme | `oyun-akisi.spec.ts` |
| Geç gelen sorgu (eski sürüm) | `api.spec.ts` (sürüm uzlaşması), `useOyun` sürüm koruması |
| Devir sırasında kapanan sekme | `tam-oyun.spec.ts` |
| Context kaybı, bozuk GLB, yüklenemeyen GLB | `tests/lab/kaynak.spec.ts` |
| Üretimde lab yok; yalnız onaylı modeller, manifest özetiyle, `immutable` | `lab-kapali.spec.ts` |

## Başlıklar

| Yol | Başlık |
|---|---|
| HTML | `cache-control: private, no-cache`. CSP: `default-src 'self'`; betik için `'self' 'wasm-unsafe-eval'` + satır içi betik özetleri (`unsafe-inline` yok); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `connect-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'self'` |
| Tüm yanıtlar | `referrer-policy: no-referrer`, `x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`, `permissions-policy: camera=(), microphone=(), geolocation=()` |
| `/api/*` | `cache-control: private, no-store`, `vary: Cookie` |
| `/modeller/v1/*`, `/_nuxt/*` | `public, max-age=31536000, immutable`. Dokular özetli adla, modeller `?v=<özet>` ile istenir. |

## Bağımlılıklar ve varlık kaynakları

**Açıklar**

- Çalışan pakette yüksek/kritik açık yok.
- `pnpm audit` 21 yüksek ve 3 orta bulgu raporluyor. Hepsi derleme aracı zincirinde: `nuxt › nitropack › @vercel/nft › node-pre-gyp › tar` ve `minimatch`. Bu paketler `.output` içinde yok.
- Bunlar derleme makinesi için düşük risk. Nuxt güncellemesiyle kapanacak.

**Lisanslar**

- Üretim bağımlılıkları: MIT, ISC, Apache-2.0, BSD, BlueOak, MPL-2.0, CC0, CC-BY-4.0 ve OFL-1.1 (Nunito).
- `node-forge` çift lisanslı (`BSD-3-Clause OR GPL-2.0`); BSD-3-Clause seçilir.
- Copyleft zorunluluğu yok.

**3B varlıklar**

- Her parçanın lisansı manifestte ve `docs/varliklar.md`'de kayıtlı: CC0 MakeHuman sistem varlıkları ve proje üretimi.
- Kaynağı belirsiz parça 0 (adım 4).

## Manuel kanıtlar (otomatik sonuca dahil değil)

| Kanıt | Durum |
|---|---|
| Gerçek telefon: görsel (Faz 09) ve performans (Faz 10) | BEKLİYOR (`docs/telefon-kontrol-listesi.md`) |
| İnsan görsel onayı | BEKLİYOR (`onay.v1.json`: `insanOnayi: false`) |
| Vercel önizleme: gerçek TLS, `__Host-` çerez WebKit/Safari'de, iki telefon | BEKLİYOR (Faz 12) |

## Bilinen eksikler ve riskler

- **Model barındırma.** `.yayin/` Git dışı. Vercel'e yayın modellerinin nasıl taşınacağı Faz 12'de seçilecek (ör. CLI yüklemesi ya da Git LFS). Ücretli servis kullanıcı onayı olmadan eklenmez. Vercel build modelleri yeniden üretmemeli.
- **WebKit ve çerez.** WebKit http'de `Secure` çerez saklamaz. Yerel WebKit testleri aynı derlemenin `KS_CEREZ_GUVENLI=0` ile açılmış sunucusunda koşar. `__Host-` çerezin WebKit'te çalıştığı gerçek TLS'te doğrulanacak.
- **`x-forwarded-for` güveni.** IP başına istek sınırı bu başlığı okur. Vercel bu başlığı kendisi koyar; Vercel dışında bir ters vekil arkasında çalıştırılırsa yeniden değerlendirilmeli.
- **Katalog sürümü.** Katalog sürümü değişirse aktif odalar kapanır (410, "süresi doldu" ekranı). Eski sürümü sürdüren çoklu katalog desteği yok.
- **Canlı servis.** Canlı servislerde yük testi yapılmadı (bilinçli).
