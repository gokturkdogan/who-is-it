import { drizzle } from 'drizzle-orm/node-postgres'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as sema from './sema.ts'

export type Veritabani = NodePgDatabase<typeof sema> & { $client: pg.Pool }

export interface HavuzAyari {
  /** Sunucusuz örnek başına küçük üst sınır. Neon'da pooled (pgbouncer) adresle kullanılır. */
  max?: number
}

/** Bağlantı adresi hiçbir hata veya günlükte gösterilmez. */
export function havuzOlustur(adres: string, ayar: HavuzAyari = {}): pg.Pool {
  if (!adres) throw new Error('Veritabanı adresi tanımlı değil (DATABASE_URL).')
  const havuz = new pg.Pool({
    connectionString: adres,
    max: ayar.max ?? 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 5_000,
    // Yarıda kalan işlem kilidi sonsuza kadar tutmasın.
    idle_in_transaction_session_timeout: 10_000,
    application_name: 'kim-sakli'
  })
  havuz.on('error', (e) => {
    // Boştaki istemci hatası süreci düşürmesin; adres veya kimlik bilgisi yazılmaz.
    console.error('PostgreSQL havuz hatası:', (e as { code?: string }).code ?? e.name)
  })
  return havuz
}

export function veritabani(havuz: pg.Pool): Veritabani {
  return drizzle(havuz, { schema: sema }) as Veritabani
}

let uygulama: Veritabani | null = null

/** Çalışan uygulamanın tek havuzu: pooled adres (DATABASE_URL). Migration ayrı komutla direct adresi kullanır. */
export function uygulamaVeritabani(): Veritabani {
  uygulama ??= veritabani(havuzOlustur(process.env.DATABASE_URL ?? ''))
  return uygulama
}
