import type { CizimTanimi } from '../../shared/katalog.ts'
import { KATALOG_V1 } from './katalog.v1.ts'
import type { Karakter, Katalog } from './tipler.ts'

export const KATALOG: Katalog = KATALOG_V1

const harita = new Map(KATALOG.karakterler.map(k => [k.id, k]))

export function karakter(id: string): Karakter {
  const k = harita.get(id)
  if (!k) throw new Error('Bilinmeyen karakter: ' + id)
  return k
}

/** İstemciye giden tek biçim. Özellikler, ipuçları, tarif ve haklar dahil edilmez. */
export function cizimTanimi(k: Karakter): CizimTanimi {
  return { id: k.id, ad: k.ad, model: { tabla: k.model.lod.tabla, yakin: k.model.lod.yakin, onayli: k.model.durum === 'onayli' }, surum: k.surum }
}

/** Oyuna seçilebilecekler: yalnız modeli üretilmiş ve görsel onayı verilmiş karakterler. */
export const OYNANABILIR: Karakter[] = KATALOG.karakterler.filter(k => k.model.durum === 'onayli')
