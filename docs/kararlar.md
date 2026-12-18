# Teknik kararlar

Kısa kayıt. Ayrıntı: [Ürün sözleşmesi](../oyun-plani/URUN.md) · [Teknik sınırlar](../oyun-plani/UYGULAMA.md).

## Oyun kuralları

- **Dağıtım:** 500 karakterlik katalogdan her elde tekrarsız 200 aday. A ve B için bu 200 içinden kesişimsiz 20 + 20 kart. Katalog ve 200'lük liste telefona inmez.
- **El ve sıra ayrımı:** El, yeni dağıtımla başlar, kesin tahminle biter. Sıra, tek oyuncunun eleme, devir ve tahmin hakkıdır. Sıra değişimi dağıtımı, kart konumlarını ve elemeleri korur.
- **Yanlış tahmin:** Doğru kesin tahmin eli kazandırır. Hatalı kesin tahmin o eli kaybettirir. Son kart kalınca otomatik sonuç yok.
- **Ses yok:** Sorular yüz yüze sorulur. Mikrofon, haricî ses, sohbet, soru listesi veya cevap düğmesi yok.
- **Sunucu hakem:** Gizli seçim, kurallar ve sonuç sunucuda. İstemci yalnız kendine izinli görünümü alır. Rakibin hedefi, elemeleri ve taslağı istemciye gitmez.

## 3B kalite hedefleri

- Tek WebGL2 renderer, Three.js ve gerçek glTF/GLB baş-omuz modelleri.
- Normal tablada açık kartların tamamı gerçek 3B model. Fotoğraf, billboard veya düz portre yok.
- 500 karakter tek yüzün renk varyantı olamaz. Görünüş özellikleri ayırt edilebilir olmalı.
- Kapanan kart yerinde menteşeyle yatar. Oyuncu animasyon bitmeden işlem yapabilir.
- Hedef cihaz: orta sınıf telefon. Ölçüm ve cihaz kanıtı ilgili fazda kaydedilir.

## Yığın (Faz 00)

| Karar | Gerekçe |
|---|---|
| Node 24.22.1, pnpm 10.28.2 | Kurulu sürümler. `engines` ve `packageManager` ile sabit. |
| Nuxt 4.7.1, Vue 3.5.47, vue-router 5.7.2 | Kararlı sürümler, tam sürümle kilitli. |
| TypeScript 6.0.3 | TS 7.0 kararlı JS API sunmuyor. vue-tsc 3.4.3 için 6.x gerekli. |
| Strict TS, `noUncheckedIndexedAccess` | Nuxt'ın ürettiği tsconfig'ler. Testler `tsconfig.tests.json` ile aynı kontrolde. |
| Yerel CSS, UI kütüphanesi yok | Palet CSS değişkenlerinde. |
| Nunito Variable (@fontsource, OFL) | Yerel sunulur, Türkçe glifler tam. |
| ESLint (@nuxt/eslint), Vitest, Playwright | `pnpm check` = lint + typecheck + birim test. E2E üretim derlemesine karşı. |
| `/api/health` → `{ "durum": "ok" }`, no-store | Ortam, sürüm, DB bilgisi yok. |

## Erişilebilirlik ve görünüm

- `lang="tr"`, `viewport-fit=cover`, safe area dolguları, `100vh` yedekli `100dvh`.
- Yakınlaştırma kapatılmaz. Odak halkası kayısı. `prefers-reduced-motion` desteklenir. Ana eylemler ≥44 px.
- Ölçülen kontrast: fildişi/petrol 11.0, mürekkep/fildişi 13.6, mürekkep/mercan 4.9, mürekkep/kayısı 9.7, kayısı/petrol 7.9. Fildişi/mercan 2.8 olduğu için metinde kullanılmaz.

## Ertelenenler

DB, oturum, oda, yayın hesabı ve 3B sahne sonraki fazlarda. Bu fazda hesap veya ücretli servis istenmedi.

## Faz 01 · 3B portre hattı

