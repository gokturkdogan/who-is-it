import { expect, request as pwRequest, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

// Üretim derlemesi + yerel kimsakli_e2e veritabanı. Her oyuncu ayrı çerez deposu (ayrı APIRequestContext).
test.skip(!process.env.E2E_DB_VAR, 'DATABASE_URL_TEST yok: API entegrasyonu çalıştırılmadı')
test.beforeEach(({ baseURL: _b }, info) => test.skip(info.project.name !== 'mobil-390x844', 'API testleri ekran boyutundan bağımsız'))

const kimlik = () => crypto.randomUUID().replaceAll('-', '')

async function oyuncu(baseURL: string, ekBaslik: Record<string, string> = {}): Promise<APIRequestContext> {
  const c = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'origin': baseURL, 'x-kim-sakli': '1', ...ekBaslik } })
  expect((await c.post('/api/session', { data: {} })).status()).toBe(200)
  return c
}

async function odaKur(c: APIRequestContext) {
  const y = await c.post('/api/rooms', { data: { requestId: kimlik() } })
  expect(y.status()).toBe(200)
  return await y.json() as { odaId: string, davet: string }
}

const durum = async (c: APIRequestContext, oda: string) => (await c.get(`/api/rooms/${oda}/state`))

test('oturum çerezi: HttpOnly, SameSite=Lax, Path=/, host’a özgü', async ({ baseURL }) => {
  const c = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'origin': baseURL!, 'x-kim-sakli': '1' } })
  const y = await c.post('/api/session', { data: {} })
  const cerez = y.headers()['set-cookie'] ?? ''
  expect(cerez).toMatch(/^__Host-ks=[A-Za-z0-9_-]{43};/)
  expect(cerez).toMatch(/HttpOnly/i)
  expect(cerez).toMatch(/Secure/i)
  expect(cerez).toMatch(/SameSite=Lax/i)
  expect(cerez).toMatch(/Path=\//)
  expect(cerez).not.toMatch(/Domain=/i)
  expect(y.headers()['cache-control']).toBe('private, no-store')
  expect(await y.text()).not.toMatch(/[A-Za-z0-9_-]{43}/) // sır gövdede yok
})

test('iki izole çerez deposu, üçüncü ziyaretçi, önizleme GET ve yabancı oda', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const { odaId, davet } = await odaKur(A)
  expect(davet).toMatch(/^[A-Za-z0-9_-]{32}$/) // 192 bit

  // Bağlantı önizleme botu: fragment sunucuya gitmez; GET koltuk almaz, davet sonra hâlâ geçerli.
  const bot = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'user-agent': 'Slackbot-LinkExpanding 1.0' } })
  const onizleme = await bot.get('/katil')
  expect(onizleme.status()).toBe(200)
  expect(onizleme.headers()['referrer-policy']).toBe('no-referrer')
  expect(await onizleme.text()).not.toContain(davet)
  expect((await bot.get(`/katil?d=${davet}`)).status()).toBe(200)

  const B = await oyuncu(baseURL!)
  const kabul = await B.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })
  expect(kabul.status()).toBe(200)
  expect((await kabul.json()).odaId).toBe(odaId)

  const ga = await (await durum(A, odaId)).json()
  const gb = await (await durum(B, odaId)).json()
  expect(ga.gorunum.ben.koltuk).toBe('a')
  expect(gb.gorunum.ben.koltuk).toBe('b')
  expect(ga.gorunum.oda.asama).toBe('hazirlik')

  // Üçüncü ziyaretçi: kullanılmış davet, durum ve aksiyon reddedilir; oda var mı belli edilmez.
  const C = await oyuncu(baseURL!)
  const c1 = await C.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })
  expect(c1.status()).toBe(410)
  expect(await c1.text()).not.toContain(odaId)
  const c2 = await durum(C, odaId)
  expect(c2.status()).toBe(404)
  const c3 = await C.post(`/api/rooms/${odaId}/actions`, { data: { requestId: kimlik(), revision: 1, tur: 'hazir' } })
  expect(c3.status()).toBe(404)
  const yok = await durum(C, 'AAAAAAAAAAAAAAAA')
  expect(yok.status()).toBe(404)
  expect(await c2.text()).toBe(await yok.text().then(t => t.replace('AAAAAAAAAAAAAAAA', odaId)))
  for (const y of [c1, c2, c3]) expect(await y.text()).not.toMatch(/gorunum|tabla|gizli|k\d{4}/)
  // Çerezsiz istek.
  const anonim = await pwRequest.newContext({ baseURL })
  expect((await anonim.get(`/api/rooms/${odaId}/state`)).status()).toBe(401)

  // Yabancı oda: A, C'nin odasına erişemez.
  const { odaId: odaC } = await odaKur(C)
  expect((await durum(A, odaC)).status()).toBe(404)
  expect((await A.post(`/api/rooms/${odaC}/actions`, { data: { requestId: kimlik(), revision: 1, tur: 'hazir' } })).status()).toBe(404)
  expect((await A.post(`/api/rooms/${odaC}/invite`, { data: {} })).status()).toBe(404)
})

