import { randomInt } from 'node:crypto'

/** [0, ust) aralığında eşit olasılıklı tam sayı. */
export type Rastgele = (ust: number) => number

/** Üretim RNG'si. Tohum yok, istemciye türetilebilir bir değer gitmez. */
export const kriptoRastgele: Rastgele = ust => randomInt(ust)

/** Tarafsız Fisher–Yates. Girdiyi değiştirmez. */
export function karistir<T>(dizi: readonly T[], rng: Rastgele): T[] {
  const sonuc = [...dizi]
  for (let i = sonuc.length - 1; i > 0; i--) {
    const j = rng(i + 1)
    const gecici = sonuc[i]!
    sonuc[i] = sonuc[j]!
    sonuc[j] = gecici
  }
  return sonuc
}
