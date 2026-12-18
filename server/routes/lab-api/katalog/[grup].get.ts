import { KATALOG } from '../../../katalog/index'

// Yalnız geliştirme: inceleme sayfası için 20'li grup (kimlik, ad, görünür ipuçları). Üretimde derlemeye girmez.
export default defineEventHandler((event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  const grup = Number(getRouterParam(event, 'grup'))
  if (!Number.isInteger(grup) || grup < 1 || grup > 25) throw createError({ statusCode: 404 })
  return KATALOG.karakterler.slice((grup - 1) * 20, grup * 20).map(k => ({ id: k.id, ad: k.ad, ipuclari: k.ipuclari, durum: k.model.durum }))
})
