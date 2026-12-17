// Yalnız testte ve çevrimdışı katalog üretiminde. Oyun sunucusu bunu kullanmaz.
import type { Rastgele } from '../../server/game/rastgele.ts'

/** sfc32 tabanlı deterministik RNG. Modülo yanlılığını reddetmeyle önler. */
export function tohumluRastgele(tohum: number): Rastgele {
  let a = 0x9e3779b9 ^ tohum
  let b = 0x243f6a88 ^ (tohum * 31)
  let c = 0xb7e15162 ^ (tohum * 17)
  let d = 1
  const sonraki = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0
    const t = (a + b + d) >>> 0
    d = (d + 1) >>> 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) >>> 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) >>> 0
    return t >>> 0
  }
  for (let i = 0; i < 20; i++) sonraki()
  return (ust: number) => {
    if (!Number.isInteger(ust) || ust <= 0 || ust > 2 ** 32) throw new RangeError('ust geçersiz: ' + ust)
    const sinir = 2 ** 32 - (2 ** 32 % ust)
    let x = sonraki()
    while (x >= sinir) x = sonraki()
    return x % ust
  }
}
