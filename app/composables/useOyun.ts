import type { OyuncuGorunumu } from '#shared/gorunum'
import { OyunHatasi } from '~/oyun/istemci'
import type { IstemciKomutu, OyunIstemcisi, OyunYaniti } from '~/oyun/istemci'

export type OyunModu = 'eleme' | 'incele' | 'tahmin'

const HATA_METNI: Record<string, string> = {
  'sira-sende-degil': 'Sıra arkadaşında.',
  'eski-el': 'Bu el bitti. Görünüm yenilendi.',
  'eski-surum': 'Bu sıra başka bir yerde değişti. Görünüm yenilendi.',
  'kapali-adaya-tahmin': 'Kapalı karta tahmin edilemez.',
  'gecersiz-kapali': 'Kart seçimi geçersiz. Görünüm yenilendi.',
  'oda-dolu': 'Oda dolu.',
  'oda-kapali': 'Oda kapandı.',
  'cok-fazla-istek': 'Çok sık istek gönderildi. Biraz bekle.'
}
const BAGLANTI_KOMUT = 'Bağlantı kesildi. Seçimlerin bu sekmede duruyor.'
const BAGLANTI_IZLEME = 'Bağlantı kesildi. Yeniden deneniyor…'

/** Bekleme aralıkları (ms): lobi ve rakip sırası sık, kendi sıram seyrek, rövanş arası orta. */
export const ARALIK = {
  lobi: [1500, 2000],
  rakipSirasi: [1500, 2000],
  benimSiram: [8000, 12000],
  sonuc: [3000, 5000]
} as const
const AZAMI_BEKLEME = 60_000
/**
 * Sessiz oda: oda sürümü değişmeden ve oyuncu bir şey yapmadan geçen süre.
 * 5 dakikadan sonra sorgu 4 kat seyrekleşir, 20 dakikadan sonra durur ("Yenile" ile ya da sekmeye dönünce sürer).
 */
export const SESSIZ = { yavasla: 5 * 60_000, carpan: 4, dur: 20 * 60_000 } as const

interface Taslak { v: 1, oda: string, el: string, koltuk: string, surum: number, kapali: string[] }
interface Bekleyen { v: 1, oda: string, el: string, koltuk: string, surum: number, komut: IstemciKomutu, requestId: string }

function oku<T>(anahtar: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(anahtar) ?? 'null') as T | null
  }
  catch {
    return null
  }
}
const yaz = (anahtar: string, deger: unknown) => {
  try {
    sessionStorage.setItem(anahtar, JSON.stringify(deger))
  }
  catch { /* depolama kapalıysa taslak yalnız bellekte kalır */ }
}
const sil = (anahtar: string) => {
  try {
    sessionStorage.removeItem(anahtar)
  }
  catch { /* yok say */ }
}
const yeniKimlik = () => crypto.randomUUID().replaceAll('-', '')

/**
 * Bir oyuncunun yerel durumu. Kapatmalar sıra boyunca yerel taslaktır (sekme bazlı sessionStorage);
 * devir veya tahminde tek komutla gider. Tek durum izleyici aşamaya göre aralık seçer.
 */
