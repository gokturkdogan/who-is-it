import { describe, expect, it } from 'vitest'
import { elDagit } from '../../server/game/dagitim.ts'
import { oyuncuGorunumu } from '../../server/game/gorunum.ts'
import {
  calistir, elBaslat, HakemHatasi, karsi, komutUygula, odaKapat, odaOlustur
} from '../../server/game/hakem.ts'
import type { Komut, Koltuk, OdaDurumu } from '../../server/game/hakem.ts'
import { KATALOG } from '../../server/katalog/index.ts'
import { tohumluRastgele } from '../../tools/ortak/tohumlu.ts'
import { gizlilikFarklari } from '../yardim/gizlilik.ts'

const A = 'oturum-a'
const B = 'oturum-b'
const oturumu = (k: Koltuk) => (k === 'a' ? A : B)

function ortam(tohum = 1) {
  const rng = tohumluRastgele(tohum)
  let dagitimSayisi = 0
  return {
    rng,
    dagit: () => { dagitimSayisi++; return elDagit(KATALOG.karakterler, rng) },
    get dagitimSayisi() { return dagitimSayisi }
  }
}

function hataKodu(f: () => unknown): string {
  try {
    f()
  }
  catch (e) {
    if (e instanceof HakemHatasi) return e.kod
    throw e
  }
  return 'hata-yok'
}

/** Hata veren komut durumu değiştirmemeli ve girdiyi bozmamalı. */
function reddedilir(d: OdaDurumu, oturum: string, komut: Komut, kod: string) {
  const once = JSON.stringify(d)
  expect(hataKodu(() => komutUygula(d, oturum, komut))).toBe(kod)
  expect(JSON.stringify(d)).toBe(once)
}

function oyunda(tohum = 1) {
  const o = ortam(tohum)
  let d = odaOlustur('oda1', A)
  d = calistir(d, B, { tur: 'katil' }, o).durum
  d = calistir(d, A, { tur: 'hazir' }, o).durum
  d = calistir(d, B, { tur: 'hazir' }, o).durum
  return { d, o }
}

const siradaki = (d: OdaDurumu) => oturumu(d.el!.sira)
const tabla = (d: OdaDurumu, k: Koltuk) => d.el!.tablalar[k]
const hedefi = (d: OdaDurumu, k: Koltuk) => d.el!.gizli[karsi(k)] // k'nin bulması gereken

