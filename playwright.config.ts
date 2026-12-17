import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3100)
const baseURL = `http://127.0.0.1:${port}`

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
    command: 'pnpm run build && node .output/server/index.mjs',
    url: `${baseURL}/api/health`,
    env: { PORT: String(port), HOST: '127.0.0.1', NITRO_PORT: String(port), NITRO_HOST: '127.0.0.1' },
    reuseExistingServer: false,
    timeout: 240_000
  }
})
