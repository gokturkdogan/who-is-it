import { describe, expect, it } from 'vitest'
import { AD_RU } from '../../shared/adlar.ru.ts'
import { ru } from '../../app/dil/ru.ts'
import { tr } from '../../app/dil/tr.ts'
import { KATALOG, OYNANABILIR } from '../../server/katalog/index.ts'
import { elDagit } from '../../server/game/dagitim.ts'
import { tohumluRastgele } from '../../tools/ortak/tohumlu.ts'

// Faz 12.2: Rusça arayüz ve Kiril adlar.
const LATIN = /[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]/
const ORNEK = { ad: 'Барыш', n: 3, toplam: 20, kapali: true, kapandi: false, acik: 17 }
const metin = (m: unknown) => (typeof m === 'function' ? (m as (p: typeof ORNEK) => string)(ORNEK) : String(m))

describe('Rusça arayüz metinleri', () => {
  it('Türkçe kaynakla aynı anahtarlar ve aynı türler', () => {
    expect(Object.keys(ru).sort()).toStrictEqual(Object.keys(tr).sort())
    for (const k of Object.keys(tr) as (keyof typeof tr)[]) expect(typeof ru[k], k).toBe(typeof tr[k])
  })

  it('hiçbir Rusça metinde Latin veya Türkçe harf yok (parametreli metinler dahil)', () => {
    const latinli = Object.entries(ru).filter(([, m]) => LATIN.test(metin(m))).map(([k, m]) => `${k}: ${metin(m)}`)
    expect(latinli).toStrictEqual([])
  })

  it('Rusça metinler boş değil ve Türkçeyle aynı bırakılmamış', () => {
    for (const [k, m] of Object.entries(ru)) {
      expect(metin(m).trim().length, k).toBeGreaterThan(0)
      expect(metin(m), k).not.toBe(metin(tr[k as keyof typeof tr]))
    }
  })
})

describe('Kiril karakter adları', () => {
  const adlar = [...new Set(KATALOG.karakterler.map(k => k.ad))]

  it('her katalog adının Kiril yazımı var, fazlası yok', () => {
    expect(adlar.filter(a => !AD_RU[a])).toStrictEqual([])
    expect(Object.keys(AD_RU).filter(a => !adlar.includes(a))).toStrictEqual([])
  })

  it('yalnız Kiril harf, iki ad aynı yazıma düşmez', () => {
    const v = Object.values(AD_RU)
    expect(v.filter(x => !/^[А-ЯЁ][а-яё]+$/.test(x))).toStrictEqual([])
    expect(new Set(v.map(x => x.toLocaleLowerCase('ru'))).size).toBe(v.length)
  })

  it('10.000 elde her tablada Rusça adlar da tekil', () => {
    const rng = tohumluRastgele(1202)
    for (let i = 0; i < 10_000; i++) {
      const el = elDagit(OYNANABILIR, rng)
      for (const t of [el.tablalar.a, el.tablalar.b]) {
        const ruAdlar = t.map(id => AD_RU[KATALOG.karakterler.find(k => k.id === id)!.ad]!)
        expect(new Set(ruAdlar).size).toBe(20)
      }
    }
  }, 60_000)
})
