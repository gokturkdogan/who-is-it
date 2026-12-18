import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const baseURL = `http://127.0.0.1:${port}`
const webkitURL = `http://127.0.0.1:${port + 1}`

// Yerel e2e veritabanı: DATABASE_URL_TEST sunucusunda ayrı kimsakli_e2e. Yoksa API testleri atlanır.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const testDb = process.env.DATABASE_URL_TEST
const e2eDb = testDb ? Object.assign(new URL(testDb), { pathname: '/kimsakli_e2e' }).toString() : ''
process.env.E2E_DB_VAR = e2eDb ? '1' : ''

// Üretim derlemesine karşı çalışır.
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  // 8 proje × WebGL'li iki oyunculu testler: makineyi doyurmamak için sınırlı işçi (bekleme süreleri değişmedi).
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    locale: 'tr-TR',
    trace: 'retain-on-failure'
  },
  // Chromium ve WebKit, dört ekran. Projeler ayrı tarayıcı bağlamı (ayrı çerez deposu) kullanır.
  // Her proje ayrı istemci IP'si (TEST-NET-2, x-forwarded-for): IP başına istek sınırı projeler arasında paylaşılmaz;
  // bir projedeki iki oyuncu aynı IP'yi paylaşır (aynı Wi-Fi). Sınırların kendisi değişmez.
  projects: [
    { name: 'mobil-390x844', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.1' } } },
    { name: 'mobil-360x740', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.2' } } },
    { name: 'mobil-430x932', use: { ...devices['Pixel 7'], viewport: { width: 430, height: 932 }, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.3' } } },
    { name: 'yatay-844x390', use: { ...devices['Pixel 7 landscape'], viewport: { width: 844, height: 390 }, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.4' } } },
    { name: 'webkit-390x844', use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, baseURL: webkitURL, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.5' } } },
    { name: 'webkit-360x740', use: { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, baseURL: webkitURL, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.6' } } },
    { name: 'webkit-430x932', use: { ...devices['iPhone 13'], viewport: { width: 430, height: 932 }, baseURL: webkitURL, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.7' } } },
    { name: 'webkit-yatay-844x390', use: { ...devices['iPhone 13 landscape'], viewport: { width: 844, height: 390 }, baseURL: webkitURL, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.8' } } }
  ],
  webServer: [
    {
      command: `${e2eDb ? 'node tools/db/e2e-hazirla.ts && ' : ''}pnpm run build && node .output/server/index.mjs`,
      url: `${baseURL}/api/health`,
      env: {
        PORT: String(port), HOST: '127.0.0.1', NITRO_PORT: String(port), NITRO_HOST: '127.0.0.1',
        // Yalnız bu yerel üretim sunucusunun bağlantısı; .env.local'deki uygulama adresi kullanılmaz.
        DATABASE_URL: e2eDb
      },
      reuseExistingServer: false,
      timeout: 240_000
    },
    {
      // Aynı derleme, WebKit için: WebKit http üzerinde Secure çerez saklamaz. Yalnız bu yerel sunucuda
      // KS_CEREZ_GUVENLI=0 (çerez adı ks, Secure yok). __Host-/Secure akışı Chromium'da ve Faz 12'de gerçek TLS ile denenir.
      command: `node tools/e2e/bekle.mjs ${baseURL}/api/health && node .output/server/index.mjs`,
      url: `${webkitURL}/api/health`,
      env: {
        PORT: String(port + 1), HOST: '127.0.0.1', NITRO_PORT: String(port + 1), NITRO_HOST: '127.0.0.1',
        DATABASE_URL: e2eDb, KS_CEREZ_GUVENLI: '0'
      },
      reuseExistingServer: false,
      timeout: 240_000
    }
  ]
})
