// Bakım modu (KS_BAKIM=1): ilk yayında geri dönülecek eski sürüm yokken güvenli durdurma yolu.
// Sağlık ucu ve statik dosyalar açık kalır; sayfalar iki dilli 503, API 503 JSON. Oda verisine dokunulmaz.
const SAYFA = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bakım · Kim Saklı?</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:1.5rem;padding:1.5rem;
background:#103D40;color:#FFF5E1;font:18px/1.5 system-ui,sans-serif;text-align:center}h1{margin:0;font-size:1.6rem}p{margin:.25rem 0}</style></head>
<body><section lang="tr"><h1>Kısa bir bakım yapıyoruz</h1><p>Oyun birazdan geri dönecek. Açık odalar korunuyor.</p></section>
<section lang="ru"><h1>Идут короткие технические работы</h1><p>Игра скоро вернётся. Открытые комнаты сохраняются.</p></section></body></html>`

export default defineEventHandler((event) => {
  if (process.env.KS_BAKIM !== '1') return
  const yol = event.path.split('?')[0] ?? ''
  if (yol === '/api/health' || yol.startsWith('/_nuxt/') || yol.startsWith('/modeller/')) return
  setResponseStatus(event, 503)
  setResponseHeaders(event, { 'retry-after': 600, 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'" })
  if (yol.startsWith('/api/')) return { hata: 'bakim' }
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  return SAYFA
})
