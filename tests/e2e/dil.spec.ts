import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Faz 12.2: Rusça arayüz. Rusça seçiliyken görünür metinde, sayfa başlığında ve erişilebilirlik metinlerinde
// Latin/Türkçe harf kalmamalı (yalnız dil seçicinin "TR"/"RU" etiketleri ve davet adresi alanı hariç).
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: dil akışı çalıştırılmadı')
test.beforeEach(({ baseURL: _b }, info) => test.skip(!['mobil-390x844', 'webkit-390x844'].includes(info.project.name), 'Tek boyut yeterli'))
test.describe.configure({ timeout: 180_000 })
const kanit = 'docs/ilerleme/kanit/12-2'
mkdirSync(kanit, { recursive: true })

/** Ekranda ve erişilebilirlik ağacında kalan Latin/Türkçe harfli parçalar. */
async function latinler(s: Page): Promise<string[]> {
  return s.evaluate(() => {
    const LATIN = /[A-Za-zÇĞİÖŞÜçğıöşü][A-Za-zÇĞİÖŞÜçğıöşü0-9'-]*/g
    const secici = document.querySelector<HTMLElement>('.dil-secici')
    // Görünür metin (giriş alanı değerleri innerText'e girmez; davet adresi bu yüzden dışarıda).
    if (secici) secici.style.display = 'none'
    const gorunur = document.body.innerText
    if (secici) secici.style.display = ''
    const nitelikler = [...document.querySelectorAll('[aria-label], [title], [alt], [placeholder]')]
      .filter(e => !secici?.contains(e))
      .flatMap(e => ['aria-label', 'title', 'alt', 'placeholder'].map(n => e.getAttribute(n) ?? ''))
    return [document.title, gorunur, ...nitelikler].join('\n').match(LATIN) ?? []
  })
}
async function rusca(s: Page, ekran: string) {
  await expect(s.locator('html')).toHaveAttribute('lang', 'ru')
  const l = await latinler(s)
  expect(l, ekran).toStrictEqual([])
}
const tablaHazir = (s: Page) => expect(s.locator('.tabla[data-hazir="true"]')).toBeVisible({ timeout: 60_000 })
async function dokun(s: Page, i: number) {
  const k = (await s.locator('.yuva').nth(i).boundingBox())!
  await s.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2)
}

