// Saf TypeScript oyun hakemi. Arayüz, ağ ve veritabanından bağımsız.
// Her komut yeni bir durum döndürür; girdiyi değiştirmez. Hata olursa hiçbir değişiklik kalmaz.
import type { El } from './dagitim.ts'
import type { Rastgele } from './rastgele.ts'

export type Koltuk = 'a' | 'b'
export type OdaAsamasi = 'bekleme' | 'hazirlik' | 'oynaniyor' | 'sonuc' | 'kapali'

export const karsi = (k: Koltuk): Koltuk => (k === 'a' ? 'b' : 'a')

export interface Oyuncu {
  /** Güvenilir oturumdan gelen kimlik. Komut gövdesinden alınmaz. */
  oturum: string
  hazir: boolean
  rovans: boolean
}

export interface ElDurumu {
  id: string
  no: number
  baslayan: Koltuk
  sira: Koltuk
  /** Karıştırılmış kendi tablaları. Sıra değişince korunur. */
  tablalar: Record<Koltuk, string[]>
  /** gizli.a: A'nın kendi karakteri, B'nin tablasındadır. A, gizli.b'yi bulmaya çalışır. */
  gizli: Record<Koltuk, string>
  /** Onaylanmış kapalı kart kümeleri (sıralı). */
  kapali: Record<Koltuk, string[]>
  /** Dahili kayıt: bu elin 200 adayı. Oyuncuya gönderilmez. */
  adaylar: string[]
  hamle: number
  sonuc: null | { kazanan: Koltuk, tahminEden: Koltuk, tahmin: string, dogru: boolean }
}

export interface OdaDurumu {
  id: string
  asama: OdaAsamasi
  /** Ortak sürüm: her başarılı değişiklikte bir artar. */
  surum: number
  koltuklar: Partial<Record<Koltuk, Oyuncu>>
  el: ElDurumu | null
  elSayisi: number
  kapanisNedeni: null | 'sure' | 'ayrildi'
}

export type Komut =
  | { tur: 'katil' }
  | { tur: 'hazir' }
  | { tur: 'devret', elId: string, kapali: readonly string[] }
  | { tur: 'tahmin', elId: string, kapali: readonly string[], aday: string }
  | { tur: 'rovans', elId: string }

/** Dağıtım etkisi: durum geçişinden ayrı, çağıran çözer. */
export interface DagitimEtkisi { tur: 'el-dagit', elNo: number, baslayan: Koltuk | 'rastgele' }

export type HakemHataKodu =
  | 'oda-kapali' | 'oda-dolu' | 'koltuk-yok' | 'asama-uygun-degil' | 'sira-sende-degil' | 'eski-el'
  | 'gecersiz-kapali' | 'gecersiz-aday' | 'kapali-adaya-tahmin'

export class HakemHatasi extends Error {
  readonly kod: HakemHataKodu
  constructor(kod: HakemHataKodu, mesaj?: string) {
    super(mesaj ?? kod)
    this.name = 'HakemHatasi'
    this.kod = kod
  }
}

export interface KomutSonucu {
  durum: OdaDurumu
  etki: DagitimEtkisi | null
  /** Durum değişmediyse false (ör. aynı oturumun ikinci katılımı). */
  degisti: boolean
}

export function odaOlustur(id: string, kurucuOturum: string): OdaDurumu {
  return {
    id, asama: 'bekleme', surum: 1,
    koltuklar: { a: { oturum: kurucuOturum, hazir: false, rovans: false } },
    el: null, elSayisi: 0, kapanisNedeni: null
  }
}

export function koltukBul(d: OdaDurumu, oturum: string): Koltuk | null {
  if (d.koltuklar.a?.oturum === oturum) return 'a'
  if (d.koltuklar.b?.oturum === oturum) return 'b'
  return null
}

const ayni = (d: OdaDurumu): KomutSonucu => ({ durum: d, etki: null, degisti: false })

/** Kapalı kart kümesini doğrular ve sıralı kanonik biçime çevirir. */
function kapaliDogrula(kapali: readonly string[], tabla: readonly string[]): string[] {
  if (!Array.isArray(kapali) || kapali.length > tabla.length) throw new HakemHatasi('gecersiz-kapali', 'Fazla kimlik.')
  const kume = new Set(tabla)
  const gorulen = new Set<string>()
  for (const id of kapali) {
    if (typeof id !== 'string' || !kume.has(id)) throw new HakemHatasi('gecersiz-kapali', 'Tabla dışı kimlik.')
    if (gorulen.has(id)) throw new HakemHatasi('gecersiz-kapali', 'Tekrarlı kimlik.')
    gorulen.add(id)
  }
  return [...gorulen].sort()
}

/**
 * Tek komutu uygular. Oyuncu kimliği yalnız `oturum` parametresinden, yani güvenilir oturumdan gelir.
 * Komut gövdesindeki kazanan, sıra, hedef veya koltuk gibi alanlar okunmaz.
 */
