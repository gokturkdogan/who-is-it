import { expect, test } from '@playwright/test'

test.describe('Ana ekran', () => {
  test('Türkçe başlık, alt metin ve tek ana eylem görünür', async ({ page }, testInfo) => {
    await page.goto('/')

    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
    await expect(page.getByRole('heading', { level: 1, name: 'Kim Saklı?' })).toBeVisible()
    await expect(page.getByText('Bir arkadaşınla yüz yüze oyna')).toBeVisible()

    const oda = page.getByRole('link', { name: 'Oda kur' })
    await expect(oda).toBeVisible()
    const kutu = await oda.boundingBox()
    expect(kutu?.height ?? 0).toBeGreaterThanOrEqual(44)

    // Ana eylem ekranın içinde, kaydırmadan görünür.
    const ekran = page.viewportSize()
    expect((kutu?.y ?? Infinity) + (kutu?.height ?? 0)).toBeLessThanOrEqual(ekran?.height ?? 0)

    await page.screenshot({ path: testInfo.outputPath('ana-ekran.png') })
  })

  test('yakınlaştırma kapalı değil, safe area için viewport-fit=cover var', async ({ page }) => {
    await page.goto('/')
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(viewport).toContain('viewport-fit=cover')
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/)
    expect(viewport).not.toMatch(/maximum-scale/)
  })

  test('klavye odağı ana eylemde görünür', async ({ page }) => {
    await page.goto('/')
    const oda = page.getByRole('link', { name: 'Oda kur' })
    await oda.focus()
    await expect(oda).toBeFocused()
    const cizgi = await oda.evaluate((el) => getComputedStyle(el).outlineStyle)
    expect(cizgi).not.toBe('none')
  })

  test('Oda kur dürüst yerel örneğe gider, oda kodu üretmez', async ({ page }, testInfo) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Oda kur' }).click()

    await expect(page).toHaveURL(/\/ornek$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Yerel örnek' })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('Oda kurulmadı')
    await page.screenshot({ path: testInfo.outputPath('yerel-ornek.png') })

    await page.getByRole('link', { name: 'Ana ekrana dön' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test('sağlık yanıtı yalnız durum içerir ve önbelleğe alınmaz', async ({ request }) => {
  const yanit = await request.get('/api/health')
  expect(yanit.status()).toBe(200)
  expect(yanit.headers()['cache-control']).toBe('no-store')
  expect(await yanit.json()).toStrictEqual({ durum: 'ok' })
})
