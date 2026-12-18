// Sunucu günlüğü denetimi (pnpm build sonrası): node tools/yayin/log-tara.mjs
// Üretim sunucusu yerel e2e veritabanıyla açılır, çıktısı yakalanır. HTTP ile tam bir el oynanır, hatalı istekler
// (400/401/404/409/410/413/415) gönderilir. Günlükte ham davet, oturum çerezi, gizli kişi kimliği, istek gövdesi
// veya sorgu yolu bulunmamalı. Değerler ekrana yazılmaz; yalnız bulundukları yazılır.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import pg from 'pg'

const kok = new URL('../../', import.meta.url).pathname
if (existsSync(kok + '.env.local')) process.loadEnvFile(kok + '.env.local')
if (!process.env.DATABASE_URL_TEST) { console.error('DATABASE_URL_TEST yok: günlük denetimi çalıştırılamadı'); process.exit(1) }
const e2eDb = Object.assign(new URL(process.env.DATABASE_URL_TEST), { pathname: '/kimsakli_e2e' }).toString()
const port = 3197
const taban = `http://127.0.0.1:${port}`

const hazir = spawn('node', ['tools/db/e2e-hazirla.ts'], { cwd: kok, stdio: 'ignore' })
await new Promise((r, j) => hazir.on('exit', k => (k === 0 ? r() : j(new Error('e2e veritabanı hazırlanamadı')))))

let gunluk = ''
const sunucu = spawn('node', ['.output/server/index.mjs'], {
  cwd: kok, env: { ...process.env, PORT: String(port), NITRO_PORT: String(port), HOST: '127.0.0.1', NITRO_HOST: '127.0.0.1', DATABASE_URL: e2eDb, KS_CEREZ_GUVENLI: '0' }
})
sunucu.stdout.on('data', d => { gunluk += d })
sunucu.stderr.on('data', d => { gunluk += d })
const bitir = (k) => { sunucu.kill('SIGTERM'); process.exit(k) }

try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${taban}/api/health`)).ok) break } catch { /* bekle */ }
    await new Promise(r => setTimeout(r, 250))
  }
  // Basit çerez kavanozlu istemci.
  const istemci = (ip) => {
    let cerez = ''
    const istek = async (yol, govde, ek = {}) => {
      const y = await fetch(taban + yol, {
        method: govde === undefined ? 'GET' : 'POST',
        headers: { 'origin': taban, 'x-kim-sakli': '1', 'x-forwarded-for': ip, ...(govde === undefined ? {} : { 'content-type': 'application/json' }), ...(cerez ? { cookie: cerez } : {}), ...ek },
        body: govde === undefined ? undefined : (typeof govde === 'string' ? govde : JSON.stringify(govde))
      })
      const c = y.headers.get('set-cookie')
      if (c) cerez = c.split(';')[0]
      let j = null
      try { j = await y.json() } catch { /* gövde yok */ }
      return { durum: y.status, j }
    }
    return { istek, cerez: () => cerez }
  }
  const kimlik = () => crypto.randomUUID().replaceAll('-', '')
  const A = istemci('192.0.2.1')
  const B = istemci('192.0.2.2')
  await A.istek('/api/session', {})
  await B.istek('/api/session', {})
  const { j: kur } = await A.istek('/api/rooms', { requestId: kimlik() })
  const oda = kur.odaId
  const davet = kur.davet
  await B.istek('/api/invites/accept', { davet, requestId: kimlik() })
  await B.istek('/api/invites/accept', { davet, requestId: kimlik() }) // tekrar
  for (const c of [B, A]) {
    const g = (await c.istek(`/api/rooms/${oda}/state`)).j
    await c.istek(`/api/rooms/${oda}/actions`, { requestId: kimlik(), revision: g.revision, tur: 'hazir' })
  }
  const db = new pg.Client({ connectionString: e2eDb })
  await db.connect()
  const el = (await db.query('select oyun from rooms where id = $1', [oda])).rows[0].oyun.el
  await db.end()
  const ga = (await A.istek(`/api/rooms/${oda}/state`)).j
  const [T, P] = ga.gorunum.el.siraBende ? [A, B] : [B, A]
  const gt = (await T.istek(`/api/rooms/${oda}/state`)).j
  // Hatalı istekler: 400, 401, 404, 409, 410, 413, 415.
  await P.istek(`/api/rooms/${oda}/actions`, { requestId: kimlik(), revision: gt.revision, tur: 'devret', handId: gt.gorunum.el.id, kapali: [] })
  await T.istek(`/api/rooms/${oda}/actions`, '{"tur":')
  await istemci('192.0.2.3').istek(`/api/rooms/${oda}/state`)
  await T.istek('/api/rooms/YANLISODAKIMLIGI/state')
  await T.istek('/api/invites/accept', { davet: 'A'.repeat(32), requestId: kimlik() })
  await T.istek(`/api/rooms/${oda}/actions`, 'x'.repeat(5000))
  await T.istek(`/api/rooms/${oda}/actions`, 'tur=hazir', { 'content-type': 'application/x-www-form-urlencoded' })
  await T.istek(`/katil?d=${davet}`) // önizleme botu gibi
  // Doğru tahminle eli bitir.
  const hedef = T === A ? el.gizli.b : el.gizli.a
  const sonuc = await T.istek(`/api/rooms/${oda}/actions`, { requestId: kimlik(), revision: gt.revision, tur: 'tahmin', handId: gt.gorunum.el.id, kapali: [], aday: hedef })
  if (sonuc.j?.sonuc !== 'uygulandi') throw new Error('el bitmedi')
  await new Promise(r => setTimeout(r, 300))

  const aranan = [
    ['ham davet', davet], ['A oturum çerezi', A.cerez().split('=')[1]], ['B oturum çerezi', B.cerez().split('=')[1]],
    ['A gizli kişi', el.gizli.a], ['B gizli kişi', el.gizli.b], ['oda kimliği', oda], ['istek yolu', '/api/rooms/'], ['katil sorgusu', '/katil?d=']
  ]
  const bulunan = aranan.filter(([, d]) => d && gunluk.includes(d)).map(([ad]) => ad)
  const satir = gunluk.split('\n').filter(Boolean).length
  console.log(`Günlük denetimi: ${satir} satır günlük · aranan ${aranan.length} değer · bulunan ${bulunan.length}${bulunan.length ? ' → ' + bulunan.join(', ') : ''}`)
  bitir(bulunan.length ? 1 : 0)
}
catch (e) {
  console.error('Günlük denetimi çalışamadı:', e.message)
  bitir(1)
}
