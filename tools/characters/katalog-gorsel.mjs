// Üretilmiş katalog gruplarını /lab/portre üzerinden (gerçek three.js yükleme yolu) çeker ve ölçer.
// Kullanım: node tools/characters/katalog-gorsel.mjs [baslangic ...]   (ör. 1 21 41). Masaüstü ölçümüdür, telefon değil.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { kok } from './ortak.mjs'

const port = 3135
const taban = `http://127.0.0.1:${port}`
const kanit = join(kok, 'docs/ilerleme/kanit/08')
mkdirSync(kanit, { recursive: true })
const gruplar = process.argv.slice(2).map(Number).filter(Boolean)
if (!gruplar.length) gruplar.push(1)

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
  const sonuc = { not: 'Masaüstü headless Chromium, gerçek telefon değil.', gruplar: {} }
  for (const g of gruplar) {
    const baglam = await tarayici.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const sayfa = await baglam.newPage()
    await sayfa.goto(`${taban}/lab/portre?katalog=${g}`)
    await sayfa.locator('.lab__sahne[data-hazir="true"]').waitFor({ timeout: 120_000 })
    await sayfa.waitForTimeout(300)
    const olcum = await sayfa.evaluate(() => window.__portreLab.olc(90))
    await sayfa.locator('.lab__tuval').screenshot({ path: join(kanit, `grup-${String(g).padStart(3, '0')}.png`) })
    sonuc.gruplar[g] = olcum
    console.log(`grup ${g}: ilk indirme ${(olcum.modelBayt / 1024).toFixed(0)} KB / ${olcum.modelDosya} dosya · ${olcum.cizimCagrisi} çağrı · ${olcum.ucgen} üçgen · kare ${olcum.kareOrtMs} ms`)
    await baglam.close()
  }
  await tarayici.close()
  writeFileSync(join(kanit, `gorsel-olcum-${gruplar.join('-')}.json`), JSON.stringify(sonuc, null, 2))
}
finally {
  kapat()
}
