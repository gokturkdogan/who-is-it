import { timingSafeEqual } from 'node:crypto'
import { uygulamaVeritabani } from '../../db/baglanti'
import { suresiDolanlariTemizle } from '../../db/oda'

// Zamanlanmış temizlik (Vercel Cron: vercel.json → günde bir). Vercel isteği `Authorization: Bearer <CRON_SECRET>` ile gönderir.
// CRON_SECRET tanımlı değilse uç yokmuş gibi davranır. Yanıt yalnız silinen sayıları taşır; kimlik veya oda bilgisi yok.
const ESIT = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export default defineEventHandler(async (event) => {
  const sir = process.env.CRON_SECRET
  if (!sir || sir.length < 16) throw createError({ statusCode: 404, statusMessage: 'yok' })
  if (!ESIT(getRequestHeader(event, 'authorization') ?? '', `Bearer ${sir}`)) throw createError({ statusCode: 401, statusMessage: 'yetkisiz' })
  const db = uygulamaVeritabani()
  const toplam = { oda: 0, komut: 0, davet: 0 }
  const bas = Date.now()
  // Sınırlı gruplar; fonksiyon süresini aşmamak için en çok ~8 sn.
  for (let tur = 0; tur < 20 && Date.now() - bas < 8000; tur++) {
    const s = await suresiDolanlariTemizle(db, 500)
    toplam.oda += s.oda
    toplam.komut += s.komut
    toplam.davet += s.davet
    if (s.oda < 500 && s.komut < 500) break
  }
  return { tamam: true, ...toplam }
})
