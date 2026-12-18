import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Yalnız geliştirme: üretilmiş katalog modellerini ve paylaşılan dokuları Git dışı çıktı klasöründen sunar.
// Katalog çıktısı yoksa Faz 01 deneme büstlerine düşer. Üretimde bu rota derlemeye girmez.
const KATALOG = 'tools/characters/output/katalog/v1'
const TIPLER: Record<string, string> = { glb: 'model/gltf-binary', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }

export default defineEventHandler((event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  const yol = getRouterParam(event, 'yol') ?? ''
  let dosya: string | null = null
  let gecici = false
  const doku = /^dokular\/([a-f0-9]{24}\.(?:webp|png|jpg))$/.exec(yol)
  const model = /^(k\d{4})-(tabla|yakin)\.glb$/.exec(yol)
  if (doku) dosya = join(process.cwd(), KATALOG, 'dokular', doku[1]!)
  else if (model) {
    dosya = join(process.cwd(), KATALOG, yol)
    if (!existsSync(dosya)) {
      gecici = true
      const no = ((Number(model[1]!.slice(1)) - 1) % 6) + 1
      dosya = join(process.cwd(), 'tools/characters/output/lab', `lab-0${no}-${model[2]}.glb`)
    }
  }
  if (!dosya || !existsSync(dosya)) throw createError({ statusCode: 404 })
  setResponseHeaders(event, {
    'content-type': TIPLER[dosya.split('.').pop()!] ?? 'application/octet-stream',
    'content-length': statSync(dosya).size,
    // Dokular içerik özetli adla, modeller ?v=<özet> ile istenir: değişmez kabul edilir. Özetsiz istek her seferinde doğrulanır.
    'cache-control': !gecici && (doku || getQuery(event).v) ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...(gecici ? { 'x-gecici-model': '1' } : {})
  })
  return sendStream(event, createReadStream(dosya))
})
