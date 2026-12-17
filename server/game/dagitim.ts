import { adAnahtari } from '../../shared/katalog.ts'
import { ayrisir, gorunurOzellikler } from '../katalog/imza.ts'
import type { Karakter } from '../katalog/tipler.ts'
import { karistir } from './rastgele.ts'
import type { Rastgele } from './rastgele.ts'

export type Taraf = 'a' | 'b'

export interface DagitimKurali {
  adaySayisi: number
  tablaBoyu: number
  sapkaliAday: number
  /** Şapka kotası olasılıkları, onda bir cinsinden: [0 şapka, 1 şapka, 2 şapka]. */
  sapkaKotasi: readonly [number, number, number]
  aralik: Readonly<Record<'gozluk' | 'yuzKili' | 'kupe' | 'gomlek', readonly [number, number]>>
  enAzUstRengi: number
  tablaDenemesi: number
  havuzDenemesi: number
}

export const DAGITIM_KURALI: DagitimKurali = {
  adaySayisi: 200,
  tablaBoyu: 20,
  sapkaliAday: 8,
  sapkaKotasi: [3, 6, 1],
  aralik: { gozluk: [6, 10], yuzKili: [4, 9], kupe: [4, 9], gomlek: [6, 10] },
  enAzUstRengi: 4,
  tablaDenemesi: 40,
  havuzDenemesi: 6
}

export type DagitimHataKodu = 'kapasite' | 'kural' | 'dengeli-tabla-yok'

export class DagitimHatasi extends Error {
  readonly kod: DagitimHataKodu
  constructor(kod: DagitimHataKodu, mesaj: string) {
    super(mesaj)
    this.name = 'DagitimHatasi'
    this.kod = kod
  }
}

export interface El {
  /** Bu elin 200 adayı. Sunucuda kalır. */
  adaylar: string[]
  /** Karıştırılmış tablalar. Sıra konumu hedef hakkında bilgi taşımaz. */
  tablalar: Record<Taraf, string[]>
  /** gizli.a: A'ya verilen karakter, B'nin tablasındadır. gizli.b: A'nın tablasındadır. */
  gizli: Record<Taraf, string>
  sapka: Record<Taraf, number>
  deneme: { tabla: number, havuz: number }
}

type Sayac = { gozluk: number, yuzKili: number, kupe: number, gomlek: number }
const ozellikler = ['gozluk', 'yuzKili', 'kupe', 'gomlek'] as const

function katki(k: Karakter): Sayac {
  const kupe = gorunurOzellikler(k).find(o => o.ad === 'kupe')?.deger === 'var'
  return { gozluk: +(k.gozluk !== 'yok'), yuzKili: +(k.yuzKili !== 'yok'), kupe: +kupe, gomlek: +(k.yaka === 'gomlek') }
}

/** Tabla kuralları: ölçülebilir aralıklar ve renk çeşitliliği. */
export function tablaDengeli(t: readonly Karakter[], kural: DagitimKurali = DAGITIM_KURALI): boolean {
  if (t.length !== kural.tablaBoyu) return false
  const s: Sayac = { gozluk: 0, yuzKili: 0, kupe: 0, gomlek: 0 }
  for (const k of t) {
    const e = katki(k)
    for (const o of ozellikler) s[o] += e[o]
  }
  return ozellikler.every(o => s[o] >= kural.aralik[o][0] && s[o] <= kural.aralik[o][1])
    && new Set(t.map(k => k.ustRengi)).size >= kural.enAzUstRengi
}

function sapkaKotasiCek(rng: Rastgele, kural: DagitimKurali): number {
  const [s0, s1] = kural.sapkaKotasi
  const zar = rng(10)
  return zar < s0 ? 0 : zar < s0 + s1 ? 1 : 2
}

/**
 * Havuzdan tek bir dengeli tabla kurar. Adaylar karıştırılmış sırayla denenir.
 * Üst sınırı aşacak veya kalan yuvalarla alt sınırı imkânsız kılacak aday atlanır.
 */
