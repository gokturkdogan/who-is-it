import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.LAB_PORT ?? 3140)
const baseURL = `http://127.0.0.1:${port}`

// Yalnız geliştirme ekranları (/lab/*) için. Dev sunucusu ve bellek içi hakem kullanır.
// Masaüstü Chromium simülasyonudur; gerçek telefon ölçümü değildir.
export default defineConfig({
  testDir: 'tests/lab',
  outputDir: 'test-results/lab',
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  reporter: [['list']],
  use: {
    baseURL,
    locale: 'tr-TR',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] }
  },
  projects: [
    { name: 'dikey-360x740', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
    { name: 'dikey-390x844', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'dikey-430x932', use: { ...devices['Pixel 7'], viewport: { width: 430, height: 932 } } },
    { name: 'yatay-844x390', use: { ...devices['Pixel 7 landscape'], viewport: { width: 844, height: 390 } } }
  ],
  webServer: {
    command: `pnpm exec nuxt dev --port ${port} --host 127.0.0.1`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000
  }
})
