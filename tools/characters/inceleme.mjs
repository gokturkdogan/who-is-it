// 25 inceleme sayfasını gerçek three.js malzemeleriyle çeker: küçük (telefon boyu, tabla LOD, ipucusuz),
// büyük önden ve büyük çaprazdan (yakın LOD, ipuçlu). Çıktı Git dışı: tools/characters/output/inceleme/.
// Kullanım: pnpm characters:review [grup ...]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { kok } from './ortak.mjs'

const port = 3137
const taban = `http://127.0.0.1:${port}`
export const INCELEME = join(kok, 'tools/characters/output/inceleme')
mkdirSync(INCELEME, { recursive: true })
const gruplar = process.argv.slice(2).map(Number).filter(Boolean)
if (!gruplar.length) for (let g = 1; g <= 25; g++) gruplar.push(g)

const GORUNUMLER = [
  { ad: 'kucuk', viewport: { width: 390, height: 640 }, dsf: 2, sorgu: 'lod=tabla&aci=0&ipucu=0' },
  { ad: 'buyuk-on', viewport: { width: 1100, height: 1760 }, dsf: 1, sorgu: 'lod=yakin&aci=0&ipucu=1' },
  { ad: 'buyuk-capraz', viewport: { width: 1100, height: 1760 }, dsf: 1, sorgu: 'lod=yakin&aci=25&ipucu=1' }
]

const sunucu = spawn('pnpm', ['exec', 'nuxt', 'dev', '--port', String(port), '--host', '127.0.0.1'], { cwd: kok, stdio: 'ignore', detached: true })
const kapat = () => { try { process.kill(-sunucu.pid, 'SIGTERM') } catch { /* kapalı */ } }
process.on('exit', kapat)

try {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await (await fetch(`${taban}/api/health`)).text()).includes('durum')) break
    } catch { /* bekle */ }
    await new Promise(r => setTimeout(r, 500))
  }
  const tarayici = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
  for (const v of GORUNUMLER) {
    const baglam = await tarayici.newContext({ viewport: v.viewport, deviceScaleFactor: v.dsf })
    const sayfa = await baglam.newPage()
    for (const g of gruplar) {
      await sayfa.goto(`${taban}/lab/inceleme?grup=${g}&${v.sorgu}`)
      await sayfa.locator('.inceleme[data-hazir="true"]').waitFor({ timeout: 120_000 })
      await sayfa.locator('.inceleme__alan').screenshot({ path: join(INCELEME, `sayfa-${String(g).padStart(2, '0')}-${v.ad}.png`) })
    }
    await baglam.close()
    console.log(`${v.ad}: ${gruplar.length} sayfa`)
  }
  await tarayici.close()
}
finally {
  kapat()
}
