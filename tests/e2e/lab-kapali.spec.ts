import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

// E2E üretim derlemesine karşı çalışır. Lab ekranları, yerel oyun adaptörü ve deneme modelleri burada bulunmamalı.
test('üretimde lab sayfaları yok', async ({ request }) => {
  for (const yol of ['/lab/portre', '/lab/yerel', '/lab/oyun?oda=x&oturum=y']) {
    expect((await request.get(yol)).status(), yol).toBe(404)
  }
})

test('üretimde sahte oyun sunucusu ve deneme modelleri yok', async ({ request }) => {
  expect((await request.post('/lab-api/odalar')).status()).toBe(404)
  for (const yol of ['/lab-api/odalar/x', '/lab-modeller/lab-01-tabla.glb']) {
    expect((await request.get(yol)).status(), yol).toBe(404)
  }
})

// Faz 11: üretim yalnız yayınlanabilir modelleri (pnpm models:publish) sunar; deneme modeline düşmez,
// üretim durumu, yüz tanımlayıcıları ve doğrulama raporu sunulmaz.
test('üretimde yalnız onaylı katalog modelleri, manifest özetiyle ve değişmez önbellekle', async ({ request }) => {
  const manifest = JSON.parse(readFileSync('server/katalog/model-manifest.v1.json', 'utf8')) as { karakterler: { id: string, lod: Record<'tabla' | 'yakin', { yol: string, sha256: string, dokular: string[] }> }[] }
  for (const c of [manifest.karakterler[0]!, manifest.karakterler.at(-1)!]) {
    for (const lod of ['tabla', 'yakin'] as const) {
      const y = await request.get(`${c.lod[lod].yol}?v=${c.lod[lod].sha256.slice(0, 16)}`)
      expect(y.status()).toBe(200)
      expect(y.headers()['x-gecici-model']).toBeUndefined()
      expect(y.headers()['cache-control']).toContain('immutable')
      expect(createHash('sha256').update(await y.body()).digest('hex')).toBe(c.lod[lod].sha256)
    }
    const d = await request.get(c.lod.tabla.dokular[0]!)
    expect(d.status()).toBe(200)
    expect(d.headers()['cache-control']).toContain('immutable')
  }
  for (const yol of ['/modeller/v1/durum.json', '/modeller/v1/dogrulama-raporu.json', '/modeller/v1/son-calisma.json', '/modeller/v1/.yuz/k0001.f32', '/modeller/v1/k9999-tabla.glb']) {
    expect((await request.get(yol)).status(), yol).toBe(404)
  }
})
