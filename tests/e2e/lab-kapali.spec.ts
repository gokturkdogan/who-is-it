import { expect, test } from '@playwright/test'

// E2E üretim derlemesine karşı çalışır. Lab ekranı ve deneme modelleri burada bulunmamalı.
test('üretimde /lab/portre yok', async ({ request }) => {
  const yanit = await request.get('/lab/portre')
  expect(yanit.status()).toBe(404)
})

test('üretimde deneme modelleri sunulmaz', async ({ request }) => {
  for (const yol of ['/lab-modeller/lab-01-tabla.glb', '/lab-modeller/manifest.json']) {
    const yanit = await request.get(yol)
    expect(yanit.status(), yol).toBe(404)
  }
})
