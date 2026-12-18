import { describe, expect, it } from 'vitest'
import { elDagit } from '../../server/game/dagitim.ts'
import { OYNANABILIR } from '../../server/katalog/index.ts'
import { tohumluRastgele } from '../../tools/ortak/tohumlu.ts'
import { eliDenetle } from '../yardim/el.ts'

// Onaylı (oynanabilir) karakterler üzerinde: modeli eksik veya onaysız olan dağıtıma girmez.
const tum = OYNANABILIR
const harita = new Map(tum.map(k => [k.id, k]))

describe('10.000 el', () => {
  it('her el geçerli, her karakter seçilebilir', () => {
    const rng = tohumluRastgele(924178)
    const secilen = new Set<string>()
    const hedef = new Set<string>()
    let hatali = 0
    for (let i = 0; i < 10_000; i++) {
      const el = elDagit(tum, rng)
      const h = eliDenetle(el, harita)
      if (h.length) {
        hatali++
        if (hatali <= 3) console.error(i, h)
      }
      for (const id of [...el.tablalar.a, ...el.tablalar.b]) secilen.add(id)
      hedef.add(el.gizli.a).add(el.gizli.b)
    }
    expect(hatali).toBe(0)
    expect(secilen.size).toBe(500)
    expect(hedef.size).toBe(500)
  }, 120_000)

  it('ek tohumlarda 4 × 1.000 geçerli el', () => {
    for (const tohum of [17, 4242, 99991, 2026]) {
      const rng = tohumluRastgele(tohum)
      for (let i = 0; i < 1000; i++) expect(eliDenetle(elDagit(tum, rng), harita)).toStrictEqual([])
    }
  }, 120_000)
})
