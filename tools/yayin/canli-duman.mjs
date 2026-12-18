// Canlı duman testi: node tools/yayin/canli-duman.mjs <https://adres>
// Chromium ve WebKit'te ayrı çerez depolu iki oturum: oda kur → davetle katıl → hazır → 5 kart kapat → yenile →
// devret → karşıda sıra → tahmin → sonuç → rövanş. CSP ihlali, sayfa hatası ve eksik model sayılır.
// Yük testi değildir (tarayıcı başına tek oda). Yalnız bu testin açtığı odalar sonunda silinir (.env.local DATABASE_URL).
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices, webkit } from '@playwright/test'
import pg from 'pg'

const kok = new URL('../../', import.meta.url).pathname
const U = (process.argv[2] ?? '').replace(/\/$/, '')
if (!/^https:\/\//.test(U)) { console.error('Kullanım: node tools/yayin/canli-duman.mjs https://adres'); process.exit(1) }
process.loadEnvFile(join(kok, '.env.local'))
const KANIT = join(kok, 'docs/ilerleme/kanit/13')
mkdirSync(KANIT, { recursive: true })
const IZLEYICI = () => {
  window.__izle = { csp: [] }
  document.addEventListener('securitypolicyviolation', e => window.__izle.csp.push(`${e.violatedDirective} ${e.blockedURI}`))
}
const odalar = new Set()
const sonuc = { adres: U, tarih: new Date().toISOString(), tarayicilar: {} }

async function dene(ad, tur, cihaz) {
  const t = await tur.launch()
  const r = { adimlar: [], hatalar: [], csp: [], eksikModel: null, modelIstek: { ok: 0, hata: 0 } }
  const adim = s => r.adimlar.push(s)
  try {
    const ac = async () => {
      const b = await t.newContext(cihaz)
      await b.addInitScript(IZLEYICI)
      const s = await b.newPage()
      s.on('pageerror', e => r.hatalar.push(String(e).slice(0, 200)))
      s.on('response', (y) => { if (y.url().includes('/modeller/')) y.ok() ? r.modelIstek.ok++ : r.modelIstek.hata++ })
      return s
    }
    const A = await ac()
    const B = await ac()
    const hazir = s => s.locator('.tabla[data-hazir="true"]').waitFor({ timeout: 90_000 })
    const durum = s => s.locator('.oyun__durum')
    const dokun = async (s, i) => { const k = await s.locator('.yuva').nth(i).boundingBox(); await s.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2) }

    await A.goto(U + '/')
    await A.getByRole('button', { name: 'Oda kur' }).click()
    const baglanti = await A.locator('.davet__baglanti').inputValue()
    odalar.add(A.url().split('/oda/')[1])
    adim('oda kuruldu')
    await B.goto(baglanti)
    await B.getByRole('button', { name: 'Odaya katıl' }).click()
    await B.getByRole('button', { name: 'Hazırım' }).click()
    await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 20_000 })
    await Promise.all([hazir(A), hazir(B)])
    adim('davetle katılım, iki hazır, tabla açıldı')
    r.eksikModel = await A.locator('.yuva__eksik').count()
    await A.screenshot({ path: join(KANIT, `${ad}-tabla.png`) })
    await A.locator('.oyun__durum', { hasText: /Sıra sende|Arkadaşın düşünüyor/ }).waitFor({ timeout: 20_000 })
    const [T, D] = ((await durum(A).textContent()) ?? '').includes('Sıra sende') ? [A, B] : [B, A]
    for (let i = 0; i < 5; i++) await dokun(T, i)
    await T.getByText('15 / 20 açık').waitFor()
    await T.reload()
    await hazir(T)
    await T.getByText('15 / 20 açık').waitFor({ timeout: 20_000 })
    adim('5 kapat + yenile: 15/20 korundu')
    await T.getByRole('button', { name: 'Sırayı ver' }).click()
    await D.locator('.oyun__durum', { hasText: 'Sıra sende' }).waitFor({ timeout: 20_000 })
    await T.locator('.oyun__durum', { hasText: 'Arkadaşın düşünüyor' }).waitFor({ timeout: 20_000 })
    adim('devir: karşı tarafta "Sıra sende"')
    await D.getByRole('button', { name: 'Tahmin et' }).click()
    await dokun(D, 0)
    await D.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
    await D.locator('.oyun__durum', { hasText: /Kazandın!|Arkadaşın kazandı/ }).waitFor({ timeout: 20_000 })
    await T.locator('.oyun__durum', { hasText: /Kazandın!|Arkadaşın kazandı/ }).waitFor({ timeout: 20_000 })
    adim(`tahmin ve sonuç: ${(await D.locator('.oyun__durum').textContent())?.trim()} / ${(await T.locator('.oyun__durum').textContent())?.trim()}`)
    await A.getByRole('button', { name: 'Tekrar oyna' }).click()
    await B.getByRole('button', { name: 'Tekrar oyna' }).click()
    await A.locator('.oyun__durum', { hasText: /Sıra sende|Arkadaşın düşünüyor/ }).waitFor({ timeout: 30_000 })
    await Promise.all([hazir(A), hazir(B)])
    adim('rövanş: yeni el açıldı')
    for (const s of [A, B]) r.csp.push(...await s.evaluate(() => window.__izle.csp))
  }
  catch (e) {
    r.hatalar.push('AKIŞ DURDU: ' + String(e.message).split('\n')[0].slice(0, 200))
  }
  finally {
    await t.close()
  }
  sonuc.tarayicilar[ad] = r
}

try {
  await dene('chromium', chromium, { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } })
  await dene('webkit', webkit, { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } })
}
finally {
  if (odalar.size) {
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await c.connect()
    const s = await c.query('delete from rooms where id = any($1::text[])', [[...odalar].filter(Boolean)])
    await c.end()
    sonuc.silinenTestOdasi = s.rowCount
  }
  writeFileSync(join(KANIT, 'canli-duman.json'), JSON.stringify(sonuc, null, 1) + '\n')
  console.log(JSON.stringify(sonuc, null, 1))
}
