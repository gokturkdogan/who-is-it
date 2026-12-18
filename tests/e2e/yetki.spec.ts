import { existsSync } from 'node:fs'
import { expect, request as pwRequest, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import pg from 'pg'

// Faz 11: yetkisiz ve geçersiz işlemler. Her vakada oda kaydının (sürüm + tüm oyun durumu) değişmediği DB'den doğrulanır.
// Yalnız yerel kimsakli_e2e; canlı servise istek yok.
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: yetki testleri çalıştırılmadı')
test.beforeEach(({ baseURL: _b }, info) => test.skip(info.project.name !== 'mobil-390x844', 'API testleri ekran boyutundan bağımsız'))

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const dbAdresi = () => Object.assign(new URL(process.env.DATABASE_URL_TEST!), { pathname: '/kimsakli_e2e' }).toString()
async function sorgu<T>(metin: string, degerler: unknown[]): Promise<T[]> {
  const c = new pg.Client({ connectionString: dbAdresi() })
  await c.connect()
  try {
    return (await c.query(metin, degerler)).rows as T[]
  }
  finally {
    await c.end()
  }
}
/** Oda kaydının karşılaştırılabilir özeti: sürüm, aşama, oyun durumu, koltuklar. */
const kayit = async (odaId: string) => JSON.stringify({
  oda: await sorgu('select revision::int as revision, asama, oyun from rooms where id = $1', [odaId]),
  koltuk: await sorgu('select koltuk, oturum_ozeti from room_players where oda_id = $1 order by koltuk', [odaId])
})

const kimlik = () => crypto.randomUUID().replaceAll('-', '')
async function oyuncu(baseURL: string, ip: string): Promise<APIRequestContext> {
  const c = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'origin': baseURL, 'x-kim-sakli': '1', 'x-forwarded-for': ip } })
  expect((await c.post('/api/session', { data: {} })).status()).toBe(200)
  return c
}
async function odaKur(c: APIRequestContext) {
  const y = await c.post('/api/rooms', { data: { requestId: kimlik() } })
  expect(y.status()).toBe(200)
  return await y.json() as { odaId: string, davet: string }
}
const gorunum = async (c: APIRequestContext, oda: string) => (await (await c.get(`/api/rooms/${oda}/state`)).json()) as { revision: number, gorunum: { el: { id: string, siraBende: boolean, tabla: { id: string }[] } | null } }
const aksiyon = (c: APIRequestContext, oda: string, govde: Record<string, unknown>) => c.post(`/api/rooms/${oda}/actions`, { data: govde })

async function oyunBaslat(baseURL: string, ip: string) {
  const A = await oyuncu(baseURL, ip)
  const B = await oyuncu(baseURL, ip)
  const { odaId, davet } = await odaKur(A)
  expect((await B.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })).status()).toBe(200)
  for (const c of [B, A]) expect((await aksiyon(c, odaId, { requestId: kimlik(), revision: (await gorunum(c, odaId)).revision, tur: 'hazir' })).status()).toBe(200)
  const ga = await gorunum(A, odaId)
  const [T, P] = ga.gorunum.el!.siraBende ? [A, B] : [B, A]
  return { A, B, T, P, odaId }
}

test('aynı davetle aynı anda iki katılım: tek koltuk, kaybeden durum değiştirmez', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!, '203.0.113.10')
  const { odaId, davet } = await odaKur(A)
  const once = JSON.parse(await kayit(odaId)).oda[0].revision as number
  const [B, C] = await Promise.all([oyuncu(baseURL!, '203.0.113.11'), oyuncu(baseURL!, '203.0.113.12')])
  const yanitlar = await Promise.all([B, C].map(c => c.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })))
  const durumlar = yanitlar.map(y => y.status()).sort()
  expect(durumlar[0]).toBe(200)
  expect([409, 410]).toContain(durumlar[1])
  const k = JSON.parse(await kayit(odaId))
  expect(k.koltuk).toHaveLength(2)
  expect(k.oda[0].revision).toBe(once + 1)
})

