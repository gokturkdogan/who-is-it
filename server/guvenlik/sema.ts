// Dar girdi şemaları: bilinmeyen alan, yanlış tip veya biçim reddedilir.
import type { Komut } from '../game/hakem.ts'

const ISTEK = /^[A-Za-z0-9_-]{8,64}$/
const DAVET = /^[A-Za-z0-9_-]{22,64}$/
const ODA = /^[A-Za-z0-9_-]{16}$/
const KART = /^k\d{4}$/
const EL = /^e\d{1,4}$/

const hata = (alan: string) => createError({ statusCode: 400, statusMessage: 'gecersiz-girdi', data: { alan } })

function nesne(x: unknown, izinli: readonly string[]): Record<string, unknown> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw hata('govde')
  for (const k of Object.keys(x)) if (!izinli.includes(k)) throw hata(k)
  return x as Record<string, unknown>
}
const metin = (x: unknown, re: RegExp, ad: string) => {
  if (typeof x !== 'string' || !re.test(x)) throw hata(ad)
  return x
}

export const odaIdDogrula = (x: unknown) => metin(x, ODA, 'oda')

export function kurulumDogrula(x: unknown) {
  const g = nesne(x, ['requestId'])
  return { requestId: metin(g.requestId, ISTEK, 'requestId') }
}

export function davetKabulDogrula(x: unknown) {
  const g = nesne(x, ['davet', 'requestId'])
  return { davet: metin(g.davet, DAVET, 'davet'), requestId: metin(g.requestId, ISTEK, 'requestId') }
}

export function bosDogrula(x: unknown) {
  nesne(x, [])
}

export interface Aksiyon { requestId: string, revision: number, komut: Komut }

/** Aksiyon: requestId, beklenen revision, varsa handId, tür ve türe özel alanlar. */
export function aksiyonDogrula(x: unknown): Aksiyon {
  const g = nesne(x, ['requestId', 'revision', 'handId', 'tur', 'kapali', 'aday'])
  const requestId = metin(g.requestId, ISTEK, 'requestId')
  if (!Number.isSafeInteger(g.revision) || (g.revision as number) < 1) throw hata('revision')
  const revision = g.revision as number
  const el = () => metin(g.handId, EL, 'handId')
  const kapali = () => {
    if (!Array.isArray(g.kapali) || g.kapali.length > 20) throw hata('kapali')
    return g.kapali.map(k => metin(k, KART, 'kapali'))
  }
  const fazla = (...izinli: string[]) => {
    for (const k of ['handId', 'kapali', 'aday']) if (!izinli.includes(k) && g[k] !== undefined) throw hata(k)
  }
  switch (g.tur) {
    case 'hazir': fazla(); return { requestId, revision, komut: { tur: 'hazir' } }
    case 'rovans': fazla('handId'); return { requestId, revision, komut: { tur: 'rovans', elId: el() } }
    case 'devret': fazla('handId', 'kapali'); return { requestId, revision, komut: { tur: 'devret', elId: el(), kapali: kapali() } }
    case 'tahmin': fazla('handId', 'kapali', 'aday'); return { requestId, revision, komut: { tur: 'tahmin', elId: el(), kapali: kapali(), aday: metin(g.aday, KART, 'aday') } }
    default: throw hata('tur')
  }
}
