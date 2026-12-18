// Yüz ve portre benzerlik taraması: pnpm characters:similarity (önce characters:review)
// 1) Yüz geometrisi: aynı topolojideki 1787 sabit nokta, ağırlık merkezi ve ölçek normalize; 124.750 çift.
//    Saç, şapka, gözlük ve renk bu ölçüme girmez.
// 2) Tam kostümlü küçük portre: telefon boyu inceleme sayfasından kırpılan, küçültülmüş RGB vektörleri.
// En benzer çiftler yan yana montajlanır; eşik bu montajlara bakılarak ayarlanır (algoritma görsel onayın yerine geçmez).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { KATALOG, OYNANABILIR } from '../../server/katalog/index.ts'
import { elDagit } from '../../server/game/dagitim.ts'
import { tohumluRastgele } from '../ortak/tohumlu.ts'
import { kok } from './ortak.mjs'
import { CIKTI } from './katalog-hatti.mjs'

const INCELEME = join(kok, 'tools/characters/output/inceleme')
const KANIT = join(kok, 'docs/ilerleme/kanit/09')
const N = KATALOG.karakterler.length
const ids = KATALOG.karakterler.map(k => k.id)
const enBenzer = (mesafe, adet) => {
  const ciftler = []
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) ciftler.push([mesafe(i, j), i, j])
  ciftler.sort((a, b) => a[0] - b[0])
  return { ciftler, ilk: ciftler.slice(0, adet) }
}

// --- 1. Yüz geometrisi ---------------------------------------------------
const yuz = ids.map((id) => {
  const b = readFileSync(join(CIKTI, '.yuz', `${id}.f32`))
  const v = Float32Array.from(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4))
  const n = v.length / 3
  const m = [0, 0, 0]
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) m[e] += v[i * 3 + e] / n
  let olcek = 0
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { v[i * 3 + e] -= m[e]; olcek += v[i * 3 + e] ** 2 }
  olcek = Math.sqrt(olcek / n)
  for (let i = 0; i < v.length; i++) v[i] /= olcek
  return { v, olcek }
})
const ortOlcek = yuz.reduce((t, y) => t + y.olcek, 0) / N
const yuzMesafe = (i, j) => {
  const a = yuz[i].v
  const b = yuz[j].v
  let t = 0
  for (let x = 0; x < a.length; x++) t += (a[x] - b[x]) ** 2
  return Math.sqrt(t / (a.length / 3)) * ortOlcek // mm ölçeğinde
}
const geo = enBenzer(yuzMesafe, 12)

// --- 2. Tam kostümlü küçük portre ---------------------------------------
const portre = new Array(N)
const W = 16
const H = 20
const hucreler = new Map() // id -> {png, x0,y0,w,h} (montaj için)
for (let g = 1; g <= 25; g++) {
  const yol = join(INCELEME, `sayfa-${String(g).padStart(2, '0')}-kucuk.png`)
  if (!existsSync(yol)) continue
  const png = PNG.sync.read(readFileSync(yol))
  const hw = png.width / 4
  const hh = png.height / 5
  for (let c = 0; c < 20; c++) {
    const idx = (g - 1) * 20 + c
    if (idx >= N) break
    // Etiket şeridini (üst %18) dışarıda bırak, büst bölgesini al.
    const x0 = Math.floor((c % 4) * hw + hw * 0.05)
    const y0 = Math.floor(Math.floor(c / 4) * hh + hh * 0.18)
    const w = Math.floor(hw * 0.9)
    const h = Math.floor(hh * 0.8)
    hucreler.set(ids[idx], { png, x0, y0, w, h })
    const vek = new Float32Array(W * H * 3)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const t = [0, 0, 0]
        let say = 0
        for (let yy = Math.floor(y * h / H); yy < Math.floor((y + 1) * h / H); yy += 2) {
          for (let xx = Math.floor(x * w / W); xx < Math.floor((x + 1) * w / W); xx += 2) {
            const p = ((y0 + yy) * png.width + (x0 + xx)) * 4
            t[0] += png.data[p]; t[1] += png.data[p + 1]; t[2] += png.data[p + 2]; say++
          }
        }
        for (let e = 0; e < 3; e++) vek[(y * W + x) * 3 + e] = t[e] / Math.max(say, 1) / 255
      }
    }
    portre[idx] = vek
  }
}
const portreVar = portre.every(Boolean)
const portreMesafe = (i, j) => {
  const a = portre[i]
  const b = portre[j]
  let t = 0
  for (let x = 0; x < a.length; x++) t += Math.abs(a[x] - b[x])
  return t / a.length
}
const por = portreVar ? enBenzer(portreMesafe, 12) : null

// --- Montaj: çiftler yan yana -------------------------------------------
function montaj(ciftler, kaynak, dosya, olcek = 1) {
  const ornek = kaynak.get(ids[ciftler[0][1]])
  const w = Math.floor(ornek.w * olcek)
  const h = Math.floor(ornek.h * olcek)
  const out = new PNG({ width: w * 2 + 12, height: (h + 8) * ciftler.length })
  out.data.fill(255)
  ciftler.forEach(([, i, j], satir) => {
    for (const [sutun, k] of [[0, i], [1, j]]) {
      const c = kaynak.get(ids[k])
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const sp = ((c.y0 + Math.floor(y / olcek)) * c.png.width + c.x0 + Math.floor(x / olcek)) * 4
          const dp = ((satir * (h + 8) + y) * out.width + sutun * (w + 12) + x) * 4
          c.png.data.copy(out.data, dp, sp, sp + 4)
        }
      }
    }
  })
  writeFileSync(dosya, PNG.sync.write(out))
}

