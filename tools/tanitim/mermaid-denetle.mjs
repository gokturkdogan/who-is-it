// Markdown içindeki Mermaid şemalarını Mermaid'in kendi ayrıştırıcısıyla denetler: node tools/tanitim/mermaid-denetle.mjs OVERVIEW.md
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const md = readFileSync(process.argv[2], 'utf8')
const bloklar = [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)].map(m => m[1])
const t = await chromium.launch()
const s = await t.newPage()
await s.setContent('<html><body></body></html>')
await s.addScriptTag({ url: 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js' })
const sonuc = await s.evaluate(async (b) => {
  window.mermaid.initialize({ startOnLoad: false })
  const r = []
  for (const [i, k] of b.entries()) {
    try { await window.mermaid.parse(k); const { svg } = await window.mermaid.render('m' + i, k); r.push(`#${i + 1} tamam (${svg.length} bayt)`) }
    catch (e) { r.push(`#${i + 1} HATA: ${String(e.message ?? e).split('\n').slice(0, 3).join(' ')}`) }
  }
  return r
}, bloklar)
console.log(sonuc.join('\n'))
await t.close()
