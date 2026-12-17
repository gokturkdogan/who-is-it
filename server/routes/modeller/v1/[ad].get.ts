import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Yalnız geliştirme: onaylı model yokken katalog kimliğini 6 deneme büstünden birine eşler.
export default defineEventHandler((event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  const eslesme = /^k(\d{4})-(tabla|yakin)\.glb$/.exec(getRouterParam(event, 'ad') ?? '')
  if (!eslesme) throw createError({ statusCode: 404 })
  const no = ((Number(eslesme[1]) - 1) % 6) + 1
  const yol = join(process.cwd(), 'tools/characters/output/lab', `lab-0${no}-${eslesme[2]}.glb`)
  if (!existsSync(yol)) throw createError({ statusCode: 404, statusMessage: 'Önce pnpm models:lab' })
  setResponseHeaders(event, { 'content-type': 'model/gltf-binary', 'content-length': statSync(yol).size, 'x-gecici-model': '1', 'cache-control': 'no-store' })
  return sendStream(event, createReadStream(yol))
})