// Yüz çiftleri büyük önden sayfalardan, yüz bölgesi kırpılarak.
const buyuk = new Map()
for (let g = 1; g <= 25; g++) {
  const yol = join(INCELEME, `sayfa-${String(g).padStart(2, '0')}-buyuk-on.png`)
  if (!existsSync(yol)) continue
  const png = PNG.sync.read(readFileSync(yol))
  const hw = png.width / 4
  const hh = png.height / 5
  for (let c = 0; c < 20; c++) {
    const idx = (g - 1) * 20 + c
    buyuk.set(ids[idx], { png, x0: Math.floor((c % 4) * hw + hw * 0.22), y0: Math.floor(Math.floor(c / 4) * hh + hh * 0.3), w: Math.floor(hw * 0.56), h: Math.floor(hh * 0.5) })
  }
}
if (buyuk.size === N) montaj(geo.ilk, buyuk, join(KANIT, 'benzer-yuz-geometri.png'))
if (por) montaj(por.ilk, hucreler, join(KANIT, 'benzer-portre.png'), 1)

// --- 3. Oyunda karışma: 10.000 elde tablanın içindeki en benzer portre çifti ---------
// Eşik montajlardan ayarlandı: ≤0,012 gözle neredeyse aynı kostümlü portre.
const PORTRE_ESIK = 0.012
const sira = new Map(ids.map((id, i) => [id, i]))
let masa = null
if (por) {
  const havuz = OYNANABILIR.length >= 300 ? OYNANABILIR : KATALOG.karakterler
  const rng = tohumluRastgele(909)
  let enDusuk = Infinity
  let esikAlti = 0
  const tablaMin = []
  const yakinCiftler = new Map()
  for (let e = 0; e < 10000; e++) {
    const el = elDagit(havuz, rng)
    for (const t of [el.tablalar.a, el.tablalar.b]) {
      let m = Infinity
      for (let i = 0; i < t.length; i++) {
        for (let j = i + 1; j < t.length; j++) {
          const d = portreMesafe(sira.get(t[i]), sira.get(t[j]))
          if (d < m) m = d
          if (d < PORTRE_ESIK) yakinCiftler.set([t[i], t[j]].sort().join('/'), d)
        }
      }
      tablaMin.push(m)
      if (m < PORTRE_ESIK) esikAlti++
      enDusuk = Math.min(enDusuk, m)
    }
  }
  tablaMin.sort((a, b) => a - b)
  const enYakinlar = [...yakinCiftler.entries()].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([c, d]) => [d, sira.get(c.split('/')[0]), sira.get(c.split('/')[1])])
  if (enYakinlar.length) montaj(enYakinlar, hucreler, join(KANIT, 'tabla-ici-benzer.png'), 1)
  const farklar = enYakinlar.map(([d, i, j]) => {
    const a = KATALOG.karakterler[i].ipuclari
    const b = KATALOG.karakterler[j].ipuclari
    return { a: ids[i], b: ids[j], mesafe: +d.toFixed(4), fark: [...a.filter(x => !b.includes(x)).map(x => '+' + x), ...b.filter(x => !a.includes(x)).map(x => '-' + x)] }
  })
  masa = { tekilCift: yakinCiftler.size, farklar, el: 10000, tabla: tablaMin.length, havuz: havuz === OYNANABILIR ? 'onaylı' : 'tüm katalog', esik: PORTRE_ESIK, esikAltiTabla: esikAlti, enDusuk: +enDusuk.toFixed(4), y1: +tablaMin[Math.floor(tablaMin.length * 0.01)].toFixed(4), medyan: +tablaMin[Math.floor(tablaMin.length / 2)].toFixed(4) }
}

const dagilim = (c) => {
  const q = p => +c[Math.floor(c.length * p)][0].toFixed(3)
  return { min: q(0), y01: q(0.001), y1: q(0.01), medyan: q(0.5), max: +c.at(-1)[0].toFixed(3) }
}
const rapor = {
  cift: geo.ciftler.length,
  yuzGeometri: { birim: 'mm (normalize, ortalama ölçeğe çevrilmiş RMS)', dagilim: dagilim(geo.ciftler), enBenzer: geo.ilk.map(([d, i, j]) => ({ a: ids[i], b: ids[j], mesafe: +d.toFixed(3) })) },
  tablaIci: masa,
  portre: por ? { birim: 'ortalama mutlak RGB farkı (0–1), 16×20', dagilim: dagilim(por.ciftler), enBenzer: por.ilk.map(([d, i, j]) => ({ a: ids[i], b: ids[j], mesafe: +d.toFixed(4) })) } : 'kucuk sayfalar eksik'
}
writeFileSync(join(KANIT, 'benzerlik.json'), JSON.stringify(rapor, null, 1))
console.log(`Çift: ${rapor.cift}`)
console.log('Yüz geometrisi dağılım', JSON.stringify(rapor.yuzGeometri.dagilim))
console.log('En benzer yüzler:', rapor.yuzGeometri.enBenzer.map(c => `${c.a}/${c.b} ${c.mesafe}`).join(', '))
if (masa) console.log('Tabla içi en benzer portre (10.000 el):', JSON.stringify(masa))
if (por) {
  console.log('Portre dağılım', JSON.stringify(rapor.portre.dagilim))
  console.log('En benzer portreler:', rapor.portre.enBenzer.map(c => `${c.a}/${c.b} ${c.mesafe}`).join(', '))
}
