// 500 karakter tarifini deterministik üretir. Genel katalog sunucuya, özel üretim kaydı araçlara yazılır.
// Kullanım: pnpm catalog:build   ·   Denetim: pnpm catalog:check
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { karistir } from '../../../server/game/rastgele.ts'
import type { Rastgele } from '../../../server/game/rastgele.ts'
import { ayrisir, ipuclari, yuzImzasi } from '../../../server/katalog/imza.ts'
import {
  BAS_BICIMLERI, BURUNLAR, CENELER, ELMACIKLAR, GOZ_ARALIKLARI, KASLAR, KATALOG_SURUMU, KULAK_ORTEN,
  UST_RENKLERI, YAS_ARALIKLARI
} from '../../../server/katalog/tipler.ts'
import type { Gozluk, Karakter, Katalog, Kupe, SacBicimi, SacTonu, UstRengi, Yaka, YuzKili, YuzTarifi } from '../../../server/katalog/tipler.ts'
import { tohumluRastgele } from '../../ortak/tohumlu.ts'
import { ERKEK_ADLARI, KADIN_ADLARI } from './adlar.ts'

export const KATALOG_TOHUMU = 20261217
/** Görsel inceleme onay kaydı (Faz 09). Onaylılar katalogda model.durum = 'onayli' olur ve oyuna seçilebilir. */
const ONAY_YOLU = fileURLToPath(new URL('./onay.v1.json', import.meta.url))
const ONAYLI: ReadonlySet<string> = new Set(existsSync(ONAY_YOLU) ? (JSON.parse(readFileSync(ONAY_YOLU, 'utf8')) as { onayli: string[] }).onayli : [])
const N = 500

const kok = fileURLToPath(new URL('../../../', import.meta.url))
export const GENEL_YOL = kok + 'server/katalog/katalog.v1.ts'
export const OZEL_YOL = kok + 'tools/characters/output/katalog/uretim.v1.json'

function deste<T>(parcalar: [T, number][], rng: Rastgele): T[] {
  return karistir(parcalar.flatMap(([d, n]) => Array<T>(n).fill(d)), rng)
}

function sec<T>(liste: readonly T[], rng: Rastgele): T {
  return liste[rng(liste.length)]!
}

// --- Özel üretim kaydı ---------------------------------------------------

export interface Hak { parca: string, kaynak: string, lisans: string }
export interface UretimKaydi {
  id: string
  mpfb: {
    fenotip: Record<string, number | Record<string, number>>
    hedefler: Record<string, number>
    cilt: string
    goz: string
    kas: string
    kirpik: string
    sac: string | null
    giysi: string[]
  }
  renk: { sac: string, ust: UstRengi }
  ozgun: string[]
  eksik: string[]
  haklar: Hak[]
  /** Blender çekirdeğinin (tools/characters/blender/bust.py) doğrudan kullandığı tarif. */
  blender: Record<string, unknown>
}

/** Görünür renk tonlarının doğrusal RGB karşılıkları. */
export const SAC_RGB: Record<SacTonu, [number, number, number]> = {
  siyah: [0.035, 0.03, 0.028], kahverengi: [0.2, 0.11, 0.055], sari: [0.72, 0.55, 0.28], kizil: [0.5, 0.17, 0.06], gri: [0.58, 0.58, 0.57]
}
export const UST_RGB: Record<UstRengi, [number, number, number]> = {
  kirmizi: [0.7, 0.09, 0.08], mavi: [0.1, 0.28, 0.68], yesil: [0.1, 0.45, 0.18], sari: [0.86, 0.7, 0.1], mor: [0.42, 0.18, 0.58], gri: [0.48, 0.48, 0.5]
}

const CC0 = { kaynak: 'makehuman_system_assets (MPFB 2.0.18)', lisans: 'CC0-1.0' }
const OZGUN = { kaynak: 'tools/characters (proje)', lisans: 'proje' }
const YAS_DEGERI: Record<YuzTarifi['yas'], number> = { 20: 0.52, 30: 0.58, 40: 0.66, 50: 0.74, 60: 0.82 }
const BAS_HEDEFI: Record<YuzTarifi['bas'], string> = {
  'oval': 'head-oval', 'kare': 'head-square', 'yuvarlak': 'head-round', 'ucgen': 'head-triangular',
  'elmas': 'head-diamond', 'dikdortgen': 'head-rectangular', 'ters-ucgen': 'head-invertedtriangular'
}

