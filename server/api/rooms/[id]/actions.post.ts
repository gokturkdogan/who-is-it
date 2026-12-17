import { uygulamaVeritabani } from '../../../db/baglanti'
import { komutIsle, odaOku, uyelik } from '../../../db/oda'
import { elDagit } from '../../../game/dagitim'
import { kriptoRastgele } from '../../../game/rastgele'
import { KATALOG } from '../../../katalog/index'
import { hataEsle } from '../../../guvenlik/hata'
import { jsonGovde, sinirla } from '../../../guvenlik/istek'
import { oturumGerekli } from '../../../guvenlik/oturum'
import { aksiyonDogrula, odaIdDogrula } from '../../../guvenlik/sema'

const ortam = { rng: kriptoRastgele, dagit: () => elDagit(KATALOG.karakterler, kriptoRastgele) }

// Oyun aksiyonu: önce üyelik, sonra tek transaction (kilit + işlem kimliği + beklenen sürüm + hakem).
// Reddedilirse 409 ve güvenli güncel görünüm döner; istemci onunla uzlaşır.
export default defineEventHandler(async (event) => {
  const oturum = oturumGerekli(event)
  const odaId = odaIdDogrula(getRouterParam(event, 'id'))
  try {
    const db = uygulamaVeritabani()
    const u = await uyelik(db, odaId, oturum)
    if (!u) throw createError({ statusCode: 404, statusMessage: 'oda-yok' })
    const aksiyon = aksiyonDogrula(await jsonGovde(event))
    await sinirla(event, `aksiyon:oturum:${oturum}`, 90, 60)
    const s = await komutIsle(db, { odaId, oturumOzeti: oturum, islemKimligi: aksiyon.requestId, komut: aksiyon.komut, beklenenSurum: aksiyon.revision }, ortam)
    const guncel = await odaOku(db, odaId, oturum)
    if (s.sonuc === 'reddedildi') {
      setResponseStatus(event, 409)
      return { sonuc: 'reddedildi', hata: s.hataKodu, revision: guncel.revision, gorunum: guncel.gorunum }
    }
    return { sonuc: s.sonuc, revision: guncel.revision, gorunum: guncel.gorunum }
  }
  catch (e) {
    hataEsle(e)
  }
})
