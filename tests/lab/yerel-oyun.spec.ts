import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

const kanit = 'docs/ilerleme/kanit/04'
mkdirSync(kanit, { recursive: true })

async function gorunumAc(browser: Browser, url: string, kullan: Record<string, unknown>) {
  // Her oyuncu ayrı bağlam: çerez, depolama ve önbellek paylaşılmaz.
  const baglam = await browser.newContext(kullan)
  const sayfa = await baglam.newPage()
  await sayfa.goto(url)
  return sayfa
}

const tablaHazir = (s: Page) => expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 90_000 })
async function sakin(s: Page) {
  await s.waitForFunction(() => !(window as unknown as { __oyunTabla?: { hareketli: () => boolean } }).__oyunTabla?.hareketli(), null, { timeout: 5000 })
  await s.waitForTimeout(80)
}
const yuvalar = (s: Page) => s.locator('.yuva')
const durum = (s: Page) => s.locator('.oyun__durum')
const kapaliSayisi = (s: Page) => s.locator('.yuva[aria-pressed="true"]').count()

async function dokun(s: Page, l: Locator) {
  const k = (await l.boundingBox())!
  await s.mouse.move(k.x + k.width / 2, k.y + k.height / 2)
  await s.mouse.down()
  await s.mouse.up()
}

