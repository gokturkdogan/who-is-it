import type { OyuncuGorunumu } from '#shared/gorunum'
import { OyunHatasi } from './istemci'
import type { IstemciKomutu, KomutSecenegi, OyunIstemcisi, OyunYaniti } from './istemci'

const BASLIK = { 'content-type': 'application/json', 'x-kim-sakli': '1' }

async function yaz<T>(yol: string, govde: unknown, deneme = 2): Promise<T> {
  for (let i = 1; ; i++) {
    let yanit: Response
    try {
      yanit = await fetch(yol, { method: 'POST', headers: BASLIK, body: JSON.stringify(govde), credentials: 'same-origin', cache: 'no-store' })
    }
    catch {
      // Ağ hatası: aynı gövde (aynı requestId) ile güvenle yeniden denenir.
      if (i < deneme) continue
      throw new OyunHatasi('baglanti')
    }
    const veri = await yanit.json().catch(() => ({})) as T & { statusMessage?: string, gorunum?: unknown, hata?: string }
    if (yanit.ok) return veri
    if (yanit.status === 409 && veri.gorunum) throw Object.assign(new OyunHatasi(veri.hata ?? 'reddedildi'), { veri })
    throw new OyunHatasi(veri.statusMessage ?? String(yanit.status))
  }
}

export const istekKimligi = () => crypto.randomUUID().replaceAll('-', '')

export const oturumHazirla = () => yaz<{ tamam: boolean }>('/api/session', {})

export async function odaKurApi(requestId: string) {
  await oturumHazirla()
  return await yaz<{ odaId: string, davet: string | null }>('/api/rooms', { requestId })
}

export async function davetKabulApi(davet: string, requestId: string) {
  await oturumHazirla()
  return await yaz<{ odaId: string }>('/api/invites/accept', { davet, requestId })
}

export const davetYenileApi = (odaId: string) => yaz<{ davet: string }>(`/api/rooms/${encodeURIComponent(odaId)}/invite`, {})

/** Gerçek API istemcisi. Sürüm aynıysa sunucu hafif "değişmedi" yanıtı verir, önceki görünüm kullanılır. */
export function apiIstemcisi(odaId: string): OyunIstemcisi {
  let son: { revision: number, gorunum: OyuncuGorunumu | null } | null = null
  const yol = `/api/rooms/${encodeURIComponent(odaId)}`
  const yanit = (r: { revision: number, gorunum: OyuncuGorunumu | null }): OyunYaniti => {
    // Gecikmiş eski yanıt son durumu ezmez.
    if (!son || r.revision >= son.revision) son = r
    return { gorunum: son.gorunum, katilabilir: false }
  }
  return {
    async gorunumAl() {
      const since = son ? `?since=${son.revision}` : ''
      const y = await fetch(`${yol}/state${since}`, { credentials: 'same-origin', cache: 'no-store' })
      const veri = await y.json().catch(() => ({})) as { degismedi?: boolean, revision: number, gorunum?: OyuncuGorunumu, statusMessage?: string }
      if (!y.ok) {
        if (y.status === 404 || y.status === 401) return { gorunum: null, katilabilir: false }
        throw new OyunHatasi(veri.statusMessage ?? String(y.status))
      }
      if (veri.degismedi && son) return { gorunum: son.gorunum, katilabilir: false }
      return yanit({ revision: veri.revision, gorunum: veri.gorunum ?? null })
    },
    get surum() {
      return son?.revision ?? 0
    },
    async komut(k: IstemciKomutu, secenek: KomutSecenegi = {}) {
      if (k.tur === 'katil') throw new OyunHatasi('davet-gerekli')
      let ilk = true
      const gonder = async () => {
        // İlk deneme verilen requestId/revision ile (kayıp yanıt uzlaşması); otomatik yeniden deneme yenisiyle.
        const requestId = ilk && secenek.requestId ? secenek.requestId : istekKimligi()
        const revision = ilk && secenek.revision ? secenek.revision : (son?.revision ?? 1)
        ilk = false
        const govde: Record<string, unknown> = { requestId, revision, tur: k.tur }
        if ('elId' in k) govde.handId = k.elId
        if ('kapali' in k) govde.kapali = k.kapali
        if ('aday' in k) govde.aday = k.aday
        return yanit(await yaz<{ revision: number, gorunum: OyuncuGorunumu | null }>(`${yol}/actions`, govde))
      }
      try {
        return await gonder()
      }
      catch (e) {
        // 409: sunucunun güvenli güncel görünümüyle uzlaş.
        const veri = (e as { veri?: { revision: number, gorunum: OyuncuGorunumu | null } }).veri
        if (veri) yanit(veri)
        // Sıradan bağımsız niyetler (hazır, rövanş) güncel sürümle bir kez yeniden denenir.
        // Devir ve tahmin kullanıcı onayı olmadan yeniden gönderilmez.
        if (veri && (e as OyunHatasi).kod === 'eski-surum' && (k.tur === 'hazir' || k.tur === 'rovans')) return await gonder()
        throw e
      }
    }
  }
}