function hedefler(y: YuzTarifi, rng: Rastgele): Record<string, number> {
  const d = (en: number, boy: number) => +(en + rng(1000) / 1000 * boy).toFixed(3)
  const h: Record<string, number> = { [BAS_HEDEFI[y.bas]]: d(0.35, 0.3) }
  const iki = (ad: string, v: number) => { h['l-' + ad] = v; h['r-' + ad] = v }
  if (y.burun === 'ince') h['nose-scale-horiz-decr'] = d(0.2, 0.2)
  if (y.burun === 'genis') { h['nose-scale-horiz-incr'] = d(0.25, 0.2); h['nose-flaring-incr'] = d(0.1, 0.2) }
  if (y.burun === 'kemerli') h['nose-hump-incr'] = d(0.35, 0.25)
  if (y.burun === 'kalkik') h['nose-point-up'] = d(0.25, 0.2)
  if (y.cene === 'sivri') h['chin-width-decr'] = d(0.25, 0.2)
  if (y.cene === 'genis') h['chin-width-incr'] = d(0.3, 0.2)
  if (y.cene === 'yuvarlak') h['chin-prominent-decr'] = d(0.1, 0.2)
  if (y.cene === 'cikik') h['chin-prominent-incr'] = d(0.3, 0.2)
  if (y.elmacik === 'belirgin') iki('cheek-bones-incr', d(0.3, 0.2))
  if (y.elmacik === 'dolgun') iki('cheek-volume-incr', d(0.3, 0.2))
  if (y.elmacik === 'duz') iki('cheek-bones-decr', d(0.1, 0.2))
  if (y.kas === 'duz') h['eyebrows-angle-down'] = d(0.1, 0.2)
  if (y.kas === 'kavisli') h['eyebrows-angle-up'] = d(0.2, 0.2)
  if (y.kas === 'kalin') h['eyebrows-trans-down'] = d(0.1, 0.2)
  if (y.gozAraligi === 'dar') iki('eye-trans-in', d(0.1, 0.15))
  if (y.gozAraligi === 'genis') iki('eye-trans-out', d(0.1, 0.15))
  // Bölgesel çeşitlilik (anatomik sınırlar içinde küçük değerler): alın, burun köprüsü ve ucu, dudak, göz biçimi.
  const yon = (a: string, b: string) => (rng(2) === 0 ? a : b)
  h[yon('forehead-scale-vert-incr', 'forehead-scale-vert-decr')] = d(0.05, 0.2)
  h[yon('nose-point-width-incr', 'nose-point-width-decr')] = d(0.05, 0.2)
  h[yon('nose-width1-incr', 'nose-width1-decr')] = d(0.05, 0.15)
  h[yon('mouth-upperlip-volume-incr', 'mouth-upperlip-volume-decr')] = d(0.05, 0.2)
  h[yon('mouth-lowerlip-volume-incr', 'mouth-lowerlip-volume-decr')] = d(0.05, 0.2)
  const gozBicimi = yon('eye-height2-incr', 'eye-height2-decr')
  // Doğal asimetri: sol ve sağ aynı hedefi küçük farkla alır.
  const sol = d(0.05, 0.2)
  h['l-' + gozBicimi] = sol
  h['r-' + gozBicimi] = +(sol * (0.85 + rng(30) / 100)).toFixed(3)
  h[yon('l-cheek-trans-up', 'r-cheek-trans-up')] = d(0.02, 0.08)
  // Kulak ve çene yüksekliği: bireysel ayrım (görünür ipucu sayılmaz).
  iki(sec(['ear-shape-round', 'ear-shape-square', 'ear-shape-pointed', 'ear-lobe-incr', 'ear-scale-decr'], rng), d(0.1, 0.25))
  h[yon('chin-height-incr', 'chin-height-decr')] = d(0.05, 0.2)
  h[yon('nose-curve-convex', 'nose-curve-concave')] = d(0.05, 0.2)
  return h
}

function ciltDokusu(y: YuzTarifi): string {
  const yas = +y.yas < 40 ? 'young' : +y.yas < 60 ? 'middleage' : 'old'
  const grup = y.ten <= 2 ? 'caucasian' : y.ten <= 4 ? 'asian' : 'african'
  return `${yas}_${grup}_${y.cinsiyetGorunumu === 'kadin' ? 'female' : 'male'}.mhmat`
}

