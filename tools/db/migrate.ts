// Migration'ı direct adresle uygular: pnpm db:migrate
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { havuzOlustur, veritabani } from '../../server/db/baglanti.ts'
import { gerekli, kok, ortamYukle } from './ortam.ts'

ortamYukle()
const havuz = havuzOlustur(gerekli('DATABASE_URL_DIRECT'), { max: 1 })
try {
  await migrate(veritabani(havuz), { migrationsFolder: kok + 'server/db/migrations' })
  console.log('Migration uygulandı.')
}
finally {
  await havuz.end()
}
