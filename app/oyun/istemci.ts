import type { OyuncuGorunumu } from '#shared/gorunum'

/** İstemcinin sunucuya gönderebileceği komutlar. Kimlik, kazanan, sıra veya hedef içermez. */
export type IstemciKomutu =
  | { tur: 'katil' }
  | { tur: 'hazir' }
  | { tur: 'devret', elId: string, kapali: string[] }
  | { tur: 'tahmin', elId: string, kapali: string[], aday: string }
  | { tur: 'rovans', elId: string }

export interface OyunYaniti {
  gorunum: OyuncuGorunumu | null
  katilabilir: boolean
}

/** Kayıp yanıtta aynı komutu birebir aynı gövdeyle yeniden göndermek için. */
export interface KomutSecenegi {
  requestId?: string
  revision?: number
}

export class OyunHatasi extends Error {
  readonly kod: string
  constructor(kod: string) {
    super(kod)
    this.kod = kod
  }
}

/** Görünümün tek veri kaynağı. Faz 06'da gerçek API aynı arayüzle bağlanır. */
export interface OyunIstemcisi {
  gorunumAl(): Promise<OyunYaniti>
  komut(k: IstemciKomutu, secenek?: KomutSecenegi): Promise<OyunYaniti>
  /** Son bilinen sürüm (dayanak). */
  readonly surum: number
}

/** YALNIZ GELİŞTİRME: /lab-api üzerindeki bellek içi hakem. Üretimde bu rotalar yoktur. */
export function labIstemcisi(odaId: string, oturum: string): OyunIstemcisi {
  const basliklar = { 'x-lab-oturum': oturum }
  const istek = async (yol: string, govde?: unknown): Promise<OyunYaniti> => {
    const yanit = await fetch(`/lab-api/odalar/${encodeURIComponent(odaId)}${yol}`, {
      method: govde ? 'POST' : 'GET',
      headers: govde ? { ...basliklar, 'content-type': 'application/json' } : basliklar,
      body: govde ? JSON.stringify(govde) : undefined,
      cache: 'no-store'
    })
    if (!yanit.ok) {
      const metin = await yanit.json().catch(() => ({})) as { statusMessage?: string }
      throw new OyunHatasi(metin.statusMessage ?? String(yanit.status))
    }
    return await yanit.json() as OyunYaniti
  }
  let surum = 0
  const sakla = (y: OyunYaniti) => {
    surum = y.gorunum?.oda.surum ?? surum
    return y
  }
  return {
    gorunumAl: async () => sakla(await istek('')),
    komut: async k => sakla(await istek('/komut', k)),
    get surum() { return surum }
  }
}
