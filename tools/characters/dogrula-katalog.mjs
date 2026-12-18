// 500 kimliğin gerçek 3B geometri ve malzemeye çözüldüğünü doğrular, sürümlü manifesti yazar: pnpm characters:verify
// Genel manifest (server/katalog/model-manifest.v1.json) kaynak yolu ve özel parametre içermez; ayrıntılar yerel raporda kalır.
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { KATALOG } from '../../server/katalog/index.ts'
import { kok } from './ortak.mjs'
import { CIKTI, SURUM, atomikYaz, beklenenParcalar, durumOku, girdiOzeti, glbDogrula, sha, tarifler } from './katalog-hatti.mjs'

const ESIK_MM = 2.0 // iki yüz arasında en az bir noktanın yer değiştirmesi (mm)
const durum = durumOku()
const tarifHaritasi = new Map(tarifler().map(t => [t.id, t]))
const hatalar = []
const kayitlar = []
const dokuBayt = new Map()

/** Malzeme parçasının lisans kaydı: CC0 varlık veya proje üretimi. Eşleşmeyen parça "kaynağı belirsiz" sayılır. */
function hakBul(parca, t) {
  const haklar = t.haklar
  const ozgun = { gozluk: 'gozluk:', kupe: 'kupe:', balikci: 'yaka:balikci', kivircik: 'sac:kivircik', topuz: 'sac:topuz' }
  if (parca === 'body') return haklar.find(h => h.parca === 'taban-mesh-ve-hedefler')
  if (parca === 'kesit') return { parca: 'kesit-kapagi', lisans: 'proje' }
  if (parca === 'sakal') return haklar.find(h => h.parca === 'sakal' || h.parca === 'biyik')
  if (ozgun[parca]) return haklar.find(h => h.parca.startsWith(ozgun[parca]))
  return haklar.find(h => h.parca === `${parca}.mhclo`)
}

const webpMi = yol => {
  const b = readFileSync(yol).subarray(0, 12)
  return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
}

for (const k of KATALOG.karakterler) {
  const t = tarifHaritasi.get(k.id)
  const d = durum.karakterler[k.id]
  const hata = m => hatalar.push(`${k.id}: ${m}`)
  if (!t) { hata('özel tarif yok'); continue }
  if (!d?.ok) { hata('üretilmedi' + (d?.sonHata ? ` (${d.sonHata.slice(0, 80)})` : '')); continue }
  if (d.girdi !== girdiOzeti(t.blender)) hata('girdi özeti eski (yeniden üretilmeli)')
  const beklenen = beklenenParcalar(t.blender)
  const lod = {}
  for (const l of ['tabla', 'yakin']) {
    const yol = join(CIKTI, `${k.id}-${l}.glb`)
    if (!existsSync(yol)) { hata(`${l} dosyası yok`); continue }
    const veri = readFileSync(yol)
    if (sha(veri) !== d.dosyalar[l].sha256) hata(`${l} özet uyuşmuyor`)
    let v
    try {
      v = await glbDogrula(yol, beklenen)
    }
    catch (e) {
      hata(`${l}: okunamadı (${e.code ?? e.message?.slice(0, 80)})`)
      continue
    }
    for (const h of v.hatalar) hata(`${l}: ${h}`)
    for (const doku of v.dokular) {
      const dyol = join(CIKTI, doku)
      if (!existsSync(dyol) || !webpMi(dyol)) hata(`${l}: doku geçersiz ${doku}`)
      else dokuBayt.set(doku, readFileSync(dyol).byteLength)
    }
    for (const p of v.malzemeler) if (!hakBul(p, t)) hata(`${l}: kaynağı belirsiz parça ${p}`)
    lod[l] = { yol: `/modeller/${SURUM}/${k.id}-${l}.glb`, bayt: veri.byteLength, sha256: d.dosyalar[l].sha256, ucgen: v.ucgen, dokular: v.dokular.map(x => `/modeller/${SURUM}/${x}`), malzemeler: v.malzemeler }
  }
  if (lod.tabla && lod.yakin) {
    // İki detay seviyesi aynı kişi: aynı parçalar, aynı ölçü, tabla daha hafif.
    if (lod.tabla.malzemeler.join() !== lod.yakin.malzemeler.join()) hata('LOD parçaları farklı')
    const [ot, oy] = [d.blender.tabla.olcu_m, d.blender.yakin.olcu_m]
    if (ot.some((x, i) => Math.abs(x - oy[i]) / oy[i] > 0.03)) hata(`LOD ölçüleri farklı ${ot} / ${oy}`)
    if (lod.tabla.ucgen >= lod.yakin.ucgen) hata('tabla LOD daha hafif değil')
  }
  kayitlar.push({
    id: k.id, surum: SURUM, durum: 'uretildi', etiketler: k.ipuclari, lod,
    olcuM: d.blender?.yakin?.olcu_m, parcalar: beklenen,
    lisanslar: [...new Map((lod.yakin?.malzemeler ?? []).map(p => [p, hakBul(p, t)?.lisans ?? 'BELİRSİZ'])).entries()].map(([parca, lisans]) => ({ parca, lisans })),
    geometri: { yuzOzeti: d.yuzOzeti ? d.yuzOzeti.slice(0, 16) : null }
  })
}