function tablaKur(havuz: readonly Karakter[], sapkaAdedi: number, rng: Rastgele, kural: DagitimKurali): { tabla: Karakter[], deneme: number } | null {
  const sapkali = havuz.filter(k => k.sapka)
  const diger = havuz.filter(k => !k.sapka)
  if (sapkali.length < sapkaAdedi || diger.length < kural.tablaBoyu - sapkaAdedi) return null

  for (let deneme = 1; deneme <= kural.tablaDenemesi; deneme++) {
    const t: Karakter[] = []
    const adlar = new Set<string>()
    const renkler = new Set<string>()
    const s: Sayac = { gozluk: 0, yuzKili: 0, kupe: 0, gomlek: 0 }

    const uygun = (k: Karakter): boolean => {
      if (adlar.has(adAnahtari(k.ad))) return false
      const e = katki(k)
      const kalan = kural.tablaBoyu - t.length - 1
      for (const o of ozellikler) {
        const yeni = s[o] + e[o]
        if (yeni > kural.aralik[o][1] || kural.aralik[o][0] - yeni > kalan) return false
      }
      const renk = renkler.size + (renkler.has(k.ustRengi) ? 0 : 1)
      if (kural.enAzUstRengi - renk > kalan) return false
      return t.every(p => ayrisir(p, k))
    }
    const ekle = (k: Karakter) => {
      const e = katki(k)
      for (const o of ozellikler) s[o] += e[o]
      adlar.add(adAnahtari(k.ad))
      renkler.add(k.ustRengi)
      t.push(k)
    }

    for (const k of karistir(sapkali, rng)) {
      if (t.length === sapkaAdedi) break
      if (uygun(k)) ekle(k)
    }
    if (t.length !== sapkaAdedi) continue
    for (const k of karistir(diger, rng)) {
      if (t.length === kural.tablaBoyu) break
      if (uygun(k)) ekle(k)
    }
    if (tablaDengeli(t, kural)) return { tabla: karistir(t, rng), deneme }
  }
  return null
}

/**
 * Tek el üretir. Önce 200 aday (8 şapkalı + 192 diğer), sonra rastgele sırayla iki ayrık 20'li,
 * en son her oyuncunun gizli karakteri karşı tabladan eşit olasılıkla seçilir.
 * Uygun tabla bulunamazsa sınırlı denemeden sonra DagitimHatasi fırlatır; eksik veya yinelenen kart dönmez.
 */
export function elDagit(katalog: readonly Karakter[], rng: Rastgele, kural: DagitimKurali = DAGITIM_KURALI): El {
  const azamiSapka = kural.sapkaKotasi[2] > 0 ? 2 : kural.sapkaKotasi[1] > 0 ? 1 : 0
  if (kural.sapkaliAday < 2 * azamiSapka || kural.adaySayisi < 2 * kural.tablaBoyu) {
    throw new DagitimHatasi('kural', 'Aday havuzu iki tablayı ve şapka kotasını karşılamıyor.')
  }
  const tumSapkali = katalog.filter(k => k.sapka)
  const tumDiger = katalog.filter(k => !k.sapka)
  const digerAday = kural.adaySayisi - kural.sapkaliAday
  if (tumSapkali.length < kural.sapkaliAday || tumDiger.length < digerAday) {
    throw new DagitimHatasi('kapasite', `Katalog yetersiz: ${tumSapkali.length}/${kural.sapkaliAday} şapkalı, ${tumDiger.length}/${digerAday} diğer.`)
  }
  if (new Set(katalog.map(k => k.id)).size !== katalog.length) {
    throw new DagitimHatasi('kural', 'Katalogda yinelenen kimlik var.')
  }

  let tablaDenemesi = 0
  for (let havuzDenemesi = 1; havuzDenemesi <= kural.havuzDenemesi; havuzDenemesi++) {
    const havuz = [...karistir(tumSapkali, rng).slice(0, kural.sapkaliAday), ...karistir(tumDiger, rng).slice(0, digerAday)]
    const ilk: Taraf = rng(2) === 0 ? 'a' : 'b'
    const ikinci: Taraf = ilk === 'a' ? 'b' : 'a'

    const birinci = tablaKur(havuz, sapkaKotasiCek(rng, kural), rng, kural)
    tablaDenemesi += birinci?.deneme ?? kural.tablaDenemesi
    if (!birinci) continue
    const kullanilan = new Set(birinci.tabla.map(k => k.id))
    const ikinciTabla = tablaKur(havuz.filter(k => !kullanilan.has(k.id)), sapkaKotasiCek(rng, kural), rng, kural)
    tablaDenemesi += ikinciTabla?.deneme ?? kural.tablaDenemesi
    if (!ikinciTabla) continue

    const tablalar = { [ilk]: birinci.tabla, [ikinci]: ikinciTabla.tabla } as Record<Taraf, Karakter[]>
    // Gizli karakterler en son ve karşı tabladan seçilir.
    const gizliA = tablalar.b[rng(kural.tablaBoyu)]!
    const gizliB = tablalar.a[rng(kural.tablaBoyu)]!
    return {
      adaylar: havuz.map(k => k.id),
      tablalar: { a: tablalar.a.map(k => k.id), b: tablalar.b.map(k => k.id) },
      gizli: { a: gizliA.id, b: gizliB.id },
      sapka: { a: tablalar.a.filter(k => k.sapka).length, b: tablalar.b.filter(k => k.sapka).length },
      deneme: { tabla: tablaDenemesi, havuz: havuzDenemesi }
    }
  }
  throw new DagitimHatasi('dengeli-tabla-yok', `Sınırlı denemede dengeli tabla bulunamadı (${tablaDenemesi} tabla denemesi).`)
}
