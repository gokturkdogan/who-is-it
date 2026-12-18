// Salt okunur işletim özeti: node tools/yayin/db-ozet.mjs (varsayılan .env.local → DATABASE_URL)
// Yalnız toplam sayılar; oda kimliği, oturum, davet veya karakter bilgisi yazdırılmaz. Adres yazdırılmaz.
import pg from 'pg'

const kok = new URL('../../', import.meta.url).pathname
const ad = process.env.KS_ORTAM_DOSYASI ?? '.env.local'
if (!/^\.env(\.[a-z0-9-]+)?\.local$/.test(ad)) throw new Error('KS_ORTAM_DOSYASI yalnız .env*.local olabilir.')
process.loadEnvFile(kok + ad)
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, application_name: 'kim-sakli-ozet' })
await c.connect()
try {
  await c.query('begin read only')
  const r = (await c.query(`select
    (select count(*) from rooms where bitis > now())::int as acik_oda,
    (select count(*) from rooms where bitis <= now())::int as suresi_gecmis_oda,
    (select count(*) from rooms where olusturma > now() - interval '24 hours')::int as oda_24s,
    (select count(*) from rooms where asama = 'oynaniyor' and bitis > now())::int as oynanan_oda,
    (select count(*) from processed_commands where olusturma > now() - interval '24 hours')::int as komut_24s,
    (select count(*) from rate_limits)::int as sinir_sayaci,
    (select count(*) from pg_stat_activity where datname = current_database())::int as baglanti,
    (select count(*) from pg_stat_activity where datname = current_database() and application_name = 'kim-sakli')::int as uygulama_baglantisi,
    (select pg_size_pretty(pg_database_size(current_database()))) as boyut`)).rows[0]
  await c.query('rollback')
  console.log(JSON.stringify(r))
}
finally {
  await c.end()
}
