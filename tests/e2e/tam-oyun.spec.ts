import { existsSync, mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import pg from 'pg'

// Faz 11: üretim derlemesi, Chromium ve WebKit, dört ekran. İki ayrı bağlam (ayrı çerez deposu).
// Başlangıçtan çift rövanşa (3 el) tam oyun ve kenar durumları. Hedef yalnız test altyapısında DB'den okunur.
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: tam oyun çalıştırılmadı')
test.describe.configure({ timeout: 300_000 })

const kanit = 'docs/ilerleme/kanit/11'
mkdirSync(kanit, { recursive: true })
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const dbAdresi = () => Object.assign(new URL(process.env.DATABASE_URL_TEST!), { pathname: '/kimsakli_e2e' }).toString()

interface El { id: string, gizli: Record<'a' | 'b', string>, tablalar: Record<'a' | 'b', string[]> }
async function odaKaydi(odaId: string): Promise<{ revision: number, asama: string, el: El }> {
  const c = new pg.Client({ connectionString: dbAdresi() })
  await c.connect()
  try {
    const r = await c.query('select revision::int as revision, asama, oyun from rooms where id = $1', [odaId])
    return { revision: r.rows[0].revision, asama: r.rows[0].asama, el: r.rows[0].oyun.el }
  }
  finally {
    await c.end()
  }
}

/** Sayfa içi kayıt: CSP ihlali, mikrofon/kamera isteği. */
const IZLEYICI = () => {
  const w = window as unknown as { __izle: { csp: string[], medya: number } }
  w.__izle = { csp: [], medya: 0 }
  document.addEventListener('securitypolicyviolation', e => w.__izle.csp.push(`${e.violatedDirective} ${e.blockedURI}`))
  const md = navigator.mediaDevices
  if (md?.getUserMedia) {
    const asil = md.getUserMedia.bind(md)
    md.getUserMedia = (k) => { w.__izle.medya++; return asil(k) }
  }
}

const durum = (s: Page) => s.locator('.oyun__durum')
const yuva = (s: Page, id: string) => s.locator(`.yuva[data-id="${id}"]`)
const kapaliMi = async (s: Page, id: string) => (await yuva(s, id).getAttribute('aria-pressed')) === 'true'
const tablaHazir = (s: Page) => expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 60_000 })
const idler = (s: Page) => s.locator('.yuva').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.id!))

async function dokun(s: Page, id: string) {
  await expect(yuva(s, id), `kart ${id}`).toBeVisible()
  const k = (await yuva(s, id).boundingBox())!
  // Tek çağrılık dokunuş: yük altında ayrı down/up çağrıları 450 ms'yi aşıp uzun basış (inceleme) sayılabiliyordu.
  await s.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2)
}
async function siraSende(s: Page) {
  await expect(durum(s)).toContainText('Sıra sende', { timeout: 20_000 })
}
async function devret(s: Page, diger: Page) {
  await s.getByRole('button', { name: 'Sırayı ver' }).click()
  await siraSende(diger)
}
async function tahmin(s: Page, id: string, onayla = true) {
  await s.getByRole('button', { name: 'Tahmin et' }).click()
  await dokun(s, id)
  const dlg = s.getByRole('alertdialog')
  await expect(dlg).toBeVisible()
  await dlg.getByRole('button', { name: onayla ? /^Evet/ : 'Vazgeç' }).click()
  await expect(dlg).toBeHidden()
}
async function yeniElBekle(A: Page, B: Page, odaId: string, oncekiEl: string) {
  await expect.poll(async () => (await odaKaydi(odaId)).el.id, { timeout: 20_000 }).not.toBe(oncekiEl)
  const el = (await odaKaydi(odaId)).el
  await Promise.all([expect(yuva(A, el.tablalar.a[0]!)).toBeVisible({ timeout: 30_000 }), expect(yuva(B, el.tablalar.b[0]!)).toBeVisible({ timeout: 30_000 })])
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  return el
}
async function rovans(A: Page, B: Page) {
  await A.getByRole('button', { name: 'Tekrar oyna' }).click()
  await B.getByRole('button', { name: 'Tekrar oyna' }).click()
}
/** Sırası gelen oyuncu, koltuğu ve hedefi. A ev sahibi = koltuk a; A'nın hedefi B'nin gizli kişisi. */
async function aktif(A: Page, B: Page, el: El) {
  await expect.poll(async () => (await durum(A).textContent() ?? '') + (await durum(B).textContent() ?? ''), { timeout: 20_000 }).toContain('Sıra sende')
  const aSirada = (await durum(A).textContent())!.includes('Sıra sende')
  return aSirada
    ? { T: A, D: B, hedefT: el.gizli.b, hedefD: el.gizli.a }
    : { T: B, D: A, hedefT: el.gizli.a, hedefD: el.gizli.b }
}