| Karar | Gerekçe |
|---|---|
| Blender 5.3.1 + MPFB 2.0.18 + CC0 sistem paketi | Gerçek insan oranlı taban, yüz hedefleri, CC0 web dağıtımı. Kayıt: [varliklar.md](varliklar.md). |
| Gözlük, küpe, kısa sakal özgün üretim | Sistem paketinde CC0 gözlük ve küpe yok, CC-BY paketlerden kaçınıldı. |
| İki LOD: tabla ≤512 px, yakın ≤1024 px, WebP | 6 tabla büstü 2,1 MB. Draco ve KTX2 ölçüm sonrasına bırakıldı. |
| Alfa: cilt ve giysi opak, saç MASK + alphaToCoverage | BLEND sıralama hatası yüzü siyah gösteriyordu. |
| Three.js 0.187.0, tek renderer, ortografik kamera, isteğe bağlı çizim | Boşta GPU çalışmaz. Klonlar geometri ve malzeme paylaşır. |
| Lab yalnız geliştirmede | `$production` kancası /lab sayfalarını çıkarır, model rotası 404 döner. |
| Üretilen GLB Git dışı | `pnpm models:lab` ile 15 sn'de, bayt bayt aynı yeniden üretilir. |

## Faz 02 · Katalog ve dağıtım

| Karar | Gerekçe |
|---|---|
| Üç katman: genel katalog (sunucu), özel üretim kaydı (araç, Git dışı), çizim tanımı (istemci) | İstemci yalnız `id, ad, model, sürüm` alır. Haklar ve MPFB parametreleri sunucu paketine girmez. |
| Katalog deterministik TS modülü (`server/katalog/katalog.v1.ts`) | `pnpm catalog:build` ile üretilir, `catalog:check` ve birim testi sapmayı yakalar. |
| Görünür özellik kuralı | Ad, kimlik, ten, cinsiyet görünümü ayırt edici değil. Şapka altındaki saç ve saç altındaki küpe görünmez. |
| İkili ayrışma: ≥2 fark, ≥1 biçim farkı; küpe küçük aksesuar | Renk ve küpe tek başına yetmez. |
| Benzerlik kümelerini takasla dağıtma | Kotaları bozmadan çakışma derecesi en çok 28'den 8'e indi. Karakter başı görünme yayılımı 516–986'dan 690–921'e daraldı. |
| Açgözlü tabla + alt/üst sınır uygulanabilirlik denetimi | 10.000 elde havuz yeniden kurulmadı, tabla denemesi en çok 3. |
| Üretimde `crypto.randomInt`, testte sfc32 | Tohum veya türetilebilir değer yanıtta yok. Hedef en son, karşı tabladan seçilir. |

## Faz 03 · Hakem ve gizlilik

| Karar | Gerekçe |
|---|---|
| Aşamalar: bekleme → hazırlık → oynanıyor → sonuç → (rövanş) oynanıyor, ayrıca kapalı | Açık geçişler, her başarılı değişiklikte `surum` +1. |
| `komutUygula` saf ve kopyalayan; hata olursa girdi aynen kalır | Kısmi değişiklik yok. |
| Dağıtım ayrı etki (`el-dagit`), `elBaslat` ile uygulanır | Geçiş ve RNG/dağıtım ayrık; sunucu ikisini tek transaction'da çalıştırır (`calistir`). |
| Oyuncu kimliği yalnız `oturum` parametresinden | Komut gövdesindeki kazanan, sıra, hedef, koltuk okunmaz. |
| Kapatmalar yalnız devir veya tahminde tek komutla, sıralı küme olarak | Sıfır kapama geçerli; tekrarlı, fazla, tabla dışı kimlik reddedilir. |
| Çift tıklama: katıl, hazır, rövanş tekrarı etkisiz; tekrar devir `sira-sende-degil` | Tek el, tek dağıtım. |
| Eşzamanlı yazım sürüm karşılaştırmasıyla çözülecek (Faz 06) | Aynı sürüme iki hazır ayrı ayrı dağıtım üretmez. |
| `oyuncuGorunumu` yalnız listelenen alanlardan | Rakibin hedefi, tablası, kapatmaları, aday havuzu, hamle sayısı yok. Sonuçta iki karakter ve kazanan açılır. |

