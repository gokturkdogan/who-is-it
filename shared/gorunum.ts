import type { CizimTanimi } from './katalog.ts'

/** Bir oyuncuya gönderilen tek durum biçimi. Rakibin hedefi, kapatmaları, tablası ve dağıtım kayıtları yoktur. */
export interface OyuncuGorunumu {
  oda: { id: string, asama: 'bekleme' | 'hazirlik' | 'oynaniyor' | 'sonuc' | 'kapali', surum: number }
  ben: { koltuk: 'a' | 'b', hazir: boolean, rovans: boolean }
  rakip: { var: boolean, hazir: boolean, rovans: boolean }
  el: null | {
    id: string
    no: number
    siraBende: boolean
    baslayanBen: boolean
    /** Kendi 20 adayım, dağıtımdaki karıştırılmış sırayla. */
    tabla: CizimTanimi[]
    /** Kendi onaylanmış kapatmalarım (sıralı kimlikler). */
    kapali: string[]
    /** Bana verilen karakter. Rakibin tablasındadır. */
    karakterim: CizimTanimi
    sonuc: null | {
      kazananBen: boolean
      tahminEdenBen: boolean
      dogru: boolean
      rakipKarakteri: CizimTanimi
    }
  }
  kapanisNedeni: null | 'sure' | 'ayrildi'
}
