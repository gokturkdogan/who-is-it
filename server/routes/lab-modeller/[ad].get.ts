import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Yalnız geliştirmede: Faz 01 deneme büstlerini Git dışı çıktı klasöründen sunar.
export default defineEventHandler((event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  const ad = getRouterParam(event, 'ad') ?? ''
  if (!/^[a-z0-9-]+\.(?:glb|json)$/.test(ad)) throw createError({ statusCode: 404 })
  const yol = join(process.cwd(), 'tools/characters/output/lab', ad)
  if (!existsSync(yol)) throw createError({ statusCode: 404, statusMessage: 'Önce pnpm models:lab' })
  setResponseHeaders(event, {
    'content-type': ad.endsWith('.glb') ? 'model/gltf-binary' : 'application/json',
    'content-length': statSync(yol).size,
    'cache-control': 'no-store'
  })
  return sendStream(event, createReadStream(yol))
})