describe('hakem: akış', () => {
  it('baştan sona iki el: doğru tahmin, rövanş, yanlış tahmin', () => {
    const basla = oyunda(3)
    const o = basla.o
    let d = basla.d
    expect(d.asama).toBe('oynaniyor')
    expect(o.dagitimSayisi).toBe(1)
    const el1 = d.el!
    const ilk = el1.baslayan
    const ikinci = karsi(ilk)

    // İlk oyuncu hedef olmayan iki kartı kapatıp devreder.
    const kapat = tabla(d, ilk).filter(id => id !== hedefi(d, ilk)).slice(0, 2)
    d = calistir(d, oturumu(ilk), { tur: 'devret', elId: 'e1', kapali: kapat }, o).durum
    expect(d.el!.sira).toBe(ikinci)
    expect(d.el!.tablalar).toStrictEqual(el1.tablalar) // dizilim korunur
    expect(d.el!.kapali[ilk]).toStrictEqual([...kapat].sort())

    d = calistir(d, oturumu(ikinci), { tur: 'devret', elId: 'e1', kapali: [] }, o).durum
    d = calistir(d, oturumu(ilk), { tur: 'tahmin', elId: 'e1', kapali: kapat, aday: hedefi(d, ilk) }, o).durum
    expect(d.asama).toBe('sonuc')
    expect(d.el!.sonuc).toMatchObject({ kazanan: ilk, dogru: true })

    d = calistir(d, A, { tur: 'rovans', elId: 'e1' }, o).durum
    expect(o.dagitimSayisi).toBe(1)
    d = calistir(d, B, { tur: 'rovans', elId: 'e1' }, o).durum
    expect(o.dagitimSayisi).toBe(2)
    expect(d.el!.id).toBe('e2')
    expect(d.el!.baslayan).toBe(ikinci) // başlama hakkı değişir
    expect(d.el!.kapali).toStrictEqual({ a: [], b: [] })
    expect(d.el!.tablalar.a).not.toStrictEqual(el1.tablalar.a)

    // İkinci el: başlayan yanlış adayı seçer, rakip kazanır.
    const bas = d.el!.baslayan
    const yanlis = tabla(d, bas).find(id => id !== hedefi(d, bas))!
    d = calistir(d, oturumu(bas), { tur: 'tahmin', elId: 'e2', kapali: [], aday: yanlis }, o).durum
    expect(d.el!.sonuc).toMatchObject({ kazanan: karsi(bas), dogru: false, tahminEden: bas })
  })

  it('aynı anda iki hazır tek el başlatır, geç gelen hazır reddedilir', () => {
    const { d, o } = oyunda()
    expect(o.dagitimSayisi).toBe(1)
    reddedilir(d, A, { tur: 'hazir' }, 'asama-uygun-degil')
    expect(o.dagitimSayisi).toBe(1)
  })

  it('aynı sürüme eşzamanlı iki hazır: dağıtım yok, çakışma sürümden görülür', () => {
    const o = ortam()
    let d = odaOlustur('oda1', A)
    d = calistir(d, B, { tur: 'katil' }, o).durum
    const ra = calistir(d, A, { tur: 'hazir' }, o)
    const rb = calistir(d, B, { tur: 'hazir' }, o)
    expect(ra.etki).toBeNull()
    expect(rb.etki).toBeNull()
    expect(o.dagitimSayisi).toBe(0)
    // İkisi de aynı yeni sürümü üretir; kalıcılık katmanı ikinci yazımı sürüm karşılaştırmasıyla reddedip yeniden dener.
    expect(ra.durum.surum).toBe(d.surum + 1)
    expect(rb.durum.surum).toBe(d.surum + 1)
    const yeniden = calistir(ra.durum, B, { tur: 'hazir' }, o)
    expect(yeniden.etki?.tur).toBe('el-dagit')
    expect(o.dagitimSayisi).toBe(1)
  })

  it('iki kez tıklama durumu bozmaz', () => {
    const o = ortam()
    let d = odaOlustur('oda1', A)
    d = calistir(d, B, { tur: 'katil' }, o).durum
    const ikinciKatil = calistir(d, B, { tur: 'katil' }, o)
    expect(ikinciKatil.degisti).toBe(false)
    expect(ikinciKatil.durum).toBe(d)
    d = calistir(d, A, { tur: 'hazir' }, o).durum
    expect(calistir(d, A, { tur: 'hazir' }, o).degisti).toBe(false)
    d = calistir(d, B, { tur: 'hazir' }, o).durum
    const s = siradaki(d)
    d = calistir(d, s, { tur: 'devret', elId: 'e1', kapali: [] }, o).durum
    reddedilir(d, s, { tur: 'devret', elId: 'e1', kapali: [] }, 'sira-sende-degil')

    const bas = d.el!.sira
    d = calistir(d, oturumu(bas), { tur: 'tahmin', elId: 'e1', kapali: [], aday: hedefi(d, bas) }, o).durum
    d = calistir(d, A, { tur: 'rovans', elId: 'e1' }, o).durum
    expect(calistir(d, A, { tur: 'rovans', elId: 'e1' }, o).degisti).toBe(false)
    d = calistir(d, B, { tur: 'rovans', elId: 'e1' }, o).durum
    expect(o.dagitimSayisi).toBe(2)
    reddedilir(d, B, { tur: 'rovans', elId: 'e1' }, 'asama-uygun-degil')
  })

  it('geçersiz sıra, eski el ve yabancı oturum reddedilir', () => {
    const { d } = oyunda()
    const bekleyen = oturumu(karsi(d.el!.sira))
    reddedilir(d, bekleyen, { tur: 'devret', elId: 'e1', kapali: [] }, 'sira-sende-degil')
    reddedilir(d, bekleyen, { tur: 'tahmin', elId: 'e1', kapali: [], aday: tabla(d, karsi(d.el!.sira))[0]! }, 'sira-sende-degil')
    reddedilir(d, siradaki(d), { tur: 'devret', elId: 'e0', kapali: [] }, 'eski-el')
    reddedilir(d, 'yabanci', { tur: 'devret', elId: 'e1', kapali: [] }, 'koltuk-yok')
    reddedilir(d, 'ucuncu', { tur: 'katil' }, 'oda-dolu')
  })

  it('kullanıcıdan gelen kazanan, sıra, hedef veya koltuk alanları okunmaz', () => {
    const { d } = oyunda()
    const s = d.el!.sira
    const sahte = { tur: 'devret', elId: 'e1', kapali: [], kazanan: s, sira: s, koltuk: karsi(s), gizli: 'k0001', asama: 'sonuc' } as unknown as Komut
    const sonra = komutUygula(d, oturumu(s), sahte).durum
    expect(sonra.el!.sira).toBe(karsi(s))
    expect(sonra.asama).toBe('oynaniyor')
    expect(sonra.el!.gizli).toStrictEqual(d.el!.gizli)
    expect(sonra.el!.sonuc).toBeNull()
  })
})

