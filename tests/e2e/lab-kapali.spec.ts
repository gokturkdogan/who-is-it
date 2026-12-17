import { expect, test } from '@playwright/test'

// E2E üretim derlemesine karşı çalışır. Lab ekranları, yerel oyun adaptörü ve deneme modelleri burada bulunmamalı.
test('üretimde lab sayfaları yok', async ({ request }) => {
  for (const yol of ['/lab/portre', '/lab/yerel', '/lab/oyun?oda=x&oturum=y']) {
    expect((await request.get(yol)).status(), yol).toBe(404)
  }
})

test('üretimde sahte oyun sunucusu ve deneme modelleri yok', async ({ request }) => {
  expect((await request.post('/lab-api/odalar')).status()).toBe(404)
  for (const yol of ['/lab-api/odalar/x', '/lab-modeller/lab-01-tabla.glb', '/modeller/v1/k0001-tabla.glb']) {
    expect((await request.get(yol)).status(), yol).toBe(404)
  }
})
