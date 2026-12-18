import type { CizimTanimi } from '../../shared/katalog.ts'
import { KATALOG_V1 } from './katalog.v1.ts'
import type { Karakter, Katalog } from './tipler.ts'
import MANIFEST from './model-manifest.v1.json' with { type: 'json' }

export const KATALOG: Katalog = KATALOG_V1

const harita = new Map(KATALOG.karakterler.map(k => [k.id, k]))

export function karakter(id: string): Karakter {
  const k = harita.get(id)
  if (!k) throw new Error('Bilinmeyen karakter: ' + id)
  return k
}

/** Model dosyasının içerik özeti (genel manifest). Adrese eklenir: dosya değişince adres de değişir, önbellek değişmez kabul eder. */
const OZET = new Map<string, string>(MANIFEST.karakterler.flatMap(c => [
  [c.lod.tabla.yol, c.lod.tabla.sha256.slice(0, 16)],
  [c.lod.yakin.yol, c.lod.yakin.sha256.slice(0, 16)]
] as [string, string][]))
const ozetli = (yol: string) => (OZET.has(yol) ? `${yol}?v=${OZET.get(yol)}` : yol)

/** İstemciye giden tek biçim. Özellikler, ipuçları, tarif ve haklar dahil edilmez. */
export function cizimTanimi(k: Karakter): CizimTanimi {
  return { id: k.id, ad: k.ad, model: { tabla: ozetli(k.model.lod.tabla), yakin: ozetli(k.model.lod.yakin), onayli: k.model.durum === 'onayli' }, surum: k.surum }
}

/** Oyuna seçilebilecekler: yalnız modeli üretilmiş ve görsel onayı verilmiş karakterler. */
export const OYNANABILIR: Karakter[] = KATALOG.karakterler.filter(k => k.model.durum === 'onayli')
