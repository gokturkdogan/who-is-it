// Gerçek (uzak) veritabanına karşı duman denemesi: KS_ORTAM_DOSYASI=.env.neon.local node tools/yayin/db-duman.mjs
// Yerel üretim derlemesi (pnpm build) seçilen DATABASE_URL ile açılır; iki ayrı Chromium bağlamı bir el oynar:
// oda kur, davetle katıl, 5 kart kapat, yenile, devret, karşı tarafın sayısı, tahmin, rövanş.
// İstek süreleri ve baytlar ölçülür. Yalnız bu denemenin açtığı odalar sonunda silinir. Adresler yazdırılmaz.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices } from '@playwright/test'
import pg from 'pg'

const kok = new URL('../../', import.meta.url).pathname
const ad = process.env.KS_ORTAM_DOSYASI ?? '.env.local'
if (!/^\.env(\.[a-z0-9-]+)?\.local$/.test(ad)) throw new Error('KS_ORTAM_DOSYASI yalnız .env*.local olabilir.')
process.loadEnvFile(join(kok, ad))
const DB = process.env.DATABASE_URL
if (!DB) throw new Error('DATABASE_URL yok')
const port = 3198
const taban = `http://127.0.0.1:${port}`
const KANIT = join(kok, 'docs/ilerleme/kanit/12')
mkdirSync(KANIT, { recursive: true })
const yuzde = (d, p) => { const s = [...d].sort((a, b) => a - b); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : null }

const sunucu = spawn('node', ['.output/server/index.mjs'], {
  cwd: kok, stdio: 'ignore',
  env: { ...process.env, PORT: String(port), NITRO_PORT: String(port), HOST: '127.0.0.1', NITRO_HOST: '127.0.0.1', DATABASE_URL: DB, KS_CEREZ_GUVENLI: '0' }
})
const odalar = new Set()
let tarayici
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${taban}/api/health`)).ok) break } catch { /* bekle */ }
    await new Promise(r => setTimeout(r, 250))
  }
  tarayici = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
  const kullan = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
  const istekler = []
  const ac = async () => {
    const b = await tarayici.newContext(kullan)
    const s = await b.newPage()
    s.on('requestfinished', async (r) => {
      const t = r.timing()
      const yol = new URL(r.url()).pathname
      const boyut = await r.sizes().catch(() => null)
      istekler.push({ yol: yol.replace(/\/rooms\/[^/]+/, '/rooms/:id').replace(/\/oda\/[^/]+/, '/oda/:id'), yontem: r.method(), ms: t.responseEnd, bayt: boyut ? boyut.responseBodySize + boyut.responseHeadersSize : 0 })
    })
    return s
  }
  const A = await ac()
  const B = await ac()
  const durum = s => s.locator('.oyun__durum')
  const hazir = s => s.locator('.tabla[data-hazir="true"]').waitFor({ timeout: 90_000 })
  const dokun = async (s, i) => { const k = await s.locator('.yuva').nth(i).boundingBox(); await s.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2) }

  const t0 = Date.now()
  await A.goto(taban + '/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  const odaId = A.url().split('/oda/')[1]
  odalar.add(odaId)
  await B.goto(baglanti)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 20_000 })
  await Promise.all([hazir(A), hazir(B)])
  const kurulumMs = Date.now() - t0
  await A.locator('.oyun__durum', { hasText: /Sıra sende|Arkadaşın düşünüyor/ }).waitFor({ timeout: 20_000 })
  const aSirada = (await durum(A).textContent()).includes('Sıra sende')
  const [T, D] = aSirada ? [A, B] : [B, A]
  const eksik = await T.locator('.yuva__eksik').count()

  for (let i = 0; i < 5; i++) await dokun(T, i)
  await T.getByText('15 / 20 açık').waitFor()
  await T.reload()
  await hazir(T)
  await T.getByText('15 / 20 açık').waitFor({ timeout: 20_000 }) // taslak yenilemede korunur
  await T.getByRole('button', { name: 'Sırayı ver' }).click()
  await D.locator('.oyun__durum', { hasText: 'Sıra sende' }).waitFor({ timeout: 20_000 })
  const karsiSayi = await D.locator('.oyun__ust, header').first().textContent()
  await D.getByRole('button', { name: 'Tahmin et' }).click()
  await dokun(D, 0)
  await D.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
  await D.locator('.oyun__durum', { hasText: /Kazandın!|Arkadaşın kazandı/ }).waitFor({ timeout: 20_000 })
  await T.locator('.oyun__durum', { hasText: /Kazandın!|Arkadaşın kazandı/ }).waitFor({ timeout: 20_000 })
  const sonuc = [await D.locator('.oyun__durum').textContent(), await T.locator('.oyun__durum').textContent()]
  await A.getByRole('button', { name: 'Tekrar oyna' }).click()
  await B.getByRole('button', { name: 'Tekrar oyna' }).click()
  await A.locator('.oyun__durum', { hasText: /Sıra sende|Arkadaşın düşünüyor/ }).waitFor({ timeout: 30_000 })
  await Promise.all([hazir(A), hazir(B)])
  await A.screenshot({ path: join(KANIT, 'db-duman-rovans.png') })
  const toplamMs = Date.now() - t0

  const api = istekler.filter(i => i.yol.startsWith('/api/'))
  const grup = {}
  for (const i of api) (grup[`${i.yontem} ${i.yol}`] ??= []).push(i.ms)
  const model = istekler.filter(i => i.yol.startsWith('/modeller/'))
  const rapor = {
    not: 'Yerel üretim derlemesi + uzak veritabanı; tarayıcı masaüstü Chromium (mobil emülasyonu). Gerçek telefon değil.',
    veritabani: ad, sema: 'drizzle 0000_oda_temeli + 0001_api_oturum',
    kurulumMs, toplamMs, eksikModel: eksik, karsiTarafUstBilgi: karsiSayi?.replace(/\s+/g, ' ').trim(), sonuc,
    api: Object.fromEntries(Object.entries(grup).map(([k, v]) => [k, { adet: v.length, p50: yuzde(v, 0.5), p95: yuzde(v, 0.95) }])),
    apiToplam: { adet: api.length, bayt: api.reduce((t, i) => t + i.bayt, 0) },
    model: { adet: model.length, bayt: model.reduce((t, i) => t + i.bayt, 0) }
  }
  writeFileSync(join(KANIT, 'db-duman.json'), JSON.stringify(rapor, null, 1) + '\n')
  console.log(JSON.stringify(rapor))
}
finally {
  await tarayici?.close()
  sunucu.kill('SIGTERM')
  // Yalnız bu denemenin odaları silinir (oyuncu, davet ve işlenmiş komutlar oda ile birlikte gider).
  if (odalar.size) {
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    const r = await c.query('delete from rooms where id = any($1::text[])', [[...odalar]])
    await c.end()
    console.log(`Temizlik: ${r.rowCount} deneme odası silindi.`)
  }
}
