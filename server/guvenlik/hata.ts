import { OdaHatasi } from '../db/oda.ts'
import { HakemHatasi } from '../game/hakem.ts'

const DURUM: Record<string, number> = {
  'oda-yok': 404, 'oda-suresi-doldu': 410, 'islem-kimligi-cakismasi': 409, 'eski-surum': 409, 'gecersiz-davet': 410,
  'gecersiz-veri': 500, 'koltuk-yok': 404, 'oda-dolu': 409, 'oda-kapali': 410
}

/** Bilinen hataları güvenli HTTP hatasına çevirir; diğerlerini genel 500 yapar. Ayrıntı ve sır yanıta girmez. */
export function hataEsle(e: unknown): never {
  if (e instanceof OdaHatasi || e instanceof HakemHatasi) {
    throw createError({ statusCode: DURUM[e.kod] ?? 409, statusMessage: e.kod })
  }
  if ((e as { statusCode?: number }).statusCode) throw e
  console.error('Beklenmeyen API hatası:', (e as { code?: string }).code ?? (e as Error).name)
  throw createError({ statusCode: 500, statusMessage: 'sunucu-hatasi' })
}
