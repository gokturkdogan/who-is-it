import { AD_RU } from '#shared/adlar.ru'
import { ru } from '~/dil/ru'
import { tr } from '~/dil/tr'
import type { Anahtar, Mesajlar } from '~/dil/tr'

export type Dil = 'tr' | 'ru'
export const DILLER: readonly Dil[] = ['tr', 'ru']
const SOZLUK: Record<Dil, Mesajlar> = { tr, ru }
const gecerli = (d: unknown): d is Dil => d === 'tr' || d === 'ru'

type Parametre<K extends Anahtar> = Mesajlar[K] extends (p: infer P) => string ? [P] : []
/** Dilden bağımsız saklanan mesaj: ekranda seçili dilde çizilir (dil değişince hemen değişir). */
export type Mesaj = { [K in Anahtar]: Parametre<K> extends [] ? { k: K } : { k: K, p: Parametre<K>[0] } }[Anahtar]

/**
 * Arayüz dili. Seçim `ks-dil` çerezinde (bir yıl); sunucu ilk çizimde doğru dili verir.
 * Seçim yoksa tarayıcı dili Rusçaysa Rusça, değilse Türkçe. Oyun durumu ve sunucu dil bilgisi taşımaz.
 */
export function useDil() {
  const cerez = useCookie<string | null>('ks-dil', { maxAge: 31_536_000, sameSite: 'lax', path: '/', default: () => null })
  const baslik = import.meta.server ? useRequestHeaders(['accept-language'])['accept-language'] ?? '' : ''
  const dil = useState<Dil>('ks-dil', () => {
    if (gecerli(cerez.value)) return cerez.value
    const tercih = import.meta.server ? baslik : navigator.language
    return /^ru\b/i.test(tercih) ? 'ru' : 'tr'
  })

  function sec(d: Dil) {
    dil.value = d
    cerez.value = d
  }
  /** Seçim yapılmamışsa (çerez yok) önerilen dili uygular; kullanıcı seçimini ezmez. */
  function oner(d: unknown) {
    if (gecerli(d) && !gecerli(cerez.value)) sec(d)
  }

  /** Karakter adı seçili dilde (Rusçada Kiril). */
  const ad = (s: string) => (dil.value === 'ru' ? AD_RU[s] ?? s : s)

  function t<K extends Anahtar>(k: K, ...p: Parametre<K>): string {
    const m = SOZLUK[dil.value][k] as string | ((x: unknown) => string)
    if (typeof m === 'string') return m
    const ham = p[0] as Record<string, unknown> | undefined
    return m(ham && typeof ham.ad === 'string' ? { ...ham, ad: ad(ham.ad) } : ham)
  }
  const mesaj = (m: Mesaj | null) => (m ? (t as (k: Anahtar, p?: unknown) => string)(m.k, 'p' in m ? m.p : undefined) : '')

  return { dil, sec, oner, t, ad, mesaj }
}