## Faz 04 · Dokunmatik tabla ve yerel oynanış

| Karar | Gerekçe |
|---|---|
| Geliştirme adaptörü: dev'e özel `/lab-api` + bellek içi hakem | Her görünüm kendi `oyuncuGorunumu`'nu alır. `$production.nitro.ignore` ile üretim derlemesine girmez; e2e 404 doğrular. |
| `OyunIstemcisi` arayüzü | Faz 06'da gerçek API aynı arayüzle bağlanır; UI değişmez. |
| Tek canvas, 20 yuva; dikey 4×5, yatayda 5×4/10×2 (büyük kart veren) | Tek WebGL bağlamı; inceleme ve gizli yüz aynı renderer'da ayrı sahne. |
| HTML düğmeler kamera izdüşümüyle hizalanır | Dokunma, odak çerçevesi ve ekran okuyucu gerçek `<button>` üzerinde. |
| Menteşe: kart öne yatar, büst kartın içine bastırılır, arkadaki sembol açığa çıkar | 200 ms, tabladan geçme yok; azaltılmış harekette anında. |
| Kapatma yerel taslak + çok adımlı geri al; devir/tahminde tek komut | Sıra dışındayken kural kilidi, inceleme serbest. |
| Uzun basış 450 ms, hareket eşiği 10 px, pointercancel iptal | Yanlış kapama yok; tahmin modunda dokunuş kapatmaz. |
| Geçici modeller yalnız dev'de "G" ve uyarı bandıyla işaretli | `CizimTanimi.model.onayli`. |

## Faz 05 · PostgreSQL ve eşzamanlılık

| Karar | Gerekçe |
|---|---|
| Drizzle 0.45.4 + pg 8.23.1, havuz `max: 3`, `statement_timeout` 5 sn, `idle_in_transaction_session_timeout` 10 sn | Sunucusuz örnek başına küçük havuz; yarıda kalan işlem kilidi tutmaz. |
| Uygulama `DATABASE_URL` (Neon pooled), migration `DATABASE_URL_DIRECT` (`pnpm db:migrate`) | Pooler üzerinden DDL yok. |
| Tek doğruluk kaynağı: aşama/sürüm/süre kolonlarda, el verisi JSONB'de, koltuk/hazır/rövanş `room_players`'ta | Hakem durumu her işlemde bunlardan kurulur; JSONB okurken şemayla doğrulanır. |
| DB kısıtları: (oda, koltuk) PK, (oda, oturum özeti) tekil, odada tek açık davet, (oda, işlem kimliği) PK | Yarışta son savunma veritabanı. |
| Komut: tek transaction, aynı istemci, `FOR UPDATE`, işlem kimliği + gövde özeti, beklenen sürüm, hakem, birlikte yazım | Aynı istek tekrarında ikinci uygulama yok; farklı gövde `islem-kimligi-cakismasi`. Ham durum saklanmaz. |
| Zaman veritabanı saatinden | Farklı örneklerin saat farkı süreleri etkilemez. |
| Süreler: bekleme/hazırlık 15 dk, oyun 2 sa (son geçerli işlemden), sonuç 20 dk | Okuma süreyi uzatmaz; süresi biten her okuma ve yazmada reddedilir. |
| Temizlik: `pnpm db:clean`, `bitis` indeksli, 500'lük `SKIP LOCKED` grupları, 60 dk pay | Yinelenebilir; eşzamanlı çalışabilir. Zamanlanmış çalıştırma yayın fazında. |
| Katılım tek kullanımlık davetle; yenilenince eski davet silinir | Davet ve oturum ayrı; yalnız özetler saklanır. |

## Faz 06 · Davet, oturum ve API

