// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  // Hazır Claude Code düzeni ve plan örnekleri uygulama kodu değildir.
  ignores: ['tools/claude/**', 'oyun-plani/**', 'test-results/**', 'playwright-report/**']
})
