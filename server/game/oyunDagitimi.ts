import { OYNANABILIR } from '../katalog/index.ts'
import { elDagit } from './dagitim.ts'
import type { El } from './dagitim.ts'
import type { Rastgele } from './rastgele.ts'

/** Gerçek oyun dağıtımı: modeli eksik veya onaysız karakter seçilmez. */
export const oyunDagit = (rng: Rastgele): El => elDagit(OYNANABILIR, rng)
