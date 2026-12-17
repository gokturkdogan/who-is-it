import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { ozet } from '../db/oda.ts'

// Anonim oturum: çerezde 256 bit rastgele sır, kimlik olarak yalnız SHA-256 özeti kullanılır. DB'de oturum satırı yok.
const BICIM = /^[A-Za-z0-9_-]{43}$/
const OMUR_SN = 12 * 60 * 60

/** Üretimde HTTPS + __Host- çerez. Yalnız yerel http testinde KS_CEREZ_GUVENLI=0 ile kapatılabilir. */
const guvenli = () => process.env.KS_CEREZ_GUVENLI !== '0' && !import.meta.dev
export const cerezAdi = () => (guvenli() ? '__Host-ks' : 'ks')

export function oturumOzeti(event: H3Event): string | null {
  const sir = getCookie(event, cerezAdi())
  return sir && BICIM.test(sir) ? ozet(sir) : null
}

export function oturumGerekli(event: H3Event): string {
  const o = oturumOzeti(event)
  if (!o) throw createError({ statusCode: 401, statusMessage: 'oturum-yok' })
  return o
}

/** Geçerli çerez varsa korur, yoksa yenisini bağlar. Sır yanıt gövdesine veya günlüğe yazılmaz. */
export function oturumBagla(event: H3Event): string {
  const var_ = oturumOzeti(event)
  if (var_) return var_
  const sir = randomBytes(32).toString('base64url')
  setCookie(event, cerezAdi(), sir, { httpOnly: true, secure: guvenli(), sameSite: 'lax', path: '/', maxAge: OMUR_SN })
  return ozet(sir)
}