/** Saç: CC0 varlık + işlem, ya da özgün kıvırcık saç. Faz 01 bulguları: afro01 alfa testinde bozuk, bob02 perçemi gözü kapatır. */
function sacVarligi(b: SacBicimi, y: YuzTarifi, id: string): { varlik: string | null, islem: string[], ozgun: string | null } {
  const erkek = y.cinsiyetGorunumu === 'erkek'
  const tek = Number(id.slice(1)) % 2 === 0
  switch (b) {
    case 'kisa': return { varlik: erkek ? (tek ? 'short01.mhclo' : 'short04.mhclo') : 'short04.mhclo', islem: [], ozgun: null }
    case 'uzun': return { varlik: 'long01.mhclo', islem: [], ozgun: null }
    case 'atkuyrugu': return { varlik: 'ponytail01.mhclo', islem: [], ozgun: null }
    case 'kut': return { varlik: 'bob02.mhclo', islem: ['percem-kirp'], ozgun: null }
    case 'topuz': return { varlik: 'ponytail01.mhclo', islem: ['topuz'], ozgun: 'topuz' }
    case 'kivircik': return { varlik: null, islem: [], ozgun: 'kivircik' }
    case 'kel': return { varlik: null, islem: [], ozgun: null }
  }
}

/** Yaka → taban giysi (CC0) + özgün renk/yaka. Düz ve açık renkli giysiler renklendirmeye en uygun olanlar. */
function giysiVarligi(yaka: Yaka, y: YuzTarifi, id: string): { varlik: string, beyazKoru: boolean, balikci: boolean } {
  const kadin = y.cinsiyetGorunumu === 'kadin'
  const takim = !kadin && Number(id.slice(1)) % 3 === 0
  switch (yaka) {
    case 'gomlek': return kadin
      ? { varlik: 'female_elegantsuit01.mhclo', beyazKoru: false, balikci: false }
      : takim ? { varlik: 'male_elegantsuit01.mhclo', beyazKoru: true, balikci: false } : { varlik: 'male_casualsuit01.mhclo', beyazKoru: false, balikci: false }
    case 'bisiklet': return { varlik: kadin ? 'female_casualsuit01.mhclo' : 'male_casualsuit06.mhclo', beyazKoru: false, balikci: false }
    case 'v': return { varlik: 'female_sportsuit01.mhclo', beyazKoru: false, balikci: false }
    case 'balikci': return { varlik: kadin ? 'female_casualsuit01.mhclo' : 'male_casualsuit06.mhclo', beyazKoru: false, balikci: true }
  }
}

// Küçük kartta okunması için çerçeve rengi cilde karşı kontrastlı seçilir (Faz 09):
// açık tende koyu (siyah, koyu kahve, lacivert, bordo), koyu tende parlak (altın, gümüş, kırmızı, mavi).
const GOZLUK_KOYU: [number, number, number][] = [[0.02, 0.018, 0.016], [0.12, 0.05, 0.02], [0.03, 0.05, 0.14], [0.2, 0.03, 0.04]]
const GOZLUK_PARLAK: [number, number, number][] = [[0.9, 0.7, 0.28], [0.85, 0.85, 0.88], [0.75, 0.1, 0.08], [0.2, 0.5, 0.85]]
/** Sakal/bıyık rengi: saç tonunun koyu, cilde karşı kontrastlı karşılığı. */
const KIL_RGB: Record<SacTonu | 'yok', [number, number, number]> = {
  siyah: [0.02, 0.016, 0.014], kahverengi: [0.07, 0.04, 0.022], sari: [0.28, 0.18, 0.08], kizil: [0.3, 0.09, 0.03], gri: [0.3, 0.3, 0.29], yok: [0.05, 0.035, 0.025]
}
const KUPE_RENKLERI: [number, number, number][] = [[0.95, 0.75, 0.3], [0.92, 0.92, 0.95]]

