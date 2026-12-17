# Gerektiğinde başvurulacak teknik ayrıntılar

Başlangıçta yükleme. Günlük çalışma kuralları CLAUDE.md ve ilgili .claude/rules dosyalarında. Bir teknik karar belirsizse yalnız aşağıdaki ilgili bölüme bak.

## Faz kaydı

docs/ilerleme/NN.md dosyasını aynı fazda güncelle. Test komutu, sonuç, açık risk ve kanıt yolu yeterli. Durumlar GEÇTİ, KISMİ, ENGELLİ ve ÇALIŞTIRILMADI. Fiziksel cihaz, görsel kalite ve entegrasyon kanıtlarını ayrı göster. Büyük test çıktısı veya tüm diff’i rapora kopyalama. Sorun çıkarsa izinli alternatifleri dene. Başka fazdan eksik kanıt varsa yalnız gerekli bölümü kontrol et. Önceki raporların tamamını okuma.

## Teknik sınırlar

- Tek uygulama. Nuxt 4 ile Vue 3, Composition API, strict TypeScript, pnpm. Kurulu Node sürümünü doğrula, uyumlu kararlı paketleri kilitle. Sunucu aynı kökende Nitro API, Vercel Node çalışma ortamı. Vercel’de sunucu rotaları için nuxt build kullan. Oyun alanını tarayıcıda yükle. Yerel deneme haricinde bellek içi oyun deposu kullanma.
- Three.js ile tek WebGL2 renderer ve gerçek glTF/GLB parçaları. Blender + MPFB çekirdek varlıklarını ilk aday olarak dene. Kendi özgün veya kullanma ve dağıtma hakkı doğrulanmış alternatifler kabul edilir. Geliştirme sırasında basit 3B test modelleri açıkça işaretlenebilir. Yayında fotoğraf, video, düz portre, billboard veya ekran görüntüsüyle karakteri taklit etme.
- Oyun motoru Vue, ağ ve veritabanından bağımsız saf TypeScript. Gizli seçimi ve kuralları sunucu yönetir. İstemci yalnız yetkili görünümü alır. Paylaşılan kod içine tam sunucu durumu veya sunucu anahtarları taşınmaz.
- Kalıcı durum Neon PostgreSQL. Drizzle + pg ile küçük bir bağlantı havuzu, çalışma ortamında pooled URL, kontrollü migration için direct URL. SQL transaction içinde aynı istemciyi kullan. Bağlantı ve özel anahtar değerlerini günlüklere veya istemciye yazma. Yerel entegrasyonda ayrı gerçek PostgreSQL uygundur.
- İlk sürümde durum değişimi seyrek. Aynı kökenli HTTP komutları ve yalnız beklerken sıklaşan kısa durum sorguları yeterli. Her kart tıklamasında ağ isteği yok. WebSocket, haricî mesaj sunucusu veya ek abonelik ancak ölçülmüş ihtiyaçla değerlendirilecek.
- Karakter üretimi ve sıkıştırma geliştirici bilgisayarında veya ayrı bir çevrimdışı işte yapılır. Vercel fonksiyonunda Blender çalıştırma. Yalnız yayınlanabilir optimize dosyaları statik olarak sun. Ek depolama gereksinimini toplam boyut ve trafik ölçümüyle gerekçelendir. Kullanıcı onayı olmadan ücretli servis ekleme.
- Proje kökünde oyun-plani/ornek/dagitim.mts varsa yalnız test fikri için kullan. Bu dosya deterministik bir sayısal deneydir. Üretim rastgeleliği, 3B model veya oyun sunucusu sağlamaz. Mevcut değilse URUN.md ölçütleri yeterlidir. Üretim derlemesine örnekleri, ham varlıkları ve test sırlarını alma.

## Önerilen dizilim

| Konum | Sorumluluk |
|---|---|
| app/pages, app/components, app/composables | Ekranlar, dokunma ve geçici istemci durumu |
| app/game3d | Render, kaynak yaşam döngüsü, giriş ve kalite |
| shared | İzinli yanıt tipleri, girdi şemaları, ortak sabitler |
| server/game, server/api, server/db | Dağıtım, hakem, oyuncu görünümü, HTTP, transaction ve kalıcılık |
| tools/characters, assets-source | Çevrimdışı üretim, lisans kayıtları, yerel ham kaynaklar |
| public/models | Sürüm ve içerik özeti taşıyan, dağıtıma uygun 3B parçalar |
| tests, docs/ilerleme | Otomatik kontroller, kanıtlar ve kararlar |

Klasörleri ihtiyaç doğduğunda aç. Öncelik iki kişinin anlaşılır ve akıcı biçimde tek el oynayabilmesi.
