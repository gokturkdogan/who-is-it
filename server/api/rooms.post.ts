import { uygulamaVeritabani } from '../db/baglanti'
import { davetYenile, odaKur, uyelik } from '../db/oda'
import { hataEsle } from '../guvenlik/hata'
import { istemciIp, jsonGovde, sinirla } from '../guvenlik/istek'
import { oturumGerekli } from '../guvenlik/oturum'
import { kurulumDogrula } from '../guvenlik/sema'

// Oda kurar; ev sahibine ayrı tek kullanımlık davet verir. Aynı requestId tekrar gelirse aynı oda döner.
export default defineEventHandler(async (event) => {
  const oturum = oturumGerekli(event)
  const { requestId } = kurulumDogrula(await jsonGovde(event))
  await sinirla(event, `kur:ip:${istemciIp(event)}`, 60, 600)
  await sinirla(event, `kur:oturum:${oturum}`, 6, 600)
  try {
    const db = uygulamaVeritabani()
    const oda = await odaKur(db, oturum, requestId)
    const u = await uyelik(db, oda.id, oturum)
    // Konuk henüz yoksa davet (yeniden) üretilir; eski belirteç geçersiz olur.
    const davet = u && u.revision === 1 ? await davetYenile(db, oda.id, oturum) : null
    return { odaId: oda.id, davet }
  }
  catch (e) {
    hataEsle(e)
  }
})
