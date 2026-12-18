// Oda kalıcılığı ve eşzamanlı işlem güvenliği. Kilit, üyelik, işlem kimliği, sürüm ve değişiklik
// aynı transaction ve aynı istemcide yürür. Hata olursa transaction geri alınır, istemci havuza döner.
import { createHash, randomBytes } from 'node:crypto'
import { and, asc, eq, isNull, lt, sql } from 'drizzle-orm'
import type { OyuncuGorunumu } from '../../shared/gorunum.ts'
import { oyuncuGorunumu } from '../game/gorunum.ts'
import { calistir, HakemHatasi, koltukBul, odaOlustur } from '../game/hakem.ts'
import type { ElDurumu, HakemOrtami, Komut, Koltuk, OdaAsamasi, OdaDurumu } from '../game/hakem.ts'
import { KATALOG } from '../katalog/index.ts'
import type { Veritabani } from './baglanti.ts'
import { processedCommands, roomInvites, roomPlayers, rooms } from './sema.ts'

/** Varsayılan süreler. Durum sorgusu süreyi uzatmaz; yalnız geçerli oyun işlemi uzatır. */
export const SURELER_DK: Record<OdaAsamasi, number> = { bekleme: 15, hazirlik: 15, oynaniyor: 120, sonuc: 20, kapali: 0 }
const KOMUT_OMRU_DK = 180
const TEMIZLIK_PAYI_DK = 60

export type OdaHataKodu = 'oda-yok' | 'oda-suresi-doldu' | 'islem-kimligi-cakismasi' | 'eski-surum' | 'gecersiz-davet' | 'gecersiz-veri'

export class OdaHatasi extends Error {
  readonly kod: OdaHataKodu
  constructor(kod: OdaHataKodu) {
    super(kod)
    this.name = 'OdaHatasi'
    this.kod = kod
  }
}

export const ozet = (metin: string) => createHash('sha256').update(metin).digest('hex')
export const rastgeleBelirtec = (bayt = 24) => randomBytes(bayt).toString('base64url')
const dakikaSonra = (t: Date, dk: number) => new Date(t.getTime() + dk * 60_000)

/** Zaman tek kaynaktan: veritabanı saati. Farklı sunucu örneklerinin saat farkı süreleri etkilemez. */
async function dbSimdi(tx: { execute: Veritabani['execute'] }): Promise<Date> {
  const satir = (await tx.execute(sql`select now() as simdi`)).rows[0] as { simdi: string | Date }
  return new Date(satir.simdi)
}

// --- JSONB şeması --------------------------------------------------------

/** JSONB'de yalnız el verisi tutulur. Aşama ve sürüm kolonlarda, koltuklar room_players'ta. */
interface OyunVerisi {
  el: ElDurumu | null
  elSayisi: number
  kapanisNedeni: OdaDurumu['kapanisNedeni']
}

const dizi = (x: unknown): x is string[] => Array.isArray(x) && x.every(v => typeof v === 'string')
const koltukMu = (x: unknown): x is Koltuk => x === 'a' || x === 'b'
const ikili = <T>(x: unknown, f: (v: unknown) => v is T): x is Record<Koltuk, T> =>
  typeof x === 'object' && x !== null && f((x as Record<string, unknown>).a) && f((x as Record<string, unknown>).b)

/** Okunan JSONB'yi şemaya göre doğrular. Bozuk veri sessizce kullanılmaz. */
export function oyunVerisiDogrula(x: unknown): OyunVerisi {
  const h = () => new OdaHatasi('gecersiz-veri')
  if (typeof x !== 'object' || x === null) throw h()
  const v = x as Record<string, unknown>
  if (!Number.isInteger(v.elSayisi) || (v.elSayisi as number) < 0) throw h()
  if (v.kapanisNedeni !== null && v.kapanisNedeni !== 'sure' && v.kapanisNedeni !== 'ayrildi') throw h()
  if (v.el !== null) {
    const e = v.el as Record<string, unknown>
    if (typeof e !== 'object' || typeof e.id !== 'string' || !Number.isInteger(e.no) || !Number.isInteger(e.hamle)) throw h()
    if (!koltukMu(e.baslayan) || !koltukMu(e.sira)) throw h()
    if (!ikili(e.tablalar, dizi) || !ikili(e.kapali, dizi) || !dizi(e.adaylar)) throw h()
    if (!ikili(e.gizli, (g): g is string => typeof g === 'string')) throw h()
    if (e.sonuc !== null) {
      const s = e.sonuc as Record<string, unknown>
      if (typeof s !== 'object' || !koltukMu(s.kazanan) || !koltukMu(s.tahminEden) || typeof s.tahmin !== 'string' || typeof s.dogru !== 'boolean') throw h()
    }
  }
  return { el: v.el as ElDurumu | null, elSayisi: v.elSayisi as number, kapanisNedeni: v.kapanisNedeni as OyunVerisi['kapanisNedeni'] }
}