describe('hakem: kapatmalar ve tahmin', () => {
  it('fazla, tekrarlı ve tabla dışı kimlik atomik olarak reddedilir', () => {
    const { d } = oyunda()
    const s = d.el!.sira
    const t = tabla(d, s)
    const rakipKarti = tabla(d, karsi(s))[0]!
    reddedilir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: [t[0]!, t[0]!] }, 'gecersiz-kapali')
    reddedilir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: [t[0]!, rakipKarti] }, 'gecersiz-kapali')
    reddedilir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: [...t, t[0]!] }, 'gecersiz-kapali')
  })

  it('kapatılan kart sonraki sırada yeniden açılabilir', () => {
    const o = ortam(5)
    let { d } = oyunda(5)
    const s = d.el!.sira
    const x = tabla(d, s)[3]!
    d = calistir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: [x] }, o).durum
    d = calistir(d, oturumu(karsi(s)), { tur: 'devret', elId: 'e1', kapali: [] }, o).durum
    expect(oyuncuGorunumu(d, s).el!.kapali).toStrictEqual([x])
    d = calistir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: [] }, o).durum
    expect(oyuncuGorunumu(d, s).el!.kapali).toStrictEqual([])
  })

  it('hepsini kapatmak geçerli, ama kapalı adaya tahmin edilemez', () => {
    const { d } = oyunda()
    const s = d.el!.sira
    const t = tabla(d, s)
    const sonra = komutUygula(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: t }).durum
    expect(sonra.el!.kapali[s]).toHaveLength(20)
    reddedilir(d, oturumu(s), { tur: 'tahmin', elId: 'e1', kapali: t, aday: hedefi(d, s) }, 'kapali-adaya-tahmin')
  })

  it('tek açık kart kalınca otomatik sonuç yok', () => {
    const { d } = oyunda()
    const s = d.el!.sira
    const kapat = tabla(d, s).filter(id => id !== hedefi(d, s))
    const sonra = komutUygula(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: kapat }).durum
    expect(sonra.asama).toBe('oynaniyor')
    expect(sonra.el!.sonuc).toBeNull()
  })

  it('tahmin yalnız kendi tablasından ve geri alınamaz', () => {
    const { d } = oyunda()
    const s = d.el!.sira
    reddedilir(d, oturumu(s), { tur: 'tahmin', elId: 'e1', kapali: [], aday: tabla(d, karsi(s))[0]! }, 'gecersiz-aday')
    const bitti = komutUygula(d, oturumu(s), { tur: 'tahmin', elId: 'e1', kapali: [], aday: hedefi(d, s) }).durum
    reddedilir(bitti, oturumu(s), { tur: 'tahmin', elId: 'e1', kapali: [], aday: hedefi(d, s) }, 'asama-uygun-degil')
    reddedilir(bitti, oturumu(karsi(s)), { tur: 'devret', elId: 'e1', kapali: [] }, 'asama-uygun-degil')
  })

  it('kapanmış oda komut almaz, dağıtım yanlış aşamaya uygulanamaz', () => {
    const { d, o } = oyunda()
    const kapali = odaKapat(d, 'sure')
    reddedilir(kapali, A, { tur: 'hazir' }, 'oda-kapali')
    expect(hataKodu(() => elBaslat(d, { tur: 'el-dagit', elNo: 2, baslayan: 'a' }, o.dagit(), o.rng))).toBe('asama-uygun-degil')
  })
})