function uretimKaydi(k: Karakter, rng: Rastgele): UretimKaydi {
  const y = k.yuz
  // Şapka saçı tamamen örter: şapkalıda saç varlığı yok (Faz 09: kenardan taşan saç gizli sayılan ipucunu sızdırıyordu).
  const sac = k.sapka ? { varlik: null, islem: [], ozgun: null } : sacVarligi(k.sac.bicim, y, k.id)
  const giysi = giysiVarligi(k.yaka, y, k.id)
  const ozgun: string[] = [`ust-rengi:${k.ustRengi}`]
  if (k.sac.ton !== 'yok' && !k.sapka) ozgun.push(`sac-tonu:${k.sac.ton}`)
  if (sac.ozgun) ozgun.push(`sac:${sac.ozgun}`)
  if (sac.islem.includes('percem-kirp')) ozgun.push('sac:kut-percem')
  if (giysi.balikci) ozgun.push('yaka:balikci')
  if (k.gozluk !== 'yok') ozgun.push(`gozluk:${k.gozluk}`)
  if (k.kupe !== 'yok') ozgun.push(`kupe:${k.kupe}`)
  if (k.yuzKili !== 'yok') ozgun.push(k.yuzKili)
  const giysiler = [giysi.varlik, ...(k.sapka ? ['fedora01.mhclo'] : [])]
  const parcalar = {
    cilt: ciltDokusu(y),
    goz: sec(['brown.mhmat', 'brownlight.mhmat', 'green.mhmat', 'blue.mhmat', 'grey.mhmat'], rng),
    kas: `eyebrow${String(1 + rng(12)).padStart(3, '0')}.mhclo`,
    kirpik: `eyelashes0${1 + rng(4)}.mhclo`
  }
  const haklar: Hak[] = [
    { parca: 'taban-mesh-ve-hedefler', ...CC0 },
    ...[parcalar.cilt, parcalar.goz, parcalar.kas, parcalar.kirpik, 'high-poly.mhclo', ...(sac.varlik ? [sac.varlik] : []), ...giysiler]
      .map(p => ({ parca: p, ...CC0 })),
    ...ozgun.map(p => ({ parca: p, ...OZGUN }))
  ]
  const tenAgirligi = [0.85, 0.7, 0.35, 0.2, 0.1, 0.05][y.ten - 1]!
  const fenotip = {
    gender: y.cinsiyetGorunumu === 'kadin' ? 0 : 1,
    age: YAS_DEGERI[y.yas],
    muscle: +(0.4 + rng(30) / 100).toFixed(2),
    weight: +(0.4 + rng(30) / 100).toFixed(2),
    proportions: +(0.45 + rng(20) / 100).toFixed(2),
    height: 0.5,
    cupsize: 0.5,
    firmness: 0.5,
    race: { caucasian: tenAgirligi, asian: +((1 - tenAgirligi) / 2).toFixed(3), african: +((1 - tenAgirligi) / 2).toFixed(3) }
  }
  const hedef = hedefler(y, rng)
  const sacRengi = k.sac.ton === 'yok' ? null : SAC_RGB[k.sac.ton]
  const kilRengi = KIL_RGB[k.sac.ton]
  const oz: Record<string, unknown> = {}
  if (k.gozluk !== 'yok') oz.gozluk = { bicim: k.gozluk === 'yuvarlak' ? 'yuvarlak' : 'dikdortgen', renk: sec(y.ten >= 4 ? GOZLUK_PARLAK : GOZLUK_KOYU, rng) }
  if (k.kupe !== 'yok') oz.kupe = { bicim: k.kupe === 'halka' ? 'halka' : 'tas', renk: sec(KUPE_RENKLERI, rng) }
  if (k.yuzKili !== 'yok') oz.sakal = { renk: kilRengi, yogunluk: k.yuzKili === 'biyik' ? 0.88 : 0.8, bolge: k.yuzKili === 'biyik' ? 'biyik' : 'sakal' }
  if (giysi.balikci) oz.balikci = { renk: UST_RGB[k.ustRengi].map(v => +(v * 0.62).toFixed(3)) }
  if (sac.ozgun === 'kivircik') oz.kivircik = { renk: sacRengi ?? SAC_RGB.siyah, hacim: +(0.012 + rng(6) / 1000).toFixed(3) }
  const blender = {
    id: k.id,
    fenotip,
    hedefler: hedef,
    cilt: parcalar.cilt,
    goz: parcalar.goz,
    kas: parcalar.kas,
    kirpik: parcalar.kirpik,
    sac: sac.varlik ?? '',
    sac_islem: sac.islem,
    ...(sac.varlik && sacRengi ? { sac_rengi: sacRengi } : {}),
    giysi: giysiler,
    giysi_rengi: { renk: UST_RGB[k.ustRengi], beyaz_koru: giysi.beyazKoru },
    ozgun: oz
  }
  return {
    id: k.id,
    mpfb: { fenotip, hedefler: hedef, ...parcalar, sac: sac.varlik, giysi: giysiler },
    renk: { sac: k.sac.ton, ust: k.ustRengi },
    ozgun,
    eksik: [],
    haklar,
    blender
  }
}