export function komutUygula(onceki: OdaDurumu, oturum: string, komut: Komut): KomutSonucu {
  if (onceki.asama === 'kapali') throw new HakemHatasi('oda-kapali')
  const d: OdaDurumu = structuredClone(onceki)
  const koltuk = koltukBul(d, oturum)
  const bitir = (etki: DagitimEtkisi | null = null): KomutSonucu => {
    d.surum++
    return { durum: d, etki, degisti: true }
  }

  switch (komut.tur) {
    case 'katil': {
      if (koltuk) return ayni(onceki) // aynı oturumun ikinci tıklaması
      if (d.koltuklar.b) throw new HakemHatasi('oda-dolu')
      if (d.asama !== 'bekleme') throw new HakemHatasi('asama-uygun-degil')
      d.koltuklar.b = { oturum, hazir: false, rovans: false }
      d.asama = 'hazirlik'
      return bitir()
    }
    case 'hazir': {
      if (!koltuk) throw new HakemHatasi('koltuk-yok')
      if (d.asama !== 'hazirlik') throw new HakemHatasi('asama-uygun-degil')
      const ben = d.koltuklar[koltuk]!
      if (ben.hazir) return ayni(onceki) // çift tıklama
      ben.hazir = true
      const ikisi = d.koltuklar.a?.hazir === true && d.koltuklar.b?.hazir === true
      return bitir(ikisi ? { tur: 'el-dagit', elNo: 1, baslayan: 'rastgele' } : null)
    }
    case 'devret':
    case 'tahmin': {
      if (!koltuk) throw new HakemHatasi('koltuk-yok')
      if (d.asama !== 'oynaniyor' || !d.el) throw new HakemHatasi('asama-uygun-degil')
      const el = d.el
      if (komut.elId !== el.id) throw new HakemHatasi('eski-el')
      if (el.sira !== koltuk) throw new HakemHatasi('sira-sende-degil')
      const kapali = kapaliDogrula(komut.kapali, el.tablalar[koltuk])
      if (komut.tur === 'devret') {
        el.kapali[koltuk] = kapali
        el.sira = karsi(koltuk)
        el.hamle++
        return bitir()
      }
      const aday = komut.aday
      if (typeof aday !== 'string' || !el.tablalar[koltuk].includes(aday)) throw new HakemHatasi('gecersiz-aday')
      if (kapali.includes(aday)) throw new HakemHatasi('kapali-adaya-tahmin')
      const dogru = aday === el.gizli[karsi(koltuk)]
      el.kapali[koltuk] = kapali
      el.hamle++
      el.sonuc = { kazanan: dogru ? koltuk : karsi(koltuk), tahminEden: koltuk, tahmin: aday, dogru }
      d.asama = 'sonuc'
      for (const o of Object.values(d.koltuklar)) o.rovans = false
      return bitir()
    }
    case 'rovans': {
      if (!koltuk) throw new HakemHatasi('koltuk-yok')
      if (d.asama !== 'sonuc' || !d.el) throw new HakemHatasi('asama-uygun-degil')
      if (komut.elId !== d.el.id) throw new HakemHatasi('eski-el')
      const ben = d.koltuklar[koltuk]!
      if (ben.rovans) return ayni(onceki) // çift tıklama
      ben.rovans = true
      const ikisi = d.koltuklar.a?.rovans === true && d.koltuklar.b?.rovans === true
      return bitir(ikisi ? { tur: 'el-dagit', elNo: d.elSayisi + 1, baslayan: karsi(d.el.baslayan) } : null)
    }
  }
}

/** Dağıtım etkisinin sonucunu uygular: yeni el, temiz kapatmalar, başlangıç sırası. */
export function elBaslat(onceki: OdaDurumu, etki: DagitimEtkisi, dagitim: El, rng: Rastgele): OdaDurumu {
  const hazirlikta = onceki.asama === 'hazirlik' && etki.elNo === 1
  const rovansta = onceki.asama === 'sonuc' && etki.elNo === onceki.elSayisi + 1
  if (!hazirlikta && !rovansta) throw new HakemHatasi('asama-uygun-degil', 'Dağıtım bu duruma ait değil.')
  const d: OdaDurumu = structuredClone(onceki)
  const baslayan: Koltuk = etki.baslayan === 'rastgele' ? (rng(2) === 0 ? 'a' : 'b') : etki.baslayan
  d.el = {
    id: `e${etki.elNo}`,
    no: etki.elNo,
    baslayan,
    sira: baslayan,
    tablalar: { a: [...dagitim.tablalar.a], b: [...dagitim.tablalar.b] },
    gizli: { ...dagitim.gizli },
    kapali: { a: [], b: [] },
    adaylar: [...dagitim.adaylar],
    hamle: 0,
    sonuc: null
  }
  d.elSayisi = etki.elNo
  d.asama = 'oynaniyor'
  for (const o of Object.values(d.koltuklar)) o.rovans = false
  d.surum++
  return d
}

export interface HakemOrtami {
  dagit: () => El
  rng: Rastgele
}

/** Komutu ve varsa dağıtım etkisini tek adımda uygular (sunucunun transaction içinde çağıracağı biçim). */
export function calistir(d: OdaDurumu, oturum: string, komut: Komut, ortam: HakemOrtami): KomutSonucu {
  const s = komutUygula(d, oturum, komut)
  if (!s.etki) return s
  return { durum: elBaslat(s.durum, s.etki, ortam.dagit(), ortam.rng), etki: s.etki, degisti: true }
}

export function odaKapat(onceki: OdaDurumu, neden: 'sure' | 'ayrildi'): OdaDurumu {
  if (onceki.asama === 'kapali') return onceki
  return { ...structuredClone(onceki), asama: 'kapali', kapanisNedeni: neden, surum: onceki.surum + 1 }
}
