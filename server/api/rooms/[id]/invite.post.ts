import { uygulamaVeritabani } from '../../../db/baglanti'
import { davetYenile, uyelik } from '../../../db/oda'
import { hataEsle } from '../../../guvenlik/hata'
import { jsonGovde, sinirla } from '../../../guvenlik/istek'
import { oturumGerekli } from '../../../guvenlik/oturum'
import { bosDogrula, odaIdDogrula } from '../../../guvenlik/sema'

// Ev sahibi, konuk katılmadan önce daveti yeniler (ör. sayfayı yenileyip bağlantıyı kaybettiyse).
export default defineEventHandler(async (event) => {
  const oturum = oturumGerekli(event)
  const odaId = odaIdDogrula(getRouterParam(event, 'id'))
  bosDogrula(await jsonGovde(event))
  await sinirla(event, `davet:oturum:${oturum}`, 10, 600)
  try {
    const db = uygulamaVeritabani()
    const u = await uyelik(db, odaId, oturum)
    if (!u || u.koltuk !== 'a') throw createError({ statusCode: 404, statusMessage: 'oda-yok' })
    return { davet: await davetYenile(db, odaId, oturum) }
  }
  catch (e) {
    hataEsle(e)
  }
})
