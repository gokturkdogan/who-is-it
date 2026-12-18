import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { adAnahtari } from '../../shared/katalog.ts'
import { cizimTanimi, KATALOG } from '../../server/katalog/index.ts'
import { katalogDogrula, karakterHatalari } from '../../server/katalog/dogrula.ts'
import { ayrisir, gorunumImzasi, ipuclari } from '../../server/katalog/imza.ts'
import type { Karakter, Katalog } from '../../server/katalog/tipler.ts'
import { GENEL_YOL, genelMetin, katalogUret } from '../../tools/characters/katalog/uret.ts'

const kopya = <T>(x: T): T => structuredClone(x)
const ilk = (f: (k: Karakter) => boolean) => kopya(KATALOG.karakterler.find(f)!)

describe('katalog v1', () => {
  it('500 tarif tüm kotalarla geçerli', () => {
    expect(katalogDogrula(KATALOG)).toStrictEqual([])
    expect(KATALOG.karakterler).toHaveLength(500)
  })

  it('üretici deterministik ve kayıtlı dosyayla aynı', () => {
    expect(genelMetin(katalogUret().katalog)).toBe(readFileSync(GENEL_YOL, 'utf8'))
  })

  it('onaylı model yalnız onay kaydından gelir; tarif sayısı onay sayılmaz', () => {
    const kayit = JSON.parse(readFileSync('tools/characters/katalog/onay.v1.json', 'utf8')) as { onayli: string[], insanOnayi: boolean, telefonKontrolu: string }
    const onayli = KATALOG.karakterler.filter(k => k.model.durum === 'onayli').map(k => k.id)
    expect(onayli).toStrictEqual(KATALOG.karakterler.map(k => k.id).filter(id => kayit.onayli.includes(id)))
    expect(new Set(kayit.onayli).size).toBe(kayit.onayli.length)
    expect(kayit.insanOnayi).toBe(false)
    expect(kayit.telefonKontrolu).toMatch(/^bekliyor/)
  })

  it('istemci tanımı yalnız çizim alanlarını taşır', () => {
    const t = cizimTanimi(KATALOG.karakterler[0]!)
    expect(Object.keys(t).sort()).toStrictEqual(['ad', 'id', 'model', 'surum'])
    expect(JSON.stringify(t)).not.toMatch(/gozluk|sapka|kupe|ipucu|yuz|mpfb|lisans/)
  })
})

describe('Türkçe ad anahtarı', () => {
  it('büyük/küçük harf ve Unicode biçiminden bağımsız', () => {
    expect(adAnahtari('IŞIL')).toBe(adAnahtari('ışıl'))
    expect(adAnahtari('İPEK')).toBe(adAnahtari('ipek'))
    expect(adAnahtari('Gül')).toBe(adAnahtari('Gül'))
    expect(adAnahtari('  Ayşe ')).toBe(adAnahtari('ayşe'))
  })

  it('i ile ı farklı harftir', () => {
    expect(adAnahtari('İlker')).not.toBe(adAnahtari('Ilker'))
  })
})

describe('yanlış etiket', () => {
  it('kulağı örten saçta küpe reddedilir', () => {
    const k = ilk(x => x.sac.bicim === 'uzun' && !x.sapka)
    k.kupe = 'halka'
    expect(karakterHatalari(k).join()).toMatch(/küpe saç altında/)
  })

  it('ipucu listesi özelliklerle uyuşmazsa reddedilir', () => {
    const k = ilk(x => x.gozluk === 'yok')
    k.ipuclari = [...k.ipuclari, 'gozluk:yuvarlak']
    expect(karakterHatalari(k).join()).toMatch(/ipuçları/)
  })

  it('kadın görünümünde yüz kılı ve kel saçta ton reddedilir', () => {
    const a = ilk(x => x.yuz.cinsiyetGorunumu === 'kadin')
    a.yuzKili = 'sakal'
    a.ipuclari = ipuclari(a)
    expect(karakterHatalari(a).join()).toMatch(/yüz kılı/)
    const b = ilk(x => x.sac.bicim === 'kel')
    b.sac.ton = 'siyah'
    expect(karakterHatalari(b).join()).toMatch(/saç tonu/)
  })

  it('kota ve tekil yüz bozulursa reddedilir', () => {
    const katalog: Katalog = kopya(KATALOG)
    const sapkali = katalog.karakterler.find(k => k.sapka)!
    sapkali.sapka = false
    sapkali.ipuclari = ipuclari(sapkali)
    katalog.karakterler[1]!.yuz = kopya(katalog.karakterler[0]!.yuz)
    const hatalar = katalogDogrula(katalog).join('\n')
    expect(hatalar).toMatch(/kota şapka: 19/)
    expect(hatalar).toMatch(/yüz geometrisi çakışması/)
  })
})

describe('görünür fark kuralı', () => {
  const taban = ilk(x => !x.sapka && x.gozluk === 'yok' && x.kupe === 'yok' && x.sac.bicim === 'kisa')

  it('yalnız renk farkı yetmez', () => {
    const b = kopya(taban)
    b.ustRengi = taban.ustRengi === 'mavi' ? 'kirmizi' : 'mavi'
    b.sac.ton = taban.sac.ton === 'siyah' ? 'sari' : 'siyah'
    expect(ayrisir(taban, b)).toBe(false)
  })

  it('küçük aksesuar ve renk tek başına biçim farkı sayılmaz', () => {
    const b = kopya(taban)
    b.kupe = 'tas'
    b.ustRengi = taban.ustRengi === 'mavi' ? 'kirmizi' : 'mavi'
    expect(ayrisir(taban, b)).toBe(false)
  })

  it('biçim + renk farkı yeter', () => {
    const b = kopya(taban)
    b.gozluk = 'yuvarlak'
    b.ustRengi = taban.ustRengi === 'mavi' ? 'kirmizi' : 'mavi'
    expect(ayrisir(taban, b)).toBe(true)
  })

  it('şapka altındaki saç ayırt edici değildir', () => {
    const a = kopya(taban)
    a.sapka = true
    const b = kopya(a)
    b.sac = { bicim: 'uzun', ton: 'kizil' }
    expect(gorunumImzasi(a)).toBe(gorunumImzasi(b))
    expect(ayrisir(a, b)).toBe(false)
  })

  it('sayısal kimlik ve ad imzaya girmez', () => {
    const b = kopya(taban)
    b.id = 'k9999'
    b.ad = 'Başka'
    expect(gorunumImzasi(b)).toBe(gorunumImzasi(taban))
  })
})
