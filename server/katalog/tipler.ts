// Sunucu tarafı genel karakter verisi. İstemciye yalnız CizimTanimi gider.

export const KATALOG_SURUMU = 'v1'

export const SAC_BICIMLERI = ['kisa', 'kel', 'kivircik', 'uzun', 'kut', 'atkuyrugu', 'topuz'] as const
export const SAC_TONLARI = ['siyah', 'kahverengi', 'sari', 'kizil', 'gri'] as const
export const GOZLUKLER = ['yok', 'yuvarlak', 'koseli'] as const
export const KUPELER = ['yok', 'halka', 'tas'] as const
export const YUZ_KILLARI = ['yok', 'biyik', 'sakal'] as const
export const YAKALAR = ['gomlek', 'bisiklet', 'v', 'balikci'] as const
export const UST_RENKLERI = ['kirmizi', 'mavi', 'yesil', 'sari', 'mor', 'gri'] as const

export const BAS_BICIMLERI = ['oval', 'kare', 'yuvarlak', 'ucgen', 'elmas', 'dikdortgen', 'ters-ucgen'] as const
export const BURUNLAR = ['ince', 'genis', 'kemerli', 'kalkik', 'duz'] as const
export const CENELER = ['sivri', 'genis', 'yuvarlak', 'cikik'] as const
export const ELMACIKLAR = ['belirgin', 'dolgun', 'duz'] as const
export const KASLAR = ['duz', 'kavisli', 'kalin'] as const
export const GOZ_ARALIKLARI = ['dar', 'orta', 'genis'] as const
export const YAS_ARALIKLARI = ['20', '30', '40', '50', '60'] as const

export type SacBicimi = typeof SAC_BICIMLERI[number]
export type SacTonu = typeof SAC_TONLARI[number]
export type Gozluk = typeof GOZLUKLER[number]
export type Kupe = typeof KUPELER[number]
export type YuzKili = typeof YUZ_KILLARI[number]
export type Yaka = typeof YAKALAR[number]
export type UstRengi = typeof UST_RENKLERI[number]

/** Saçın kulağı örttüğü biçimler. Bu biçimlerde küpe görünmez sayılır. Kıvırcık: Faz 09 incelemesinde kulak memesini önden örttüğü görüldü. */
export const KULAK_ORTEN: ReadonlySet<SacBicimi> = new Set(['uzun', 'kut', 'kivircik'])

/** Aksesuarlar hariç yüz geometrisi tarifi. Ten tonu geometri değildir, ayırt edici özellik de sayılmaz. */
export interface YuzTarifi {
  cinsiyetGorunumu: 'kadin' | 'erkek'
  yas: typeof YAS_ARALIKLARI[number]
  bas: typeof BAS_BICIMLERI[number]
  burun: typeof BURUNLAR[number]
  cene: typeof CENELER[number]
  elmacik: typeof ELMACIKLAR[number]
  kas: typeof KASLAR[number]
  gozAraligi: typeof GOZ_ARALIKLARI[number]
  ten: 1 | 2 | 3 | 4 | 5 | 6
}

export interface Karakter {
  id: string
  ad: string
  yuz: YuzTarifi
  sac: { bicim: SacBicimi, ton: SacTonu | 'yok' }
  gozluk: Gozluk
  sapka: boolean
  kupe: Kupe
  yuzKili: YuzKili
  yaka: Yaka
  ustRengi: UstRengi
  /** Görünür ipuçları. Özelliklerden türetilir, doğrulayıcı tutarlılığı denetler. */
  ipuclari: string[]
  model: { durum: 'tarif' | 'onayli', parcalar: string[], lod: { tabla: string, yakin: string } }
  surum: string
}

export interface Katalog {
  surum: string
  karakterler: Karakter[]
}