test('yetkisiz ve geçersiz işlemler: sıra dışı, oturumsuz, yabancı, yabancı oda, bozuk gövde, işlem kimliği çakışması, süresi dolan oda', async ({ baseURL }) => {
  const { T, P, odaId } = await oyunBaslat(baseURL!, '203.0.113.20')
  const g = await gorunum(T, odaId)
  const elId = g.gorunum.el!.id
  let k0 = await kayit(odaId)

  // Yanlış sırada komut.
  const sira = await aksiyon(P, odaId, { requestId: kimlik(), revision: g.revision, tur: 'devret', handId: elId, kapali: [] })
  expect(sira.status()).toBe(409)
  expect((await sira.json()).hata).toBe('sira-sende-degil')
  expect(await kayit(odaId)).toBe(k0)

  // Oturum kaybı: çerezsiz istemci okuyamaz ve yazamaz.
  const cerezsiz = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'origin': baseURL!, 'x-kim-sakli': '1', 'x-forwarded-for': '203.0.113.21' } })
  expect((await cerezsiz.get(`/api/rooms/${odaId}/state`)).status()).toBe(401)
  expect((await aksiyon(cerezsiz, odaId, { requestId: kimlik(), revision: g.revision, tur: 'devret', handId: elId, kapali: [] })).status()).toBe(401)
  // Yeni oturum (üye değil): oda yokmuş gibi.
  const yabanci = await oyuncu(baseURL!, '203.0.113.22')
  expect((await yabanci.get(`/api/rooms/${odaId}/state`)).status()).toBe(404)
  expect((await aksiyon(yabanci, odaId, { requestId: kimlik(), revision: g.revision, tur: 'devret', handId: elId, kapali: [] })).status()).toBe(404)
  expect(await kayit(odaId)).toBe(k0)

  // Başka oda kimliği: kendi oturumuyla başkasının odasına komut.
  const { odaId: baskaOda } = await odaKur(yabanci)
  const kb = await kayit(baskaOda)
  expect((await aksiyon(T, baskaOda, { requestId: kimlik(), revision: 1, tur: 'katil' })).status()).toBe(404)
  expect((await T.get(`/api/rooms/${baskaOda}/state`)).status()).toBe(404)
  expect(await kayit(baskaOda)).toBe(kb)

  // Bozuk gövde ve şema dışı alanlar.
  expect((await T.post(`/api/rooms/${odaId}/actions`, { headers: { 'content-type': 'application/json' }, data: '{"tur":' })).status()).toBe(400)
  expect((await aksiyon(T, odaId, { requestId: kimlik(), revision: g.revision, tur: 'kazan', kazanan: 'a' })).status()).toBe(400)
  expect((await aksiyon(T, odaId, { requestId: 'kısa', revision: g.revision, tur: 'devret', handId: elId, kapali: [] })).status()).toBe(400)
  expect((await aksiyon(T, odaId, { requestId: kimlik(), revision: g.revision, tur: 'devret', handId: elId, kapali: ['k9999'] })).status()).toBeGreaterThanOrEqual(400)
  expect(await kayit(odaId)).toBe(k0)

  // Aynı işlem kimliği, farklı içerik: ilki uygulanır, ikincisi 409 ve durum değişmez.
  const islem = kimlik()
  const ilk = await aksiyon(T, odaId, { requestId: islem, revision: g.revision, tur: 'devret', handId: elId, kapali: [] })
  expect((await ilk.json()).sonuc).toBe('uygulandi')
  k0 = await kayit(odaId)
  const kart = g.gorunum.el!.tabla[0]!.id
  const cakisma = await aksiyon(T, odaId, { requestId: islem, revision: g.revision, tur: 'devret', handId: elId, kapali: [kart] })
  expect(cakisma.status()).toBe(409)
  expect(await kayit(odaId)).toBe(k0)

  // Süresi dolan oda: okunmaz, yazılmaz, oyun durumu değişmez.
  await sorgu(`update rooms set bitis = now() - interval '1 minute' where id = $1`, [odaId])
  k0 = await kayit(odaId)
  expect((await P.get(`/api/rooms/${odaId}/state`)).status()).toBe(410)
  const geç = await aksiyon(P, odaId, { requestId: kimlik(), revision: g.revision + 1, tur: 'devret', handId: elId, kapali: [] })
  expect(geç.status()).toBe(410)
  expect(await kayit(odaId)).toBe(k0)
})

test('katalog sürümü değişen oda: 500 yerine güvenli 410, durum değişmez', async ({ baseURL }) => {
  const { T, P, odaId } = await oyunBaslat(baseURL!, '203.0.113.30')
  const g = await gorunum(T, odaId)
  await sorgu(`update rooms set katalog_surumu = 'v0' where id = $1`, [odaId])
  const k0 = await kayit(odaId)
  for (const c of [T, P]) expect((await c.get(`/api/rooms/${odaId}/state`)).status()).toBe(410)
  const y = await aksiyon(T, odaId, { requestId: kimlik(), revision: g.revision, tur: 'devret', handId: g.gorunum.el!.id, kapali: [] })
  expect(y.status()).toBe(410)
  expect(await kayit(odaId)).toBe(k0)
})
