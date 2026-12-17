// MPFB eklentisini ve CC0 sistem varlık paketini hazırlar. Paket yoksa resmî aynalardan indirir.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { blenderYolu, mpfbKullaniciVerisi, mpfbSurumu, varlikPaketi } from './ortak.mjs'

const beklenenOzet = 'b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107'

function calistir(komut, argumanlar) {
  const sonuc = spawnSync(komut, argumanlar, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' })
  if (sonuc.status !== 0) throw new Error(`${komut} başarısız: ${(sonuc.stderr || sonuc.stdout).slice(-600)}`)
  return sonuc.stdout
}

const blender = blenderYolu()
const eklenti = join(mpfbKullaniciVerisi(), '../../../../blender_org/mpfb/blender_manifest.toml')
if (!existsSync(eklenti)) {
  console.log('MPFB kuruluyor…')
  calistir(blender, ['--online-mode', '-c', 'extension', 'sync'])
  calistir(blender, ['--online-mode', '-c', 'extension', 'install', '--enable', 'mpfb'])
}

if (!existsSync(varlikPaketi.dosya)) {
  mkdirSync(dirname(varlikPaketi.dosya), { recursive: true })
  for (const adres of varlikPaketi.adresler) {
    console.log('İndiriliyor: ' + adres)
    const sonuc = spawnSync('curl', ['-fsSL', '-C', '-', '--retry', '3', '--speed-limit', '20000', '--speed-time', '30', '-o', varlikPaketi.dosya, adres], { stdio: 'inherit' })
    if (sonuc.status === 0) break
  }
}

const ozet = createHash('sha256').update(readFileSync(varlikPaketi.dosya)).digest('hex')
if (ozet !== beklenenOzet) throw new Error(`Varlık paketi özeti farklı: ${ozet}`)

const hedef = mpfbKullaniciVerisi()
mkdirSync(hedef, { recursive: true })
calistir('unzip', ['-o', '-q', varlikPaketi.dosya, '-d', hedef])
if (!existsSync(join(hedef, 'hair/bob01/bob01.mhclo'))) throw new Error('Varlıklar açılamadı: ' + hedef)

console.log(`Hazır · MPFB ${mpfbSurumu} hedefi · ${varlikPaketi.ad} (${varlikPaketi.lisans}) · ${hedef}`)
