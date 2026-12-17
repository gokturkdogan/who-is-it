import { KULAK_ORTEN } from './tipler.ts'
import type { Karakter, YuzTarifi } from './tipler.ts'

type Tur = 'bicim' | 'renk' | 'kucuk'

interface GorunurOzellik {
  ad: string
  deger: string
  tur: Tur
}

/**
 * Ekranda görünen ayırt edici özellikler. Ad, sayısal kimlik, ten tonu ve cinsiyet görünümü yoktur.
 * Şapka altındaki saç ve kulağı örten saçın altındaki küpe görünmez sayılır.
 */
export function gorunurOzellikler(k: Karakter): GorunurOzellik[] {
  const sacGorunur = !k.sapka && k.sac.bicim !== 'kel'
  const kupeGorunur = k.kupe !== 'yok' && !(sacGorunur && KULAK_ORTEN.has(k.sac.bicim))
  return [
    { ad: 'sapka', deger: k.sapka ? 'var' : 'yok', tur: 'bicim' },
    { ad: 'sac', deger: k.sapka ? 'gizli' : k.sac.bicim, tur: 'bicim' },
    { ad: 'sac-tonu', deger: sacGorunur ? k.sac.ton : 'gizli', tur: 'renk' },
    { ad: 'gozluk', deger: k.gozluk, tur: 'bicim' },
    { ad: 'yuz-kili', deger: k.yuzKili, tur: 'bicim' },
    { ad: 'yaka', deger: k.yaka, tur: 'bicim' },
    { ad: 'ust', deger: k.ustRengi, tur: 'renk' },
    { ad: 'kupe', deger: kupeGorunur ? 'var' : 'yok', tur: 'kucuk' }
  ]
}

/** Görünür ipuçları listesi (katalogda saklanan biçim). */
export function ipuclari(k: Karakter): string[] {
  return gorunurOzellikler(k)
    .filter(o => o.deger !== 'yok' && o.deger !== 'gizli')
    .map(o => (o.ad === 'sapka' || o.ad === 'kupe') ? o.ad : `${o.ad}:${o.deger}`)
}

/** Addan bağımsız kanonik görünüm imzası. */
export function gorunumImzasi(k: Karakter): string {
  return gorunurOzellikler(k).map(o => `${o.ad}=${o.deger}`).join('|')
}

/** Aksesuarlar, saç, giysi ve ten hariç yüz geometrisi imzası. */
export function yuzImzasi(y: YuzTarifi): string {
  return [y.cinsiyetGorunumu, y.yas, y.bas, y.burun, y.cene, y.elmacik, y.kas, y.gozAraligi].join('|')
}

/**
 * Bir tablada iki kart yeterince ayrışıyor mu?
 * En az iki görünür fark gerekir. Bunlardan en az biri renkten bağımsız ve küçük aksesuar olmayan bir biçim farkıdır.
 */
export function ayrisir(a: Karakter, b: Karakter): boolean {
  const oa = gorunurOzellikler(a)
  const ob = gorunurOzellikler(b)
  let toplam = 0
  let bicim = 0
  for (let i = 0; i < oa.length; i++) {
    const x = oa[i]!
    const y = ob[i]!
    if (x.deger === y.deger) continue
    // Biri gizliyse fark görünmez kabul edilir (ör. şapka altındaki saç tonu).
    if (x.deger === 'gizli' || y.deger === 'gizli') continue
    toplam++
    if (x.tur === 'bicim') bicim++
  }
  return toplam >= 2 && bicim >= 1
}
