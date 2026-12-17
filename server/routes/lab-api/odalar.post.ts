import { labOdaKur } from '../../lab/depo'

// Yalnız geliştirme. Üretimde bu dosya derlemeye girmez.
export default defineEventHandler(() => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  return labOdaKur()
})
