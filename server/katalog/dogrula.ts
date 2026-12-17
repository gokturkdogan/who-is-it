import { gorunumImzasi, gorunurOzellikler, ipuclari, yuzImzasi } from './imza.ts'
import {
  BAS_BICIMLERI, BURUNLAR, CENELER, ELMACIKLAR, GOZ_ARALIKLARI, GOZLUKLER, KASLAR, KULAK_ORTEN, KUPELER,
  SAC_BICIMLERI, SAC_TONLARI, UST_RENKLERI, YAKALAR, YAS_ARALIKLARI, YUZ_KILLARI
} from './tipler.ts'
import type { Karakter, Katalog } from './tipler.ts'

/** URUN.md §3 kotaları (500'lük hedef). */
export interface KatalogKotasi {
  toplam: number
  sapka: number
  gozluk: number
  yuvarlakGozluk: number
  kupe: number
  biyik: number
  sakal: number
  enAzUstRengi: number
}

export const KATALOG_KOTASI: KatalogKotasi = {
  toplam: 500, sapka: 20, gozluk: 200, yuvarlakGozluk: 100, kupe: 150, biyik: 60, sakal: 90, enAzUstRengi: 5
}

const LOD_YOLU = /^\/modeller\/v\d+\/k\d{4}-(?:tabla|yakin)\.glb$/

function icinde<T extends string>(liste: readonly T[], deger: unknown): deger is T {
  return liste.includes(deger as T)
}

/** Tek karakterin etiket tutarlılığı. Yanlış etiket burada yakalanır. */
export function karakterHatalari(k: Karakter): string[] {
  const h: string[] = []
  const y = k.yuz
  if (!/^k\d{4}$/.test(k.id)) h.push('kimlik biçimi')
  if (!k.ad.trim() || k.ad.length > 10) h.push('ad boş veya uzun')
  if (!['kadin', 'erkek'].includes(y.cinsiyetGorunumu)) h.push('cinsiyet görünümü')
  if (!icinde(YAS_ARALIKLARI, y.yas) || !icinde(BAS_BICIMLERI, y.bas) || !icinde(BURUNLAR, y.burun) || !icinde(CENELER, y.cene)
    || !icinde(ELMACIKLAR, y.elmacik) || !icinde(KASLAR, y.kas) || !icinde(GOZ_ARALIKLARI, y.gozAraligi)) h.push('yüz tarifi değeri')
  if (!Number.isInteger(y.ten) || y.ten < 1 || y.ten > 6) h.push('ten değeri')
  if (!icinde(SAC_BICIMLERI, k.sac.bicim)) h.push('saç biçimi')
  if (k.sac.bicim === 'kel' ? k.sac.ton !== 'yok' : !icinde(SAC_TONLARI, k.sac.ton)) h.push('saç tonu')
  if (!icinde(GOZLUKLER, k.gozluk)) h.push('gözlük')
  if (!icinde(KUPELER, k.kupe)) h.push('küpe')
  if (!icinde(YUZ_KILLARI, k.yuzKili)) h.push('yüz kılı')
  if (k.yuzKili !== 'yok' && y.cinsiyetGorunumu !== 'erkek') h.push('yüz kılı ile görünüm uyumsuz')
  if (!icinde(YAKALAR, k.yaka)) h.push('yaka')
  if (!icinde(UST_RENKLERI, k.ustRengi)) h.push('üst rengi')
  if (k.kupe !== 'yok' && !k.sapka && KULAK_ORTEN.has(k.sac.bicim)) h.push('küpe saç altında kalıyor')
  const beklenen = ipuclari(k)
  if ([...k.ipuclari].sort().join() !== [...beklenen].sort().join()) h.push(`ipuçları özelliklerle uyuşmuyor: ${k.ipuclari.join(',')} ≠ ${beklenen.join(',')}`)
  if (!LOD_YOLU.test(k.model.lod.tabla) || !LOD_YOLU.test(k.model.lod.yakin)) h.push('LOD yolu')
  return h.map(m => `${k.id}: ${m}`)
}

/** Katalogun tamamı: alan tutarlılığı, tekillik ve kotalar. Boş liste geçerli demektir. */
export function katalogDogrula(katalog: Katalog, kota: KatalogKotasi = KATALOG_KOTASI): string[] {
  const h: string[] = []
  const kl = katalog.karakterler
  for (const k of kl) {
    h.push(...karakterHatalari(k))
    if (k.surum !== katalog.surum) h.push(`${k.id}: sürüm farklı`)
  }
  const tekil = (ad: string, anahtar: (k: Karakter) => string) => {
    const gorulen = new Map<string, string>()
    for (const k of kl) {
      const a = anahtar(k)
      const onceki = gorulen.get(a)
      if (onceki) h.push(`${ad} çakışması: ${onceki} ve ${k.id}`)
      else gorulen.set(a, k.id)
    }
  }
  tekil('kimlik', k => k.id)
  tekil('yüz geometrisi', k => yuzImzasi(k.yuz))
  tekil('tarif', k => gorunumImzasi(k) + '#' + yuzImzasi(k.yuz))

  const say = (f: (k: Karakter) => boolean) => kl.filter(f).length
  const kupeGorunur = (k: Karakter) => gorunurOzellikler(k).some(o => o.ad === 'kupe' && o.deger === 'var')
  const beklenen: [string, number, number][] = [
    ['toplam', kl.length, kota.toplam],
    ['şapka', say(k => k.sapka), kota.sapka],
    ['gözlük', say(k => k.gozluk !== 'yok'), kota.gozluk],
    ['yuvarlak gözlük', say(k => k.gozluk === 'yuvarlak'), kota.yuvarlakGozluk],
    ['görünür küpe', say(kupeGorunur), kota.kupe],
    ['bıyık', say(k => k.yuzKili === 'biyik'), kota.biyik],
    ['sakal', say(k => k.yuzKili === 'sakal'), kota.sakal]
  ]
  for (const [ad, gercek, hedef] of beklenen) if (gercek !== hedef) h.push(`kota ${ad}: ${gercek} ≠ ${hedef}`)
  const renk = new Set(kl.map(k => k.ustRengi)).size
  if (renk < kota.enAzUstRengi) h.push(`üst rengi çeşidi ${renk} < ${kota.enAzUstRengi}`)
  return h
}
