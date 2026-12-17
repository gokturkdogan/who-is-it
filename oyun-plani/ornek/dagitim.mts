/**
 * Kim Saklı? • Yalnızca çevrimdışı dağıtım deneyi. Node 24, haricî paket yok.
 * Çalıştırma: node oyun-plani/ornek/dagitim.mts 10000
 * Oyun sunucusuna veya tarayıcıya aktarma. Üretimde crypto.randomInt ile
 * sunucu tarafında tarafsız seçim yap. Bu dosyada model, ağ ve oturum yoktur.
 */
import assert from "node:assert/strict"

type Kart = {
  id: number
  sapka: boolean
  gozluk: "yok" | "yuvarlak" | "köşeli"
  kupe: boolean
  yuzKili: "yok" | "bıyık" | "sakal"
  sac: string
  sacRenk: string
  yaka: string
  ustRenk: string
}
type Rastgele = (ust: number) => number

function tekrarliRng(seed: number): Rastgele {
  let s = seed >>> 0
  return (ust) => {
    assert.ok(Number.isInteger(ust) && ust > 0)
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return Math.floor((s >>> 0) * ust / 4294967296)
  }
}
function karistir<T>(v: readonly T[], rng: Rastgele): T[] {
  const sonuc = [...v]
  for (let i = sonuc.length - 1; i > 0; i--) {
    const j = rng(i + 1)
    const tmp = sonuc[i]!
    sonuc[i] = sonuc[j]!
    sonuc[j] = tmp
  }
  return sonuc
}
function adet<T>(v: readonly T[], f: (x: T) => boolean): number {
  return v.reduce((n, x) => n + Number(f(x)), 0)
}
function imza(k: Kart): string {
  // Şapka altında görünmeyen saçı ve küçük aksesuarları ayırt edici sayma.
  return [k.sapka ? "şapka" : k.sac, k.sapka ? "-" : k.sacRenk,
    k.gozluk, k.yuzKili, k.yaka, k.ustRenk].join("|")
}
function katalogOlustur(rng: Rastgele): Kart[] {
  const sira = () => karistir(Array.from({ length: 500 }, (_, i) => i), rng)
  const [sapka, goz, kupe, kil] = [sira(), sira(), sira(), sira()] as const
  const kullanilan = new Set<string>()
  const tum: Kart[] = []
  const sec = <T>(d: T[]) => d[rng(d.length)]!
  for (let i = 0; i < 500; i++) {
    for (let deneme = 0; ; deneme++) {
      if (deneme >= 500) throw new Error("Özellik kombinasyonu bulunamadı")
      const k: Kart = {
        id: i + 1, sapka: sapka[i]! < 20,
        gozluk: goz[i]! < 100 ? "yuvarlak" : goz[i]! < 200 ? "köşeli" : "yok",
        kupe: kupe[i]! < 150,
        yuzKili: kil[i]! < 60 ? "bıyık" : kil[i]! < 150 ? "sakal" : "yok",
        sac: sec(["kısa", "kıvırcık", "topuz", "küt", "uzun dalgalı"]),
        sacRenk: sec(["koyu kahve", "sarı", "kızıl", "gümüş"]),
        yaka: sec(["bisiklet", "V", "gömlek"]),
        ustRenk: sec(["lacivert", "mercan", "hardal", "yeşil", "krem"]),
      }
      const key = imza(k)
      if (kullanilan.has(key)) continue
      kullanilan.add(key)
      tum.push(k)
      break
    }
  }
  return tum
}
function farkli(a: Kart, b: Kart): boolean {
  const sacGorunur = !a.sapka && !b.sapka
  const bicim = Number(a.sapka !== b.sapka) + Number(sacGorunur && a.sac !== b.sac)
    + Number(a.gozluk !== b.gozluk) + Number(a.yuzKili !== b.yuzKili)
    + Number(a.yaka !== b.yaka)
  const renk = Number(sacGorunur && a.sacRenk !== b.sacRenk) + Number(a.ustRenk !== b.ustRenk)
  return bicim >= 1 && bicim + renk >= 2
}
const sinir = (n: number, alt: number, ust: number) => n >= alt && n <= ust
const gozluklu = (k: Kart) => k.gozluk !== "yok"
const yuzKilli = (k: Kart) => k.yuzKili !== "yok"
function dengeli(t: Kart[]): boolean {
  return t.length === 20 && sinir(adet(t, gozluklu), 6, 10)
    && sinir(adet(t, yuzKilli), 4, 9) && sinir(adet(t, k => k.kupe), 4, 9)
    && sinir(adet(t, k => k.yaka === "gömlek"), 6, 10)
    && new Set(t.map(k => k.ustRenk)).size >= 4
}
function tabla(havuz: Kart[], rng: Rastgele): Kart[] {
  const zar = rng(10)
  const sapkaKotasi = zar < 3 ? 0 : zar < 9 ? 1 : 2
  // %30 sıfır, %60 bir, %10 iki. Beklenen değer 0,8 = 20 × 20/500.
  const sapkali = havuz.filter(k => k.sapka)
  const diger = havuz.filter(k => !k.sapka)
  if (sapkali.length < sapkaKotasi || diger.length < 20 - sapkaKotasi)
    throw new Error("Yetersiz aday")
  for (let tur = 0; tur < 96; tur++) {
    const t: Kart[] = []
    for (const k of karistir(sapkali, rng)) {
      if (t.length === sapkaKotasi) break
      if (t.every(p => farkli(p, k))) t.push(k)
    }
    if (t.length !== sapkaKotasi) continue
    for (const k of karistir(diger, rng)) {
      if (t.every(p => farkli(p, k))) t.push(k)
      if (t.length === 20) break
    }
    if (dengeli(t)) return karistir(t, rng)
  }
  throw new Error("Dengeli tabla bulunamadı")
}
function elDağıt(tum: Kart[], rng: Rastgele) {
  const havuz = [...karistir(tum.filter(k => k.sapka), rng).slice(0, 8),
    ...karistir(tum.filter(k => !k.sapka), rng).slice(0, 192)]
  assert.equal(havuz.length, 200)
  const a = tabla(havuz, rng)
  const kullanildi = new Set(a.map(k => k.id))
  const b = tabla(havuz.filter(k => !kullanildi.has(k.id)), rng)
  // Tekrarlı deneyde de doğru cevapları SON adımda seç.
  return { havuz, a, b, sirA: b[rng(20)]!, sirB: a[rng(20)]! }
}
const n = Number(process.argv[2] ?? "10000")
assert.ok(Number.isSafeInteger(n) && n > 0 && n <= 100000, "El sayısı 1 ile 100000 arasında olmalı")
const rng = tekrarliRng(924178)
const tum = katalogOlustur(tekrarliRng(8391047))
assert.equal(new Set(tum.map(k => k.id)).size, 500)
assert.equal(new Set(tum.map(imza)).size, 500)
assert.equal(adet(tum, k => k.sapka), 20)
assert.equal(adet(tum, gozluklu), 200)
assert.equal(adet(tum, k => k.kupe), 150)
assert.equal(adet(tum, yuzKilli), 150)
assert.throws(() => tabla(tum.slice(0, 12), rng), /Yetersiz aday/)
const yerler = Array<number>(20).fill(0)
const sapkaDagilimi = [0, 0, 0]
const secilen = new Set<number>()
const artir = (d: number[], i: number) => { d[i] = d[i]! + 1 }
for (let i = 0; i < n; i++) {
  const { havuz, a, b, sirA, sirB } = elDağıt(tum, rng)
  const h = new Set(havuz.map(k => k.id))
  assert.equal(h.size, 200)
  assert.equal(adet(havuz, k => k.sapka), 8)
  assert.equal(new Set([...a, ...b].map(k => k.id)).size, 40)
  assert.notEqual(sirA.id, sirB.id)
  for (const [t, cevap, kendi] of [[a, sirB, sirA], [b, sirA, sirB]] as const) {
    assert.ok(dengeli(t) && t.every(k => h.has(k.id)))
    assert.equal(adet(t, k => k.id === cevap.id), 1)
    assert.equal(adet(t, k => k.id === kendi.id), 0)
    const adetSapka = adet(t, k => k.sapka)
    assert.ok(sinir(adetSapka, 0, 2))
    artir(sapkaDagilimi, adetSapka)
    artir(yerler, t.indexOf(cevap))
    secilen.add(cevap.id)
    for (let p = 0; p < 20; p++) {
      for (let q = 0; q < p; q++) assert.ok(farkli(t[p]!, t[q]!))
    }
  }
}
console.log(JSON.stringify({
  sonuc: "GEÇTİ", el: n, tabla: 2 * n, benzersizOzellikImzasi: new Set(tum.map(imza)).size,
  sapkali: adet(tum, k => k.sapka), farkliGizliSecim: secilen.size,
  tabladakiSapkaSayisi_0_1_2: sapkaDagilimi, hedefKonumFrekansi_1_20: yerler,
  kapsam: "Sentetik veri ve değişmezler. 3B görünüş, gerçek oyun, ağ ve güvenlik testi içermez."
}, null, 2))