| Karar | Gerekçe |
|---|---|
| Durumsuz anonim oturum: çerezde 256 bit sır, kimlik SHA-256 özeti; oturum tablosu yok | Sorgu başına DB satırı birikmez; koltuk `room_players.oturum_ozeti` ile bağlı. |
| Çerez `__Host-ks`: HttpOnly, Secure, SameSite=Lax, Path=/, Domain yok, 12 sa | Host'a özgü. |
| Davet ayrı, 192 bit, yalnız özeti DB'de, `/katil#d=…` fragment | Sunucuya, günlüğe, Referer'a gitmez; istemci okur, `replaceState` ile siler, açık POST ile yollar. Önizleme GET'i koltuk alamaz. |
| Kayıp yanıt: oda kurulumu `requestId` ile tekil, aynı tarayıcı aynı daveti tekrar kullanınca odasına döner, `GET /api/session` kendi odalarını listeler | Aynı işlem ikinci oda veya koltuk açmaz. |
| Yazma ön denetimi: Origin = site kökeni, `Sec-Fetch-Site` same-origin, `x-kim-sakli: 1`, `application/json`, ≤2 KB | CSRF ve kökenler arası istek reddi. |
| Dar şemalar: bilinmeyen alan 400; aksiyonda requestId, revision, handId, tür ve türe özel alanlar | Kazanan, sıra, koltuk gibi alanlar kabul edilmez. |
| Önce üyelik; üye olmayana 404 (oda var mı belli edilmez) | Yabancı oda ve üçüncü ziyaretçi ayırt edemez. |
| 409 + güvenli güncel görünüm; `since` aynıysa `{degismedi}` | İstemci uzlaşır; hazır/rövanş bir kez otomatik yeniden denenir. |
| İstek sınırı: yazmalarda Postgres sabit pencere (çok örnek), durum sorgusunda örnek içi bellek | Kur: oturum 6/10 dk, IP 60; katıl: oturum 10, IP 30; davet: 10; aksiyon: 90/dk; durum: 300/dk. Aynı Wi-Fi'daki iki oyuncu oturumla ayrılır. |
| Güvenlik başlıkları: no-referrer, nosniff, SAMEORIGIN; /api `private, no-store`, `Vary: Cookie` | Oda içeriği SSR'a ve Nuxt yüküne girmez (yalnız istemci). |
| QR yerel (uqr 0.1.3, MIT) | İçerik hiçbir servise gönderilmez; e2e ağ denetimi. |

## Faz 07 · İki telefon ve kopmalar

| Karar | Gerekçe |
|---|---|
| Tek durum izleyici (`useOyun`) | Lobi ve rakip sırası 1,5–2 sn, kendi sıram 8–12 sn, sonuç/rövanş 3–5 sn. Küçük rastgele gecikme, tek uçuşta istek, gizli sekmede durma, dönüşte ve `online` olayında anında sorgu, hatada artan bekleme (en çok 60 sn), 410'da durma. |
| Eski yanıt koruması | Sürümü daha küçük yanıt hem istemcide hem bileşende yok sayılır. |
| Taslak `sessionStorage` (`ks:taslak:<oda>`) | Yalnız kapalı aday kimlikleri. Oda, el, koltuk ve dayanak sürüm eşleşmezse silinir. Gizli karakter veya belirteç yazılmaz. |
| Bekleyen komut (`ks:bekleyen:<oda>`) | Devir ve tahmin aynı requestId ve aynı gövdeyle uzlaşır (ağ hatası, yenileme, bağlantı dönüşü). Sıra zaten değiştiyse yeniden gönderilmez. |
| Gönderim sırasında eylem kilidi | Onay gelmeden sonuç gösterilmez. İki sekmeden eski taslak 409 ile reddedilir. |
| Model yüklenemezse kart düz kalır, adla oynanır | Sahte portre yok. Ağ hatasında ve onaylı model yokken oyun sürer. |

## Faz 08 · 500 karakter üretimi

