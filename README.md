# who-is-it · Kim Saklı?

İki oyuncu, iki telefon ve gizli birer yüz. Soru ve cevaplar yüz yüze söylenir. Oyuncular 3B tablada kartları kapatır, sırayı devreder ve kesin tahmin yapar.

Bu depo **Faz 00 öncesi** başlangıç paketidir. Claude Code ayarları, 14 faz, proje komutları ve çevrimdışı dağıtım deneyi hazırdır. Nuxt uygulaması 00’da kurulur. Üretim modelleri ve canlı yayın daha sonraki fazlardadır.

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