export function useOyun(istemci: OyunIstemcisi, anahtar = 'yerel') {
  const TASLAK = `ks:taslak:${anahtar}`
  const BEKLEYEN = `ks:bekleyen:${anahtar}`

  const gorunum = shallowRef<OyuncuGorunumu | null>(null)
  const katilabilir = ref(false)
  const yuklendi = ref(false)
  const gonderiliyor = ref(false)
  const bitti = ref<null | 'sure'>(null)
  const duyuru = ref('')
  const uyari = ref('')
  /** Uzun süre değişmeyen odada sorgu durdu. */
  const sessiz = ref(false)
  let sonDegisim = Date.now()
  let sonSurum = -1
  function hareketVar() {
    sonDegisim = Date.now()
    if (!sessiz.value) return
    sessiz.value = false
    planla() // durmuş sorgu yeniden başlar
  }
  const mod = ref<OyunModu>('eleme')
  const taslak = ref<Set<string>>(new Set())
  const geriYigini = ref<string[]>([])
  const tahminAdayi = ref<string | null>(null)
  const incelenen = ref<string | null>(null)
  const bekleyenVar = ref(false)

  const el = computed(() => gorunum.value?.el ?? null)
  const siraBende = computed(() => gorunum.value?.oda.asama === 'oynaniyor' && el.value?.siraBende === true)
  const acikSayisi = computed(() => (el.value ? el.value.tabla.length - taslak.value.size : 0))
  const hepsiKapali = computed(() => Boolean(el.value) && acikSayisi.value === 0)
  const kart = (id: string | null) => el.value?.tabla.find(k => k.id === id) ?? null

  // --- Taslak (sekme bazlı, yalnız kapalı aday kimlikleri) -----------------
  function taslakKaydet() {
    const g = gorunum.value
    if (!g?.el || !siraBende.value) return
    yaz(TASLAK, { v: 1, oda: g.oda.id, el: g.el.id, koltuk: g.ben.koltuk, surum: g.oda.surum, kapali: [...taslak.value].sort() } satisfies Taslak)
  }
  /** Aynı oda, el, koltuk ve dayanak sürüm hâlâ geçerliyse taslağı geri getirir; değilse siler. */
  function taslakGeriGetir(g: OyuncuGorunumu): Set<string> | null {
    const t = oku<Taslak>(TASLAK)
    if (!t || t.v !== 1 || !g.el) return null
    const tabla = new Set(g.el.tabla.map(k => k.id))
    const gecerli = t.oda === g.oda.id && t.el === g.el.id && t.koltuk === g.ben.koltuk && t.surum === g.oda.surum
      && Array.isArray(t.kapali) && t.kapali.every(id => tabla.has(id))
    if (!gecerli) {
      sil(TASLAK)
      return null
    }
    return new Set(t.kapali)
  }

  function uygula(y: OyunYaniti) {
    const onceki = gorunum.value
    const g = y.gorunum
    // Gecikmiş eski yanıt son durumu ezmez.
    if (onceki && g && g.oda.id === onceki.oda.id && g.oda.surum < onceki.oda.surum) return
    katilabilir.value = y.katilabilir
    if (g && g.oda.surum !== sonSurum) {
      sonSurum = g.oda.surum
      hareketVar()
    }
    gorunum.value = g
    yuklendi.value = true
    if (!g?.el) return
    const yeniEl = onceki?.el?.id !== g.el.id
    const siraYeniGeldi = g.el.siraBende && (!onceki?.el?.siraBende || yeniEl)
    if (g.oda.asama !== 'oynaniyor' || !g.el.siraBende) {
      taslak.value = new Set(g.el.kapali)
      geriYigini.value = []
      sil(TASLAK)
    }
    else if (siraYeniGeldi) {
      taslak.value = taslakGeriGetir(g) ?? new Set(g.el.kapali)
      geriYigini.value = []
    }
    if (yeniEl) {
      mod.value = 'eleme'
      tahminAdayi.value = null
      incelenen.value = null
    }
    if (onceki?.el && onceki.el.siraBende !== g.el.siraBende && g.oda.asama === 'oynaniyor') {
      duyuru.value = g.el.siraBende ? 'Sıra sende.' : 'Sıra arkadaşına geçti.'
    }
    if (g.oda.asama === 'sonuc' && onceki?.oda.asama !== 'sonuc') {
      duyuru.value = g.el.sonuc?.kazananBen ? 'Kazandın.' : 'Arkadaşın kazandı.'
    }
  }

  // --- Tek durum izleyici ------------------------------------------------
  let zaman: ReturnType<typeof setTimeout> | null = null
  let ucusta = false
  let hataSayisi = 0
  let calisiyor = false

  function aralik(): readonly [number, number] | null {
    const g = gorunum.value
    if (bitti.value || g?.oda.asama === 'kapali') return null
    if (!g || g.oda.asama === 'bekleme' || g.oda.asama === 'hazirlik') return ARALIK.lobi
    if (g.oda.asama === 'sonuc') return ARALIK.sonuc
    return g.el?.siraBende ? ARALIK.benimSiram : ARALIK.rakipSirasi
  }

  function planla() {
    if (zaman) clearTimeout(zaman)
    zaman = null
    const a = aralik()
    if (!calisiyor || !a || document.visibilityState !== 'visible') return
    const durgun = Date.now() - sonDegisim
    if (durgun >= SESSIZ.dur) {
      sessiz.value = true // boş ya da terk edilmiş oda: sunucuya çağrı yok
      return
    }
    const carpan = durgun >= SESSIZ.yavasla ? SESSIZ.carpan : 1
    const temel = (a[0] + Math.random() * (a[1] - a[0])) * carpan // küçük rastgele gecikme
    zaman = setTimeout(() => void tik(), Math.min(AZAMI_BEKLEME, temel * 2 ** hataSayisi))
  }

  async function tik() {
    if (ucusta) return // tek uçuşta istek
    ucusta = true
    try {
      uygula(await istemci.gorunumAl())
      if (hataSayisi) uyari.value = ''
      hataSayisi = 0
      await bekleyeniUzlastir()
    }
    catch (e) {
      const kod = e instanceof OyunHatasi ? e.kod : 'baglanti'
      if (kod === 'oda-suresi-doldu') {
        bitti.value = 'sure'
      }
      else {
        hataSayisi = Math.min(hataSayisi + 1, 5) // artan bekleme
        uyari.value = HATA_METNI[kod] ?? BAGLANTI_IZLEME
      }
    }
    finally {
      ucusta = false
      planla()
    }
  }

  const yenile = () => {
    hareketVar()
    return tik()
  }

  function gorunurluk() {
    if (document.visibilityState === 'visible') void yenile() // dönüşte hemen güncelle
    else if (zaman) {
      clearTimeout(zaman) // görünmez sekmede dur
      zaman = null
    }
  }
  const cevrimici = () => void tik()

  // --- Komutlar ----------------------------------------------------------
  async function gonder(k: IstemciKomutu, secenek: { requestId?: string, revision?: number } = {}) {
    if (gonderiliyor.value) return
    gonderiliyor.value = true
    hareketVar()
    uyari.value = ''
    try {
      uygula(await istemci.komut(k, secenek))
      return true
    }
    catch (e) {
      const kod = e instanceof OyunHatasi ? e.kod : 'baglanti'
      if (kod === 'oda-suresi-doldu') bitti.value = 'sure'
      uyari.value = HATA_METNI[kod] ?? (kod === 'baglanti' ? BAGLANTI_KOMUT : 'İşlem yapılamadı.')
      if (kod !== 'baglanti') void tik()
      return kod
    }
    finally {
      gonderiliyor.value = false
    }
  }

  /** Devir ve tahmin: tek komut, aynı requestId ve aynı gövde kayıp yanıtta yeniden gönderilir. */
  async function siraKomutu(k: Extract<IstemciKomutu, { tur: 'devret' | 'tahmin' }>) {
    const g = gorunum.value
    if (!g?.el) return
    const b: Bekleyen = { v: 1, oda: g.oda.id, el: g.el.id, koltuk: g.ben.koltuk, surum: g.oda.surum, komut: k, requestId: yeniKimlik() }
    yaz(BEKLEYEN, b)
    bekleyenVar.value = true
    await bekleyeniGonder(b)
  }

  async function bekleyeniGonder(b: Bekleyen) {
    const sonuc = await gonder(b.komut, { requestId: b.requestId, revision: b.surum })
    if (sonuc === 'baglanti') return // seçimler bu sekmede kalır
    sil(BEKLEYEN)
    bekleyenVar.value = false
    if (sonuc === true) sil(TASLAK)
  }

  /** Yenileme veya bağlantı dönüşünde bekleyen komutu uzlaştırır. */
  async function bekleyeniUzlastir() {
    const b = oku<Bekleyen>(BEKLEYEN)
    const g = gorunum.value
    if (!b || !g?.el || gonderiliyor.value) return
    const ayniSira = b.oda === g.oda.id && b.el === g.el.id && b.koltuk === g.ben.koltuk && b.surum === g.oda.surum && g.el.siraBende
    if (!ayniSira) {
      // Sıra zaten değişti (komut uygulanmış ya da başka sekmede geçilmiş): tekrar göndermeye gerek yok.
      sil(BEKLEYEN)
      bekleyenVar.value = false
      return
    }
    bekleyenVar.value = true
    await bekleyeniGonder(b)
  }

  async function tekrarDene() {
    const b = oku<Bekleyen>(BEKLEYEN)
    if (b) await bekleyeniGonder(b)
    else await tik()
  }

  function dokun(id: string) {
    hareketVar()
    const k = kart(id)
    if (!k || !el.value) return
    if (mod.value === 'incele') {
      incelenen.value = id
      return
    }
    if (mod.value === 'tahmin') {
      if (!siraBende.value || gonderiliyor.value) return
      if (taslak.value.has(id)) {
        uyari.value = `${k.ad} kapalı. Tahmin için önce aç.`
        return
      }
      tahminAdayi.value = id
      return
    }
    if (!siraBende.value) {
      uyari.value = 'Sıra arkadaşında. Kartları inceleyebilirsin.'
      return
    }
    if (gonderiliyor.value || bekleyenVar.value) return // gönderim sürerken taslak kilitli
    uyari.value = ''
    const yeni = new Set(taslak.value)
    if (yeni.has(id)) yeni.delete(id)
    else yeni.add(id)
    taslak.value = yeni
    geriYigini.value = [...geriYigini.value, id]
    taslakKaydet()
    duyuru.value = `${k.ad} ${yeni.has(id) ? 'kapandı' : 'açıldı'}. ${el.value.tabla.length - yeni.size} açık kart.`
  }

  function geriAl() {
    const yigin = [...geriYigini.value]
    const id = yigin.pop()
    if (!id || gonderiliyor.value || bekleyenVar.value) return
    const yeni = new Set(taslak.value)
    if (yeni.has(id)) yeni.delete(id)
    else yeni.add(id)
    taslak.value = yeni
    geriYigini.value = yigin
    taslakKaydet()
    duyuru.value = `Geri alındı: ${kart(id)?.ad ?? ''} ${yeni.has(id) ? 'kapalı' : 'açık'}.`
  }

  const siraVer = () => el.value && siraKomutu({ tur: 'devret', elId: el.value.id, kapali: [...taslak.value].sort() })
  const tahminOnayla = async () => {
    if (!el.value || !tahminAdayi.value) return
    const aday = tahminAdayi.value
    tahminAdayi.value = null
    mod.value = 'eleme'
    await siraKomutu({ tur: 'tahmin', elId: el.value.id, kapali: [...taslak.value].sort(), aday })
  }
  /** Vazgeç: taslak ve kapatmalar korunur. */
  const vazgec = () => {
    tahminAdayi.value = null
    mod.value = 'eleme'
  }
  const katil = () => gonder({ tur: 'katil' })
  const hazir = () => gonder({ tur: 'hazir' })
  const rovans = () => el.value && gonder({ tur: 'rovans', elId: el.value.id })

  function baslat() {
    calisiyor = true
    document.addEventListener('visibilitychange', gorunurluk)
    window.addEventListener('online', cevrimici)
    void tik()
  }
  function durdur() {
    calisiyor = false
    if (zaman) clearTimeout(zaman)
    zaman = null
    document.removeEventListener('visibilitychange', gorunurluk)
    window.removeEventListener('online', cevrimici)
  }
  // Komut sonrası izleme aralığını yeni aşamaya göre hemen ayarla.
  watch(() => [gorunum.value?.oda.asama, gorunum.value?.el?.siraBende, bitti.value], () => {
    if (calisiyor && !ucusta) planla()
  })

  return {
    gorunum, katilabilir, yuklendi, gonderiliyor, bitti, duyuru, uyari, sessiz, mod, taslak, geriYigini, tahminAdayi, incelenen, bekleyenVar,
    el, siraBende, acikSayisi, hepsiKapali, kart,
    dokun, geriAl, siraVer, tahminOnayla, vazgec, katil, hazir, rovans, yenile, tekrarDene, baslat, durdur
  }
}
