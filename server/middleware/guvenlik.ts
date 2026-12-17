import { yazmaDenetle } from '../guvenlik/istek'

// Tüm yanıtlar: yönlendiren bilgisi yok, tür koklama yok, çerçeveleme yalnız aynı köken.
// /api: oda veya oturum içeren her yanıt özel ve önbelleksiz; yazmalar Origin/CSRF/JSON/boyut denetiminden geçer.
export default defineEventHandler((event) => {
  setResponseHeaders(event, {
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'SAMEORIGIN',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()'
  })
  const yol = event.path.split('?')[0] ?? ''
  if (!yol.startsWith('/api/')) return
  setResponseHeaders(event, { 'cache-control': 'private, no-store', 'vary': 'Cookie' })
  const yontem = event.method.toUpperCase()
  if (yontem !== 'GET' && yontem !== 'HEAD') yazmaDenetle(event)
})
