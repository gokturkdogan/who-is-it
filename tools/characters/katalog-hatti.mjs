// Katalog üretim hattının ortak parçaları: yollar, girdi özeti, durum kaydı, doku ayırma ve GLB doğrulama.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, quantize, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { kok } from './ortak.mjs'

export const SURUM = 'v1'
export const HAT_SURUMU = 'hat-3'
export const CIKTI = join(kok, 'tools/characters/output/katalog', SURUM)
export const DURUM_YOLU = join(CIKTI, 'durum.json')
export const OZEL_KAYIT = join(kok, 'tools/characters/output/katalog/uretim.v1.json')
export const STANDART = JSON.parse(readFileSync(join(kok, 'tools/characters/lab/karakterler.json'), 'utf8')).standart

export const sha = b => createHash('sha256').update(b).digest('hex')
const kodOzeti = sha(['bust.py', 'sakal.py', 'katalog_bust.py'].map(d => readFileSync(join(kok, 'tools/characters/blender', d))).join('\n'))

/** Girdi özeti: tarif + standart + hat sürümü + üretici kodu. Değişmezse karakter yeniden üretilmez. */
export const girdiOzeti = tarif => sha(JSON.stringify({ tarif, STANDART, HAT_SURUMU, kodOzeti }))

export function atomikYaz(yol, veri) {
  mkdirSync(dirname(yol), { recursive: true })
  const gecici = `${yol}.${process.pid}.tmp`
  writeFileSync(gecici, veri)
  renameSync(gecici, yol)
}

export function durumOku() {
  return existsSync(DURUM_YOLU) ? JSON.parse(readFileSync(DURUM_YOLU, 'utf8')) : { surum: SURUM, karakterler: {} }
}
export const durumYaz = d => atomikYaz(DURUM_YOLU, JSON.stringify(d))

export function tarifler() {
  if (!existsSync(OZEL_KAYIT)) throw new Error('Özel üretim kaydı yok. Önce: pnpm catalog:build')
  return JSON.parse(readFileSync(OZEL_KAYIT, 'utf8')).karakterler
}

await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO().setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error }).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const UZANTI = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }

/** GLB'yi geri okuyup doğrular: mesh, üçgen, doku ve beklenen malzemeler. */
export async function glbDogrula(yol, beklenen = []) {
  const doc = await io.read(yol)
  const kokNode = doc.getRoot()
  let ucgen = 0
  for (const m of kokNode.listMeshes()) {
    for (const p of m.listPrimitives()) {
      const sayi = p.getIndices()?.getCount() ?? p.getAttribute('POSITION')?.getCount() ?? 0
      ucgen += Math.floor(sayi / 3)
    }
  }
  const hatalar = []
  if (!kokNode.listMeshes().length || ucgen === 0) hatalar.push('geometri yok')
  for (const t of kokNode.listTextures()) if (!t.getImage()?.byteLength) hatalar.push('boş doku ' + (t.getURI() || t.getName()))
  const malzemeler = new Set(kokNode.listMaterials().map(m => parcaAdi(m.getName())))
  for (const b of beklenen) if (!malzemeler.has(b)) hatalar.push('eksik parça ' + b)
  return { hatalar, ucgen, malzemeler: [...malzemeler].sort(), dokular: kokNode.listTextures().map(t => t.getURI()).filter(Boolean) }
}

export function parcaAdi(ad) {
  const p = String(ad).split('.')
  return p[0] === 'Human' && p.length > 1 ? p[1] : p[0]
}

/**
 * Gömülü dokuları içerik özetiyle dokular/ altına ayırır (aynı doku bir kez), GLB'yi dış URI'li yazar.
 * Hedef dosya önce geçici adla yazılır, doğrulanır, sonra yerine taşınır: bozuk çıktı geçerli dosyanın üzerine geçmez.
 */
export async function glbHazirla(kaynak, hedef, beklenen) {
  const doc = await io.read(kaynak)
  // Geometri: köşe birleştirme, nicemleme ve meshopt sıkıştırması (istemcide three MeshoptDecoder).
  await doc.transform(dedup(), weld(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }), prune())
  const dokuKlasoru = join(dirname(hedef), 'dokular')
  for (const t of doc.getRoot().listTextures()) {
    const img = t.getImage()
    const ad = `${sha(img).slice(0, 24)}.${UZANTI[t.getMimeType()] ?? 'bin'}`
    const dosya = join(dokuKlasoru, ad)
    if (!existsSync(dosya)) atomikYaz(dosya, img)
    t.setURI(`dokular/${ad}`)
  }
  const { json, resources } = await io.writeJSON(doc, { format: 'GLTF', basename: 'g' })
  const tampon = json.buffers?.[0]
  const bin = tampon ? resources[tampon.uri] : new Uint8Array()
  if (tampon) delete tampon.uri
  const glb = glbPaketle(json, bin)
  const gecici = `${hedef}.${process.pid}.tmp.glb`
  mkdirSync(dirname(hedef), { recursive: true })
  writeFileSync(gecici, glb)
  const d = await glbDogrula(gecici, beklenen)
  if (d.hatalar.length) {
    renameSync(gecici, `${hedef}.reddedildi`)
    return { ok: false, ...d }
  }
  renameSync(gecici, hedef)
  return { ok: true, ...d, bayt: glb.byteLength, sha256: sha(glb) }
}

function glbPaketle(json, bin) {
  const metin = Buffer.from(JSON.stringify(json))
  const jsonPad = (4 - (metin.length % 4)) % 4
  const binPad = (4 - (bin.byteLength % 4)) % 4
  const jsonParca = Buffer.concat([metin, Buffer.alloc(jsonPad, 0x20)])
  const binParca = Buffer.concat([Buffer.from(bin), Buffer.alloc(binPad, 0)])
  const toplam = 12 + 8 + jsonParca.length + (bin.byteLength ? 8 + binParca.length : 0)
  const bas = Buffer.alloc(12)
  bas.writeUInt32LE(0x46546c67, 0)
  bas.writeUInt32LE(2, 4)
  bas.writeUInt32LE(toplam, 8)
  const parca = (tur, veri) => {
    const h = Buffer.alloc(8)
    h.writeUInt32LE(veri.length, 0)
    h.writeUInt32LE(tur, 4)
    return Buffer.concat([h, veri])
  }
  return Buffer.concat([bas, parca(0x4e4f534a, jsonParca), ...(bin.byteLength ? [parca(0x004e4942, binParca)] : [])])
}

/** Tariften beklenen zorunlu parçalar (malzeme adları). */
export function beklenenParcalar(t) {
  const p = ['body', 'high-poly', t.kas.replace('.mhclo', ''), t.kirpik.replace('.mhclo', '')]
  if (t.sac) p.push(t.sac.replace('.mhclo', ''))
  for (const g of t.giysi) p.push(g.replace('.mhclo', ''))
  const oz = t.ozgun ?? {}
  if (oz.gozluk) p.push('gozluk')
  if (oz.kupe) p.push('kupe')
  if (oz.balikci) p.push('balikci')
  if (oz.kivircik) p.push('kivircik')
  if (oz.sakal) p.push('sakal')
  if ((t.sac_islem ?? []).includes('topuz') && !t.giysi.some(g => g.startsWith('fedora'))) p.push('topuz')
  return p
}
