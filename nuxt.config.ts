import { existsSync } from 'node:fs'

// Yayınlanabilir modeller (pnpm models:publish): yalnız onaylı GLB'ler ve içerik özetli dokular.
// Değişmez önbellek: dokular özetli adla, modeller ?v=<özet> ile istenir.
const YAYIN_MODELLER = '.yayin/modeller'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  modules: ['@nuxt/eslint'],
  css: ['@fontsource-variable/nunito/index.css', '~/assets/css/main.css'],
  typescript: { strict: true, typeCheck: false },
  app: {
    head: {
      htmlAttrs: { lang: 'tr', dir: 'ltr' },
      charset: 'utf-8',
      // Yakınlaştırma açık kalır: maximum-scale ve user-scalable kullanılmaz.
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      title: 'Kim Saklı?',
      meta: [
        { name: 'description', content: 'Bir arkadaşınla yüz yüze oynanan Türkçe tahmin oyunu.' },
        { name: 'theme-color', content: '#103D40' },
        { name: 'color-scheme', content: 'light' }
      ]
    }
  },
  eslint: { config: { stylistic: false } },
  // Lab ekranları yalnız geliştirmede var. Üretim derlemesine rota olarak girmez.
  $production: {
    // Geliştirme adaptörü, deneme modelleri ve bellek içi oyun deposu üretim derlemesine girmez.
    nitro: {
      ignore: ['routes/lab-api/**', 'routes/lab-modeller/**', 'routes/modeller/**', 'lab/**'],
      // Modeller public/modeller altında (Git ile dağıtım) varsa onlar, yoksa .yayin kopyası sunulur.
      publicAssets: existsSync(YAYIN_MODELLER) && !existsSync('public/modeller') ? [{ dir: `../${YAYIN_MODELLER}`, baseURL: '/modeller', maxAge: 31_536_000 }] : []
    },
    // Vercel CDN dahil her ortamda: dokular özetli adla, modeller ?v=<özet> ile istenir.
    routeRules: { '/modeller/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } } },
    hooks: {
      'pages:extend'(sayfalar) {
        const lab = sayfalar.filter(s => s.path.startsWith('/lab'))
        for (const s of lab) sayfalar.splice(sayfalar.indexOf(s), 1)
      }
    }
  }
})
