// Kısa ömürlü oda kalıcılığı. Her bilgi tek yerde tutulur:
// - rooms: aşama, sürüm, süreler ve katalog sürümü kolonlarda; el verisi (tablalar, gizli seçimler, kapatmalar) JSONB'de.
// - room_players: koltuk, oturum özeti, hazır ve rövanş tercihleri.
// - room_invites: tek kullanımlık davetlerin yalnız özetleri.
// - processed_commands: işlem kimliği tekilliği ve sonuç özeti (ham durum saklanmaz).
import { sql } from 'drizzle-orm'
import { bigint, boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'

export const ASAMALAR = ['bekleme', 'hazirlik', 'oynaniyor', 'sonuc', 'kapali'] as const

export const rooms = pgTable('rooms', {
  id: text('id').primaryKey(),
  asama: text('asama', { enum: ASAMALAR }).notNull(),
  revision: bigint('revision', { mode: 'number' }).notNull(),
  katalogSurumu: text('katalog_surumu').notNull(),
  /** Hakem verisi: el, el sayısı, kapanış nedeni. Okurken şemayla doğrulanır. */
  oyun: jsonb('oyun').notNull(),
  olusturma: timestamp('olusturma', { withTimezone: true }).notNull().defaultNow(),
  sonKullanim: timestamp('son_kullanim', { withTimezone: true }).notNull().defaultNow(),
  bitis: timestamp('bitis', { withTimezone: true }).notNull(),
  /** Kurulum isteğinin özeti (oturum + istek kimliği): kayıp yanıtta aynı oda geri döner. */
  kurulumOzeti: text('kurulum_ozeti')
}, t => [
  uniqueIndex('rooms_kurulum_tekil').on(t.kurulumOzeti),
  check('rooms_asama_gecerli', sql`${t.asama} in ('bekleme','hazirlik','oynaniyor','sonuc','kapali')`),
  check('rooms_revision_pozitif', sql`${t.revision} > 0`),
  index('rooms_bitis_idx').on(t.bitis)
])

export const roomPlayers = pgTable('room_players', {
  odaId: text('oda_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  koltuk: text('koltuk', { enum: ['a', 'b'] }).notNull(),
  /** Oturum belirtecinin SHA-256 özeti. Belirtecin kendisi saklanmaz. */
  oturumOzeti: text('oturum_ozeti').notNull(),
  hazir: boolean('hazir').notNull().default(false),
  rovans: boolean('rovans').notNull().default(false),
  katilma: timestamp('katilma', { withTimezone: true }).notNull().defaultNow()
}, t => [
  primaryKey({ columns: [t.odaId, t.koltuk] }),
  uniqueIndex('room_players_oturum_tekil').on(t.odaId, t.oturumOzeti),
  check('room_players_koltuk_gecerli', sql`${t.koltuk} in ('a','b')`)
])

export const roomInvites = pgTable('room_invites', {
  /** Davet belirtecinin SHA-256 özeti. */
  ozet: text('ozet').primaryKey(),
  odaId: text('oda_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  olusturma: timestamp('olusturma', { withTimezone: true }).notNull().defaultNow(),
  bitis: timestamp('bitis', { withTimezone: true }).notNull(),
  kullanildi: timestamp('kullanildi', { withTimezone: true }),
  /** Daveti kullanan oturumun özeti: aynı tarayıcı kayıp yanıttan sonra odayı yeniden bulur. */
  kullananOturumOzeti: text('kullanan_oturum_ozeti')
}, t => [
  // Odada aynı anda en çok bir kullanılmamış davet.
  uniqueIndex('room_invites_tek_acik').on(t.odaId).where(sql`${t.kullanildi} is null`),
  index('room_invites_bitis_idx').on(t.bitis)
])

export const processedCommands = pgTable('processed_commands', {
  odaId: text('oda_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  islemKimligi: text('islem_kimligi').notNull(),
  oturumOzeti: text('oturum_ozeti').notNull(),
  /** Kanonik gövdenin SHA-256 özeti: aynı kimlikle farklı gövdeyi ayırt eder. */
  govdeOzeti: text('govde_ozeti').notNull(),
  /** Sonuç özeti: işlem sonrası sürüm veya hata kodu. Ham durum saklanmaz. */
  revision: bigint('revision', { mode: 'number' }).notNull(),
  hataKodu: text('hata_kodu'),
  olusturma: timestamp('olusturma', { withTimezone: true }).notNull().defaultNow(),
  bitis: timestamp('bitis', { withTimezone: true }).notNull()
}, t => [
  primaryKey({ columns: [t.odaId, t.islemKimligi] }),
  check('processed_commands_kimlik_uzunlugu', sql`length(${t.islemKimligi}) between 8 and 64`),
  index('processed_commands_bitis_idx').on(t.bitis)
])


/** Paylaşılan istek sınırı: sabit pencere sayaçları. Anahtar başına pencere başına tek satır. */
export const rateLimits = pgTable('rate_limits', {
  anahtar: text('anahtar').notNull(),
  pencere: timestamp('pencere', { withTimezone: true }).notNull(),
  sayi: integer('sayi').notNull()
}, t => [
  primaryKey({ columns: [t.anahtar, t.pencere] }),
  index('rate_limits_pencere_idx').on(t.pencere)
])
