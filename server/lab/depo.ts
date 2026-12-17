// YALNIZ GELİŞTİRME: Faz 03 hakemini bellek içi depoyla çalıştıran yerel deneme adaptörü.
// Üretim derlemesine girmez (nuxt.config $production.nitro.ignore). Gerçek API Faz 06'da gelir.
import { randomUUID } from 'node:crypto'
import type { OyuncuGorunumu } from '../../shared/gorunum.ts'
import { elDagit } from '../game/dagitim.ts'
import { oyuncuGorunumu } from '../game/gorunum.ts'
import { calistir, HakemHatasi, koltukBul, odaOlustur } from '../game/hakem.ts'
import type { Komut, OdaDurumu } from '../game/hakem.ts'
import { kriptoRastgele } from '../game/rastgele.ts'
import { KATALOG } from '../katalog/index.ts'

const odalar = new Map<string, OdaDurumu>()
const ortam = { rng: kriptoRastgele, dagit: () => elDagit(KATALOG.karakterler, kriptoRastgele) }

export interface LabYaniti {
  gorunum: OyuncuGorunumu | null
  katilabilir: boolean
}

export function labOdaKur() {
  const id = randomUUID().slice(0, 8)
  const a = 'lab-' + randomUUID()
  const b = 'lab-' + randomUUID()
  odalar.set(id, odaOlustur(id, a))
  return { id, a, b }
}

function oda(id: string): OdaDurumu {
  const d = odalar.get(id)
  if (!d) throw new HakemHatasi('koltuk-yok', 'Oda yok')
  return d
}

export function labGorunum(id: string, oturum: string): LabYaniti {
  const d = oda(id)
  const k = koltukBul(d, oturum)
  if (!k) return { gorunum: null, katilabilir: d.asama === 'bekleme' }
  return { gorunum: oyuncuGorunumu(d, k), katilabilir: false }
}

export function labKomut(id: string, oturum: string, govde: unknown): LabYaniti {
  const g = (govde ?? {}) as Record<string, unknown>
  const dizi = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [])
  const metin = (x: unknown) => (typeof x === 'string' ? x : '')
  // Yalnız izinli alanlar okunur; kazanan, sıra, koltuk gibi alanlar yok sayılır.
  let komut: Komut
  switch (g.tur) {
    case 'katil': komut = { tur: 'katil' }; break
    case 'hazir': komut = { tur: 'hazir' }; break
    case 'devret': komut = { tur: 'devret', elId: metin(g.elId), kapali: dizi(g.kapali) }; break
    case 'tahmin': komut = { tur: 'tahmin', elId: metin(g.elId), kapali: dizi(g.kapali), aday: metin(g.aday) }; break
    case 'rovans': komut = { tur: 'rovans', elId: metin(g.elId) }; break
    default: throw new HakemHatasi('asama-uygun-degil', 'Bilinmeyen komut')
  }
  odalar.set(id, calistir(oda(id), oturum, komut, ortam).durum)
  return labGorunum(id, oturum)
}