test('yerel oyun: tam el, inceleme, kurallar, tahmin ve tekrar oyna', async ({ browser, request }, info) => {
  const proje = info.project.name
  const kullan = { ...info.project.use, baseURL: info.project.use.baseURL }
  const oda = await (await request.post('/lab-api/odalar')).json() as { id: string, a: string, b: string }
  const A = await gorunumAc(browser, `/lab/oyun?oda=${oda.id}&oturum=${oda.a}`, kullan)
  await expect(A.getByRole('heading', { name: 'Arkadaşını bekliyorsun' })).toBeVisible()
  const B = await gorunumAc(browser, `/lab/oyun?oda=${oda.id}&oturum=${oda.b}`, kullan)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click()
  await Promise.all([tablaHazir(A), tablaHazir(B)])

  const aktifA = (await durum(A).textContent())?.includes('Sıra sende') ?? false
  const [aktif, pasif] = aktifA ? [A, B] : [B, A]
  await sakin(aktif)
  await aktif.screenshot({ path: `${kanit}/${proje}-tabla.png` })
  const bilgi = await aktif.evaluate(() => (window as unknown as { __oyunTabla: { bilgi: () => unknown } }).__oyunTabla.bilgi())
  writeFileSync(`${kanit}/${proje}-bilgi.json`, JSON.stringify({ not: 'Masaüstü headless Chromium, gerçek cihaz değil', ...bilgi as object }) + '\n')

  // 20 yuva ilk ekranda, düğmeler ≥44 px, alt eylemler görünür.
  const ekran = aktif.viewportSize()!
  await expect(yuvalar(aktif)).toHaveCount(20)
  for (const k of await yuvalar(aktif).all()) {
    const b = (await k.boundingBox())!
    expect(b.y + b.height).toBeLessThanOrEqual(ekran.height)
    expect(b.x + b.width).toBeLessThanOrEqual(ekran.width + 0.5)
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
  }
  for (const ad of ['Karakterime bak', 'Geri al', 'Tahmin et', 'Sırayı ver']) {
    const b = (await aktif.getByRole('button', { name: ad }).boundingBox())!
    expect(b.y + b.height, ad).toBeLessThanOrEqual(ekran.height)
    expect(b.height, ad).toBeGreaterThanOrEqual(44)
  }

  // Rakipte kural kilidi: bekleyen oyuncu kapatamaz.
  await dokun(pasif, yuvalar(pasif).nth(0))
  await expect(pasif.getByRole('alert')).toContainText('Sıra arkadaşında')
  expect(await kapaliSayisi(pasif)).toBe(0)
  await expect(pasif.getByRole('button', { name: 'Sırayı ver' })).toBeDisabled()

  // Hızlı yedi eleme.
  for (let i = 0; i < 7; i++) await dokun(aktif, yuvalar(aktif).nth(i * 2))
  expect(await kapaliSayisi(aktif)).toBe(7)
  await expect(aktif.getByText('13 / 20 açık')).toBeVisible()
  await sakin(aktif)
  await aktif.screenshot({ path: `${kanit}/${proje}-yedi-eleme.png` })

  // İki geri alma.
  await aktif.getByRole('button', { name: 'Geri al' }).click()
  await aktif.getByRole('button', { name: 'Geri al' }).click()
  expect(await kapaliSayisi(aktif)).toBe(5)
  await expect(aktif.getByText('15 / 20 açık')).toBeVisible()

  // Uzun basışla inceleme: kapama yapmaz.
  const incelenen = yuvalar(aktif).nth(1)
  const ib = (await incelenen.boundingBox())!
  await aktif.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2)
  await aktif.mouse.down()
  await aktif.waitForTimeout(650)
  await aktif.mouse.up()
  await expect(aktif.locator('.tabla__odak')).toBeVisible()
  await aktif.waitForTimeout(400)
  await aktif.evaluate(() => (window as unknown as { __oyunTabla: { odakDerece: (d: number) => void } }).__oyunTabla.odakDerece(30))
  await aktif.waitForTimeout(300)
  await aktif.screenshot({ path: `${kanit}/${proje}-inceleme.png` })
  await aktif.getByRole('button', { name: 'Kapat' }).click()
  expect(await kapaliSayisi(aktif)).toBe(5)

  // Gizli karakter: basılıyken açık, bırakınca kapalı.
  const gizli = aktif.getByRole('button', { name: 'Karakterime bak' })
  const gb = (await gizli.boundingBox())!
  await aktif.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2)
  await aktif.mouse.down()
  await expect(aktif.locator('.tabla__odak-ad')).toContainText('Senin karakterin')
  await aktif.waitForTimeout(400)
  await aktif.screenshot({ path: `${kanit}/${proje}-karakterim.png` })
  await aktif.mouse.up()
  await expect(aktif.locator('.tabla__odak')).toBeHidden()

  // Sırayı ver: rakipte sıra açılır, kapatmalar yalnız sahibinde görünür.
  await aktif.getByRole('button', { name: 'Sırayı ver' }).click()
  await expect(durum(aktif)).toContainText('Arkadaşın düşünüyor')
  await expect(durum(pasif)).toContainText('Sıra sende', { timeout: 5000 })
  expect(await kapaliSayisi(pasif)).toBe(0)
  expect(await kapaliSayisi(aktif)).toBe(5)

  // Tahminden vazgeçme taslağı korur.
  await dokun(pasif, yuvalar(pasif).nth(3))
  await dokun(pasif, yuvalar(pasif).nth(4))
  await pasif.getByRole('button', { name: 'Tahmin et' }).click()
  await dokun(pasif, yuvalar(pasif).nth(3))
  await expect(pasif.getByRole('alert')).toContainText('kapalı')
  await dokun(pasif, yuvalar(pasif).nth(9))
  await expect(pasif.getByRole('alertdialog')).toBeVisible()
  await expect(pasif.getByRole('alertdialog')).toContainText('Yanlış tahminde bu eli kaybedersin.')
  await pasif.screenshot({ path: `${kanit}/${proje}-tahmin-onayi.png` })
  await pasif.getByRole('alertdialog').getByRole('button', { name: 'Vazgeç' }).click()
  await expect(pasif.getByRole('alertdialog')).toBeHidden()
  expect(await kapaliSayisi(pasif)).toBe(2)

  // Kesin tahmin: el biter, iki tarafta sonuç.
  await pasif.getByRole('button', { name: 'Tahmin et' }).click()
  await dokun(pasif, yuvalar(pasif).nth(9))
  await pasif.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
  await expect(durum(pasif)).toHaveText(/Kazandın!|Arkadaşın kazandı/)
  await expect(durum(aktif)).toHaveText(/Kazandın!|Arkadaşın kazandı/, { timeout: 5000 })
  const pasifKazandi = (await durum(pasif).textContent())!.includes('Kazandın!')
  await expect(durum(aktif)).toHaveText(pasifKazandi ? 'Arkadaşın kazandı' : 'Kazandın!')
  await pasif.waitForTimeout(500)
  await pasif.screenshot({ path: `${kanit}/${proje}-sonuc.png` })

  // Tekrar oyna: iki onayla yeni el, başlama hakkı değişir.
  await pasif.getByRole('button', { name: 'Tekrar oyna' }).click()
  await expect(pasif.getByText('Arkadaşın bekleniyor')).toBeVisible()
  await aktif.getByRole('button', { name: 'Tekrar oyna' }).click()
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  // İlk eli 'aktif' başlattı; yeni eli diğer oyuncu başlatır.
  await expect(durum(aktif)).toContainText('Arkadaşın düşünüyor', { timeout: 5000 })
  await expect(durum(pasif)).toContainText('Sıra sende', { timeout: 5000 })
  expect(await kapaliSayisi(aktif)).toBe(0)
  expect(await kapaliSayisi(pasif)).toBe(0)
  await sakin(pasif)
  await pasif.screenshot({ path: `${kanit}/${proje}-yeni-el.png` })
})

