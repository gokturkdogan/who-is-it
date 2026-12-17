import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const baseURL = `http://127.0.0.1:${port}`

// Yerel e2e veritabanı: DATABASE_URL_TEST sunucusunda ayrı kimsakli_e2e. Yoksa API testleri atlanır.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const testDb = process.env.DATABASE_URL_TEST
const e2eDb = testDb ? Object.assign(new URL(testDb), { pathname: '/kimsakli_e2e' }).toString() : ''
process.env.E2E_DB_VAR = e2eDb ? '1' : ''

// Üretim derlemesine karşı çalışır. Mobil Chromium, iki hedef ekran.
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    locale: 'tr-TR',
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'mobil-390x844',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
    },
    {
      name: 'mobil-360x740',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } }
    }
  ],
  webServer: {
    command: `${e2eDb ? 'node tools/db/e2e-hazirla.ts && ' : ''}pnpm run build && node .output/server/index.mjs`,
    url: `${baseURL}/api/health`,
    env: {
      PORT: String(port), HOST: '127.0.0.1', NITRO_PORT: String(port), NITRO_HOST: '127.0.0.1',
      // Yalnız bu yerel üretim sunucusunun bağlantısı; .env.local'deki uygulama adresi kullanılmaz.
      DATABASE_URL: e2eDb
    },
    reuseExistingServer: false,
    timeout: 240_000
  }
})
