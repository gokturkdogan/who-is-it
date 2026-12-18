import { existsSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'
import pg from 'pg'

// Faz 11: aynı oyuncu görünümünde yalnız rakibin gizli kişisi (oyuncunun bulacağı hedef) değiştirilir.
// HTTP cevabı, SSR HTML (Nuxt veri yükü dahil), erişilebilirlik ağacı, model URL'leri, istek sırası/önceliği
// ve hata çıktıları birebir aynı kalmalı. Hedef üyeliği (tablada olması) görünebilir; doğru cevabı belli eden işaret olamaz.
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: gizlilik karşılaştırması çalıştırılmadı')
test.beforeEach(({ baseURL: _b }, info) => test.skip(info.project.name !== 'mobil-390x844', 'CDP (Chromium) ile tek boyut'))
test.describe.configure({ timeout: 180_000 })

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const dbAdresi = () => Object.assign(new URL(process.env.DATABASE_URL_TEST!), { pathname: '/kimsakli_e2e' }).toString()
async function sorgu<T>(metin: string, degerler: unknown[]): Promise<T[]> {
  const c = new pg.Client({ connectionString: dbAdresi() })
  await c.connect()
  try {
    return (await c.query(metin, degerler)).rows as T[]
  }
  finally {
    await c.end()
  }
}
interface El { tablalar: Record<'a' | 'b', string[]>, gizli: Record<'a' | 'b', string>, kapali: Record<'a' | 'b', string[]> }
const el = async (odaId: string) => (await sorgu<{ oyun: { el: El } }>('select oyun from rooms where id = $1', [odaId]))[0]!.oyun.el

async function olc(bag: BrowserContext, odaId: string, baseURL: string, B: { tabla: string[] }) {
  const basliklar = { 'origin': baseURL, 'x-kim-sakli': '1', 'content-type': 'application/json' }
  const durum = await (await bag.request.get(`/api/rooms/${odaId}/state`)).text()
  const ssr = await (await bag.request.get(`/oda/${odaId}`)).text()
  // Hata çıktıları: eski sürüm ve tabla dışı aday (reddedilir, durum değişmez).
  const hata1 = await (await bag.request.post(`/api/rooms/${odaId}/actions`, { headers: basliklar, data: { requestId: crypto.randomUUID().replaceAll('-', ''), revision: 1, tur: 'hazir' } })).text()
  const g = JSON.parse(durum) as { revision: number, gorunum: { el: { id: string } } }
  const hata2y = await bag.request.post(`/api/rooms/${odaId}/actions`, { headers: basliklar, data: { requestId: crypto.randomUUID().replaceAll('-', ''), revision: g.revision, tur: 'tahmin', handId: g.gorunum.el.id, kapali: [], aday: B.tabla[0] } })
  const hata2 = `${hata2y.status()} ${await hata2y.text()}`

  // Sayfa: model istekleri (sıra ve öncelik) ve erişilebilirlik ağacı.
  const s: Page = await bag.newPage()
  const cdp = await bag.newCDPSession(s)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  const istekler: { url: string, oncelik: string }[] = []
  cdp.on('Network.requestWillBeSent', (e) => { if (/\.glb/.test(e.request.url)) istekler.push({ url: new URL(e.request.url).pathname + new URL(e.request.url).search, oncelik: e.request.initialPriority }) })
  await s.goto(`/oda/${odaId}`)
  await expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 60_000 })
  await s.waitForTimeout(800)
  const erisilebilirlik = await s.locator('body').ariaSnapshot()
  const dom = await s.evaluate(() => [...document.querySelectorAll('*')].flatMap(e => [...e.attributes].filter(a => a.name.startsWith('data-') || a.name.startsWith('aria-')).map(a => `${e.tagName}.${a.name}=${a.value}`)).join('\n'))
  await s.close()
  const tabla = istekler.filter(i => /-tabla\.glb/.test(i.url))
  return {
    durum, ssr, hata1, hata2, erisilebilirlik, dom,
    // İlk 6 istek eşzamanlılık sınırı içinde tabla sırasıyla başlar; sonrakilerin başlama sırası ağa bağlıdır.
    ilkAlti: tabla.slice(0, 6).map(i => i.url),
    tablaKumesi: tabla.map(i => i.url).sort(),
    oncelikler: [...new Set(istekler.map(i => i.oncelik))],
    yakin: istekler.filter(i => /-yakin\.glb/.test(i.url)).map(i => i.url)
  }
}

test('rakibin gizli kişisi değişince oyuncunun gördüğü her şey aynı', async ({ browser, baseURL }, info) => {
  const kullan = { ...info.project.use }
  const bagA = await browser.newContext(kullan)
  const bagB = await browser.newContext(kullan)
  const A = await bagA.newPage()
  const Bs = await bagB.newPage()
  await A.goto('/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  await Bs.goto(baglanti)
  await Bs.getByRole('button', { name: 'Odaya katıl' }).click()
  await Bs.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 15_000 })
  await expect(A.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 60_000 })
  const odaId = A.url().split('/oda/')[1]!
  await Bs.close() // B'nin izleyicisi ölçüm sırasında sürüm değiştirmesin
  await A.close()

  const e0 = await el(odaId)
  const B = { tabla: e0.tablalar.b }
  // A'nın bulacağı kişi = B'nin gizlisi. A'nın tablasında olup B'nin tablasında olmayan başka bir kişiyle değiştirilir.
  const yeni = e0.tablalar.a.find(id => id !== e0.gizli.b && !e0.tablalar.b.includes(id))!
  expect(yeni).toBeTruthy()

  const once = await olc(bagA, odaId, baseURL!, B)
  await sorgu(`update rooms set oyun = jsonb_set(oyun, '{el,gizli,b}', to_jsonb($2::text)) where id = $1`, [odaId, yeni])
  expect((await el(odaId)).gizli.b).toBe(yeni)
  const sonra = await olc(bagA, odaId, baseURL!, B)

  // Hedef üyeliği görünür (A'nın tablasında), ama hiçbir çıktı değişmez.
  expect(once.tablaKumesi).toHaveLength(20)
  // Yakın modelden yalnız A'nın kendi gizli yüzü iner (tabladan sonra); hedefin yakın modeli istenmez.
  expect(once.yakin.length).toBeGreaterThan(0)
  for (const u of once.yakin) expect(u).toContain(`${e0.gizli.a}-yakin`)
  for (const alan of ['durum', 'ssr', 'hata1', 'hata2', 'erisilebilirlik', 'dom', 'ilkAlti', 'tablaKumesi', 'oncelikler', 'yakin'] as const) {
    expect(sonra[alan], alan).toStrictEqual(once[alan])
  }
  // Eski ve yeni hedefin ikisi de A'nın tablasında (üyelik görünür); hangisinin doğru olduğu hiçbir çıktıda ayrışmıyor.
  expect(once.durum).toContain(`"id":"${e0.gizli.b}"`)
  expect(once.durum).toContain(`"id":"${yeni}"`)
  writeFileSync('docs/ilerleme/kanit/11/gizlilik-karsilastirma.json', JSON.stringify({
    not: 'Aynı oyuncu (A), yalnız rakibin gizlisi değiştirildi; her alan birebir aynı.',
    alanlar: Object.fromEntries(Object.entries(once).map(([k, v]) => [k, { ayni: JSON.stringify(v) === JSON.stringify(sonra[k as keyof typeof sonra]), boyut: JSON.stringify(v).length }])),
    oncelikler: once.oncelikler, ilkAlti: once.ilkAlti
  }, null, 1) + '\n')
})
