// Yalnız yerel e2e: DATABASE_URL_TEST sunucusunda kimsakli_e2e veritabanını oluşturur (yoksa), migration uygular,
// önceki çalıştırmaların istek sınırı sayaçlarını sıfırlar. Uygulama veritabanına dokunmaz.
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { havuzOlustur, veritabani } from '../../server/db/baglanti.ts'
import { gerekli, kok, ortamYukle } from './ortam.ts'

ortamYukle()
const temel = new URL(gerekli('DATABASE_URL_TEST'))
if (!['127.0.0.1', 'localhost', '::1'].includes(temel.hostname)) throw new Error('e2e veritabanı yalnız yerel sunucuda kurulur.')
const e2e = new URL(temel)
e2e.pathname = '/kimsakli_e2e'

const yonetici = new pg.Client({ connectionString: temel.toString() })
await yonetici.connect()
const var_ = await yonetici.query("select 1 from pg_database where datname = 'kimsakli_e2e'")
if (!var_.rowCount) await yonetici.query('create database kimsakli_e2e')
await yonetici.end()

const havuz = havuzOlustur(e2e.toString(), { max: 1 })
try {
  await migrate(veritabani(havuz), { migrationsFolder: kok + 'server/db/migrations' })
  await havuz.query('delete from rate_limits')
  console.log('e2e veritabanı hazır.')
}
finally {
  await havuz.end()
}
