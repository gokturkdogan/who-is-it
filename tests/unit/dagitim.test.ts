import { describe, expect, it } from 'vitest'
import { DAGITIM_KURALI, DagitimHatasi, elDagit } from '../../server/game/dagitim.ts'
import { karistir, kriptoRastgele } from '../../server/game/rastgele.ts'
import { KATALOG } from '../../server/katalog/index.ts'
import { ipuclari } from '../../server/katalog/imza.ts'
import type { Karakter } from '../../server/katalog/tipler.ts'
import { tohumluRastgele } from '../../tools/ortak/tohumlu.ts'
import { eliDenetle } from '../yardim/el.ts'

const tum = KATALOG.karakterler
const harita = new Map(tum.map(k => [k.id, k]))

function hataKodu(f: () => unknown): string {
  try {
    f()
  }
  catch (e) {
    if (e instanceof DagitimHatasi) return e.kod
    throw e
  }
  return 'hata-yok'
}

describe('elDagit', () => {
  it('çoklu tohumda 300 geçerli el', () => {
    for (const tohum of [1, 2, 3]) {
      const rng = tohumluRastgele(tohum)
      for (let i = 0; i < 100; i++) expect(eliDenetle(elDagit(tum, rng), harita)).toStrictEqual([])
    }
  })

  it('üretim RNG (crypto.randomInt) ile geçerli el', () => {
    for (let i = 0; i < 50; i++) expect(eliDenetle(elDagit(tum, kriptoRastgele), harita)).toStrictEqual([])
  })

  it('aynı tohum aynı eli, farklı tohum farklı eli verir', () => {
    expect(elDagit(tum, tohumluRastgele(7))).toStrictEqual(elDagit(tum, tohumluRastgele(7)))
    expect(elDagit(tum, tohumluRastgele(7)).tablalar).not.toStrictEqual(elDagit(tum, tohumluRastgele(8)).tablalar)
  })

  it('yanıt tohum veya türetilebilir değer taşımaz', () => {
    const el = elDagit(tum, kriptoRastgele)
    expect(Object.keys(el).sort()).toStrictEqual(['adaylar', 'deneme', 'gizli', 'sapka', 'tablalar'])
    expect(JSON.stringify(el)).not.toMatch(/tohum|seed/i)
  })

  it('küçük havuz ve az şapka kontrollü kapasite hatası verir', () => {
    const rng = tohumluRastgele(1)
    expect(hataKodu(() => elDagit(tum.slice(0, 150), rng))).toBe('kapasite')
    const yediSapka = tum.filter(k => k.sapka).slice(0, 7).concat(tum.filter(k => !k.sapka))
    expect(hataKodu(() => elDagit(yediSapka, rng))).toBe('kapasite')
    expect(hataKodu(() => elDagit(tum, rng, { ...DAGITIM_KURALI, sapkaliAday: 3 }))).toBe('kural')
  })

  it('imkânsız katalogda sınırlı denemeyle durur', () => {
    // Herkes aynı görünür özelliklere sahip: hiçbir ikili ayrışmaz.
    const ornek = tum.find(k => !k.sapka && k.gozluk !== 'yok')!
    const ayni: Karakter[] = tum.map(k => ({ ...structuredClone(ornek), id: k.id, ad: k.ad, sapka: k.sapka }))
    for (const k of ayni) k.ipuclari = ipuclari(k)
    const basla = performance.now()
    expect(hataKodu(() => elDagit(ayni, tohumluRastgele(2)))).toBe('dengeli-tabla-yok')
    expect(performance.now() - basla).toBeLessThan(5000)
  })

  it('Türkçe ad çakışmasında tablada aynı ad iki kez olmaz', () => {
    const adlar = ['IŞIL', 'ışıl', 'Işıl', 'İPEK', 'ipek', 'Ilgın', 'ılgın']
    const rng = tohumluRastgele(5)
    const cakisan = karistir(tum, rng).map((k, i) => (i % 3 === 0 ? { ...k, ad: adlar[i % adlar.length]! } : k))
    const h = new Map(cakisan.map(k => [k.id, k]))
    for (let i = 0; i < 50; i++) expect(eliDenetle(elDagit(cakisan, rng), h)).toStrictEqual([])
  })

  it('yalnız 19 farklı ad varsa tabla kurulamaz', () => {
    const adlar = Array.from({ length: 19 }, (_, i) => `Ad${i}`)
    const az = tum.map((k, i) => ({ ...k, ad: i % 2 ? adlar[i % 19]!.toUpperCase() : adlar[i % 19]! }))
    expect(hataKodu(() => elDagit(az, tohumluRastgele(3)))).toBe('dengeli-tabla-yok')
  })

  it('hedef karşı tablada tam bir kez, kendi tablasında hiç yok', () => {
    const el = elDagit(tum, tohumluRastgele(11))
    expect(el.tablalar.b.filter(id => id === el.gizli.a)).toHaveLength(1)
    expect(el.tablalar.a).not.toContain(el.gizli.a)
    expect(el.tablalar.a.filter(id => id === el.gizli.b)).toHaveLength(1)
    expect(el.tablalar.b).not.toContain(el.gizli.b)
  })
})