type OdaSatiri = typeof rooms.$inferSelect
type OyuncuSatiri = typeof roomPlayers.$inferSelect

function durumuKur(oda: OdaSatiri, oyuncular: OyuncuSatiri[]): OdaDurumu {
  const veri = oyunVerisiDogrula(oda.oyun)
  const koltuklar: OdaDurumu['koltuklar'] = {}
  for (const o of oyuncular) koltuklar[o.koltuk] = { oturum: o.oturumOzeti, hazir: o.hazir, rovans: o.rovans }
  return { id: oda.id, asama: oda.asama, surum: oda.revision, koltuklar, el: veri.el, elSayisi: veri.elSayisi, kapanisNedeni: veri.kapanisNedeni }
}

const oyunVerisi = (d: OdaDurumu): OyunVerisi => ({ el: d.el, elSayisi: d.elSayisi, kapanisNedeni: d.kapanisNedeni })

/** Sorgulanan kanonik gövde: aynı küme farklı sırayla gelse de aynı özet. */
function govdeOzeti(komut: Komut, beklenenSurum: number | null): string {
  const k = komut as Partial<Record<string, unknown>>
  const kanonik = {
    tur: komut.tur,
    elId: k.elId ?? null,
    kapali: Array.isArray(k.kapali) ? [...new Set(k.kapali as string[])].sort() : null,
    aday: k.aday ?? null,
    beklenenSurum
  }
  return ozet(JSON.stringify(kanonik))
}

// --- Oda kurma ve okuma --------------------------------------------------

/**
 * Oda kurar. İstek kimliği verilirse aynı oturum + aynı istek ikinci kez oda açmaz; kayıp yanıtta aynı oda döner.
 */
export async function odaKur(db: Veritabani, oturumOzeti: string, istekKimligi?: string): Promise<{ id: string, yeni: boolean }> {
  const kurulumOzeti = istekKimligi ? ozet(`${oturumOzeti}:${istekKimligi}`) : null
  if (kurulumOzeti) {
    const [var_] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.kurulumOzeti, kurulumOzeti))
    if (var_) return { id: var_.id, yeni: false }
  }
  const id = rastgeleBelirtec(12)
  const d = odaOlustur(id, oturumOzeti)
  try {
    await db.transaction(async (tx) => {
      const simdi = await dbSimdi(tx)
      await tx.insert(rooms).values({
        id, asama: d.asama, revision: d.surum, katalogSurumu: KATALOG.surum, oyun: oyunVerisi(d),
        sonKullanim: simdi, bitis: dakikaSonra(simdi, SURELER_DK.bekleme), kurulumOzeti
      })
      await tx.insert(roomPlayers).values({ odaId: id, koltuk: 'a', oturumOzeti })
    })
  }
  catch (e) {
    // Aynı kurulum isteği eşzamanlı geldiyse kazanan odayı döndür.
    if ((e as { code?: string }).code === '23505' && kurulumOzeti) {
      const [var_] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.kurulumOzeti, kurulumOzeti))
      if (var_) return { id: var_.id, yeni: false }
    }
    throw e
  }
  return { id, yeni: true }
}

/** Oturumun hâlâ süresi dolmamış odaları (kayıp yanıttan sonra yeniden bulma). Yalnız kendi odaları. */
export async function odalarim(db: Veritabani, oturumOzeti: string): Promise<{ id: string, asama: OdaAsamasi, koltuk: Koltuk }[]> {
  const satirlar = await db.select({ id: rooms.id, asama: rooms.asama, koltuk: roomPlayers.koltuk })
    .from(roomPlayers).innerJoin(rooms, eq(rooms.id, roomPlayers.odaId))
    .where(and(eq(roomPlayers.oturumOzeti, oturumOzeti), sql`${rooms.bitis} > now()`))
    .orderBy(sql`${rooms.sonKullanim} desc`).limit(5)
  return satirlar
}

