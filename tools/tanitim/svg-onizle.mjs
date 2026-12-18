// SVG başlığı belirli anlarda çizer (kontrol için): node tools/tanitim/svg-onizle.mjs <svg> <çıktı-öneki>
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const [svg, onek] = process.argv.slice(2)
const t = await chromium.launch()
const s = await t.newPage({ viewport: { width: 1200, height: 340 } })
await s.setContent(`<body style="margin:0;background:#fff">${readFileSync(svg, 'utf8')}</body>`)
for (const an of [0.2, 2.2]) {
  await s.evaluate(a => { const e = document.querySelector('svg'); e.pauseAnimations(); e.setCurrentTime(a) }, an)
  await s.screenshot({ path: `${onek}-${an}.png` })
}
await t.close()
