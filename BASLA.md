# Kim Saklı? · Claude Code ile başlangıç

İki telefonla oynanan Türkçe 3B yüz tahmin oyunu için geliştirme deposu. İlk oyun kodu 00’da yazılır. 14 faz, örnek dağıtım deneyi ve proje ayarları hazır.

## İlk oturum

ZIP’in içeriği doğrudan depo köküne aittir. `.claude/skills`, `.claude/rules`, `CLAUDE.md`, `package.json` ve `README.md` aynı depoda olmalı. Var olan `.git` klasörünü koru. macOS Finder’da gizli dosyaları ⌘⇧. ile görebilirsin.

Claude Code’da eski oturum yerine doğrudan `who-is-it` kökünde yeni oturum aç. İndirdiğin başka bir klasörü bu oturuma eklemene gerek yok. İlk kontrol için `/ks-kontrol ayar` yaz. Ardından Claude Code mesaj alanında ilk fazı başlat.

```text
/kim-sakli 00
```

Her komut tek faz uygular. Raporu kontrol ettikten sonra sıradaki numarayı çağır. Komut menüde görünmüyorsa `/reload-skills` çalıştır, ardından `/skills` listesini kontrol et. Proje ayarlarının etkin olduğunu ve oturumun doğru kökte başladığını doğrula. Terminaldeki `node tools/claude/butce.mjs` disk yerleşimini denetler. Menüdeki komutların yüklendiğini yalnız Claude Code içinden doğrulayabilirsin. Elle başlatmak için aşağıdaki kısa metin de yeterli.

```text
CLAUDE.md kurallarını uygula. docs/ilerleme/DURUM.md ve oyun-plani/fazlar/00.md dosyalarını Read ile aç. Yalnız bu fazı tamamla, test et, docs/ilerleme/00.md ve kısa DURUM.md özetini güncelle. Sonraki faza geçme.
```

## Düşük tüketimli çalışma

| Komut | Ne zaman kullanılır? |
|---|---|
| `/kim-sakli durum` | Son kaydedilmiş durumu özetler. Yeni faz numarası belliyse doğrudan o numarayı çağırabilirsin. |
| `/ks-kontrol ayar` | Faz metinlerini sayar ve yönlendirmeyi denetler. Oyun kurulmadan çalışır. |
| `/ks-kontrol check` | 00’dan sonra projenin hızlı testlerini kısa sonuçla çalıştırır. |
| `/ks-kontrol build` | Üretim derlemesini yerelde doğrular. |
| `/ks-kontrol test:deal` veya `/ks-kontrol test:e2e` | İlgili test komutu projeye eklendiğinde sadece onu çalıştırır. |
| `/ks-incele` | Değişen kodu dosyalara yazmadan inceler. |
| `/context` | Claude Code’un oturumdaki bağlam dağılımını gösterir. |

Yeni bağımsız bir faza geçerken önce ilerleme özetinin güncel olduğuna bak. Uzun oturumu yeni bir sohbetle veya `/clear` ile geride bırakabilirsin. Aynı hata üzerinde çalışırken oturumu koru. İlerlemeyi her seferinde yapıştırma. Varsayılan olarak raporlar, ürün belgesi ve tüm fazlar birlikte okunmaz.

### Proje tercihleri

