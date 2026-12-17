import { defineConfig } from 'vitest/config'

// Hızlı birim testleri. Tarayıcı testleri Playwright ile ayrı çalışır.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/dagitim/**/*.test.ts', 'tests/db/**/*.test.ts'],
    environment: 'node'
  }
})
