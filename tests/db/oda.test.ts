import { eq, sql } from 'drizzle-orm'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { havuzOlustur } from '../../server/db/baglanti.ts'
import { davetYenile, odaKur, odaOku, OdaHatasi, suresiDolanlariTemizle } from '../../server/db/oda.ts'
import { processedCommands, roomPlayers, rooms } from '../../server/db/sema.ts'
import { HakemHatasi } from '../../server/game/hakem.ts'
import { dbVar, kimlik, komut, oturum, oyunKur, testDbKur } from './yardim.ts'
import type { TestDb } from './yardim.ts'

const kod = async (p: Promise<unknown>) => {
  try {
    const r = await p as { sonuc?: string, hataKodu?: string | null }
    return r.sonuc === 'reddedildi' ? r.hataKodu : r.sonuc
  }
  catch (e) {
    if (e instanceof OdaHatasi || e instanceof HakemHatasi) return e.kod
    throw e
  }
}

describe.skipIf(!dbVar)('PostgreSQL: oda kalıcılığı ve eşzamanlılık', () => {
  let t: TestDb
  beforeAll(async () => { t = await testDbKur() }, 60_000)
  afterAll(async () => { await t?.kapat() })

  const oda = async (id: string) => (await t.db1.select().from(rooms).where(eq(rooms.id, id)))[0]!

  it('migration boş veritabanına uygulanır, kısıtlar yerinde', async () => {
    const tablolar = await t.db1.execute(sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`)
    expect(tablolar.rows.map(r => r.table_name)).toEqual(expect.arrayContaining(['processed_commands', 'room_invites', 'room_players', 'rooms']))
    const { id } = await odaKur(t.db1, oturum('a'))
    // Aynı koltuğa ikinci kayıt ve aynı oturuma ikinci koltuk DB tarafından reddedilir.
    await expect(t.db1.insert(roomPlayers).values({ odaId: id, koltuk: 'a', oturumOzeti: 'x' })).rejects.toThrow()
    const [a] = await t.db1.select().from(roomPlayers).where(eq(roomPlayers.odaId, id))
    await expect(t.db1.insert(roomPlayers).values({ odaId: id, koltuk: 'b', oturumOzeti: a!.oturumOzeti })).rejects.toThrow()
  })

  it('aynı odaya eşzamanlı iki katılımda tek kazanan', async () => {
    const A = oturum('a')
    const { id } = await odaKur(t.db1, A)
    const davet = await davetYenile(t.db1, id, A)
    const sonuc = await Promise.all([
      kod(komut(t.db1, id, oturum('b1'), { tur: 'katil' }, { davet })),
      kod(komut(t.db2, id, oturum('b2'), { tur: 'katil' }, { davet }))
    ])
    expect(sonuc.filter(s => s === 'uygulandi')).toHaveLength(1)
    expect(sonuc.find(s => s !== 'uygulandi')).toMatch(/gecersiz-davet|oda-dolu/)
    expect(await t.db1.select().from(roomPlayers).where(eq(roomPlayers.odaId, id))).toHaveLength(2)
    expect((await oda(id)).revision).toBe(2)
  })

  it('davet tek kullanımlık ve yenilenince eskisi geçersiz', async () => {
    const A = oturum('a')
    const { id } = await odaKur(t.db1, A)
    const eski = await davetYenile(t.db1, id, A)
    const yeni = await davetYenile(t.db1, id, A)
    expect(await kod(komut(t.db1, id, oturum('b'), { tur: 'katil' }, { davet: eski }))).toBe('gecersiz-davet')
    expect(await kod(komut(t.db1, id, oturum('b'), { tur: 'katil' }))).toBe('gecersiz-davet')
    expect(await kod(komut(t.db1, id, oturum('b'), { tur: 'katil' }, { davet: yeni }))).toBe('uygulandi')
  })

  it('eşzamanlı iki devirde tek sıra değişimi', async () => {
    const o = await oyunKur(t.db1)
    const once = (await oda(o.id)).revision
    const sonuc = await Promise.all([
      kod(komut(t.db1, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] })),
      kod(komut(t.db2, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] }))
    ])
    expect(sonuc.sort()).toEqual(['sira-sende-degil', 'uygulandi'])
    expect((await oda(o.id)).revision).toBe(once + 1)
    expect((await odaOku(t.db1, o.id, o.bekleyen)).gorunum!.el!.siraBende).toBe(true)
  })

  it('aynı istek güvenle tekrarlanır, ikinci kez uygulanmaz', async () => {
    const o = await oyunKur(t.db1)
    const once = (await oda(o.id)).revision
    const id = kimlik()
    const k = { tur: 'devret', elId: 'e1', kapali: [] } as const
    const sonuc = await Promise.all([
      komut(t.db1, o.id, o.sira, { ...k, kapali: [] }, { islemKimligi: id }),
      komut(t.db2, o.id, o.sira, { ...k, kapali: [] }, { islemKimligi: id })
    ])
    expect(sonuc.map(s => s.sonuc).sort()).toEqual(['tekrar', 'uygulandi'])
    expect(sonuc[0]!.revision).toBe(sonuc[1]!.revision)
    const ucuncu = await komut(t.db1, o.id, o.sira, { ...k, kapali: [] }, { islemKimligi: id })
    expect(ucuncu).toEqual({ sonuc: 'tekrar', revision: once + 1, hataKodu: null })
    expect((await oda(o.id)).revision).toBe(once + 1)
    const kayitlar = await t.db1.select().from(processedCommands).where(eq(processedCommands.islemKimligi, id))
    expect(kayitlar).toHaveLength(1)
    expect(Object.keys(kayitlar[0]!)).not.toContain('durum') // ham durum saklanmaz
  })

  it('aynı işlem kimliğiyle farklı gövde reddedilir', async () => {
    const o = await oyunKur(t.db1)
    const id = kimlik()
    await komut(t.db1, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] }, { islemKimligi: id })
    expect(await kod(komut(t.db1, o.id, o.bekleyen, { tur: 'devret', elId: 'e1', kapali: [] }, { islemKimligi: id }))).toBe('islem-kimligi-cakismasi')
  })

  it('eski sürüm veya eski elle tahmin reddedilir, oyun değişmez', async () => {
    const o = await oyunKur(t.db1)
    const r = (await oda(o.id)).revision
    const g = (await odaOku(t.db1, o.id, o.sira)).gorunum!
    const aday = g.el!.tabla[0]!.id
    await komut(t.db1, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] })
    await komut(t.db1, o.id, o.bekleyen, { tur: 'devret', elId: 'e1', kapali: [] })
    expect(await kod(komut(t.db1, o.id, o.sira, { tur: 'tahmin', elId: 'e1', kapali: [], aday }, { beklenenSurum: r }))).toBe('eski-surum')
    expect(await kod(komut(t.db1, o.id, o.sira, { tur: 'tahmin', elId: 'e0', kapali: [], aday }))).toBe('eski-el')
    const son = await oda(o.id)
    expect(son.asama).toBe('oynaniyor')
    expect(son.revision).toBe(r + 2)
  })

  it('yarıda kalan transaction geri alınır, oyun ve kilit bozulmaz', async () => {
    const o = await oyunKur(t.db1)
    const once = await oda(o.id)
    // 1) Uygulama içinde hata: kilit + güncelleme sonrası istisna.
    await expect(t.db1.transaction(async (tx) => {
      await tx.select().from(rooms).where(eq(rooms.id, o.id)).for('update')
      await tx.update(rooms).set({ revision: once.revision + 100, asama: 'sonuc' }).where(eq(rooms.id, o.id))
      throw new Error('yarıda kaldı')
    })).rejects.toThrow('yarıda kaldı')
    expect(await oda(o.id)).toEqual(once)

    // 2) Bağlantı kopması: kilitli ve değiştirilmiş işlem sunucu tarafında sonlandırılır.
    const istemci = new pg.Client({ connectionString: t.adres })
    istemci.on('error', () => {})
    await istemci.connect()
    await istemci.query('begin')
    await istemci.query('select id from rooms where id = $1 for update', [o.id])
    await istemci.query("update rooms set asama = 'kapali' where id = $1", [o.id])
    const pid = (await istemci.query('select pg_backend_pid() as pid')).rows[0].pid as number
    await t.db2.execute(sql`select pg_terminate_backend(${pid})`)
    await istemci.end().catch(() => {})
    expect(await oda(o.id)).toEqual(once)
    // Kilit serbest: sonraki işlem uygulanır.
    expect(await kod(komut(t.db2, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] }))).toBe('uygulandi')
  })

  it('süresi biten oda okunmaz ve yazılmaz; durum sorgusu süreyi uzatmaz', async () => {
    const o = await oyunKur(t.db1)
    const once = await oda(o.id)
    await odaOku(t.db1, o.id, o.A)
    await odaOku(t.db2, o.id, o.B)
    const sonra = await oda(o.id)
    expect(sonra.bitis).toEqual(once.bitis)
    expect(sonra.sonKullanim).toEqual(once.sonKullanim)
    expect(once.bitis.getTime() - once.sonKullanim.getTime()).toBe(120 * 60_000) // oynanıyor: 2 saat

    await t.db1.update(rooms).set({ bitis: sql`now() - interval '1 second'` }).where(eq(rooms.id, o.id))
    expect(await kod(odaOku(t.db1, o.id, o.A))).toBe('oda-suresi-doldu')
    expect(await kod(komut(t.db1, o.id, o.sira, { tur: 'devret', elId: 'e1', kapali: [] }))).toBe('oda-suresi-doldu')
  })

  it('bozuk JSONB şema doğrulamasında reddedilir', async () => {
    const o = await oyunKur(t.db1)
    await t.db1.update(rooms).set({ oyun: { el: { id: 1 }, elSayisi: 1, kapanisNedeni: null } }).where(eq(rooms.id, o.id))
    expect(await kod(odaOku(t.db1, o.id, o.A))).toBe('gecersiz-veri')
  })

  it('temizlik sınırlı, yinelenebilir ve geçerli odaya dokunmaz', async () => {
    const eskiler = await Promise.all([1, 2, 3].map(() => odaKur(t.db1, oturum('x'))))
    const gecerli = await odaKur(t.db1, oturum('y'))
    for (const e of eskiler) await t.db1.update(rooms).set({ bitis: sql`now() - interval '2 hours'` }).where(eq(rooms.id, e.id))
    const ilk = await suresiDolanlariTemizle(t.db1, 2)
    expect(ilk.oda).toBe(2)
    const ikinci = await suresiDolanlariTemizle(t.db1, 2)
    expect(ikinci.oda).toBe(1)
    expect((await suresiDolanlariTemizle(t.db1, 2)).oda).toBe(0)
    expect(await t.db1.select().from(rooms).where(eq(rooms.id, gecerli.id))).toHaveLength(1)
    expect(await t.db1.select().from(roomPlayers).where(eq(roomPlayers.odaId, eskiler[0]!.id))).toHaveLength(0)
  })

  it('havuz küçük, istemciler iade edildi', async () => {
    for (const h of t.havuzlar) {
      expect(h.options.max).toBe(3)
      expect(h.waitingCount).toBe(0)
      expect(h.totalCount - h.idleCount).toBe(0)
    }
    const varsayilan = havuzOlustur('postgres://x@127.0.0.1:1/y')
    expect(varsayilan.options.max).toBe(3)
    await varsayilan.end()
  })
})
