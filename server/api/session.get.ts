import { uygulamaVeritabani } from '../db/baglanti'
import { odalarim } from '../db/oda'
import { hataEsle } from '../guvenlik/hata'
import { oturumOzeti } from '../guvenlik/oturum'

// Aynı tarayıcının süresi dolmamış odaları: kayıp oluşturma/katılım yanıtından sonra yeniden bulma.
export default defineEventHandler(async (event) => {
  const o = oturumOzeti(event)
  if (!o) return { odalar: [] }
  try {
    return { odalar: (await odalarim(uygulamaVeritabani(), o)).map(r => ({ id: r.id, asama: r.asama })) }
  }
  catch (e) {
    hataEsle(e)
  }
})
