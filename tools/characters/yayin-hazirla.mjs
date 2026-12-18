// Yayınlanabilir model klasörünü hazırlar: pnpm models:publish [-- --hedef public] [--denetle]
// Yalnız onaylı karakterlerin tabla/yakın GLB'leri ve manifestte adı geçen içerik özetli dokular kopyalanır.
// Her dosyanın SHA-256 özeti genel manifestle karşılaştırılır. Üretim durumu, yüz tanımlayıcıları,
// doğrulama raporu ve ham kaynaklar kopyalanmaz. Çıktı: .yayin/modeller/v1 (Git dışı).
// --denetle: kopyalamadan yalnız var olan yayın klasörünü manifestle karşılaştırır.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { KATALOG } from '../../server/katalog/index.ts'
import { kok } from './ortak.mjs'
import { CIKTI } from './katalog-hatti.mjs'

// --hedef public: Git ile dağıtım için public/modeller/v1 (Vercel Git build'i modelleri yeniden üretmez, depodan alır).
const hedefPublic = process.argv.includes('--hedef') && process.argv[process.argv.indexOf('--hedef') + 1] === 'public'
const YAYIN = join(kok, hedefPublic ? 'public/modeller/v1' : '.yayin/modeller/v1')
const denetle = process.argv.includes('--denetle')
const manifest = JSON.parse(readFileSync(join(kok, 'server/katalog/model-manifest.v1.json'), 'utf8'))
const ozet = f => createHash('sha256').update(readFileSync(f)).digest('hex')
const hatalar = []

const onayli = new Set(KATALOG.karakterler.filter(k => k.model.durum === 'onayli').map(k => k.id))
const kayitlar = manifest.karakterler.filter(c => onayli.has(c.id))
for (const id of onayli) if (!kayitlar.some(c => c.id === id)) hatalar.push(`${id}: manifestte yok`)

const dosyalar = new Map() // yayın yolu → beklenen sha (doku için dosya adı özeti)
for (const c of kayitlar) {
  for (const lod of ['tabla', 'yakin']) {
    const l = c.lod[lod]
    dosyalar.set(l.yol.replace('/modeller/v1/', ''), l.sha256)
    for (const d of l.dokular) dosyalar.set(d.replace('/modeller/v1/', ''), null)
  }
}

if (!denetle) {
  rmSync(YAYIN, { recursive: true, force: true })
  mkdirSync(join(YAYIN, 'dokular'), { recursive: true })
}
let bayt = 0
for (const [ad, sha] of dosyalar) {
  const kaynak = join(CIKTI, ad)
  const hedef = join(YAYIN, ad)
  if (!denetle) {
    if (!existsSync(kaynak)) { hatalar.push(`${ad}: üretim çıktısında yok`); continue }
    copyFileSync(kaynak, hedef)
  }
  if (!existsSync(hedef)) { hatalar.push(`${ad}: yayında yok`); continue }
  const gercek = ozet(hedef)
  if (sha && gercek !== sha) hatalar.push(`${ad}: özet manifestle uyuşmuyor`)
  // Dokular içerik özetli adla: ad, dosya özetinin ilk 24 hanesi olmalı.
  if (!sha && !gercek.startsWith(ad.split('/').pop().split('.')[0])) hatalar.push(`${ad}: doku adı içerikle uyuşmuyor`)
  bayt += statSync(hedef).size
}
// Yayın klasöründe beklenmeyen dosya olmamalı.
const fazla = [...readdirSync(YAYIN).filter(f => f !== 'dokular'), ...readdirSync(join(YAYIN, 'dokular')).map(f => `dokular/${f}`)].filter(f => !dosyalar.has(f))
for (const f of fazla) hatalar.push(`${f}: beklenmeyen dosya`)

console.log(`Yayın modelleri (${hedefPublic ? 'public/modeller/v1' : '.yayin/modeller/v1'}): ${onayli.size} onaylı karakter · ${dosyalar.size} dosya · ${(bayt / 2 ** 20).toFixed(1)} MB · hata ${hatalar.length}`)
for (const h of hatalar.slice(0, 20)) console.error('  ' + h)
if (hatalar.length) process.exit(1)
