// Geri dönüş ve temizlik denetimi (pnpm build sonrası): node tools/yayin/bakim-cron.mjs
// 1) Zamanlanmış temizlik ucu: sırsız 404, yanlış/eksik yetki 401, doğru yetkiyle süresi geçmiş odayı siler, geçerli odaya dokunmaz.
// 2) Bakım modu (KS_BAKIM=1): sayfalar iki dilli 503, API 503, sağlık ve statik dosyalar açık, oda verisi değişmez.
// Yalnız yerel e2e veritabanı; canlı servise istek yok. Sırlar yazdırılmaz.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync } from 'node:fs'
import pg from 'pg'

const kok = new URL('../../', import.meta.url).pathname
if (existsSync(kok + '.env.local')) process.loadEnvFile(kok + '.env.local')
if (!process.env.DATABASE_URL_TEST) { console.error('DATABASE_URL_TEST yok: çalıştırılamadı'); process.exit(1) }
const e2eDb = Object.assign(new URL(process.env.DATABASE_URL_TEST), { pathname: '/kimsakli_e2e' }).toString()
const SIR = randomBytes(24).toString('hex')
const hatalar = []
const bekle = ms => new Promise(r => setTimeout(r, ms))
const kontrol = (kosul, ad) => { if (!kosul) hatalar.push(ad) }

await new Promise((r, j) => spawn('node', ['tools/db/e2e-hazirla.ts'], { cwd: kok, stdio: 'ignore' }).on('exit', k => (k === 0 ? r() : j(new Error('e2e DB hazırlanamadı')))))

async function sunucu(port, ek) {
  const s = spawn('node', ['.output/server/index.mjs'], { cwd: kok, stdio: 'ignore', env: { ...process.env, PORT: String(port), NITRO_PORT: String(port), HOST: '127.0.0.1', NITRO_HOST: '127.0.0.1', DATABASE_URL: e2eDb, KS_CEREZ_GUVENLI: '0', CRON_SECRET: '', KS_BAKIM: '', ...ek } })
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) break } catch { /* bekle */ }
    await bekle(250)
  }
  return s
}
async function odaKur(taban) {
  const h = { 'origin': taban, 'x-kim-sakli': '1', 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.50' }
  const o = await fetch(taban + '/api/session', { method: 'POST', headers: h, body: '{}' })
  const cerez = o.headers.get('set-cookie').split(';')[0]
  const y = await fetch(taban + '/api/rooms', { method: 'POST', headers: { ...h, cookie: cerez }, body: JSON.stringify({ requestId: randomBytes(16).toString('hex') }) })
  return { odaId: (await y.json()).odaId, cerez }
}

const db = new pg.Client({ connectionString: e2eDb })
await db.connect()
const surecler = []
try {
  // --- 1. Temizlik ucu ---
  surecler.push(await sunucu(3194, {}))
  const sirsiz = await fetch('http://127.0.0.1:3194/api/cron/temizle', { headers: { authorization: `Bearer ${SIR}` } })
  kontrol(sirsiz.status === 404, `sırsız temizlik 404 değil (${sirsiz.status})`)

  surecler.push(await sunucu(3195, { CRON_SECRET: SIR }))
  const taban = 'http://127.0.0.1:3195'
  const eski = await odaKur(taban)
  const gecerli = await odaKur(taban)
  await db.query(`update rooms set bitis = now() - interval '3 hours' where id = $1`, [eski.odaId])
  for (const [baslik, beklenen] of [[undefined, 401], ['Bearer yanlis', 401], [`Basic ${SIR}`, 401]]) {
    const y = await fetch(taban + '/api/cron/temizle', { headers: baslik ? { authorization: baslik } : {} })
    kontrol(y.status === beklenen, `yetkisiz temizlik ${beklenen} değil (${y.status})`)
  }
  kontrol((await db.query('select 1 from rooms where id = $1', [eski.odaId])).rowCount === 1, 'yetkisiz istek odayı sildi')
  const iyi = await fetch(taban + '/api/cron/temizle', { headers: { authorization: `Bearer ${SIR}` } })
  const govde = await iyi.json()
  kontrol(iyi.status === 200 && govde.oda >= 1, `temizlik çalışmadı (${iyi.status})`)
  kontrol(iyi.headers.get('cache-control')?.includes('no-store'), 'temizlik yanıtı önbelleğe alınabilir')
  kontrol(Object.keys(govde).sort().join() === 'davet,komut,oda,tamam', 'temizlik yanıtı fazla alan taşıyor')
  kontrol((await db.query('select 1 from rooms where id = $1', [eski.odaId])).rowCount === 0, 'süresi geçmiş oda silinmedi')
  kontrol((await db.query('select 1 from rooms where id = $1', [gecerli.odaId])).rowCount === 1, 'geçerli oda silindi')

  // --- 2. Bakım modu ---
  const once = (await db.query('select revision, oyun from rooms where id = $1', [gecerli.odaId])).rows[0]
  surecler.push(await sunucu(3196, { KS_BAKIM: '1' }))
  const b = 'http://127.0.0.1:3196'
  const ana = await fetch(b + '/')
  const html = await ana.text()
  kontrol(ana.status === 503 && ana.headers.get('retry-after') === '600', `bakım sayfası 503 değil (${ana.status})`)
  kontrol(html.includes('Kısa bir bakım yapıyoruz') && html.includes('Идут короткие технические работы'), 'bakım sayfası iki dilli değil')
  kontrol(!/<script/i.test(html), 'bakım sayfasında betik var')
  const api = await fetch(`${b}/api/rooms/${gecerli.odaId}/state`, { headers: { cookie: gecerli.cerez } })
  kontrol(api.status === 503 && (await api.json()).hata === 'bakim', `bakımda API 503 değil (${api.status})`)
  const yaz = await fetch(`${b}/api/rooms/${gecerli.odaId}/actions`, { method: 'POST', headers: { 'origin': b, 'x-kim-sakli': '1', 'content-type': 'application/json', 'cookie': gecerli.cerez }, body: JSON.stringify({ requestId: randomBytes(16).toString('hex'), revision: 1, tur: 'hazir' }) })
  kontrol(yaz.status === 503, `bakımda yazma 503 değil (${yaz.status})`)
  kontrol((await fetch(b + '/api/health')).ok, 'bakımda sağlık ucu kapalı')
  const js = readdirSync(kok + '.output/public/_nuxt').find(f => f.endsWith('.js'))
  kontrol((await fetch(`${b}/_nuxt/${js}`)).ok, 'bakımda statik dosya kapalı')
  const sonra = (await db.query('select revision, oyun from rooms where id = $1', [gecerli.odaId])).rows[0]
  kontrol(JSON.stringify(sonra) === JSON.stringify(once), 'bakım modu oda verisini değiştirdi')
}
finally {
  for (const s of surecler) s.kill('SIGTERM')
  await db.end()
}
console.log(`Bakım ve temizlik denetimi: ${hatalar.length ? 'KALDI' : 'GEÇTİ'} · hata ${hatalar.length}`)
for (const h of hatalar) console.error('  ' + h)
process.exit(hatalar.length ? 1 : 0)