test('davet yenileme, ev sahibi konuk olamaz, yenilenmiş davet reddedilir', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const { odaId, davet: eski } = await odaKur(A)
  const kendi = await A.post('/api/invites/accept', { data: { davet: eski, requestId: kimlik() } })
  expect(kendi.status()).toBe(409)
  expect((await kendi.json()).statusMessage).toBe('kendi-davetin')

  const yenile = await A.post(`/api/rooms/${odaId}/invite`, { data: {} })
  expect(yenile.status()).toBe(200)
  const { davet: yeni } = await yenile.json() as { davet: string }
  expect(yeni).not.toBe(eski)

  const B = await oyuncu(baseURL!)
  expect((await B.post('/api/invites/accept', { data: { davet: eski, requestId: kimlik() } })).status()).toBe(410)
  expect((await B.post('/api/invites/accept', { data: { davet: yeni, requestId: kimlik() } })).status()).toBe(200)
  // Konuk katıldıktan sonra davet yenilenemez; konuk da yenileyemez.
  expect((await A.post(`/api/rooms/${odaId}/invite`, { data: {} })).status()).toBe(409)
  expect((await B.post(`/api/rooms/${odaId}/invite`, { data: {} })).status()).toBe(404)
})

test('kayıp yanıt tekrarı: aynı oda, aynı katılım, aynı aksiyon', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const istek = kimlik()
  const r1 = await (await A.post('/api/rooms', { data: { requestId: istek } })).json()
  const r2 = await (await A.post('/api/rooms', { data: { requestId: istek } })).json()
  expect(r2.odaId).toBe(r1.odaId)
  // İkinci yanıtın daveti yenidir; ilki artık geçersiz.
  const B = await oyuncu(baseURL!)
  expect((await B.post('/api/invites/accept', { data: { davet: r1.davet, requestId: kimlik() } })).status()).toBe(410)
  const katilim = kimlik()
  expect((await (await B.post('/api/invites/accept', { data: { davet: r2.davet, requestId: katilim } })).json()).odaId).toBe(r1.odaId)
  expect((await (await B.post('/api/invites/accept', { data: { davet: r2.davet, requestId: kimlik() } })).json()).odaId).toBe(r1.odaId)

  // Aynı tarayıcı odasını yeniden bulur.
  const liste = await (await A.get('/api/session')).json() as { odalar: { id: string }[] }
  expect(liste.odalar.map(o => o.id)).toContain(r1.odaId)

  const g = await (await durum(A, r1.odaId)).json()
  const aksiyon = { requestId: kimlik(), revision: g.revision, tur: 'hazir' }
  const a1 = await (await A.post(`/api/rooms/${r1.odaId}/actions`, { data: aksiyon })).json()
  const a2 = await (await A.post(`/api/rooms/${r1.odaId}/actions`, { data: aksiyon })).json()
  expect(a1.sonuc).toBe('uygulandi')
  expect(a2.sonuc).toBe('tekrar')
  expect(a2.revision).toBe(a1.revision)
})

