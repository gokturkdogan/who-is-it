import type { H3Event } from 'h3'
import { uygulamaVeritabani } from '../db/baglanti.ts'
import { bellekSiniri, istekSiniri } from '../db/sinir.ts'

export const GOVDE_SINIRI = 2048

export function istemciIp(event: H3Event): string {
  return getRequestIP(event, { xForwardedFor: true }) ?? 'bilinmiyor'
}

function beklenenKoken(event: H3Event): string {
  const sabit = process.env.KS_SITE_KOKENI
  if (sabit) return sabit
  const proto = getRequestHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim() || (getRequestProtocol(event) ?? 'http')
  return `${proto}://${getRequestHost(event, { xForwardedHost: true })}`
}

/**
 * Yazma isteklerinin ön denetimi: güvenilir Origin, aynı köken, özel başlık (CSRF), JSON içerik tipi, dar boyut.
 * Hata yanıtları ayrıntı veya sır içermez.
 */
export function yazmaDenetle(event: H3Event) {
  const origin = getRequestHeader(event, 'origin')
  if (!origin || origin !== beklenenKoken(event)) throw createError({ statusCode: 403, statusMessage: 'koken-reddedildi' })
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin') throw createError({ statusCode: 403, statusMessage: 'koken-reddedildi' })
  if (getRequestHeader(event, 'x-kim-sakli') !== '1') throw createError({ statusCode: 403, statusMessage: 'baslik-eksik' })
  const tip = getRequestHeader(event, 'content-type') ?? ''
  if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(tip)) throw createError({ statusCode: 415, statusMessage: 'json-bekleniyor' })
  const uzunluk = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (uzunluk > GOVDE_SINIRI) throw createError({ statusCode: 413, statusMessage: 'govde-buyuk' })
}

/** Gövdeyi boyut sınırıyla okur ve JSON olarak çözer. */
export async function jsonGovde(event: H3Event): Promise<unknown> {
  const ham = (await readRawBody(event, 'utf8')) ?? ''
  if (Buffer.byteLength(ham) > GOVDE_SINIRI) throw createError({ statusCode: 413, statusMessage: 'govde-buyuk' })
  try {
    return JSON.parse(ham || '{}')
  }
  catch {
    throw createError({ statusCode: 400, statusMessage: 'gecersiz-json' })
  }
}

/** Paylaşılan (Postgres) istek sınırı. */
export async function sinirla(event: H3Event, anahtar: string, sinir: number, pencereSn: number) {
  const s = await istekSiniri(uygulamaVeritabani(), anahtar, sinir, pencereSn)
  if (!s.izin) {
    setResponseHeader(event, 'retry-after', s.sonraSn)
    throw createError({ statusCode: 429, statusMessage: 'cok-fazla-istek' })
  }
}

const durumSiniri = bellekSiniri(300, 60)
/** Durum sorgusu: oturum başına örnek içi sınır (DB'ye satır yazmaz). */
export function durumSinirla(event: H3Event, oturum: string) {
  const s = durumSiniri(oturum)
  if (!s.izin) {
    setResponseHeader(event, 'retry-after', s.sonraSn)
    throw createError({ statusCode: 429, statusMessage: 'cok-fazla-istek' })
  }
}
