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
