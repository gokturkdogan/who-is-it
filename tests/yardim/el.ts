import { adAnahtari } from '../../shared/katalog.ts'
import { DAGITIM_KURALI, tablaDengeli } from '../../server/game/dagitim.ts'
import type { El } from '../../server/game/dagitim.ts'
import { ayrisir } from '../../server/katalog/imza.ts'
import type { Karakter } from '../../server/katalog/tipler.ts'

/** Bir elin tüm kabul koşulları. Boş liste geçerli el demektir. */
export function eliDenetle(el: El, harita: ReadonlyMap<string, Karakter>, kural = DAGITIM_KURALI): string[] {
  const h: string[] = []
  const k = (id: string) => harita.get(id)!
  const { adaylar, tablalar: { a, b }, gizli } = el
  if (adaylar.length !== kural.adaySayisi || new Set(adaylar).size !== adaylar.length) h.push('200 tekil aday yok')
  if (adaylar.filter(id => k(id).sapka).length !== kural.sapkaliAday) h.push('şapkalı aday sayısı')
  const aday = new Set(adaylar)
  for (const [ad, t] of [['a', a], ['b', b]] as const) {
    if (t.length !== kural.tablaBoyu || new Set(t).size !== t.length) h.push(`${ad}: 20 tekil kart yok`)
    if (!t.every(id => aday.has(id))) h.push(`${ad}: aday dışı kart`)
    const kartlar = t.map(k)
    if (!tablaDengeli(kartlar, kural)) h.push(`${ad}: denge aralığı dışında`)
    const sapka = kartlar.filter(x => x.sapka).length
    if (sapka > 2) h.push(`${ad}: ${sapka} şapka`)
    if (new Set(kartlar.map(x => adAnahtari(x.ad))).size !== kartlar.length) h.push(`${ad}: yinelenen ad`)
    for (let i = 0; i < kartlar.length; i++) {
      for (let j = i + 1; j < kartlar.length; j++) {
        if (!ayrisir(kartlar[i]!, kartlar[j]!)) h.push(`${ad}: ${kartlar[i]!.id}-${kartlar[j]!.id} ayrışmıyor`)
      }
    }
  }
  const birlesik = new Set([...a, ...b])
  if (birlesik.size !== 2 * kural.tablaBoyu) h.push('tablalar ayrık değil veya 40 yüz yok')
  // A'nın tablasında rakip hedefi (gizli.b) tam bir kez, kendi hedefi (gizli.a) sıfır kez.
  if (a.filter(id => id === gizli.b).length !== 1 || a.includes(gizli.a)) h.push('a: hedef sayısı')
  if (b.filter(id => id === gizli.a).length !== 1 || b.includes(gizli.b)) h.push('b: hedef sayısı')
  return h
}