async function odaKur(browser: Browser, kullan: Record<string, unknown>) {
  const bagA = await browser.newContext(kullan)
  const bagB = await browser.newContext(kullan)
  for (const b of [bagA, bagB]) await b.addInitScript(IZLEYICI)
  const A = await bagA.newPage()
  const B = await bagB.newPage()
  const hatalar: string[] = []
  for (const s of [A, B]) s.on('pageerror', e => hatalar.push(String(e)))
  await A.goto('/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  await B.goto(baglanti)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click({ timeout: 15_000 })
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  return { A, B, odaId: A.url().split('/oda/')[1]!, hatalar }
}

test('tam oyun: üç el (çift rövanş), doğru ve yanlış tahmin, kenar durumları', async ({ browser }, info) => {
  const proje = info.project.name
  const { A, B, odaId, hatalar } = await odaKur(browser, { ...info.project.use })

  // ---------- El 1 ----------
  let el = (await odaKaydi(odaId)).el
  const { T, D, hedefT, hedefD } = await aktif(A, B, el)
  const tT = await idler(T)
  const tD = await idler(D)
  expect(tT).toContain(hedefT)
  expect(tD).toContain(hedefD)
  await expect(T.locator('.yuva__eksik')).toHaveCount(0) // zorunlu modellerin hepsi yüklendi
  await T.screenshot({ path: `${kanit}/${proje}-el1.png` })

  // Dokunma iptali: basıp 30 px kaydırınca kart değişmez.
  const ilk = tT.find(i => i !== hedefT)!
  // Olaylar tek seferde gönderilir: yük altında ayrı çağrılar 450 ms'yi aşıp uzun basışa dönüşebiliyordu.
  await yuva(T, ilk).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    const o = { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 }
    el.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: x, clientY: y }))
    el.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: x + 30, clientY: y + 30 }))
    el.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: x + 30, clientY: y + 30 }))
  })
  await T.waitForTimeout(600) // uzun basış süresi geçse de inceleme açılmaz
  expect(await kapaliMi(T, ilk)).toBe(false)
  await expect(T.locator('.tabla__odak')).toHaveCount(0)

  // T üç kartı kapatıp devreder.
  const ucKart = tT.filter(i => i !== hedefT).slice(0, 3)
  for (const id of ucKart) await dokun(T, id)
  await expect(T.getByText('17 / 20 açık')).toBeVisible()
  await devret(T, D)

  // Odak ve ekran kilidi: gizli yüz basılıyken açık, odak kaybında ve ekran kilidinde gizlenir.
  const gizliDugme = D.getByRole('button', { name: 'Karakterime bak' })
  const gb = (await gizliDugme.boundingBox())!
  await D.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2)
  await D.mouse.down()
  await expect(D.locator('.tabla__odak')).toBeVisible()
  await D.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(D.locator('.tabla__odak')).toBeHidden()
  await D.mouse.up()
  await D.mouse.down()
  await expect(D.locator('.tabla__odak')).toBeVisible()
  await D.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(D.locator('.tabla__odak')).toBeHidden()
  await D.mouse.up()
  await D.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })

  // D tümünü kapatır: tahmin kapanır. Geri al ile hedef açılır, tek açık kart kalır; otomatik sonuç yok.
  const sirali = [...tD.filter(i => i !== hedefD), hedefD]
  for (const id of sirali) await dokun(D, id)
  await expect(D.getByText('0 / 20 açık')).toBeVisible()
  await expect(D.getByRole('button', { name: 'Tahmin et' })).toBeDisabled()
  await D.getByRole('button', { name: 'Geri al' }).click()
  await expect(D.getByText('1 / 20 açık')).toBeVisible()
  expect(await kapaliMi(D, hedefD)).toBe(false)
  await devret(D, T)
  expect((await odaKaydi(odaId)).asama).toBe('oynaniyor')

  // T önceki sırada kapattığını geri açar; tahminden vazgeçer (kapatmalar korunur); sonra doğru tahmin.
  await dokun(T, ucKart[0]!)
  expect(await kapaliMi(T, ucKart[0]!)).toBe(false)
  await tahmin(T, hedefT, false)
  expect(await kapaliMi(T, ucKart[1]!)).toBe(true)
  await expect(T.getByText('18 / 20 açık')).toBeVisible()
  await tahmin(T, hedefT)
  await expect(durum(T)).toHaveText('Kazandın!', { timeout: 15_000 })
  await expect(durum(D)).toHaveText('Arkadaşın kazandı', { timeout: 15_000 })
  await T.screenshot({ path: `${kanit}/${proje}-el1-sonuc.png` })

  // ---------- El 2: yanlış tahmin ----------
  await rovans(A, B)
  el = await yeniElBekle(A, B, odaId, el.id)
  const e2 = await aktif(A, B, el)
  const yanlis = (await idler(e2.T)).find(i => i !== e2.hedefT)!
  await tahmin(e2.T, yanlis)
  await expect(durum(e2.T)).toHaveText('Arkadaşın kazandı', { timeout: 15_000 })
  await expect(durum(e2.D)).toHaveText('Kazandın!', { timeout: 15_000 })

  // ---------- El 3: ikinci rövanş, kart kapatmadan devir, karşı taraf doğru tahmin ----------
  await rovans(A, B)
  el = await yeniElBekle(A, B, odaId, el.id)
  const e3 = await aktif(A, B, el)
  await devret(e3.T, e3.D)
  await tahmin(e3.D, e3.hedefD)
  await expect(durum(e3.D)).toHaveText('Kazandın!', { timeout: 15_000 })
  await expect(durum(e3.T)).toHaveText('Arkadaşın kazandı', { timeout: 15_000 })
  await e3.D.screenshot({ path: `${kanit}/${proje}-el3-sonuc.png` })

  // Mikrofon/kamera hiç istenmedi, CSP ihlali ve sayfa hatası yok.
  for (const s of [A, B]) {
    const iz = await s.evaluate(() => (window as unknown as { __izle: { csp: string[], medya: number } }).__izle)
    expect(iz.medya).toBe(0)
    expect(iz.csp).toStrictEqual([])
  }
  expect(hatalar).toStrictEqual([])
})