// --- Benzerlik kümelerini dağıtma ----------------------------------------

type Alan = 'yaka' | 'ustRengi' | 'ton' | 'gozluk' | 'yuzKili' | 'kupe' | 'sac'
const ALANLAR: readonly Alan[] = ['yaka', 'ustRengi', 'ton', 'gozluk', 'yuzKili', 'kupe', 'sac']

function takasUygun(a: Karakter, b: Karakter, alan: Alan): boolean {
  const griUygun = (x: Karakter, ton: string) => ton !== 'gri' || +x.yuz.yas >= 50
  const kulakUygun = (x: Karakter, bicim: SacBicimi, kupe: Kupe) => kupe === 'yok' || !KULAK_ORTEN.has(bicim)
  switch (alan) {
    case 'yaka': return a.yaka !== b.yaka
    case 'ustRengi': return a.ustRengi !== b.ustRengi
    case 'gozluk': return a.gozluk !== b.gozluk
    case 'yuzKili': return a.yuzKili !== b.yuzKili && a.yuz.cinsiyetGorunumu === 'erkek' && b.yuz.cinsiyetGorunumu === 'erkek'
    case 'ton': return a.sac.ton !== b.sac.ton && a.sac.ton !== 'yok' && b.sac.ton !== 'yok' && griUygun(a, b.sac.ton) && griUygun(b, a.sac.ton)
    case 'kupe': return a.kupe !== b.kupe && kulakUygun(a, a.sac.bicim, b.kupe) && kulakUygun(b, b.sac.bicim, a.kupe)
    case 'sac': return a.sac.bicim !== b.sac.bicim && a.yuz.cinsiyetGorunumu === b.yuz.cinsiyetGorunumu
      && griUygun(a, b.sac.ton) && griUygun(b, a.sac.ton) && kulakUygun(a, b.sac.bicim, a.kupe) && kulakUygun(b, a.sac.bicim, b.kupe)
  }
}

function takasEt(a: Karakter, b: Karakter, alan: Alan) {
  if (alan === 'ton') [a.sac.ton, b.sac.ton] = [b.sac.ton, a.sac.ton]
  else if (alan === 'sac') [a.sac, b.sac] = [b.sac, a.sac]
  else if (alan === 'yaka') [a.yaka, b.yaka] = [b.yaka, a.yaka]
  else if (alan === 'ustRengi') [a.ustRengi, b.ustRengi] = [b.ustRengi, a.ustRengi]
  else if (alan === 'gozluk') [a.gozluk, b.gozluk] = [b.gozluk, a.gozluk]
  else if (alan === 'yuzKili') [a.yuzKili, b.yuzKili] = [b.yuzKili, a.yuzKili]
  else [a.kupe, b.kupe] = [b.kupe, a.kupe]
}

/**
 * Bir tablada ayrışmayan karakter çiftlerini azaltır. Yalnız iki karakter arasında değer takası yapar,
 * böylece tüm kotalar korunur. Amaç: çakışma derecesinin kareler toplamını düşürmek.
 */