/** Üyelik ve güncel sürüm: kilitsiz, hafif. Üye değilse null (oda var olsa bile ayırt edilmez). */
/**
 * Süresi dolan oda kapanmıştır. Katalog sürümü değişince eski odalar da kapanır (süresi dolmuş sayılır):
 * eski elin kimlikleri yeni katalogda olmayabilir; görünüm üretmek yerine güvenli 410 döner.
 */
const kapanmis = (oda: { bitis: Date, katalogSurumu: string }, simdi: Date) => oda.bitis <= simdi || oda.katalogSurumu !== KATALOG.surum

export async function uyelik(db: Veritabani, odaId: string, oturumOzeti: string): Promise<{ koltuk: Koltuk, revision: number, suresiDoldu: boolean } | null> {
  const [s] = await db.select({ koltuk: roomPlayers.koltuk, revision: rooms.revision, suresiDoldu: sql<boolean>`(${rooms.bitis} <= now() or ${rooms.katalogSurumu} <> ${KATALOG.surum})` })
    .from(roomPlayers).innerJoin(rooms, eq(rooms.id, roomPlayers.odaId))
    .where(and(eq(roomPlayers.odaId, odaId), eq(roomPlayers.oturumOzeti, oturumOzeti)))
  return s ?? null
}

export type DavetDurumu = { durum: 'yok' } | { durum: 'gecerli' | 'kullanildi' | 'suresi-doldu', odaId: string, kullananOturumOzeti: string | null }

/** Davet belirtecinin durumu (yalnız özetle aranır). */
export async function davetBul(db: Veritabani, belirtec: string): Promise<DavetDurumu> {
  const [d] = await db.select({ odaId: roomInvites.odaId, kullanildi: roomInvites.kullanildi, kullanan: roomInvites.kullananOturumOzeti, doldu: sql<boolean>`${roomInvites.bitis} <= now()` })
    .from(roomInvites).where(eq(roomInvites.ozet, ozet(belirtec)))
  if (!d) return { durum: 'yok' }
  const durum = d.kullanildi ? 'kullanildi' : d.doldu ? 'suresi-doldu' : 'gecerli'
  return { durum, odaId: d.odaId, kullananOturumOzeti: d.kullanan }
}

export interface OkumaSonucu { gorunum: OyuncuGorunumu | null, katilabilir: boolean, revision: number }

