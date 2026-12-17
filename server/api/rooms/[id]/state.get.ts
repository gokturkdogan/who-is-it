import { uygulamaVeritabani } from '../../../db/baglanti'
import { odaOku, uyelik } from '../../../db/oda'
import { hataEsle } from '../../../guvenlik/hata'
import { durumSinirla } from '../../../guvenlik/istek'
import { oturumGerekli } from '../../../guvenlik/oturum'
import { odaIdDogrula } from '../../../guvenlik/sema'

// Oyuncuya özel görünüm. Önce üyelik; üye olmayana oda var mı yok mu belli edilmez. Okuma süreyi uzatmaz.
export default defineEventHandler(async (event) => {
  const oturum = oturumGerekli(event)
  const odaId = odaIdDogrula(getRouterParam(event, 'id'))
  durumSinirla(event, oturum)
  try {
    const db = uygulamaVeritabani()
    const u = await uyelik(db, odaId, oturum)
    if (!u) throw createError({ statusCode: 404, statusMessage: 'oda-yok' })
    if (u.suresiDoldu) throw createError({ statusCode: 410, statusMessage: 'oda-suresi-doldu' })
    const since = Number(getQuery(event).since)
    if (Number.isSafeInteger(since) && since === u.revision) return { degismedi: true, revision: u.revision }
    const s = await odaOku(db, odaId, oturum)
    return { degismedi: false, revision: s.revision, gorunum: s.gorunum }
  }
  catch (e) {
    hataEsle(e)
  }
})
