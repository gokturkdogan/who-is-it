import { uygulamaVeritabani } from '../../db/baglanti'
import { davetBul, komutIsle, uyelik } from '../../db/oda'
import { elDagit } from '../../game/dagitim'
import { kriptoRastgele } from '../../game/rastgele'
import { KATALOG } from '../../katalog/index'
import { hataEsle } from '../../guvenlik/hata'
import { istemciIp, jsonGovde, sinirla } from '../../guvenlik/istek'
import { oturumGerekli } from '../../guvenlik/oturum'
import { davetKabulDogrula } from '../../guvenlik/sema'

const ortam = { rng: kriptoRastgele, dagit: () => elDagit(KATALOG.karakterler, kriptoRastgele) }

// Davet yalnız açık POST ile kullanılır (bağlantı önizleme GET'i koltuk alamaz). Belirteç gövdede gelir.
export default defineEventHandler(async (event) => {
  const oturum = oturumGerekli(event)
  const { davet, requestId } = davetKabulDogrula(await jsonGovde(event))
  await sinirla(event, `katil:ip:${istemciIp(event)}`, 30, 600)
  await sinirla(event, `katil:oturum:${oturum}`, 10, 600)
  try {
    const db = uygulamaVeritabani()
    const d = await davetBul(db, davet)
    if (d.durum === 'yok') throw createError({ statusCode: 410, statusMessage: 'gecersiz-davet' })
    // Kayıp yanıt: aynı tarayıcı aynı daveti tekrar gönderirse odasına döner.
    if (d.kullananOturumOzeti === oturum) return { odaId: d.odaId }
    if (d.durum !== 'gecerli') throw createError({ statusCode: 410, statusMessage: d.durum === 'kullanildi' ? 'davet-kullanildi' : 'davet-suresi-doldu' })
    const ben = await uyelik(db, d.odaId, oturum)
    if (ben?.koltuk === 'a') throw createError({ statusCode: 409, statusMessage: 'kendi-davetin', data: { odaId: d.odaId } })
    const s = await komutIsle(db, { odaId: d.odaId, oturumOzeti: oturum, islemKimligi: requestId, komut: { tur: 'katil' }, davet }, ortam)
    if (s.sonuc === 'reddedildi') throw createError({ statusCode: s.hataKodu === 'gecersiz-davet' ? 410 : 409, statusMessage: s.hataKodu ?? 'reddedildi' })
    return { odaId: d.odaId }
  }
  catch (e) {
    hataEsle(e)
  }
})