| Karar | Gerekçe |
|---|---|
| Karakter başına pişmiş GLB (tabla + yakın) + içerik özetli paylaşımlı dokular | Ölçüm: 20'lik tabla ilk indirme 1,80–2,06 MB, deformasyon maliyeti yok. Paylaşılan taban + morf: ~100 hedef × ~18 KB ≈ 1,8 MB sabit veri, ama saç, giysi, gözlük ve sakal morfla uyum sağlamaz, karakter başına inceltme yapılamaz, köşe gölgelendiricisi maliyeti 20 × ~20 etki. |
| meshopt + nicemleme (gltf-transform 4.5.1, meshoptimizer 1.3.0) | Tabla GLB ortalama 65 KB (sıkıştırmasız ~140 KB). Çözücü three'nin yerel modülü. |
| Dokular `dokular/<sha>.webp`, GLB dış URI ile | 500 karakter, 507 tekil doku (17,4 MB). Aynı doku bir kez iner, tarayıcıda önbelleğe girer. |
| Çekirdek `bust.py`, toplu `katalog_bust.py`, Node hattı `uret-katalog.mjs` | Girdi özeti (tarif + standart + kod) ve dosya özeti eşleşirse atlanır. 20'lik gruplar, hatalı karakter grubu durdurmaz, geçici dosyadan doğrulama sonrası atomik taşıma. |
| Doğrulama `dogrula-katalog.mjs` | GLB geri okuma, zorunlu parçalar, doku ve WebP başlığı, iki LOD'da aynı parça ve ±%3 ölçü, parça başına lisans kaydı, yüz tekilliği (her çiftte en az bir nokta ≥2 mm). |
| Sürümlü yollar `/modeller/v1/…` ve manifest `model-manifest.v1.json` | Yeni sürüm `v2` yanına yazılır. Oda kaydı katalog sürümünü taşır, aktif odalar süreleri bitene kadar eski yolları kullanır. |

## Faz 09 · Ayırt edilebilirlik ve görsel onay

| Karar | Gerekçe |
|---|---|
| Oyun yalnız `OYNANABILIR` (model.durum = onayli) üzerinden dağıtır (`server/game/oyunDagitimi.ts`) | Onaysız veya eksik modelli karakter tablaya ve hedefe giremez. |
| Onay kaynağı `tools/characters/katalog/onay.v1.json`; `insanOnayi: false`, `telefonKontrolu: bekliyor` | Asistanın 25 sayfa görsel incelemesi insan veya telefon onayı yerine yazılmaz. |
| Önden saç sınıfı: kısa, atkuyruğu, topuz → `kisa-toplu` | Önden bakışta ayırt edilmiyorlar. Görünürlük modeli görünmeyen farkı sayıyordu. |
| Kel ile saçlı ayrımı yalnız saç-ten karşıtlığı ≥0,12 ise sayılır | Koyu tende kısa siyah saç önden kel gibi görünüyor. |
| Kıvırcık kulağı örter (`KULAK_ORTEN`) | Küpe kıvırcık saçın altında kalıyordu. |
| Şapkalıda saç varlığı yok | Saç fötrün kenarından ve tepesinden taşıyor, gizli sayılan saç tonunu sızdırıyordu. |
| Benzerlik ölçümü algoritmik, onay görsel | Portre metriği küçük aksesuarı (gözlük biçimi, bıyık) yakalayamıyor. Eşik 0,012 montajlara bakılarak ayarlandı, yalnız inceleme sırası için kullanılır. |

## Faz 10 · Mobil performans ve kaynak yönetimi

