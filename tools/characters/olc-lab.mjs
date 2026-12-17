// /lab/portre için masaüstü Chromium ölçümü ve kanıt görüntüleri. Gerçek cihaz ölçümü DEĞİLDİR.
// Kullanım: pnpm models:measure  (önce pnpm models:lab)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { kok } from './ortak.mjs'

const port = 3130
const taban = `http://127.0.0.1:${port}`
const kanit = join(kok, 'docs/ilerleme/kanit/01')
mkdirSync(kanit, { recursive: true })

const sunucu = spawn('pnpm', ['exec', 'nuxt', 'dev', '--port', String(port), '--host', '127.0.0.1'], { cwd: kok, stdio: 'ignore', detached: true })
const kapat = () => { try { process.kill(-sunucu.pid, 'SIGTERM') } catch { /* kapalı */ } }
process.on('exit', kapat)

async function hazirBekle() {
  for (let i = 0; i < 120; i++) {
    try {
      const y = await fetch(`${taban}/api/health`)
      if ((await y.text()).includes('durum')) return
    } catch { /* henüz değil */ }
    await new Promise(r => setTimeout(r, 500))
  }
  throw new Error('Dev sunucusu açılmadı')
}

async function sayfaAc(tarayici, yol, ekran) {
  const baglam = await tarayici.newContext({ viewport: ekran, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR' })
  const sayfa = await baglam.newPage()
  await sayfa.goto(`${taban}${yol}`)
  await sayfa.locator('.lab__sahne[data-hazir="true"]').waitFor({ timeout: 60_000 })
  return { baglam, sayfa }
}

try {
  await hazirBekle()
  // Dev derlemesini ısıt; ölçülen bağlam temiz önbellekle başlar.
  const isit = await chromium.launch()
  await (await sayfaAc(isit, '/lab/portre?kip=yuva', { width: 390, height: 844 })).baglam.close()
  await isit.close()

  const tarayici = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
  const sonuc = { not: 'Masaüstü headless Chromium. Gerçek telefon ölçümü değildir.', tarih: new Date().toISOString(), olcumler: {} }

  for (const ekran of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
    const ad = `${ekran.width}x${ekran.height}`
    const { baglam, sayfa } = await sayfaAc(tarayici, '/lab/portre?kip=yuva', ekran)
    await sayfa.waitForTimeout(300)
    sonuc.olcumler[`yuva-${ad}`] = await sayfa.evaluate(() => window.__portreLab.olc(120))
    await sayfa.screenshot({ path: join(kanit, `yuva-${ad}.png`) })
    await baglam.close()
  }

  const { baglam, sayfa } = await sayfaAc(tarayici, '/lab/portre', { width: 390, height: 844 })
  for (const id of ['lab-01', 'lab-02', 'lab-03', 'lab-04', 'lab-05', 'lab-06']) {
    await sayfa.evaluate(i => window.__portreLab.goster('tek', i), id)
    await sayfa.locator('.lab__sahne[data-hazir="true"]').waitFor()
    for (const aci of [0, 30]) {
      await sayfa.evaluate(a => window.__portreLab.dondur(a), aci)
      await sayfa.waitForTimeout(150)
      await sayfa.locator('.lab__tuval').screenshot({ path: join(kanit, `${id}-${aci === 0 ? 'on' : 'capraz'}.png`) })
    }
  }
  sonuc.olcumler['tek-390x844'] = await sayfa.evaluate(() => window.__portreLab.olc(120))
  await baglam.close()
  await tarayici.close()

  writeFileSync(join(kanit, 'olcum.json'), JSON.stringify(sonuc, null, 2))
  for (const [ad, o] of Object.entries(sonuc.olcumler)) {
    console.log(`${ad} · kare ${o.kareOrtMs}/${o.kareP95Ms} ms · çizim ${o.cizimOrtMs} ms · ${o.cizimCagrisi} çağrı · ${o.ucgen} üçgen · model ${(o.modelBayt / 1024).toFixed(0)} KB/${o.modelDosya} · ${o.renderer}`)
  }
}
finally {
  kapat()
}