describe('oyuncu görünümü ve gizlilik', () => {
  function karisikDurum() {
    const o = ortam(8)
    let { d } = oyunda(8)
    const s = d.el!.sira
    d = calistir(d, oturumu(s), { tur: 'devret', elId: 'e1', kapali: tabla(d, s).slice(0, 4) }, o).durum
    d = calistir(d, oturumu(karsi(s)), { tur: 'devret', elId: 'e1', kapali: tabla(d, karsi(s)).slice(5, 8) }, o).durum
    return d
  }

  it('iki yönde de rakibin gizli bilgisi değişince görünüm birebir aynı', () => {
    const d = karisikDurum()
    expect(gizlilikFarklari(oyuncuGorunumu, d, 'a')).toStrictEqual([])
    expect(gizlilikFarklari(oyuncuGorunumu, d, 'b')).toStrictEqual([])
  })

  it('hedef işareti eklenmiş hatalı görünümü yakalar', () => {
    const d = karisikDurum()
    const isaretli = (v: OdaDurumu, k: Koltuk) => {
      const g = oyuncuGorunumu(v, k)
      return { ...g, el: { ...g.el!, tabla: g.el!.tabla.map(c => ({ ...c, hedef: c.id === v.el!.gizli[karsi(k)] })) } }
    }
    const hedefOnde = (v: OdaDurumu, k: Koltuk) => {
      const g = oyuncuGorunumu(v, k)
      const h = v.el!.gizli[karsi(k)]
      return { ...g, el: { ...g.el!, tabla: [...g.el!.tabla].sort((x, y) => Number(y.id === h) - Number(x.id === h)) } }
    }
    const rakipSayisi = (v: OdaDurumu, k: Koltuk) => ({ ...oyuncuGorunumu(v, k), rakipKapali: v.el!.kapali[karsi(k)].length })
    // Gerçek hedefin kendisiyle değiştirildiği durum dışındaki 19 değişiklik de yakalanır.
    expect(gizlilikFarklari(isaretli, d, 'a')).toHaveLength(19)
    expect(gizlilikFarklari(hedefOnde, d, 'a').length).toBeGreaterThan(0)
    expect(gizlilikFarklari(rakipSayisi, d, 'b').some(f => f.startsWith('rakip-kapali'))).toBe(true)
  })

  it('görünüm yalnız izinli alanları taşır', () => {
    const d = karisikDurum()
    const g = oyuncuGorunumu(d, 'a')
    expect(Object.keys(g).sort()).toStrictEqual(['ben', 'el', 'kapanisNedeni', 'oda', 'rakip'])
    expect(Object.keys(g.el!).sort()).toStrictEqual(['baslayanBen', 'id', 'kapali', 'karakterim', 'no', 'siraBende', 'sonuc', 'tabla'])
    expect(g.el!.tabla).toHaveLength(20)
    expect(g.el!.tabla.map(c => c.id)).toStrictEqual(d.el!.tablalar.a)
    expect(g.el!.karakterim.id).toBe(d.el!.gizli.a)
    expect(g.el!.sonuc).toBeNull()
    expect(JSON.stringify(g)).not.toMatch(/adaylar|oturum|hamle|gizli|kazanan"/)
  })

  it('sonuçta yalnız iki karakter ve kazanan açılır', () => {
    const o = ortam(8)
    let d = karisikDurum()
    const s = d.el!.sira
    d = calistir(d, oturumu(s), { tur: 'tahmin', elId: 'e1', kapali: [], aday: hedefi(d, s) }, o).durum
    for (const k of ['a', 'b'] as const) {
      const g = oyuncuGorunumu(d, k)
      expect(g.el!.sonuc!.rakipKarakteri.id).toBe(d.el!.gizli[karsi(k)])
      expect(g.el!.sonuc!.kazananBen).toBe(k === s)
      expect(g.el!.kapali).toStrictEqual([...d.el!.kapali[k]].sort())
      expect(gizlilikFarklari((v, kk) => ({ ...oyuncuGorunumu(v, kk), el: { ...oyuncuGorunumu(v, kk).el!, sonuc: null } }), d, k)
        .filter(f => !f.startsWith('hedef'))).toStrictEqual([])
    }
  })
})