test('sürüm uzlaşması: eski sürümde 409 + güvenli görünüm, aynı sürümde hafif yanıt', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const { odaId, davet } = await odaKur(A)
  const B = await oyuncu(baseURL!)
  await B.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })
  const g = await (await durum(A, odaId)).json()
  const hafif = await (await A.get(`/api/rooms/${odaId}/state?since=${g.revision}`)).json()
  expect(hafif).toEqual({ degismedi: true, revision: g.revision })

  await A.post(`/api/rooms/${odaId}/actions`, { data: { requestId: kimlik(), revision: g.revision, tur: 'hazir' } })
  const eski = await A.post(`/api/rooms/${odaId}/actions`, { data: { requestId: kimlik(), revision: g.revision, tur: 'hazir' } })
  expect(eski.status()).toBe(409)
  const veri = await eski.json()
  expect(veri.hata).toBe('eski-surum')
  expect(veri.gorunum.ben.koltuk).toBe('a')
  expect(veri.revision).toBe(g.revision + 1)
})

test('yanlış Origin, CSRF başlığı, içerik tipi, boyut ve şema reddedilir', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const yaz = (basliklar: Record<string, string>, govde: string) => A.fetch('/api/rooms', { method: 'POST', headers: basliklar, data: govde })
  const json = { 'content-type': 'application/json' }
  expect((await yaz({ ...json, origin: 'https://kotu.example' }, `{"requestId":"${kimlik()}"}`)).status()).toBe(403)
  expect((await yaz({ ...json, 'sec-fetch-site': 'cross-site' }, `{"requestId":"${kimlik()}"}`)).status()).toBe(403)
  expect((await yaz({ ...json, 'x-kim-sakli': '' }, `{"requestId":"${kimlik()}"}`)).status()).toBe(403)
  expect((await yaz({ 'content-type': 'text/plain' }, `{"requestId":"${kimlik()}"}`)).status()).toBe(415)
  expect((await yaz(json, JSON.stringify({ requestId: kimlik(), dolgu: 'x'.repeat(3000) }))).status()).toBe(413)
  expect((await yaz(json, JSON.stringify({ requestId: kimlik(), kazanan: 'a' }))).status()).toBe(400)
  expect((await yaz(json, '{bozuk')).status()).toBe(400)
})

test('aşırı istek 429 ve Retry-After', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const durumlar: number[] = []
  for (let i = 0; i < 7; i++) durumlar.push((await A.post('/api/rooms', { data: { requestId: kimlik() } })).status())
  expect(durumlar.slice(0, 6)).toEqual([200, 200, 200, 200, 200, 200])
  const son = await A.post('/api/rooms', { data: { requestId: kimlik() } })
  expect(son.status()).toBe(429)
  expect(Number(son.headers()['retry-after'])).toBeGreaterThan(0)
  // Aynı IP'deki ikinci oyuncu etkilenmez (oturum başına sınır).
  const B = await oyuncu(baseURL!)
  expect((await B.post('/api/rooms', { data: { requestId: kimlik() } })).status()).toBe(200)
})

test('SSR HTML, Nuxt yükü, hata ve yönlendirmelerde özel veri yok', async ({ baseURL }) => {
  const A = await oyuncu(baseURL!)
  const { odaId, davet } = await odaKur(A)
  const B = await oyuncu(baseURL!)
  await B.post('/api/invites/accept', { data: { davet, requestId: kimlik() } })
  for (const c of [A, B]) {
    const g = await (await durum(c, odaId)).json()
    await c.post(`/api/rooms/${odaId}/actions`, { data: { requestId: kimlik(), revision: g.revision, tur: 'hazir' } })
  }
  const g = await (await durum(A, odaId)).json()
  expect(g.gorunum.oda.asama).toBe('oynaniyor')
  const ozel = [...g.gorunum.el.tabla.map((k: { id: string }) => k.id), g.gorunum.el.karakterim.id, davet]

  const sayfa = await A.get(`/oda/${odaId}`, { maxRedirects: 0 })
  expect(sayfa.status()).toBe(200)
  const html = await sayfa.text()
  for (const s of ozel) expect(html).not.toContain(s)
  expect(html).not.toMatch(/"gorunum"|"tabla"|"karakterim"/)
  expect(sayfa.headers()['referrer-policy']).toBe('no-referrer')

  for (const yol of [`/oda/${odaId}/_payload.json`, '/api/rooms/AAAAAAAAAAAAAAAA/state', `/api/rooms/${odaId}/olmayan`]) {
    const y = await A.get(yol, { maxRedirects: 0 })
    const metin = await y.text()
    for (const s of ozel) expect(metin, yol).not.toContain(s)
    expect(y.headers()['location'] ?? '').not.toContain(odaId)
  }
})
