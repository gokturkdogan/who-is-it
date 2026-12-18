import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

// Faz 10: kaynak yönetimi. Masaüstü Chromium + mobil emülasyonu; gerçek telefon ölçümü değildir.
type Bilgi = { cagri: number, ucgen: number, kareSayisi: number, baglam: string, eksik: string[], gorunenBust: number }
const bilgi = (s: Page) => s.evaluate(() => (window as unknown as { __oyunTabla: { bilgi: () => Bilgi } }).__oyunTabla.bilgi())
const tablaHazir = (s: Page) => expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 90_000 })

async function oyunAc(browser: Browser, request: import('@playwright/test').APIRequestContext, kullan: Record<string, unknown>, hazirlik?: (A: Page) => Promise<void>) {
  const oda = await (await request.post('/lab-api/odalar')).json() as { id: string, a: string, b: string }
  const A = await (await browser.newContext(kullan)).newPage()
  const B = await (await browser.newContext(kullan)).newPage()
  if (hazirlik) await hazirlik(A)
  await A.goto(`/lab/oyun?oda=${oda.id}&oturum=${oda.a}`)
  await B.goto(`/lab/oyun?oda=${oda.id}&oturum=${oda.b}`)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click()
  await tablaHazir(A)
  return { A, B }
}

test('yüklenemeyen model: sınırlı deneme, eksik kart, Tekrar yükle', async ({ browser, request }, info) => {
  test.skip(info.project.name !== 'dikey-390x844', 'Tek boyut yeterli')
  let hedef: string | null = null
  let deneme = 0
  const { A } = await oyunAc(browser, request, { ...info.project.use }, async (A) => {
    await A.route(/k\d{4}-tabla\.glb/, (r) => {
      const id = /k\d{4}/.exec(r.request().url())![0]
      hedef ??= id
      if (id !== hedef) return r.continue()
      deneme++
      return r.abort('connectionreset')
    })
  })
  await expect(A.locator('.yuva__eksik')).toHaveCount(1)
  expect(deneme).toBe(3) // ilk deneme + 2 yeniden deneme
  expect((await bilgi(A)).eksik).toStrictEqual([hedef])
  await A.unroute(/k\d{4}-tabla\.glb/)
  await A.getByRole('button', { name: 'Tekrar yükle' }).click()
  await expect(A.locator('.yuva__eksik')).toHaveCount(0)
  await expect(A.getByRole('button', { name: 'Tekrar yükle' })).toHaveCount(0)
  await expect.poll(async () => (await bilgi(A)).gorunenBust).toBe(20)
  expect((await bilgi(A)).eksik).toStrictEqual([])
})

test('bütçe, gizli sekme ve WebGL bağlam kaybı', async ({ browser, request }, info) => {
  test.skip(info.project.name !== 'dikey-390x844', 'Tek boyut yeterli')
  const { A } = await oyunAc(browser, request, { ...info.project.use })
  await A.waitForTimeout(300)
  const b = await bilgi(A)
  // Başlangıç mühendislik hedefleri: açık 20'li tabla ≤120 çizim çağrısı, ≤150 bin üçgen.
  expect(b.cagri).toBeLessThanOrEqual(120)
  expect(b.ucgen).toBeLessThanOrEqual(150_000)

  // Boşta çizim yok.
  const bos0 = (await bilgi(A)).kareSayisi
  await A.waitForTimeout(1000)
  expect((await bilgi(A)).kareSayisi - bos0).toBeLessThanOrEqual(1)

  // Gizli sekmede çizim ve sorgu durur.
  await A.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  let istek = 0
  A.on('request', (r) => { if (r.url().includes('/lab-api/')) istek++ })
  const gizli0 = (await bilgi(A)).kareSayisi
  await A.locator('.yuva').first().dispatchEvent('click', { detail: 0 }) // durum değişse de çizilmez
  await A.waitForTimeout(4000)
  expect((await bilgi(A)).kareSayisi).toBe(gizli0)
  expect(istek).toBe(0)
  await A.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(async () => (await bilgi(A)).kareSayisi).toBeGreaterThan(gizli0)

  // Bağlam kaybı: kayıtlı görünümden yeniden kurulur.
  expect(await A.evaluate(() => (window as unknown as { __oyunTabla: { baglamKaybi: () => boolean } }).__oyunTabla.baglamKaybi())).toBe(true)
  await expect(A.getByText('Görüntü yeniden kuruluyor…')).toBeVisible()
  await expect.poll(async () => (await bilgi(A)).baglam, { timeout: 10_000 }).toBe('hazir')
  await expect(A.getByText('Görüntü yeniden kuruluyor…')).toBeHidden()
  await expect.poll(async () => (await bilgi(A)).cagri).toBeGreaterThan(20)
  expect((await bilgi(A)).gorunenBust).toBe(20)
})

test('bozuk GLB içeriği: çözülemeyen model sınırlı denenir, başka yüz konmaz, oyun sürer', async ({ browser, request }, info) => {
  test.skip(info.project.name !== 'dikey-390x844', 'Tek boyut yeterli')
  let hedef: string | null = null
  let deneme = 0
  const { A } = await oyunAc(browser, request, { ...info.project.use }, async (A) => {
    await A.route(/k\d{4}-tabla\.glb/, (r) => {
      const id = /k\d{4}/.exec(r.request().url())![0]
      hedef ??= id
      if (id !== hedef) return r.continue()
      deneme++
      return r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from('glTF bozuk içerik, geçerli GLB değil') })
    })
  })
  await expect(A.locator('.yuva__eksik')).toHaveCount(1)
  expect(deneme).toBe(3)
  const b = await bilgi(A)
  expect(b.eksik).toStrictEqual([hedef])
  expect(b.gorunenBust).toBe(19) // eksik kartın yerine başka yüz yok
  await expect(A.locator(`.yuva[data-id="${hedef}"]`)).toBeVisible() // kart adla oynanabilir kalır
})
