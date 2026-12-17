import { existsSync, mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Browser, Page, Request } from '@playwright/test'
import pg from 'pg'

// Üretim derlemesi + yerel kimsakli_e2e. Gizli değerler yalnız test altyapısında doğrudan DB'den okunur;
// üretime sır açan uç eklenmez.
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: oyun akışı çalıştırılmadı')
test.beforeEach(({ baseURL: _b }, info) => test.skip(info.project.name !== 'mobil-390x844', 'Akış tek boyutta yeterli (boyutlar Faz 04)'))
test.describe.configure({ timeout: 180_000 })

const kanit = 'docs/ilerleme/kanit/07'
mkdirSync(kanit, { recursive: true })

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const dbAdresi = () => Object.assign(new URL(process.env.DATABASE_URL_TEST!), { pathname: '/kimsakli_e2e' }).toString()

interface OdaKaydi { revision: number, oyun: { el: { id: string, tablalar: Record<'a' | 'b', string[]>, gizli: Record<'a' | 'b', string> } } }
async function odaKaydi(odaId: string): Promise<OdaKaydi> {
  const c = new pg.Client({ connectionString: dbAdresi() })
  await c.connect()
  try {
    const r = await c.query('select revision::int as revision, oyun from rooms where id = $1', [odaId])
    return r.rows[0] as OdaKaydi
  }
  finally {
    await c.end()
  }
}

const durum = (s: Page) => s.locator('.oyun__durum')
const yuvalar = (s: Page) => s.locator('.yuva')
const kapali = (s: Page) => s.locator('.yuva[aria-pressed="true"]').count()
const tablaHazir = (s: Page) => expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 30_000 })
async function dokun(s: Page, i: number) {
  const k = (await yuvalar(s).nth(i).boundingBox())!
  await s.mouse.move(k.x + k.width / 2, k.y + k.height / 2)
  await s.mouse.down()
  await s.mouse.up()
}
const idler = (s: Page) => yuvalar(s).evaluateAll(els => els.map(e => (e as HTMLElement).dataset.id!))

