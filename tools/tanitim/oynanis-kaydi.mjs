// Tanıtım için oynanış kaydı: node tools/tanitim/oynanis-kaydi.mjs (önce pnpm build)
// Yerel üretim derlemesi + yerel e2e veritabanı; canlı servise dokunmaz. Çıktı: docs/media/oynanis.webm (GIF'e ayrıca çevrilir).
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices } from '@playwright/test'

const kok = new URL('../../', import.meta.url).pathname
if (existsSync(kok + '.env.local')) process.loadEnvFile(kok + '.env.local')
const e2eDb = Object.assign(new URL(process.env.DATABASE_URL_TEST), { pathname: '/kimsakli_e2e' }).toString()
const MEDYA = join(kok, 'docs/media')
mkdirSync(MEDYA, { recursive: true })
const port = 3189
const taban = `http://127.0.0.1:${port}`
const bekle = ms => new Promise(r => setTimeout(r, ms))

await new Promise((r, j) => spawn('node', ['tools/db/e2e-hazirla.ts'], { cwd: kok, stdio: 'ignore' }).on('exit', k => (k === 0 ? r() : j(new Error('e2e DB')))))
const sunucu = spawn('node', ['.output/server/index.mjs'], { cwd: kok, stdio: 'ignore', env: { ...process.env, PORT: String(port), NITRO_PORT: String(port), HOST: '127.0.0.1', NITRO_HOST: '127.0.0.1', DATABASE_URL: e2eDb, KS_CEREZ_GUVENLI: '0' } })
const tarayici = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(taban + '/api/health')).ok) break } catch { /* bekle */ }
    await bekle(250)
  }
  const cihaz = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }
  const bagA = await tarayici.newContext({ ...cihaz, recordVideo: { dir: join(MEDYA, '.kayit'), size: { width: 390, height: 844 } } })
  const bagB = await tarayici.newContext(cihaz)
  const A = await bagA.newPage()
  const B = await bagB.newPage()
  const hazir = s => s.locator('.tabla[data-hazir="true"]').waitFor({ timeout: 60_000 })
  const dokun = async (s, i) => { const k = await s.locator('.yuva').nth(i).boundingBox(); await s.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2) }

  await A.goto(taban + '/')
  await bekle(1500)
  await A.getByRole('button', { name: 'Oda kur' }).click()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  await bekle(1800)
  await B.goto(baglanti)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 15_000 })
  await Promise.all([hazir(A), hazir(B)])
  await A.locator('.oyun__durum', { hasText: /Sıra sende|Arkadaşın düşünüyor/ }).waitFor()
  if (!((await A.locator('.oyun__durum').textContent()) ?? '').includes('Sıra sende')) {
    await B.getByRole('button', { name: 'Sırayı ver' }).click()
    await A.locator('.oyun__durum', { hasText: 'Sıra sende' }).waitFor({ timeout: 15_000 })
  }
  await bekle(1500)
  // Kartları tek tek kapat (çevirme animasyonu).
  for (const i of [1, 4, 6, 9, 13, 18]) { await dokun(A, i); await bekle(450) }
  await bekle(800)
  // Uzun basışla incele ve sürükleyerek döndür.
  const k = await A.locator('.yuva').nth(10).boundingBox()
  await A.mouse.move(k.x + k.width / 2, k.y + k.height / 2)
  await A.mouse.down(); await bekle(650); await A.mouse.up()
  await A.locator('.tabla__odak').waitFor()
  await bekle(700)
  const o = await A.locator('.tabla__odak').boundingBox()
  await A.mouse.move(o.x + o.width * 0.5, o.y + o.height * 0.5)
  await A.mouse.down()
  for (let i = 0; i <= 40; i++) { await A.mouse.move(o.x + o.width * (0.5 + 0.35 * Math.sin(i / 6.5)), o.y + o.height * 0.5); await bekle(40) }
  await A.mouse.up()
  await bekle(600)
  await A.getByRole('button', { name: 'Kapat' }).click()
  await bekle(600)
  // Gizli yüz: basılıyken görünür.
  const g = await A.getByRole('button', { name: 'Karakterime bak' }).boundingBox()
  await A.mouse.move(g.x + g.width / 2, g.y + g.height / 2)
  await A.mouse.down(); await bekle(1500); await A.mouse.up()
  await bekle(500)
  // Dil: Rusça ve geri.
  await A.getByRole('button', { name: 'Русский' }).click()
  await bekle(1600)
  await A.getByRole('button', { name: 'Türkçe' }).click()
  await bekle(800)
  // Tahmin ve sonuç.
  await A.getByRole('button', { name: 'Tahmin et' }).click()
  await bekle(500)
  await dokun(A, 0)
  await bekle(1200)
  await A.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
  await A.locator('.oyun__durum', { hasText: /Kazandın!|Arkadaşın kazandı/ }).waitFor({ timeout: 15_000 })
  await bekle(2500)
  const video = A.video()
  await bagA.close()
  await bagB.close()
  copyFileSync(await video.path(), join(MEDYA, 'oynanis.webm'))
  console.log('kayıt: docs/media/oynanis.webm')
}
finally {
  await tarayici.close()
  sunucu.kill('SIGTERM')
}
