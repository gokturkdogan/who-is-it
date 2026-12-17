// Süresi geçmiş odaları, davetleri ve komut kayıtlarını sınırlı gruplarla siler: pnpm db:clean
// Yinelenebilir; zamanlanmış görevden veya elle çalıştırılabilir.
import { havuzOlustur, veritabani } from '../../server/db/baglanti.ts'
import { suresiDolanlariTemizle } from '../../server/db/oda.ts'
import { gerekli, ortamYukle } from './ortam.ts'

ortamYukle()
const havuz = havuzOlustur(gerekli('DATABASE_URL'), { max: 1 })
try {
  let toplam = { oda: 0, komut: 0, davet: 0 }
  for (let tur = 0; tur < 20; tur++) {
    const s = await suresiDolanlariTemizle(veritabani(havuz), 500)
    toplam = { oda: toplam.oda + s.oda, komut: toplam.komut + s.komut, davet: toplam.davet + s.davet }
    if (s.oda < 500 && s.komut < 500) break
  }
  console.log(`Silinen · oda ${toplam.oda} · komut ${toplam.komut} · davet ${toplam.davet}`)
}
finally {
  await havuz.end()
}
