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
  eslint: { config: { stylistic: false } }
})