/** Durum sorgusu: kilit almaz, süreyi uzatmaz, süresi biteni reddeder. */
export async function odaOku(db: Veritabani, odaId: string, oturumOzeti: string): Promise<OkumaSonucu> {
  const sonuc = await db.transaction(async (tx) => {
    const simdi = await dbSimdi(tx)
    const [oda] = await tx.select().from(rooms).where(eq(rooms.id, odaId))
    if (!oda) throw new OdaHatasi('oda-yok')
    if (kapanmis(oda, simdi)) throw new OdaHatasi('oda-suresi-doldu')
    const oyuncular = await tx.select().from(roomPlayers).where(eq(roomPlayers.odaId, odaId)).orderBy(asc(roomPlayers.koltuk))
    return durumuKur(oda, oyuncular)
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
  const k = koltukBul(sonuc, oturumOzeti)
  return { gorunum: k ? oyuncuGorunumu(sonuc, k) : null, katilabilir: !k && sonuc.asama === 'bekleme', revision: sonuc.surum }
}

// --- Komut işleme --------------------------------------------------------

export interface KomutIstegi {
  odaId: string
  oturumOzeti: string
  /** İstemcinin ürettiği işlem kimliği (8–64 karakter). Aynı kimlik + aynı gövde ikinci kez uygulanmaz. */
  islemKimligi: string
  komut: Komut
  /** Verilirse odanın mevcut sürümüyle aynı olmalı. */
  beklenenSurum?: number | null
  /** Yeni koltuk için zorunlu tek kullanımlık davet belirteci (yalnız özeti karşılaştırılır). */
  davet?: string
}

export interface KomutSonucu {
  sonuc: 'uygulandi' | 'tekrar' | 'reddedildi'
  revision: number
  hataKodu: string | null
}

const YENIDEN_DENENEBILIR = new Set(['40001', '40P01'])

/** Tek komut, tek transaction. Seri hale getirme/kilitlenme hatalarında sınırlı yeniden deneme. */
export async function komutIsle(db: Veritabani, istek: KomutIstegi, ortam: HakemOrtami, deneme = 3): Promise<KomutSonucu> {
  for (let i = 1; ; i++) {
    try {
      return await komutIsleBir(db, istek, ortam)
    }
    catch (e) {
      const kod = (e as { code?: string }).code
      if (i < deneme && kod && YENIDEN_DENENEBILIR.has(kod)) continue
      throw e
    }
  }
}

async function komutIsleBir(db: Veritabani, istek: KomutIstegi, ortam: HakemOrtami): Promise<KomutSonucu> {
  const { odaId, oturumOzeti, islemKimligi, komut } = istek
  if (typeof islemKimligi !== 'string' || islemKimligi.length < 8 || islemKimligi.length > 64) throw new OdaHatasi('islem-kimligi-cakismasi')
  const beklenen = istek.beklenenSurum ?? null
  const govde = govdeOzeti(komut, beklenen)

  return await db.transaction(async (tx) => {
    const simdi = await dbSimdi(tx)
    // 1. Odayı kilitle: aynı odaya gelen diğer işlemler burada sıraya girer.
    const [oda] = await tx.select().from(rooms).where(eq(rooms.id, odaId)).for('update')
    if (!oda) throw new OdaHatasi('oda-yok')
    if (kapanmis(oda, simdi)) throw new OdaHatasi('oda-suresi-doldu')

    // 2. İşlenmiş komut: aynı kimlik + aynı gövde + aynı oturum → tekrar; aksi halde çakışma.
    const [onceki] = await tx.select().from(processedCommands)
      .where(and(eq(processedCommands.odaId, odaId), eq(processedCommands.islemKimligi, islemKimligi)))
    if (onceki) {
      if (onceki.govdeOzeti !== govde || onceki.oturumOzeti !== oturumOzeti) throw new OdaHatasi('islem-kimligi-cakismasi')
      return { sonuc: 'tekrar', revision: onceki.revision, hataKodu: onceki.hataKodu }
    }

    const kayit = async (revision: number, hataKodu: string | null) => {
      await tx.insert(processedCommands).values({
        odaId, islemKimligi, oturumOzeti, govdeOzeti: govde, revision, hataKodu, bitis: dakikaSonra(simdi, KOMUT_OMRU_DK)
      })
    }

    // 3. Beklenen sürüm.
    if (beklenen !== null && beklenen !== oda.revision) {
      await kayit(oda.revision, 'eski-surum')
      return { sonuc: 'reddedildi', revision: oda.revision, hataKodu: 'eski-surum' }
    }

    const oyuncular = await tx.select().from(roomPlayers).where(eq(roomPlayers.odaId, odaId)).orderBy(asc(roomPlayers.koltuk))
    const durum = durumuKur(oda, oyuncular)

    // 4. Katılımda tek kullanımlık davet (yalnız yeni koltuk için).
    if (komut.tur === 'katil' && !koltukBul(durum, oturumOzeti)) {
      const davetOzeti = ozet(istek.davet ?? '')
      const guncellenen = await tx.update(roomInvites).set({ kullanildi: simdi, kullananOturumOzeti: oturumOzeti })
        .where(and(eq(roomInvites.ozet, davetOzeti), eq(roomInvites.odaId, odaId), isNull(roomInvites.kullanildi), sql`${roomInvites.bitis} > ${simdi}`))
        .returning({ ozet: roomInvites.ozet })
      if (!guncellenen.length) {
        await kayit(oda.revision, 'gecersiz-davet')
        return { sonuc: 'reddedildi', revision: oda.revision, hataKodu: 'gecersiz-davet' }
      }
    }

    // 5. Hakem: sıra, el kimliği, kapatma kümesi ve tahmin doğrulaması.
    let yeni: OdaDurumu
    try {
      const s = calistir(durum, oturumOzeti, komut, ortam)
      if (!s.degisti) {
        await kayit(oda.revision, null)
        return { sonuc: 'uygulandi', revision: oda.revision, hataKodu: null }
      }
      yeni = s.durum
    }
    catch (e) {
      if (!(e instanceof HakemHatasi)) throw e
      // Davet kullanımı dahil hiçbir değişiklik kalmasın: yalnız red kaydı yazılır.
      if (komut.tur === 'katil') throw e
      await kayit(oda.revision, e.kod)
      return { sonuc: 'reddedildi', revision: oda.revision, hataKodu: e.kod }
    }

    // 6. Yeni durum, sürüm artışı ve komut sonucu birlikte yazılır.
    const yazilan = await tx.update(rooms).set({
      asama: yeni.asama, revision: yeni.surum, oyun: oyunVerisi(yeni), sonKullanim: simdi,
      bitis: dakikaSonra(simdi, SURELER_DK[yeni.asama])
    }).where(and(eq(rooms.id, odaId), eq(rooms.revision, oda.revision)))
    if (yazilan.rowCount !== 1) throw new Error('Oda sürümü kilit altında değişti')
    for (const k of ['a', 'b'] as const) {
      const o = yeni.koltuklar[k]
      if (!o) continue
      const eski = oyuncular.find(p => p.koltuk === k)
      if (!eski) await tx.insert(roomPlayers).values({ odaId, koltuk: k, oturumOzeti: o.oturum, hazir: o.hazir, rovans: o.rovans })
      else if (eski.hazir !== o.hazir || eski.rovans !== o.rovans) {
        await tx.update(roomPlayers).set({ hazir: o.hazir, rovans: o.rovans }).where(and(eq(roomPlayers.odaId, odaId), eq(roomPlayers.koltuk, k)))
      }
    }
    await kayit(yeni.surum, null)
    return { sonuc: 'uygulandi', revision: yeni.surum, hataKodu: null }
  })
}

// --- Davet ---------------------------------------------------------------

/** Oda kurucusu, katılım öncesinde tek kullanımlık daveti oluşturur veya yeniler. Belirteç yalnız bir kez döner. */
export async function davetYenile(db: Veritabani, odaId: string, oturumOzeti: string): Promise<string> {
  const belirtec = rastgeleBelirtec(24)
  await db.transaction(async (tx) => {
    const simdi = await dbSimdi(tx)
    const [oda] = await tx.select().from(rooms).where(eq(rooms.id, odaId)).for('update')
    if (!oda) throw new OdaHatasi('oda-yok')
    if (kapanmis(oda, simdi)) throw new OdaHatasi('oda-suresi-doldu')
    const [kurucu] = await tx.select().from(roomPlayers).where(and(eq(roomPlayers.odaId, odaId), eq(roomPlayers.koltuk, 'a')))
    if (kurucu?.oturumOzeti !== oturumOzeti) throw new HakemHatasi('koltuk-yok')
    if (oda.asama !== 'bekleme') throw new HakemHatasi('asama-uygun-degil')
    await tx.delete(roomInvites).where(and(eq(roomInvites.odaId, odaId), isNull(roomInvites.kullanildi)))
    await tx.insert(roomInvites).values({ ozet: ozet(belirtec), odaId, bitis: oda.bitis })
  })
  return belirtec
}

// --- Bakım ---------------------------------------------------------------

/**
 * Süresi geçmiş kayıtları sınırlı gruplar halinde siler. Yinelenebilir ve eşzamanlı çalışabilir (SKIP LOCKED).
 * Oda silinince oyuncular, davetler ve komut kayıtları cascade ile gider.
 */
export async function suresiDolanlariTemizle(db: Veritabani, sinir = 500): Promise<{ oda: number, komut: number, davet: number }> {
  const pay = sql`now() - make_interval(mins => ${TEMIZLIK_PAYI_DK})`
  const oda = await db.execute(sql`
    delete from rooms where id in (
      select id from rooms where bitis < ${pay} order by bitis limit ${sinir} for update skip locked
    )`)
  const komut = await db.execute(sql`
    delete from processed_commands where (oda_id, islem_kimligi) in (
      select oda_id, islem_kimligi from processed_commands where bitis < now() order by bitis limit ${sinir} for update skip locked
    )`)
  const davet = await db.delete(roomInvites).where(lt(roomInvites.bitis, sql`now()`))
  await db.execute(sql`delete from rate_limits where pencere < now() - interval '1 hour'`)
  return { oda: oda.rowCount ?? 0, komut: komut.rowCount ?? 0, davet: davet.rowCount ?? 0 }
}