| Karar | Gerekçe |
|---|---|
| Doku havuzu: `EXT_texture_webp` eklentisi yerine URL ile paylaşılan doku (referans sayımlı) | 20 büstte 143 doku isteğinin yarısı aynı dosyaydı. Şimdi bir kez indirilip çözülüyor ve GPU'ya bir kez yükleniyor: 142 → 74 istek, 3,5 → 1,9 MB. |
| Malzeme havuzu + malzeme başına `BatchedMesh`, kartlar `InstancedMesh` | Çizim çağrısı 223–232'den 95–105'e indi (hedef ≤120). Görünmez Object3D hiyerarşisi dönüşümleri tutar; matrisler yalnız çizilen karede eşlenir. `WEBGL_multi_draw` yoksa three döngüye düşer: davranış aynı, çağrı sayısı yüksek kalır. |
| Model adresi `?v=<sha256[0:16]>` (genel manifestten), dokular zaten özetli | Değişmez önbellek (`immutable`): sıcak açılışta model ve doku aktarımı 4,8 MB'tan 0'a indi. Model değişince adres de değişir. |
| Aynı anda en çok 6 tabla modeli, tabla sırasıyla; inceleme istekleri öne geçer | Yavaş 4G'de ilk yüz 3,7 sn'de görünüyor (önce tablanın tümü 17,2 sn'de birden geliyordu). Sıra tabla sırasıdır, rakip hedefinden bağımsızdır. |
| Kendi gizli yüzünün yakın modeli tabla hazır olduktan sonra iner | "Karakterime bak" yavaş ağda beklemez; tabla öncelikli kalır. |
| Sınırlı yeniden deneme (1 + 2, 0,4 / 1,2 sn), sonra "eksik" kart ve "Tekrar yükle" | Bilinmeyen görünüşün yerine başka yüz konmaz. Tabla yüklenirken "Tahmin et" kapalı; eksik kart aday seçilirse onayda belirtilir. |
| Yakın model önbelleği en çok 3 (+ kendi yüzün), en eski bırakılır | Uzun incelemede bellek sınırlı kalır. |
| Gizli sekmede rAF döngüsü durur; WebGL bağlam kaybında ortam haritası yeniden kurulur | three geometri ve dokuları kendisi yeniden yükler; yalnız GPU'da üretilen PMREM kaybolur. |
| Sessiz oda: 5 dk değişiklik yoksa sorgu ×4 seyrek, 20 dk sonra durur ("Yenile") | Boş veya terk edilmiş odalar sunucuya çağrı yapmaz. |
| KTX2 şimdilik yok | Cihazda ASTC, ETC ve S3TC destekli. Ancak geçiş basis transcoder ve bütün dokuların yeniden kodlanmasını gerektiriyor. Tabla dokuları 512² WebP; GPU tahmini ~96 MB. Telefon ölçümünde bellek baskısı görülürse ilk düzeltme bu. |

## Faz 11 · Oyun bütünlüğü ve yayın öncesi testler

| Karar | Gerekçe |
|---|---|
| Yayın modelleri `pnpm models:publish` ile `.yayin/modeller/v1`'e (Git dışı) kopyalanır, üretim derlemesi statik sunar (`immutable`) | Önceden üretim derlemesinde hiç model yoktu ("eksik zorunlu model"). Yalnız onaylı karakterlerin GLB'leri ve manifestteki dokular SHA-256 ile doğrulanarak kopyalanır. `durum.json`, `.yuz`, doğrulama raporu yayına girmez. Vercel'e taşıma yolu Faz 12'de belirlenir (Vercel build modelleri yeniden üretmez). |
| CSP: satır içi betiklere yalnız SHA-256 özetiyle izin (`server/plugins/csp.ts`), `wasm-unsafe-eval` (meshopt), `style-src 'unsafe-inline'` | Nuxt'un importmap ve yapılandırma betiği her derlemede değişiyor; özet yanıt anında hesaplanır. Betik için `unsafe-inline` yok. Tam oyunda CSP ihlali 0 (Chromium ve WebKit). |
| Katalog sürümü değişen oda süresi dolmuş sayılır (410) | Oda katalog sürümünü saklıyordu ama okunmuyordu; kaldırılmış kimlikte görünüm 500 verirdi. Çoklu katalog desteği gelene kadar güvenli kapanış. |
| E2E: Chromium + WebKit × 360×740, 390×844, 430×932, 844×390; proje başına ayrı istemci IP'si (TEST-NET-2) ve en çok 4 işçi | WebKit http'de `Secure` çerez saklamaz; WebKit projeleri aynı derlemenin `KS_CEREZ_GUVENLI=0` ile açılan ikinci yerel sunucusuna gider. `__Host-` akışı Chromium'da ve Faz 12'de gerçek TLS ile denenir. IP başına sınırlar değişmedi. |
| Doğrulayıcı manifesti içerik aynıysa yeniden damgalamaz | `verify:release` izlenen dosyayı gereksiz değiştirmesin. |

## Faz 12 · Neon ve Vercel hazırlığı

| Karar | Gerekçe |
|---|---|
| Tek Neon dalı (production), önizleme de onu kullanır | Proje sahibinin kararı. Planın "Preview ve Production DB ayrı" önerisinden bilinçli sapma: önizleme odaları canlı veritabanına yazılır, süreyle kapanır. |
| Neon eu-central-1, Vercel `fra1` (`vercel.json`) | Aynı bölge: yerel makineden Frankfurt'a işlem p50 1,3 sn; aynı bölgede gidiş-dönüş çok kısa. |
| `sslmode=verify-full` + `channel_binding=require` | pg'nin bugünkü güvenli davranışını açık yazar (gelecek sürümde `require` zayıflıyor). |
| Migration yalnız yerelden, direct adresle (`pnpm db:migrate`) | Vercel build'i şemaya dokunmaz; direct adres Vercel'e konmaz. |
| Tek veritabanı URL'si: `.env.local` Neon'u gösterir (geliştirme dahil); `DATABASE_URL_TEST` yerel kalır | Proje sahibinin isteği. Testler geçici veritabanı açıp siler ve tablo temizler; bunu canlıda yapmamak için test adresi yereldir (araçlar yerel olmayanı reddeder). `.env.local`'i yalnız DB komutları ve araçlar okur (`db:migrate`, `db:clean`, `tools/yayin/*`); `nuxt dev` yüklemez. |
| Modeller için önerilen yol: `public/modeller/v1` Git'e (126,4 MB) | Hobby'de CLI yükleme sınırı 100 MB; Git build çıktısı için belgelenmiş sınır yok; ücretli depolama yok. Karar ve commit proje sahibinde. |
| `/modeller/**` için `immutable` başlığı `routeRules` ile | Vercel CDN'de de geçerli (`config.json`'da doğrulandı). |