export function benzerligiAzalt(kl: Karakter[], rng: Rastgele, tur = 60_000): { once: number, sonra: number } {
  const n = kl.length
  const cak = new Uint8Array(n * n)
  const derece = new Int32Array(n)
  const satir = (i: number) => {
    for (let x = 0; x < n; x++) {
      if (x === i) continue
      const yeni = ayrisir(kl[i]!, kl[x]!) ? 0 : 1
      const eski = cak[i * n + x]!
      if (yeni !== eski) {
        cak[i * n + x] = yeni
        cak[x * n + i] = yeni
        derece[i] = derece[i]! + yeni - eski
        derece[x] = derece[x]! + yeni - eski
      }
    }
  }
  for (let i = 0; i < n; i++) satir(i)
  const amac = () => derece.reduce((t, d) => t + d * d, 0)
  const once = amac()
  let simdi = once
  for (let t = 0; t < tur; t++) {
    // Çakışması yüksek karakteri tercih et.
    let i = rng(n)
    for (let d = 0; d < 3; d++) {
      const aday = rng(n)
      if (derece[aday]! > derece[i]!) i = aday
    }
    if (derece[i] === 0) continue
    const j = rng(n)
    const alan = ALANLAR[rng(ALANLAR.length)]!
    if (i === j || !takasUygun(kl[i]!, kl[j]!, alan)) continue
    const yedekCak = cak.slice()
    const yedekDerece = derece.slice()
    takasEt(kl[i]!, kl[j]!, alan)
    satir(i)
    satir(j)
    const yeni = amac()
    if (yeni <= simdi) simdi = yeni
    else {
      takasEt(kl[i]!, kl[j]!, alan)
      cak.set(yedekCak)
      derece.set(yedekDerece)
    }
  }
  return { once, sonra: simdi }
}

// --- Genel katalog -------------------------------------------------------

export function katalogUret(tohum = KATALOG_TOHUMU): { katalog: Katalog, uretim: UretimKaydi[] } {
  const rng = tohumluRastgele(tohum)
  const cins = deste<'kadin' | 'erkek'>([['kadin', 250], ['erkek', 250]], rng)
  const kadinlar = cins.flatMap((c, i) => c === 'kadin' ? [i] : [])
  const erkekler = cins.flatMap((c, i) => c === 'erkek' ? [i] : [])

  const sac = Array<SacBicimi>(N)
  deste<SacBicimi>([['uzun', 60], ['kut', 40], ['atkuyrugu', 45], ['topuz', 35], ['kisa', 35], ['kivircik', 35]], rng).forEach((b, j) => { sac[kadinlar[j]!] = b })
  deste<SacBicimi>([['kisa', 120], ['kel', 35], ['kivircik', 55], ['uzun', 40]], rng).forEach((b, j) => { sac[erkekler[j]!] = b })

  const yas = deste<YuzTarifi['yas']>(YAS_ARALIKLARI.map(y => [y, N / YAS_ARALIKLARI.length]), rng)
  const yuzKili = Array<YuzKili>(N).fill('yok')
  deste<YuzKili>([['biyik', 60], ['sakal', 90], ['yok', 100]], rng).forEach((v, j) => { yuzKili[erkekler[j]!] = v })

  // Küpe yalnız kulağı açık saçlara: kapalı küpe ipucu sayılmaz, katalogda da oluşmaz.
  const kupe = Array<Kupe>(N).fill('yok')
  const acikKadin = karistir(kadinlar.filter(i => !KULAK_ORTEN.has(sac[i]!)), rng).slice(0, 110)
  const acikErkek = karistir(erkekler.filter(i => !KULAK_ORTEN.has(sac[i]!)), rng).slice(0, 40)
  for (const i of [...acikKadin, ...acikErkek]) kupe[i] = rng(2) === 0 ? 'halka' : 'tas'

  const gozluk = deste<Gozluk>([['yuvarlak', 100], ['koseli', 100], ['yok', 300]], rng)
  const sapka = deste<boolean>([[true, 20], [false, 480]], rng)
  const yaka = deste<Yaka>([['gomlek', 200], ['bisiklet', 110], ['v', 100], ['balikci', 90]], rng)
  const renk = deste<UstRengi>(UST_RENKLERI.map((r, i) => [r, i < 2 ? 84 : 83]), rng)
  const adlar = { kadin: karistir(KADIN_ADLARI, rng), erkek: karistir(ERKEK_ADLARI, rng) }
  const sayac = { kadin: 0, erkek: 0 }

  const yuzler = new Set<string>()
  const karakterler: Karakter[] = []
  for (let i = 0; i < N; i++) {
    const c = cins[i]!
    let y: YuzTarifi
    do {
      y = {
        cinsiyetGorunumu: c, yas: yas[i]!, bas: sec(BAS_BICIMLERI, rng), burun: sec(BURUNLAR, rng), cene: sec(CENELER, rng),
        elmacik: sec(ELMACIKLAR, rng), kas: sec(KASLAR, rng), gozAraligi: sec(GOZ_ARALIKLARI, rng), ten: (1 + rng(6)) as YuzTarifi['ten']
      }
    } while (yuzler.has(yuzImzasi(y)))
    yuzler.add(yuzImzasi(y))

    const bicim = sac[i]!
    const ton: SacTonu | 'yok' = bicim === 'kel'
      ? 'yok'
      : +y.yas >= 50 && rng(2) === 0 ? 'gri' : sec<SacTonu>(['siyah', 'siyah', 'kahverengi', 'kahverengi', 'sari', 'kizil'], rng)
    const id = `k${String(i + 1).padStart(4, '0')}`
    const liste = adlar[c]
    const k: Karakter = {
      id,
      ad: liste[sayac[c]++ % liste.length]!,
      yuz: y,
      sac: { bicim, ton },
      gozluk: gozluk[i]!,
      sapka: sapka[i]!,
      kupe: kupe[i]!,
      yuzKili: yuzKili[i]!,
      yaka: yaka[i]!,
      ustRengi: renk[i]!,
      ipuclari: [],
      model: {
        durum: ONAYLI.has(id) ? 'onayli' : 'tarif',
        parcalar: [],
        lod: { tabla: `/modeller/${KATALOG_SURUMU}/${id}-tabla.glb`, yakin: `/modeller/${KATALOG_SURUMU}/${id}-yakin.glb` }
      },
      surum: KATALOG_SURUMU
    }
    k.ipuclari = ipuclari(k)
    karakterler.push(k)
  }

  benzerligiAzalt(karakterler, rng)
  for (const k of karakterler) k.ipuclari = ipuclari(k)
  const uretim = karakterler.map(k => uretimKaydi(k, rng))
  for (const [i, k] of karakterler.entries()) {
    const u = uretim[i]!
    k.model.parcalar = [
      'taban', ...(u.mpfb.sac || k.sac.bicim === 'kivircik' ? ['sac'] : []), 'giysi', ...(k.sapka ? ['sapka'] : []),
      ...(k.gozluk !== 'yok' ? ['gozluk'] : []), ...(k.kupe !== 'yok' ? ['kupe'] : []), ...(k.yuzKili !== 'yok' ? [k.yuzKili] : [])
    ]
  }
  return { katalog: { surum: KATALOG_SURUMU, karakterler }, uretim }
}

