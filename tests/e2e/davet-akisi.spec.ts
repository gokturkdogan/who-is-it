import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Request } from '@playwright/test'

test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: davet akışı çalıştırılmadı')

const kanit = 'docs/ilerleme/kanit/06'
mkdirSync(kanit, { recursive: true })

test('iki telefon: oda kur, QR yerel, davetle katıl, ikisi hazır', async ({ browser, baseURL }, info) => {
  const kullan = { ...info.project.use }
  const ev = await browser.newContext(kullan)
  const konuk = await browser.newContext(kullan)
  const A = await ev.newPage()
  const istekler: Request[] = []
  A.on('request', r => istekler.push(r))

  await A.goto('/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  await expect(A).toHaveURL(/\/oda\/[A-Za-z0-9_-]{16}$/)
  await expect(A.getByRole('heading', { name: 'Arkadaşını bekliyorsun' })).toBeVisible()
  await expect(A.getByRole('img', { name: 'Davet bağlantısının QR kodu' })).toBeVisible()
  const baglanti = await A.locator('.davet__baglanti').inputValue()
  expect(baglanti).toMatch(new RegExp(`^${baseURL}/katil#d=[A-Za-z0-9_-]{32}&l=tr$`)) // davet edenin dili (Faz 12.2)
  const belirtec = baglanti.split('#d=')[1]!.split('&')[0]! // yalnız belirteç (dil eki hariç): sızıntı araması tam belirteçle
  await A.screenshot({ path: `${kanit}/${info.project.name}-davet.png` })

  // QR ve bağlantı hiçbir dış servise gitmez; belirteç hiçbir istek URL'sinde veya gövdesinde yok.
  for (const r of istekler) {
    expect(new URL(r.url()).origin, r.url()).toBe(baseURL)
    expect(r.url()).not.toContain(belirtec)
    expect(r.postData() ?? '').not.toContain(belirtec)
  }
  // Ev sahibinin oda adresinde koltuk veya davet bilgisi yok.
  expect(A.url()).not.toContain(belirtec)

  const B = await konuk.newPage()
  const konukIstekleri: Request[] = []
  B.on('request', r => konukIstekleri.push(r))
  await B.goto(baglanti)
  await expect(B.getByRole('button', { name: 'Odaya katıl' })).toBeVisible()
  // Fragment okunduktan sonra adres çubuğundan silinir; sunucuya GET ile hiç gitmez.
  expect(B.url()).toBe(`${baseURL}/katil`)
  expect(konukIstekleri.every(r => !r.url().includes(belirtec))).toBe(true)
  await B.screenshot({ path: `${kanit}/${info.project.name}-katil.png` })
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await expect(B).toHaveURL(/\/oda\/[A-Za-z0-9_-]{16}$/)
  expect(B.url()).toBe(A.url()) // aynı oda, koltuk bilgisi URL'de yok
  // Belirteç yalnız açık POST gövdesinde gitti.
  const kabul = konukIstekleri.filter(r => r.url().endsWith('/api/invites/accept'))
  expect(kabul).toHaveLength(1)
  expect(kabul[0]!.method()).toBe('POST')

  await expect(B.getByRole('heading', { name: 'Hazır mısın?' })).toBeVisible()
  await expect(A.getByRole('heading', { name: 'Hazır mısın?' })).toBeVisible({ timeout: 5000 })
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).click()
  await expect(A.locator('.oyun__durum')).toHaveText(/Sıra sende|Arkadaşın düşünüyor/, { timeout: 5000 })
  await expect(B.locator('.oyun__durum')).toHaveText(/Sıra sende|Arkadaşın düşünüyor/, { timeout: 5000 })

  // Ev sahibinin daveti başka cihazda kullanılamaz (kullanıldı) ve ev sahibinin oturumunu taşımaz.
  const ucuncu = await (await browser.newContext(kullan)).newPage()
  await ucuncu.goto(baglanti)
  await ucuncu.getByRole('button', { name: 'Odaya katıl' }).click()
  await expect(ucuncu.getByRole('alert')).toContainText('kullanılmış')
  const yabanci = await ucuncu.request.get(A.url().replace('/oda/', '/api/rooms/') + '/state')
  expect(yabanci.status()).toBe(404)
})

test('ev sahibi sayfayı yenileyince davet bellekten gider, yenisi üretilir', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobil-390x844', 'Tek boyut yeterli')
  const A = await (await browser.newContext({ ...info.project.use })).newPage()
  await A.goto('/')
  await A.getByRole('button', { name: 'Oda kur' }).click()
  await expect(A.getByRole('img', { name: 'Davet bağlantısının QR kodu' })).toBeVisible()
  const eski = await A.locator('.davet__baglanti').inputValue()
  await A.reload()
  await expect(A.getByText('Davet bağlantısı bu sekmede yok')).toBeVisible()
  await A.getByRole('button', { name: 'Yeni bağlantı oluştur' }).click()
  const yeni = await A.locator('.davet__baglanti').inputValue()
  expect(yeni).not.toBe(eski)
  // Ana ekran yarım odayı gösterir (kayıp yanıt sonrası geri dönüş).
  await A.goto('/')
  await expect(A.getByRole('link', { name: 'Odana dön' })).toBeVisible()
})