async function odaKurVeKatil(browser: Browser, kullan: Record<string, unknown>) {
  const A = await (await browser.newContext(kullan)).newPage()
  const B = await (await browser.newContext(kullan)).newPage()
  await A.goto('/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  await B.goto(baglanti)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 10_000 })
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  const odaId = A.url().split('/oda/')[1]!
  return { A, B, odaId }
}

test('davetten rövanşa: 7 kapat, 2 geri al, yenile, devret; çevrimdışı ve kayıp yanıt', async ({ browser }, info) => {
  const kullan = { ...info.project.use }
  const { A, B, odaId } = await odaKurVeKatil(browser, kullan)

  // Her iki taraf 20 kart; tablalar ayrık; karşı tarafın karakteri gerçekten adaylar arasında (DB'den).
  await expect(yuvalar(A)).toHaveCount(20)
  await expect(yuvalar(B)).toHaveCount(20)
  const kayit = await odaKaydi(odaId)
  const [ia, ib] = [await idler(A), await idler(B)]
  expect(ia).toEqual(kayit.oyun.el.tablalar.a) // A ev sahibi = koltuk a
  expect(ib).toEqual(kayit.oyun.el.tablalar.b)
  expect(new Set([...ia, ...ib]).size).toBe(40)
  expect(ia).toContain(kayit.oyun.el.gizli.b) // A'nın bulacağı karakter A'nın adayları arasında
  expect(ib).toContain(kayit.oyun.el.gizli.a)

  const aBasladi = ((await durum(A).textContent()) ?? '').includes('Sıra sende')
  const [ilk, ikinci] = aBasladi ? [A, B] : [B, A]

  // İlk oyuncu 7 kapatır, 2 geri alır: 15 açık.
  for (let i = 0; i < 7; i++) await dokun(ilk, i * 2)
  await ilk.getByRole('button', { name: 'Geri al' }).click()
  await ilk.getByRole('button', { name: 'Geri al' }).click()
  await expect(ilk.getByText('15 / 20 açık')).toBeVisible()
  const taslak = await ilk.evaluate(() => Object.entries(sessionStorage).filter(([k]) => k.startsWith('ks:')))
  expect(JSON.stringify(taslak)).not.toMatch(/karakterim|gizli|davet|__Host-ks/) // yalnız kapalı kimlikler

  // Yenile: aynı sıra geçerli, taslak geri gelir.
  await ilk.reload()
  await tablaHazir(ilk)
  await expect(ilk.getByText('15 / 20 açık')).toBeVisible()
  expect(await kapali(ilk)).toBe(5)
  await ilk.screenshot({ path: `${kanit}/yenileme-sonrasi-taslak.png` })

  // Sırayı ver: rakipte 20 açık (seçimler yansımaz).
  await ilk.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(durum(ilk)).toContainText('Arkadaşın düşünüyor')
  await expect(durum(ikinci)).toContainText('Sıra sende', { timeout: 8000 })
  await expect(ikinci.getByText('20 / 20 açık')).toBeVisible()
  expect(await kapali(ikinci)).toBe(0)

  // Rakip 3 kapatır ve devreder; ilk oyuncuda 15 açık korunur.
  for (const i of [1, 3, 5]) await dokun(ikinci, i)
  await ikinci.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(durum(ilk)).toContainText('Sıra sende', { timeout: 8000 })
  await expect(ilk.getByText('15 / 20 açık')).toBeVisible()
  await expect(ikinci.getByText('17 / 20 açık')).toBeVisible()

  // Çevrimdışı: devir gönderilemez, seçimler sekmede kalır; bağlantı dönünce aynı istek uzlaşır.
  const ilkIstekler: Request[] = []
  ilk.on('request', r => { if (r.url().endsWith('/actions')) ilkIstekler.push(r) })
  await dokun(ilk, 1)
  const onceki = (await odaKaydi(odaId)).revision
  await ilk.context().setOffline(true)
  await ilk.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(ilk.getByRole('alert')).toContainText('Bağlantı kesildi. Seçimlerin bu sekmede duruyor.')
  await expect(ilk.getByText('14 / 20 açık')).toBeVisible()
  await ilk.screenshot({ path: `${kanit}/cevrimdisi.png` })
  expect((await odaKaydi(odaId)).revision).toBe(onceki)
  await ilk.context().setOffline(false)
  // Bağlantı dönünce ('online') bekleyen komut kendiliğinden uzlaşır; gecikirse kullanıcı "Tekrar dene"ye basar.
  await ilk.getByRole('button', { name: 'Tekrar dene' }).click({ timeout: 1500 }).catch(() => {})
  await expect(durum(ikinci)).toContainText('Sıra sende', { timeout: 8000 })
  expect((await odaKaydi(odaId)).revision).toBe(onceki + 1)
  const govdeler = new Set(ilkIstekler.map(r => r.postData()))
  expect(govdeler.size).toBe(1) // tüm denemeler aynı requestId ve gövde

  // Kayıp yanıt (yinelenen POST): sunucu işler, yanıt istemciye ulaşmaz; istemci aynı gövdeyle tekrar eder.
  let ilkYanitKayboldu = false
  const ikinciIstekler: string[] = []
  await ikinci.route('**/actions', async (route) => {
    ikinciIstekler.push(route.request().postData() ?? '')
    if (!ilkYanitKayboldu) {
      ilkYanitKayboldu = true
      await route.fetch() // sunucu işledi
      await route.abort('failed') // yanıt kayboldu
      return
    }
    await route.continue()
  })
  const once2 = (await odaKaydi(odaId)).revision
  await ikinci.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(durum(ilk)).toContainText('Sıra sende', { timeout: 8000 })
  await expect(durum(ikinci)).toContainText('Arkadaşın düşünüyor')
  expect(ikinciIstekler.length).toBeGreaterThanOrEqual(2)
  expect(new Set(ikinciIstekler).size).toBe(1)
  expect((await odaKaydi(odaId)).revision).toBe(once2 + 1) // ikinci kez uygulanmadı
  await ikinci.unroute('**/actions')

  // Tahmin: onaydan sonra sunucu sonucu; iki tarafta tutarlı.
  await ilk.getByRole('button', { name: 'Tahmin et' }).click()
  const acikIndeks = await yuvalar(ilk).evaluateAll(els => els.findIndex(e => e.getAttribute('aria-pressed') === 'false'))
  await dokun(ilk, acikIndeks)
  await ilk.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
  await expect(durum(ilk)).toHaveText(/Kazandın!|Arkadaşın kazandı/)
  await expect(durum(ikinci)).toHaveText(/Kazandın!|Arkadaşın kazandı/, { timeout: 8000 })
  expect(await durum(ilk).textContent()).not.toBe(await durum(ikinci).textContent())
  await ilk.screenshot({ path: `${kanit}/sonuc.png` })

  // Çift rövanş: yeni el, başlangıç hakkı değişir.
  await ilk.getByRole('button', { name: 'Tekrar oyna' }).click()
  await ikinci.getByRole('button', { name: 'Tekrar oyna' }).click()
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  await expect(durum(ikinci)).toContainText('Sıra sende', { timeout: 8000 })
  await expect(durum(ilk)).toContainText('Arkadaşın düşünüyor', { timeout: 8000 })
  const yeni = await odaKaydi(odaId)
  expect(yeni.oyun.el.id).toBe('e2')
  expect(await idler(A)).toEqual(yeni.oyun.el.tablalar.a)
  expect(await kapali(ilk)).toBe(0)
  await ikinci.screenshot({ path: `${kanit}/yeni-el.png` })
})

test('aynı oturumda iki sekme: eski taslak sıra geçiremez', async ({ browser }, info) => {
  const kullan = { ...info.project.use }
  const { A, B, odaId } = await odaKurVeKatil(browser, kullan)
  const aSirada = ((await durum(A).textContent()) ?? '').includes('Sıra sende')
  const sahip = aSirada ? A : B
  const ikinciSekme = await sahip.context().newPage() // aynı çerez, ayrı sessionStorage
  await ikinciSekme.goto(sahip.url())
  await tablaHazir(ikinciSekme)
  await expect(durum(ikinciSekme)).toContainText('Sıra sende')

  await dokun(sahip, 0)
  await sahip.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(durum(sahip)).toContainText('Arkadaşın düşünüyor')
  const r = (await odaKaydi(odaId)).revision

  // İkinci sekme kendi sırasında seyrek sorgular; eski görünümle devretmeye çalışır.
  await dokun(ikinciSekme, 5)
  await ikinciSekme.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(ikinciSekme.getByRole('alert')).toContainText(/başka bir yerde değişti|Sıra arkadaşında/)
  await expect(durum(ikinciSekme)).toContainText('Arkadaşın düşünüyor')
  expect((await odaKaydi(odaId)).revision).toBe(r)
})

test('izleyici: görünmez sekmede durur, dönüşte hemen günceller, değişmeyende hafif yanıt', async ({ browser }, info) => {
  const kullan = { ...info.project.use }
  const { A, B } = await odaKurVeKatil(browser, kullan)
  const bekleyen = ((await durum(A).textContent()) ?? '').includes('Sıra sende') ? B : A
  const durumIstekleri: { zaman: number, govde?: string }[] = []
  bekleyen.on('response', async (y) => {
    if (y.url().includes('/state')) durumIstekleri.push({ zaman: Date.now(), govde: await y.text().catch(() => '') })
  })
  await bekleyen.waitForTimeout(4500)
  const gorunurken = durumIstekleri.length
  expect(gorunurken).toBeGreaterThanOrEqual(2) // rakip sırası: ~1,5–2 sn
  expect(durumIstekleri.some(i => i.govde?.startsWith('{"degismedi":true'))).toBe(true)
  expect(Math.max(...durumIstekleri.map(i => i.govde?.length ?? 0))).toBeLessThan(80) // tam tanım inmedi

  const gizle = (v: 'hidden' | 'visible') => bekleyen.evaluate((d) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => d })
    document.dispatchEvent(new Event('visibilitychange'))
  }, v)
  await gizle('hidden')
  const gizliBasi = durumIstekleri.length
  await bekleyen.waitForTimeout(5000)
  expect(durumIstekleri.length - gizliBasi).toBeLessThanOrEqual(1) // en çok uçuştaki tek istek
  const donus = Date.now()
  await gizle('visible')
  await expect.poll(() => durumIstekleri.filter(i => i.zaman >= donus).length, { timeout: 1500 }).toBeGreaterThan(0)
})
