// 10.000 el dağıtım raporu. Üretim RNG'si (crypto.randomInt) ile çalışır.
// Kullanım: pnpm test:deal (testlerden sonra) veya node tools/dagitim/rapor.ts [el]
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { elDagit } from '../../server/game/dagitim.ts'
import { kriptoRastgele } from '../../server/game/rastgele.ts'
import { OYNANABILIR } from '../../server/katalog/index.ts'
import { gorunurOzellikler } from '../../server/katalog/imza.ts'
import type { Karakter } from '../../server/katalog/tipler.ts'

const EL = Number(process.argv[2] ?? 10_000)
// Onaylı (oynanabilir) karakterler üzerinde: modeli eksik veya onaysız olan dağıtıma girmez.
const tum = OYNANABILIR
const kanit = fileURLToPath(new URL('../../docs/ilerleme/kanit/02/', import.meta.url))

const konum = { a: Array<number>(20).fill(0), b: Array<number>(20).fill(0) }
const sapka = [0, 0, 0]
const tablaDenemesi = new Map<number, number>()
const havuzDenemesi = new Map<number, number>()
const gorunme = new Map(tum.map(k => [k.id, 0]))
const hedefOlma = new Map(tum.map(k => [k.id, 0]))
const adayOlma = new Map(tum.map(k => [k.id, 0]))
const sureler: number[] = []
const artir = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1)

for (let i = 0; i < EL; i++) {
  const t0 = performance.now()
  const el = elDagit(tum, kriptoRastgele)
  sureler.push(performance.now() - t0)
  konum.a[el.tablalar.a.indexOf(el.gizli.b)]!++
  konum.b[el.tablalar.b.indexOf(el.gizli.a)]!++
  sapka[el.sapka.a]!++
  sapka[el.sapka.b]!++
  artir(tablaDenemesi, el.deneme.tabla)
  artir(havuzDenemesi, el.deneme.havuz)
  for (const id of el.adaylar) adayOlma.set(id, adayOlma.get(id)! + 1)
  for (const id of [...el.tablalar.a, ...el.tablalar.b]) gorunme.set(id, gorunme.get(id)! + 1)
  for (const id of [el.gizli.a, el.gizli.b]) hedefOlma.set(id, hedefOlma.get(id)! + 1)
}

const sirali = [...sureler].sort((x, y) => x - y)
const yuzdelik = (p: number) => +sirali[Math.min(sirali.length - 1, Math.floor(sirali.length * p))]!.toFixed(3)
function uclar(m: Map<string, number>, f: (k: Karakter) => boolean) {
  const d = tum.filter(f).map(k => ({ id: k.id, n: m.get(k.id)! })).sort((x, y) => x.n - y.n)
  const ort = d.reduce((t, x) => t + x.n, 0) / d.length
  return { adet: d.length, ort: +ort.toFixed(1), min: d[0], max: d.at(-1), oranMinMax: +(d.at(-1)!.n / Math.max(d[0]!.n, 1)).toFixed(2) }
}

// Özellik seçilme oranı: tabla içindeki pay / katalogdaki pay. 1'den çok sapma aşırı veya eksik seçimdir.
const ozellik: Record<string, (k: Karakter) => boolean> = {
  gozluk: k => k.gozluk !== 'yok',
  yuvarlakGozluk: k => k.gozluk === 'yuvarlak',
  yuzKili: k => k.yuzKili !== 'yok',
  kupe: k => gorunurOzellikler(k).some(o => o.ad === 'kupe' && o.deger === 'var'),
  gomlek: k => k.yaka === 'gomlek',
  sapka: k => k.sapka,
  kel: k => k.sac.bicim === 'kel'
}
const toplamGorunme = [...gorunme.values()].reduce((t, x) => t + x, 0)
const secimOrani = Object.fromEntries(Object.entries(ozellik).map(([ad, f]) => {
  const tablada = tum.filter(f).reduce((t, k) => t + gorunme.get(k.id)!, 0) / toplamGorunme
  const katalogda = tum.filter(f).length / tum.length
  return [ad, { tablada: +tablada.toFixed(4), katalogda: +katalogda.toFixed(4), oran: +(tablada / katalogda).toFixed(3) }]
}))

const rapor = {
  el: EL,
  rng: 'crypto.randomInt',
  sureMs: { ort: +(sureler.reduce((t, x) => t + x, 0) / EL).toFixed(3), p50: yuzdelik(0.5), p99: yuzdelik(0.99), max: yuzdelik(1) },
  hedefKonumu: konum,
  sapkaKotasi: { sifir: sapka[0]! / (2 * EL), bir: sapka[1]! / (2 * EL), iki: sapka[2]! / (2 * EL) },
  tablaDenemesi: Object.fromEntries([...tablaDenemesi].sort((x, y) => x[0] - y[0])),
  havuzDenemesi: Object.fromEntries([...havuzDenemesi].sort((x, y) => x[0] - y[0])),
  adayOlma: { sapkali: uclar(adayOlma, k => k.sapka), diger: uclar(adayOlma, k => !k.sapka) },
  tablayaGirme: { sapkali: uclar(gorunme, k => k.sapka), diger: uclar(gorunme, k => !k.sapka) },
  hedefOlma: { sapkali: uclar(hedefOlma, k => k.sapka), diger: uclar(hedefOlma, k => !k.sapka) },
  secimOrani
}

mkdirSync(kanit, { recursive: true })
writeFileSync(kanit + 'dagitim-rapor.json', JSON.stringify(rapor, null, 2) + '\n')
const k = rapor
console.log(`${EL} el · süre ort ${k.sureMs.ort} ms p99 ${k.sureMs.p99} ms max ${k.sureMs.max} ms`)
console.log(`şapka kotası 0/1/2: ${k.sapkaKotasi.sifir.toFixed(3)} / ${k.sapkaKotasi.bir.toFixed(3)} / ${k.sapkaKotasi.iki.toFixed(3)}`)
console.log(`hedef konumu a min/max: ${Math.min(...konum.a)}/${Math.max(...konum.a)} · b: ${Math.min(...konum.b)}/${Math.max(...konum.b)}`)
console.log(`havuz denemesi: ${JSON.stringify(k.havuzDenemesi)} · tabla denemesi en çok: ${Math.max(...tablaDenemesi.keys())}`)
console.log(`tablaya girme diğer: ${k.tablayaGirme.diger.min!.n}–${k.tablayaGirme.diger.max!.n} (ort ${k.tablayaGirme.diger.ort}) · şapkalı: ${k.tablayaGirme.sapkali.min!.n}–${k.tablayaGirme.sapkali.max!.n}`)
console.log(`hedef olma diğer: ${k.hedefOlma.diger.min!.n}–${k.hedefOlma.diger.max!.n} (ort ${k.hedefOlma.diger.ort}) · şapkalı: ${k.hedefOlma.sapkali.min!.n}–${k.hedefOlma.sapkali.max!.n}`)
console.log('seçim oranı: ' + Object.entries(secimOrani).map(([a, v]) => `${a} ${v.oran}`).join(' · '))