## Faz 12.2 · Rusça dil desteği

| Karar | Gerekçe |
|---|---|
| Hafif, tipli sözlük (`app/dil/tr.ts` kaynak, `ru.ts` aynı tip): `useDil().t` | Yalnız iki dil ve ~140 metin; yeni bağımlılık gerekmez. Eksik ya da fazla anahtar derlemede yakalanır. |
| Seçim `ks-dil` çerezinde (bir yıl, HttpOnly değil); yoksa `Accept-Language`/`navigator.language` Rusçaysa Rusça | Sunucu ilk çizimde doğru dili verir (Türkçeden Rusçaya kayma yok). Çerez yalnız dil taşır. |
| Dil seçici her ekranda aynı sabit köşede (sağ üst, safe area, 2 × 44 px); oyun üst çubuğu sağda yer açar | "Ekranda sabit bir yerde" isteği. Erişilebilir ad kendi dilinde ("Türkçe", "Русский"). |
| Karakter adları elle hazırlanmış sözlükle Kiril (`shared/adlar.ru.ts`, 240 ad) | Kurala bağlı çeviri Rusça yerleşik yazımı vermiyor (ör. Can → Джан, Ece → Эдже, Gül → Гюль). Tekillik testli; Tuba/Tuğba gibi çakışmalar ayrıştırıldı. |
| Oyun ve hata mesajları anahtar olarak saklanır, çizimde çevrilir | Dil oyun ortasında değişince ekrandaki mesaj da hemen değişir. Oyun durumu, sunucu ve rakip görünümü dil bilgisi taşımaz. |
| Davet bağlantısı dili fragment'te taşır (`#d=…&l=ru`) | Seçimi olmayan arkadaş davet edenin dilinde açar; sunucuya gitmez. |
| Rusçada Latin harf yok (marka ve teknik terimler dahil: Сафари, Хром, "трёхмерная графика") | "Özel isimler dahil tam Rusça" isteği; e2e her ekranda Latin harf tarar (yalnız dil seçici etiketleri ve davet adresi alanı hariç). |
| İki dilli hata sayfası (`app/error.vue`) | Daha önce bulunamayan adreste Nuxt'un İngilizce sayfası çıkıyordu. |
