import type { OyuncuGorunumu } from '#shared/gorunum'
import { OyunHatasi } from '~/oyun/istemci'
import type { IstemciKomutu, OyunIstemcisi, OyunYaniti } from '~/oyun/istemci'

export type OyunModu = 'eleme' | 'incele' | 'tahmin'

const HATA_METNI: Record<string, string> = {
  'sira-sende-degil': 'Sıra arkadaşında.',
  'eski-el': 'Bu el bitti. Görünüm yenilendi.',
  'kapali-adaya-tahmin': 'Kapalı karta tahmin edilemez.',
  'gecersiz-kapali': 'Kart seçimi geçersiz. Görünüm yenilendi.',
  'oda-dolu': 'Oda dolu.',
  'oda-kapali': 'Oda kapandı.'
}

/** Bir oyuncunun yerel durumu. Kapatmalar sıra boyunca yerelde taslaktır; devir veya tahminde tek komutla gider. */
export function useOyun(istemci: OyunIstemcisi) {
  const gorunum = shallowRef<OyuncuGorunumu | null>(null)
  const katilabilir = ref(false)
  const yuklendi = ref(false)
  const gonderiliyor = ref(false)
  const duyuru = ref('')
  const uyari = ref('')
  const mod = ref<OyunModu>('eleme')
  const taslak = ref<Set<string>>(new Set())
  const geriYigini = ref<string[]>([])
  const tahminAdayi = ref<string | null>(null)
  const incelenen = ref<string | null>(null)
  let zamanlayici: ReturnType<typeof setInterval> | null = null

  const el = computed(() => gorunum.value?.el ?? null)
  const siraBende = computed(() => gorunum.value?.oda.asama === 'oynaniyor' && el.value?.siraBende === true)
  const acikSayisi = computed(() => (el.value ? el.value.tabla.length - taslak.value.size : 0))
  const hepsiKapali = computed(() => Boolean(el.value) && acikSayisi.value === 0)
  const kart = (id: string | null) => el.value?.tabla.find(k => k.id === id) ?? null

  function uygula(y: OyunYaniti) {
    const onceki = gorunum.value
    const g = y.gorunum
    katilabilir.value = y.katilabilir
    gorunum.value = g
    yuklendi.value = true
    if (!g?.el) return
    const yeniEl = onceki?.el?.id !== g.el.id
    const siraYeniGeldi = g.el.siraBende && !onceki?.el?.siraBende
    // Sıra bende değilken veya sıra yeni geldiğinde taslak sunucudaki onaylı kümeye eşitlenir.
    if (yeniEl || !g.el.siraBende || siraYeniGeldi) {
      taslak.value = new Set(g.el.kapali)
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

  async function yenile() {
    try {
      uygula(await istemci.gorunumAl())
    }
    catch (e) {
      uyari.value = e instanceof OyunHatasi ? (HATA_METNI[e.kod] ?? 'Bağlantı sorunu.') : 'Bağlantı sorunu.'
    }
  }

  async function gonder(k: IstemciKomutu) {
    if (gonderiliyor.value) return
    gonderiliyor.value = true
    uyari.value = ''
    try {
      uygula(await istemci.komut(k))
    }
    catch (e) {
      uyari.value = e instanceof OyunHatasi ? (HATA_METNI[e.kod] ?? 'İşlem yapılamadı.') : 'Bağlantı sorunu.'
      await yenile()
    }
    finally {
      gonderiliyor.value = false
    }
  }

  function dokun(id: string) {
    const k = kart(id)
    if (!k || !el.value) return
    if (mod.value === 'incele') {
      incelenen.value = id
      return
    }
    if (mod.value === 'tahmin') {
      if (!siraBende.value) return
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
    uyari.value = ''
    const yeni = new Set(taslak.value)
    if (yeni.has(id)) yeni.delete(id)
    else yeni.add(id)
    taslak.value = yeni
    geriYigini.value = [...geriYigini.value, id]
    duyuru.value = `${k.ad} ${yeni.has(id) ? 'kapandı' : 'açıldı'}. ${el.value.tabla.length - yeni.size} açık kart.`
  }

  function geriAl() {
    const yigin = [...geriYigini.value]
    const id = yigin.pop()
    if (!id) return
    const yeni = new Set(taslak.value)
    if (yeni.has(id)) yeni.delete(id)
    else yeni.add(id)
    taslak.value = yeni
    geriYigini.value = yigin
    duyuru.value = `Geri alındı: ${kart(id)?.ad ?? ''} ${yeni.has(id) ? 'kapalı' : 'açık'}.`
  }

  const siraVer = () => el.value && gonder({ tur: 'devret', elId: el.value.id, kapali: [...taslak.value] })
  const tahminOnayla = async () => {
    if (!el.value || !tahminAdayi.value) return
    const aday = tahminAdayi.value
    tahminAdayi.value = null
    mod.value = 'eleme'
    await gonder({ tur: 'tahmin', elId: el.value.id, kapali: [...taslak.value], aday })
  }
  /** Vazgeç: taslak ve kapatmalar korunur. */
  const vazgec = () => {
    tahminAdayi.value = null
    mod.value = 'eleme'
  }
  const katil = () => gonder({ tur: 'katil' })
  const hazir = () => gonder({ tur: 'hazir' })
  const rovans = () => el.value && gonder({ tur: 'rovans', elId: el.value.id })

  function baslat(araMs = 1000) {
    void yenile()
    zamanlayici = setInterval(() => {
      if (document.visibilityState !== 'visible' || gonderiliyor.value) return
      const g = gorunum.value
      const bekliyor = !g || g.oda.asama !== 'oynaniyor' || !g.el?.siraBende
      if (bekliyor) void yenile()
    }, araMs)
  }
  function durdur() {
    if (zamanlayici) clearInterval(zamanlayici)
    zamanlayici = null
  }

  return {
    gorunum, katilabilir, yuklendi, gonderiliyor, duyuru, uyari, mod, taslak, geriYigini, tahminAdayi, incelenen,
    el, siraBende, acikSayisi, hepsiKapali, kart,
    dokun, geriAl, siraVer, tahminOnayla, vazgec, katil, hazir, rovans, yenile, baslat, durdur
  }
}
