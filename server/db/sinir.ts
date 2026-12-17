import { sql } from 'drizzle-orm'
import type { Veritabani } from './baglanti.ts'

export interface SinirSonucu { izin: boolean, sayi: number, sonraSn: number }

/**
 * Paylaşılan sabit pencere sayacı (birden çok sunucu örneğinde aynı sonuç). Anahtar başına pencere başına tek satır,
 * tek atomik upsert; eski pencereler db:clean ile silinir. Sık durum sorguları için kullanılmaz.
 */
export async function istekSiniri(db: Veritabani, anahtar: string, sinir: number, pencereSn: number): Promise<SinirSonucu> {
  const sonuc = await db.execute(sql`
    insert into rate_limits (anahtar, pencere, sayi)
    values (${anahtar}, to_timestamp(floor(extract(epoch from now()) / ${pencereSn}) * ${pencereSn}), 1)
    on conflict (anahtar, pencere) do update set sayi = rate_limits.sayi + 1
    returning sayi, ceil(${pencereSn} - (extract(epoch from now()) - extract(epoch from pencere)))::int as sonra`)
  const satir = sonuc.rows[0] as { sayi: number, sonra: number }
  return { izin: satir.sayi <= sinir, sayi: satir.sayi, sonraSn: Math.max(1, satir.sonra) }
}

/** Örnek içi hafif sınır: sık durum sorgusu için DB'ye yazmaz. Çok örnekte toplam sınır yaklaşık olur. */
export function bellekSiniri(sinir: number, pencereSn: number) {
  const sayac = new Map<string, { pencere: number, sayi: number }>()
  return (anahtar: string): SinirSonucu => {
    const simdi = Date.now() / 1000
    const pencere = Math.floor(simdi / pencereSn)
    const s = sayac.get(anahtar)
    const yeni = s && s.pencere === pencere ? { pencere, sayi: s.sayi + 1 } : { pencere, sayi: 1 }
    sayac.set(anahtar, yeni)
    if (sayac.size > 5000) for (const [k, v] of sayac) if (v.pencere < pencere) sayac.delete(k)
    return { izin: yeni.sayi <= sinir, sayi: yeni.sayi, sonraSn: Math.ceil((pencere + 1) * pencereSn - simdi) }
  }
}