- Kısa CLAUDE.md kalıcıdır. Dokuz koşullu kural ilgili faz veya kaynak yolu açılınca devreye girer. Üç proje komutu elle çağrılır. Ana komut son durumu ve bir fazı okur. Kritik doğrulamalarda ilgili kanıt ayrıca incelenir.
- Bu proje için otomatik hafıza kapalıdır. Süreklilik docs/ilerleme/DURUM.md ve faz raporlarındadır. Eski kişisel notlar silinmez. Otomatik hafıza istenirse yerel .claude/settings.local.json içinde autoMemoryEnabled true yapılabilir.
- Git’in dışladığı dosyalar Glob ve dosya önerilerinde gizlenir. Bu bir erişim denetimi değildir. Başarılı kabuk çıktısının sohbet içi sınırı destekleyen sürümlerde 6.000 karakterdir. Model, düşünme düzeyi, izinler ve genel ayarlar korunur.
- Terminalde Node 24 ile `node tools/claude/butce.mjs --detay` her fazın yerel metin boyutunu gösterir. Hesap kök, komut, durum, faz ve faz yoluyla eşleşen kuralları içerir. Sonradan açılan dosyalar, araç çağrıları, sistem talimatları, sohbet ve önbellek etkisi hariçtir. Kesin token veya fatura ölçümü sağlamaz.
- `node tools/claude/kisa.mjs check` izinli proje komutunu çalıştırır. Uzun çıktıyı kaydetmez. Hata kodunu korur, ilk hata ve son satırları gösterir. Gerekirse ilgili testi doğrudan çalıştır. Faz 00 öncesinde yalnız ks:check ve ks:deal hazırdır. Uygulama testleri ve build ilk fazla eklenir.

## Fazlar

| Claude Code içinde | Fazın amacı |
|---|---|
| `/kim-sakli 00` | Proje temeli ve çalışan ilk ekran |
| `/kim-sakli 01` | Gerçek 3B yüzler için küçük deneme |
| `/kim-sakli 02` | Karakter kataloğu ve dengeli dağıtım |
| `/kim-sakli 03` | Oyun hakemi ve gizlilik |
| `/kim-sakli 04` | Dokunmatik 3B tabla ve yerel oynanış |
| `/kim-sakli 05` | Neon PostgreSQL ve eşzamanlı işlem güvenliği |
| `/kim-sakli 06` | Davet, oturum ve oyuncuya özel API |
| `/kim-sakli 07` | İki telefonu bağla ve kopmaları yönet |
| `/kim-sakli 08` | 500 gerçek 3B karakterin üretimi |
| `/kim-sakli 09` | Yüzlerin ayırt edilebilirliği ve sanat kontrolü |
| `/kim-sakli 10` | Mobil performans ve kaynak yönetimi |
| `/kim-sakli 11` | Oyun bütünlüğü ve yayın öncesi testler |
| `/kim-sakli 12` | Vercel önizleme ve iki gerçek telefon denemesi |
| `/kim-sakli 13` | Üretime çıkış ve geri dönüş |

**Yayın ayrımı** · 12 yalnız Vercel önizlemesini hedefler. 13 canlıya çıkış komutudur. Yalnız hedef, model kalitesi ve cihaz denemeleri doğrulanınca kullan. Komutlar yetkili hesaplara ve gerçek kaynaklara ihtiyaç duyan adımları ayrıca raporlar.

**Başlıca kararlar** · 500 kişilik katalogdan her yeni el için 200 aday ve iki farklı 20’li tabla seçilir. Sırayı vermek yeni el başlatmaz. Sorular yüz yüze sorulur. Yanlış kesin tahmin o eli kaybettirir. Bu son kuralı değiştireceksen 03’ten önce ürün sözleşmesine işle.

## Dağıtımı oyundan bağımsız dene

Terminal’de proje kökünde Node 24 ile aşağıdaki komut çalışır. İndirme ve veritabanı gerekmez.

```bash
node oyun-plani/ornek/dagitim.mts 10000
```

Referans çalıştırmada 10.000 el, 20.000 tabla ve 500 farklı hedef gözlendi. Her tablaya rakip hedefi tam bir kez girdi. Sayısal sonuçlar oyun-plani/ornek/sonuc.json dosyasında. Bu örnek yalnız sentetik veriye dayanır. Gerçekçilik, güvenlik, hızlı yükleme ve 500 farklı yüz için uygulamadaki testler ayrıca gereklidir.

Ürün ve teknik kurallar oyun-plani dizininde, resmî başvuru bağlantıları KAYNAKLAR.md dosyasında bulunur. İlk fazdan sonra değişiklik raporları docs/ilerleme dizinine yazılır.