// Yüz geometrisi tekilliği: aynı yüzün renk/saç/aksesuar varyantı olmasın.
// Ölçüt: iki yüz arasında en az bir yüz noktası ESIK_MM'den fazla yer değiştirmiş olmalı.
const yuzler = KATALOG.karakterler.map((k) => {
  const yol = join(CIKTI, '.yuz', `${k.id}.f32`)
  if (!existsSync(yol)) return { id: k.id, v: null }
  const b = readFileSync(yol)
  if (sha(b) !== durum.karakterler[k.id]?.yuzOzeti) hatalar.push(`${k.id}: yüz tanımı özeti uyuşmuyor`)
  return { id: k.id, v: new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4) }
}).filter(y => y.v)
let enYakin = { mm: Infinity, a: '', b: '' }
for (let i = 0; i < yuzler.length; i++) {
  for (let j = i + 1; j < yuzler.length; j++) {
    const a = yuzler[i].v
    const b = yuzler[j].v
    if (a.length !== b.length) { hatalar.push(`${yuzler[i].id}/${yuzler[j].id}: yüz tanımı uzunluğu farklı`); continue }
    let m = 0
    for (let x = 0; x < a.length; x += 3) {
      const d = (a[x] - b[x]) ** 2 + (a[x + 1] - b[x + 1]) ** 2 + (a[x + 2] - b[x + 2]) ** 2
      if (d > m) m = d
    }
    m = Math.sqrt(m)
    if (m < enYakin.mm) enYakin = { mm: m, a: yuzler[i].id, b: yuzler[j].id }
    if (m < ESIK_MM) hatalar.push(`${yuzler[i].id}/${yuzler[j].id}: yüz geometrisi neredeyse aynı (${m.toFixed(2)} mm)`)
  }
}

const toplam = { tabla: 0, yakin: 0 }
for (const k of kayitlar) for (const l of ['tabla', 'yakin']) toplam[l] += k.lod[l]?.bayt ?? 0
const manifest = {
  surum: SURUM, uretim: new Date().toISOString(), kimlik: kayitlar.length,
  bayt: { tabla: toplam.tabla, yakin: toplam.yakin, dokular: [...dokuBayt.values()].reduce((a, b) => a + b, 0), dokuSayisi: dokuBayt.size },
  karakterler: kayitlar
}
const gecerli = new Set(kayitlar.filter(k => !hatalar.some(h => h.startsWith(k.id + ':'))).map(k => k.id))
// İçerik değişmediyse önceki üretim zamanı korunur: doğrulama izlenen dosyayı gereksiz değiştirmez.
const MANIFEST_YOLU = join(kok, 'server/katalog/model-manifest.v1.json')
try {
  const eski = JSON.parse(readFileSync(MANIFEST_YOLU, 'utf8'))
  const icerik = m => JSON.stringify({ ...m, uretim: null })
  if (icerik(eski) === icerik(manifest)) manifest.uretim = eski.uretim
}
catch { /* ilk yazım */ }
atomikYaz(MANIFEST_YOLU, JSON.stringify(manifest) + '\n')
atomikYaz(join(CIKTI, 'dogrulama-raporu.json'), JSON.stringify({ zaman: manifest.uretim, gecerli: gecerli.size, hatalar, enYakinYuz: enYakin }, null, 1))

console.log(`Geçerli ${gecerli.size}/${KATALOG.karakterler.length} · hata ${hatalar.length} · en yakın yüz ${enYakin.a}/${enYakin.b} en büyük nokta farkı ${enYakin.mm.toFixed(2)} mm`)
console.log(`Toplam tabla ${(toplam.tabla / 1048576).toFixed(1)} MB · yakın ${(toplam.yakin / 1048576).toFixed(1)} MB · doku ${dokuBayt.size} dosya ${(manifest.bayt.dokular / 1048576).toFixed(1)} MB`)
if (!hatalar.length) {
  // Hiçbir GLB'nin başvurmadığı eski dokular (önceki üretimlerden) silinir.
  const kullanilan = new Set([...dokuBayt.keys()].map(d => d.split('/').pop()))
  const artik = readdirSync(join(CIKTI, 'dokular')).filter(f => !kullanilan.has(f))
  for (const f of artik) rmSync(join(CIKTI, 'dokular', f))
  if (artik.length) console.log(`Kullanılmayan ${artik.length} eski doku silindi.`)
}
if (hatalar.length) {
  console.log(hatalar.slice(0, 15).join('\n'))
  const eksik = KATALOG.karakterler.map(k => k.id).filter(id => !gecerli.has(id))
  if (eksik.length) console.log('Devam: pnpm characters:build -- ' + eksik.slice(0, 30).map(id => `--id ${id}`).join(' ') + (eksik.length > 30 ? ' …' : ''))
  process.exit(1)
}
