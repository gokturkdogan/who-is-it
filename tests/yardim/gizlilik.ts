import { karistir } from '../../server/game/rastgele.ts'
import { karsi } from '../../server/game/hakem.ts'
import type { Koltuk, OdaDurumu } from '../../server/game/hakem.ts'
import { tohumluRastgele } from '../../tools/ortak/tohumlu.ts'

type Gorunum = (d: OdaDurumu, k: Koltuk) => unknown

/**
 * Karşılaştırmalı gizlilik denetimi. Koltuğun bilmemesi gereken her şeyi değiştirir:
 * rakibin gizli seçimi (koltuğun 20 adayı arasında), rakibin kapatmaları, rakip tablasının sırası ve aday havuzu.
 * Koltuğa dönen JSON her durumda birebir aynı olmalı. Dönen liste farkı doğuran değişikliklerdir.
 */
export function gizlilikFarklari(gorunum: Gorunum, d: OdaDurumu, koltuk: Koltuk): string[] {
  if (!d.el) throw new Error('El yok')
  const rakip = karsi(koltuk)
  const temel = JSON.stringify(gorunum(d, koltuk))
  const farklar: string[] = []
  const dene = (ad: string, degistir: (v: OdaDurumu) => void) => {
    const v = structuredClone(d)
    degistir(v)
    if (JSON.stringify(gorunum(v, koltuk)) !== temel) farklar.push(ad)
  }
  for (const id of d.el.tablalar[koltuk]) {
    dene(`hedef=${id}`, (v) => { v.el!.gizli[rakip] = id })
  }
  const rng = tohumluRastgele(99)
  const rakipTabla = d.el.tablalar[rakip]
  for (let i = 0; i < 5; i++) {
    dene(`rakip-kapali#${i}`, (v) => { v.el!.kapali[rakip] = karistir(rakipTabla, rng).slice(0, rng(21)).sort() })
    dene(`rakip-tabla-sirasi#${i}`, (v) => { v.el!.tablalar[rakip] = karistir(rakipTabla, rng) })
    dene(`aday-havuzu#${i}`, (v) => { v.el!.adaylar = karistir(v.el!.adaylar, rng) })
  }
  return farklar
}
