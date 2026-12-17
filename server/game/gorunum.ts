import type { OyuncuGorunumu } from '../../shared/gorunum.ts'
import { cizimTanimi, karakter } from '../katalog/index.ts'
import { karsi } from './hakem.ts'
import type { Koltuk, OdaDurumu } from './hakem.ts'

const ciz = (id: string) => cizimTanimi(karakter(id))

/**
 * Oyuncu görünümü: yalnız açıkça listelenen alanlardan kurulur, durum nesnesi kopyalanmaz.
 * Rakibin gizli karakteri, rakibin tablası ve kapatmaları, aday havuzu, hamle sayısı ve dağıtım kayıtları dahil edilmez.
 * Sonuç aşamasında yalnız iki karakter ve kazanan açılır.
 */
export function oyuncuGorunumu(d: OdaDurumu, koltuk: Koltuk): OyuncuGorunumu {
  const ben = d.koltuklar[koltuk]
  if (!ben) throw new Error('Koltuk boş')
  const rakip = d.koltuklar[karsi(koltuk)]
  const el = d.el
  const sonucAcik = d.asama === 'sonuc' && el?.sonuc
  return {
    oda: { id: d.id, asama: d.asama, surum: d.surum },
    ben: { koltuk, hazir: ben.hazir, rovans: ben.rovans },
    rakip: { var: Boolean(rakip), hazir: rakip?.hazir ?? false, rovans: rakip?.rovans ?? false },
    el: el
      ? {
          id: el.id,
          no: el.no,
          siraBende: d.asama === 'oynaniyor' && el.sira === koltuk,
          baslayanBen: el.baslayan === koltuk,
          tabla: el.tablalar[koltuk].map(ciz),
          kapali: [...el.kapali[koltuk]].sort(),
          karakterim: ciz(el.gizli[koltuk]),
          sonuc: sonucAcik && el.sonuc
            ? {
                kazananBen: el.sonuc.kazanan === koltuk,
                tahminEdenBen: el.sonuc.tahminEden === koltuk,
                dogru: el.sonuc.dogru,
                rakipKarakteri: ciz(el.gizli[karsi(koltuk)])
              }
            : null
        }
      : null,
    kapanisNedeni: d.kapanisNedeni
  }
}