test('WebGL2 yoksa açıklayıcı destek ekranı', async ({ browser, request }, info) => {
  test.skip(info.project.name !== 'dikey-390x844', 'Tek boyut yeterli')
  const oda = await (await request.post('/lab-api/odalar')).json() as { id: string, a: string }
  const baglam = await browser.newContext({ ...info.project.use })
  await baglam.addInitScript(() => {
    const asil = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tur: string, ...r: unknown[]) {
      return tur === 'webgl2' ? null : (asil as (...a: unknown[]) => unknown).call(this, tur, ...r)
    } as typeof asil
  })
  const s = await baglam.newPage()
  await s.goto(`/lab/oyun?oda=${oda.id}&oturum=${oda.a}`)
  await expect(s.getByRole('heading', { name: 'Bu tarayıcı 3B tablayı açamıyor' })).toBeVisible()
  await s.screenshot({ path: `${kanit}/webgl2-yok.png` })
})

test('klavye ile kapatma, gizli karakter odak kaybında kapanır', async ({ browser, request }, info) => {
  test.skip(info.project.name !== 'dikey-390x844', 'Tek boyut yeterli')
  const kullan = { ...info.project.use }
  const oda = await (await request.post('/lab-api/odalar')).json() as { id: string, a: string, b: string }
  const A = await gorunumAc(browser, `/lab/oyun?oda=${oda.id}&oturum=${oda.a}`, kullan)
  const B = await gorunumAc(browser, `/lab/oyun?oda=${oda.id}&oturum=${oda.b}`, kullan)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click()
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  const aktif = ((await durum(A).textContent()) ?? '').includes('Sıra sende') ? A : B

  const ilk = yuvalar(aktif).first()
  await ilk.focus()
  await aktif.keyboard.press('Enter')
  await expect(ilk).toHaveAttribute('aria-pressed', 'true')
  await expect(ilk).toHaveAttribute('aria-label', /, kapalı$/)
  await expect(aktif.getByRole('status')).toContainText('kapandı')
  await aktif.keyboard.press('Space')
  await expect(ilk).toHaveAttribute('aria-pressed', 'false')

  const gizli = aktif.getByRole('button', { name: 'Karakterime bak' })
  await gizli.focus()
  await aktif.keyboard.press('Enter')
  await expect(aktif.locator('.tabla__odak-ad')).toContainText('Senin karakterin')
  await aktif.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(aktif.locator('.tabla__odak')).toBeHidden()
})
