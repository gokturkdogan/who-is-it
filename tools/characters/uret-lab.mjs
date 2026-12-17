// Faz 01 deneme büstlerini tek komutla üretir: pnpm models:lab
// Çıktı: tools/characters/output/lab (Git dışı). Yalnız geliştirmede /lab-modeller altında sunulur.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blenderYolu, kok, mpfbKullaniciVerisi } from './ortak.mjs'

const spec = join(kok, 'tools/characters/lab/karakterler.json')
const cikti = join(kok, 'tools/characters/output/lab')
const betik = join(kok, 'tools/characters/blender/lab_bust.py')

if (!existsSync(join(mpfbKullaniciVerisi(), 'hair/bob01/bob01.mhclo'))) {
  console.error('MPFB varlıkları eksik. Önce: pnpm models:setup')
  process.exit(2)
}

rmSync(cikti, { recursive: true, force: true })
const basla = Date.now()
const sonuc = spawnSync(blenderYolu(), ['-b', '--python-exit-code', '1', '--python', betik, '--', spec, cikti], {
  cwd: kok, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024
})
const satirlar = (sonuc.stdout + sonuc.stderr).split('\n')
const hata = satirlar.find(s => /Traceback|Error:/.test(s))
if (sonuc.status !== 0 || hata || !satirlar.some(s => s.startsWith('TAMAM'))) {
  console.error('Blender başarısız: ' + (hata ?? 'çıkış ' + sonuc.status))
  console.error(satirlar.filter(s => /Error|Traceback|File "/.test(s)).slice(-12).join('\n'))
  process.exit(1)
}

const rapor = JSON.parse(readFileSync(join(cikti, 'blender-rapor.json'), 'utf8'))
const dosyalar = Object.fromEntries(readdirSync(cikti).filter(d => d.endsWith('.glb')).map((d) => {
  const veri = readFileSync(join(cikti, d))
  return [d, { bayt: statSync(join(cikti, d)).size, sha256: createHash('sha256').update(veri).digest('hex') }]
}))
const manifesto = {
  uretim: new Date().toISOString(),
  sure_sn: Math.round((Date.now() - basla) / 1000),
  blender: rapor.blender,
  karakterler: rapor.karakterler.map(k => ({
    id: k.id,
    lod: Object.fromEntries(Object.entries(k.lod).map(([ad, l]) => [ad, { ...l, ...dosyalar[l.dosya] }]))
  }))
}
writeFileSync(join(cikti, 'manifest.json'), JSON.stringify(manifesto, null, 2))

const toplam = lod => manifesto.karakterler.reduce((t, k) => t + k.lod[lod].bayt, 0)
for (const k of manifesto.karakterler) {
  const { tabla, yakin } = k.lod
  console.log(`${k.id} · tabla ${tabla.ucgen} üçgen ${(tabla.bayt / 1024).toFixed(0)} KB · yakın ${yakin.ucgen} üçgen ${(yakin.bayt / 1024).toFixed(0)} KB`)
}
console.log(`Toplam tabla ${(toplam('tabla') / 1024).toFixed(0)} KB · yakın ${(toplam('yakin') / 1024).toFixed(0)} KB · ${manifesto.sure_sn} sn`)