test('Rusça: tüm ekranlar Kiril, adlar Kiril, seçim kalıcı, davet dili taşır, oyun ortasında dil değişir', async ({ browser }, info) => {
  const kullan = { ...info.project.use }
  const bagA = await browser.newContext(kullan)
  const bagB = await browser.newContext(kullan)
  const hatalar: string[] = []
  const A = await bagA.newPage()
  const B = await bagB.newPage()
  for (const s of [A, B]) s.on('pageerror', e => hatalar.push(String(e)))

  // Varsayılan Türkçe; seçici her ekranda aynı sabit köşede.
  await A.goto('/')
  await expect(A.locator('html')).toHaveAttribute('lang', 'tr')
  await expect(A.getByRole('button', { name: 'Oda kur' })).toBeVisible()
  expect((await latinler(A)).length).toBeGreaterThan(5) // tarayıcı Türkçe ekranda Latin harf bulur (boş geçmez)
  const secici = A.locator('.dil-secici')
  const k0 = (await secici.boundingBox())!
  await A.getByRole('button', { name: 'Русский' }).click()
  await expect(A.getByRole('button', { name: 'Создать комнату' })).toBeVisible()
  await expect(A.getByRole('button', { name: 'Русский' })).toHaveAttribute('aria-pressed', 'true')
  await rusca(A, 'ana ekran')
  await A.screenshot({ path: `${kanit}/${info.project.name}-ana-ekran.png` })
  for (const b of await secici.getByRole('button').all()) {
    const k = (await b.boundingBox())!
    expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44)
  }

  // Seçim kalıcı ve sunucu ilk çizimde Rusça verir.
  const ssr = await (await bagA.request.get('/')).text()
  expect(ssr).toMatch(/<html\s+lang="ru"/)
  expect(ssr).toContain('Создать комнату')
  await A.reload()
  await expect(A.getByRole('button', { name: 'Создать комнату' })).toBeVisible()
  await rusca(A, 'ana ekran (yenileme)')

  await A.getByRole('link', { name: 'Как играть?' }).click()
  await expect(A.getByRole('heading', { name: 'Как играть?', level: 1 })).toBeVisible()
  await rusca(A, 'nasıl oynanır')
  expect(await secici.boundingBox()).toStrictEqual(k0) // aynı sabit yer
  await A.getByRole('link', { name: 'Вернуться на главную' }).click()

  // Oda ve davet.
  await A.getByRole('button', { name: 'Создать комнату' }).click()
  await expect(A.getByRole('heading', { name: 'Ждём друга' })).toBeVisible()
  await rusca(A, 'bekleme + davet')
  await A.screenshot({ path: `${kanit}/${info.project.name}-davet.png` })
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  expect(baglanti).toMatch(/#d=[A-Za-z0-9_-]{32}&l=ru$/)

  // Seçimi olmayan arkadaş davet edenin dilinde açar.
  await B.goto(baglanti)
  await expect(B.getByRole('button', { name: 'Войти в комнату' })).toBeVisible()
  await rusca(B, 'katılım')
  await B.getByRole('button', { name: 'Войти в комнату' }).click()
  await expect(B.getByRole('button', { name: 'Готово' })).toBeVisible()
  await rusca(B, 'hazırlık')
  await B.getByRole('button', { name: 'Готово' }).click()
  await A.getByRole('button', { name: 'Готово' }).click({ timeout: 15_000 })
  await Promise.all([tablaHazir(A), tablaHazir(B)])

  // Tabla: adlar Kiril, tüm metinler Rusça.
  for (const s of [A, B]) {
    const adlar = await s.locator('.yuva .yuva__ad').allInnerTexts()
    expect(adlar).toHaveLength(20)
    for (const a of adlar) expect(a.trim()).toMatch(/^[А-ЯЁ][а-яё]+$/)
    await rusca(s, 'tabla')
  }
  await A.screenshot({ path: `${kanit}/${info.project.name}-tabla.png` })
  await expect.poll(async () => ((await A.locator('.oyun__durum').textContent()) ?? '') + ((await B.locator('.oyun__durum').textContent()) ?? '')).toContain('Твой ход')
  const [T, D] = ((await A.locator('.oyun__durum').textContent()) ?? '').includes('Твой ход') ? [A, B] : [B, A]

  // İnceleme ve gizli yüz.
  const kart = (await T.locator('.yuva').nth(2).boundingBox())!
  await T.mouse.move(kart.x + kart.width / 2, kart.y + kart.height / 2)
  await T.mouse.down()
  await expect(T.locator('.tabla__odak')).toBeVisible({ timeout: 5000 })
  await T.mouse.up()
  await rusca(T, 'inceleme')
  await T.getByRole('button', { name: 'Закрыть' }).click()
  const gizli = (await T.getByRole('button', { name: 'Мой персонаж' }).boundingBox())!
  await T.mouse.move(gizli.x + gizli.width / 2, gizli.y + gizli.height / 2)
  await T.mouse.down()
  await expect(T.locator('.tabla__odak-ad')).toContainText('Твой персонаж:')
  await rusca(T, 'gizli yüz')
  await T.mouse.up()

  // Kart kapat: duyuru Rusça; dil oyun ortasında değişir, oyun durumu değişmez.
  await dokun(T, 0)
  await expect(T.getByText('19 / 20 открыто')).toBeVisible()
  await rusca(T, 'kart kapatma')
  await T.getByRole('button', { name: 'Türkçe' }).click()
  await expect(T.getByText('19 / 20 açık')).toBeVisible()
  await expect(T.locator('html')).toHaveAttribute('lang', 'tr')
  expect((await T.locator('.yuva[aria-pressed="false"] .yuva__ad').first().innerText()).trim()).toMatch(/^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+$/)
  await T.getByRole('button', { name: 'Русский' }).click()
  await expect(T.getByText('19 / 20 открыто')).toBeVisible()

  // Tahmin onayı ve sonuç.
  await T.getByRole('button', { name: 'Угадать' }).click()
  await dokun(T, 5)
  const dlg = T.getByRole('alertdialog')
  await expect(dlg).toContainText('Это ')
  await rusca(T, 'tahmin onayı')
  await T.screenshot({ path: `${kanit}/${info.project.name}-tahmin-onayi.png` })
  await dlg.getByRole('button', { name: /^Да, / }).click()
  for (const s of [T, D]) {
    await expect(s.locator('.oyun__durum')).toHaveText(/Победа!|Победил друг/, { timeout: 15_000 })
    await rusca(s, 'sonuç')
  }
  await T.screenshot({ path: `${kanit}/${info.project.name}-sonuc.png` })

  // Rövanş.
  await T.getByRole('button', { name: 'Сыграть ещё' }).click()
  await D.getByRole('button', { name: 'Сыграть ещё' }).click()
  await expect(A.locator('.oyun__durum')).toHaveText(/Твой ход|Друг думает/, { timeout: 30_000 })
  await Promise.all([tablaHazir(A), tablaHazir(B)])
  await rusca(A, 'rövanş')

  // Hata sayfası.
  await A.goto('/boyle-bir-sayfa-yok')
  await expect(A.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible()
  await rusca(A, 'hata sayfası')
  expect(hatalar).toStrictEqual([])
})
