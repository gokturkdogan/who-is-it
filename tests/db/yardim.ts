import { randomBytes } from 'node:crypto'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { havuzOlustur, veritabani } from '../../server/db/baglanti.ts'
import type { Veritabani } from '../../server/db/baglanti.ts'
import { davetYenile, komutIsle, odaKur, odaOku, ozet } from '../../server/db/oda.ts'
import { elDagit } from '../../server/game/dagitim.ts'
import type { Komut } from '../../server/game/hakem.ts'
import { kriptoRastgele } from '../../server/game/rastgele.ts'
import { KATALOG } from '../../server/katalog/index.ts'
import { kok, ortamYukle } from '../../tools/db/ortam.ts'

ortamYukle()
export const testAdresi = process.env.DATABASE_URL_TEST ?? ''

/** Yalnız yerel, adı _test ile biten ve uygulama adresinden farklı bir sunucu kabul edilir. */
function guvenliMi(adres: string): boolean {
  if (!adres || adres === process.env.DATABASE_URL || adres === process.env.DATABASE_URL_DIRECT) return false
  const u = new URL(adres)
  return ['127.0.0.1', 'localhost', '::1'].includes(u.hostname) && u.pathname.endsWith('_test')
}
export const dbVar = guvenliMi(testAdresi)

export interface TestDb {
  db1: Veritabani
  db2: Veritabani
  havuzlar: pg.Pool[]
  adres: string
  kapat(): Promise<void>
}

/** Boş geçici veritabanı + migration + iki bağımsız havuz (ayrı bağlantılar). */
export async function testDbKur(): Promise<TestDb> {
  const ad = `kimsakli_t_${randomBytes(5).toString('hex')}`
  const yonetici = new pg.Client({ connectionString: testAdresi })
  await yonetici.connect()
  await yonetici.query(`create database ${ad}`)
  await yonetici.end()
  const u = new URL(testAdresi)
  u.pathname = '/' + ad
  const adres = u.toString()

  const gecici = havuzOlustur(adres, { max: 1 })
  await migrate(veritabani(gecici), { migrationsFolder: kok + 'server/db/migrations' })
  await gecici.end()

  const havuzlar = [havuzOlustur(adres, { max: 3 }), havuzOlustur(adres, { max: 3 })]
  return {
    db1: veritabani(havuzlar[0]!),
    db2: veritabani(havuzlar[1]!),
    havuzlar,
    adres,
    async kapat() {
      for (const h of havuzlar) await h.end()
      if (!ad.startsWith('kimsakli_t_')) return // yalnız bu çalıştırmanın geçici veritabanı silinir
      const y = new pg.Client({ connectionString: testAdresi })
      await y.connect()
      await y.query(`drop database if exists ${ad} with (force)`)
      await y.end()
    }
  }
}

export const ortam = { rng: kriptoRastgele, dagit: () => elDagit(KATALOG.karakterler, kriptoRastgele) }
export const kimlik = () => randomBytes(8).toString('hex')
export const oturum = (ad: string) => ozet(`oturum-${ad}-${randomBytes(4).toString('hex')}`)

export function komut(db: Veritabani, odaId: string, oturumOzeti: string, k: Komut, ek: { islemKimligi?: string, beklenenSurum?: number, davet?: string } = {}) {
  return komutIsle(db, { odaId, oturumOzeti, islemKimligi: ek.islemKimligi ?? kimlik(), komut: k, beklenenSurum: ek.beklenenSurum, davet: ek.davet }, ortam)
}

/** A kurar, B davetle katılır, ikisi hazır: oynanıyor. */
export async function oyunKur(db: Veritabani) {
  const A = oturum('a')
  const B = oturum('b')
  const { id } = await odaKur(db, A)
  const davet = await davetYenile(db, id, A)
  await komut(db, id, B, { tur: 'katil' }, { davet })
  await komut(db, id, A, { tur: 'hazir' })
  await komut(db, id, B, { tur: 'hazir' })
  const a = (await odaOku(db, id, A)).gorunum!
  const sira = a.el!.siraBende ? A : B
  const bekleyen = sira === A ? B : A
  return { id, A, B, sira, bekleyen }
}