test('devir sırasında kapanan sekme: sıra en çok bir kez geçer, tabla ve oyun sürer', async ({ browser }, info) => {
  test.skip(!['mobil-390x844', 'webkit-390x844'].includes(info.project.name), 'Tek boyut yeterli')
  const { A, B, odaId, hatalar } = await odaKur(browser, { ...info.project.use })
  const kayit0 = await odaKaydi(odaId)
  const { T, D, hedefT } = await aktif(A, B, kayit0.el)
  const kapat = (await idler(T)).filter(i => i !== hedefT).slice(0, 2)
  for (const id of kapat) await dokun(T, id)
  // Devir isteği yoldayken sekme kapanır.
  const bag = T.context()
  await T.getByRole('button', { name: 'Sırayı ver' }).click({ noWaitAfter: true })
  await T.close({ runBeforeUnload: false })
  await new Promise(r => setTimeout(r, 1500))
  const kayit1 = await odaKaydi(odaId)
  expect(kayit1.revision - kayit0.revision).toBeLessThanOrEqual(1) // iki kez devir yok
  // Aynı tarayıcıda yeniden açılır: tabla 20 kart, durum sunucuyla tutarlı.
  const T2 = await bag.newPage()
  T2.on('pageerror', e => hatalar.push(String(e)))
  await T2.goto(`/oda/${odaId}`)
  await tablaHazir(T2)
  await expect(T2.locator('.yuva')).toHaveCount(20)
  const kayit2 = await odaKaydi(odaId)
  if (kayit2.revision > kayit0.revision) {
    // Devir işlendi: sıra karşıda, kapatmalar sunucuda.
    await siraSende(D)
    await expect(durum(T2)).toContainText('Arkadaşın düşünüyor')
    for (const id of kapat) expect(await kapaliMi(T2, id)).toBe(true)
    await tahmin(D, (await idler(D))[0]!) // oyun sürer
  }
  else {
    // Devir sunucuya ulaşmadı: sıra hâlâ T'de, tek devirle devam edilir.
    await siraSende(T2)
    await devret(T2, D)
  }
  expect((await odaKaydi(odaId)).revision - kayit0.revision).toBeLessThanOrEqual(2)
  expect(hatalar).toStrictEqual([])
})