export function genelMetin(katalog: Katalog): string {
  const satirlar = katalog.karakterler.map(k => '    ' + JSON.stringify(k))
  return [
    '// Otomatik üretildi: pnpm catalog:build. Elle düzenleme.',
    `// Tohum ${KATALOG_TOHUMU}. 500 tarif, 500 onaylı model anlamına gelmez (model.durum).`,
    "import type { Katalog } from './tipler.ts'",
    '',
    'export const KATALOG_V1: Katalog = {',
    `  surum: '${katalog.surum}',`,
    '  karakterler: [',
    satirlar.join(',\n'),
    '  ]',
    '}',
    ''
  ].join('\n')
}

export function ozelMetin(uretim: UretimKaydi[]): string {
  const satirlar = uretim.map(u => '  ' + JSON.stringify(u)).join(',\n')
  return `{"tohum":${KATALOG_TOHUMU},"not":"Özel üretim kaydı. İstemciye ve sunucu paketine girmez.","karakterler":[\n${satirlar}\n]}\n`
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { katalog, uretim } = katalogUret()
  const genel = genelMetin(katalog)
  const ozel = ozelMetin(uretim)
  if (process.argv.includes('--denetle')) {
    const ayni = readFileSync(GENEL_YOL, 'utf8') === genel && (!existsSync(OZEL_YOL) || readFileSync(OZEL_YOL, 'utf8') === ozel)
    console.log(ayni ? 'Katalog güncel.' : 'Katalog dosyaları üreticiyle uyuşmuyor. pnpm catalog:build çalıştır.')
    process.exit(ayni ? 0 : 1)
  }
  writeFileSync(GENEL_YOL, genel)
  mkdirSync(dirname(OZEL_YOL), { recursive: true })
  writeFileSync(OZEL_YOL, ozel)
  const eksik = new Map<string, number>()
  for (const u of uretim) for (const e of u.eksik) eksik.set(e, (eksik.get(e) ?? 0) + 1)
  console.log(`${katalog.karakterler.length} tarif yazıldı. Onaylı model: ${katalog.karakterler.filter(k => k.model.durum === 'onayli').length}. Eksik varlık: ${[...eksik].map(([a, n]) => `${a}=${n}`).join(', ')}`)
}
