// Faz 10 performans ve kaynak ölçümü: node tools/performans/olc.mjs <etiket> [--hizli]
// Masaüstü Chromium + mobil emülasyonu (Pixel 7, 390×844). Gerçek telefon ölçümü DEĞİLDİR.
// Dev sunucusu ve bellek içi lab hakemi kullanır. Çıktı: docs/ilerleme/kanit/10/olcum-<etiket>.json
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices } from '@playwright/test'

const kok = new URL('../../', import.meta.url).pathname
const etiket = process.argv.slice(2).find(a => !a.startsWith('-')) ?? 'olcum'
const hizli = process.argv.includes('--hizli')
const port = 3143
const taban = `http://127.0.0.1:${port}`
const KANIT = join(kok, 'docs/ilerleme/kanit/10')
mkdirSync(KANIT, { recursive: true })
const cihaz = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
const ELLER = hizli ? 3 : 10

const sunucu = spawn('pnpm', ['exec', 'nuxt', 'dev', '--port', String(port), '--host', '127.0.0.1'], { cwd: kok, stdio: 'ignore', detached: true })
const kapat = () => { try { process.kill(-sunucu.pid, 'SIGTERM') } catch { /* kapalı */ } }
process.on('exit', kapat)
const bekle = ms => new Promise(r => setTimeout(r, ms))
const yuzde = (d, p) => { const s = [...d].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : null }
const yol = u => new URL(u).pathname

/** Sayfa başına ağ kaydı (CDP): gerçek aktarılan bayt, önbellek, sıra. */
async function agKaydi(sayfa) {
  const cdp = await sayfa.context().newCDPSession(sayfa)
  await cdp.send('Network.enable')
  const istekler = new Map()
  const kayit = { liste: [], cdp }
  cdp.on('Network.requestWillBeSent', e => istekler.set(e.requestId, { url: e.request.url, t: e.timestamp, tur: e.type, onbellek: false, bayt: 0, durum: 0 }))
  cdp.on('Network.requestServedFromCache', e => { const r = istekler.get(e.requestId); if (r) r.onbellek = true })
  cdp.on('Network.responseReceived', e => { const r = istekler.get(e.requestId); if (r) { r.durum = e.response.status; if (e.response.fromDiskCache || e.response.fromPrefetchCache) r.onbellek = true } })
  cdp.on('Network.loadingFinished', e => { const r = istekler.get(e.requestId); if (r) { r.bayt = e.encodedDataLength; kayit.liste.push(r) } })
  cdp.on('Network.loadingFailed', e => { const r = istekler.get(e.requestId); if (r) { r.hata = e.errorText; kayit.liste.push(r) } })
  kayit.sifirla = () => { kayit.liste = [] }
  return kayit
}

function ozetle(liste) {
  const sinif = (u) => {
    const p = yol(u)
    if (/\/modeller\/v1\/k\d{4}-tabla\.glb$/.test(p)) return 'tabla'
    if (/\/modeller\/v1\/k\d{4}-yakin\.glb$/.test(p)) return 'yakin'
    if (p.includes('/modeller/v1/dokular/')) return 'doku'
    if (p.startsWith('/lab-api/') || p.startsWith('/api/')) return 'api'
    return 'uygulama'
  }
  const o = {}
  for (const r of liste) {
    const s = sinif(r.url)
    o[s] ??= { istek: 0, bayt: 0, onbellek: 0 }
    o[s].istek++
    o[s].bayt += r.bayt
    if (r.onbellek || r.durum === 304) o[s].onbellek++
  }
  return o
}

/** Sayfa içi ölçerler: kare aralıkları ve dokunma → sonraki kare gecikmesi. */
const OLCER = () => {
  const w = window
  w.__olc = { kareler: [], dokunma: [], kaydet: false, bekleyen: null }
  let onceki = performance.now()
  const dongu = (t) => { if (w.__olc.kaydet) w.__olc.kareler.push(t - onceki); onceki = t; requestAnimationFrame(dongu) }
  requestAnimationFrame(dongu)
  document.addEventListener('pointerup', (e) => { if (e.target instanceof Element && e.target.closest('.yuva')) w.__olc.bekleyen = e.timeStamp }, true)
  new MutationObserver((ms) => {
    if (w.__olc.bekleyen === null) return
    if (!ms.some(m => m.attributeName === 'aria-pressed')) return
    const t0 = w.__olc.bekleyen
    w.__olc.bekleyen = null
    requestAnimationFrame(() => requestAnimationFrame(t => w.__olc.dokunma.push(t - t0)))
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] })
}

const tablaBilgi = s => s.evaluate(() => window.__oyunTabla?.bilgi() ?? null)
const tablaHazir = s => s.locator('.tabla[data-hazir="true"]').waitFor({ timeout: 180_000 })
const sakin = s => s.waitForFunction(() => !window.__oyunTabla?.hareketli(), null, { timeout: 10_000 })
async function dokun(s, l) {
  const k = await l.boundingBox()
  await s.mouse.move(k.x + k.width / 2, k.y + k.height / 2)
  await s.mouse.down()
  await s.mouse.up()
}
async function gorunum(oda, oturum) {
  return (await (await fetch(`${taban}/lab-api/odalar/${oda}`, { headers: { 'x-lab-oturum': oturum } })).json()).gorunum
}
async function heap(cdp) {
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
  const m = (await cdp.send('Performance.getMetrics')).metrics
  const al = ad => m.find(x => x.name === ad)?.value ?? 0
  return { jsHeapMB: +(al('JSHeapUsedSize') / 2 ** 20).toFixed(1), dom: al('Nodes') }
}

try {
  for (let i = 0; i < 240; i++) {
    try { if ((await (await fetch(`${taban}/api/health`)).text()).includes('durum')) break } catch { /* bekle */ }
    await bekle(500)
  }
  const tarayici = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
  const sonuc = { etiket, ortam: { tur: 'masaüstü Chromium headless, mobil emülasyonu (Pixel 7 UA, 390×844, DPR 2.625)', tarayici: tarayici.version(), sunucu: 'nuxt dev (sıkıştırmasız, lab hakemi)', tarih: new Date().toISOString() } }

  // Isınma: Vite modüllerinin ilk derlemesi ölçüme girmesin.
  {
    const b = await tarayici.newContext(cihaz)
    const s = await b.newPage()
    const oda = await (await fetch(`${taban}/lab-api/odalar`, { method: 'POST' })).json()
    await s.goto(`${taban}/lab/oyun?oda=${oda.id}&oturum=${oda.a}`, { timeout: 180_000 })
    await s.waitForLoadState('networkidle', { timeout: 180_000 })
    await b.close()
  }

  const oda = await (await fetch(`${taban}/lab-api/odalar`, { method: 'POST' })).json()
  const bagA = await tarayici.newContext(cihaz)
  const bagB = await tarayici.newContext(cihaz)
  const A = await bagA.newPage()
  const B = await bagB.newPage()
  const hatalar = []
  for (const s of [A, B]) s.on('pageerror', e => hatalar.push(String(e)))
  await A.addInitScript(OLCER)
  const agA = await agKaydi(A)
  const cdpA = agA.cdp
  await cdpA.send('Performance.enable')

  // --- 1. Soğuk açılış ---
  await A.goto(`${taban}/lab/oyun?oda=${oda.id}&oturum=${oda.a}`)
  await B.goto(`${taban}/lab/oyun?oda=${oda.id}&oturum=${oda.b}`)
  await B.getByRole('button', { name: 'Odaya katıl' }).click()
  await B.getByRole('button', { name: 'Hazırım' }).click()
  await A.getByRole('button', { name: 'Hazırım' }).waitFor()
  agA.sifirla()
  const t0 = Date.now()
  await A.getByRole('button', { name: 'Hazırım' }).click()
  await tablaHazir(A)
  const sogukMs = Date.now() - t0
  await bekle(800)
  const gA = await gorunum(oda.id, oda.a)
  const gB = await gorunum(oda.id, oda.b)
  const tablaIds = gA.el.tabla.map(k => k.id)
  const rakipHedefi = gB.el.karakterim.id // A'nın tahmin etmesi gereken kişi
  const kendi = gA.el.karakterim.id
  const sogukListe = [...agA.liste]
  const tablaIstekleri = sogukListe.filter(r => /k\d{4}-tabla\.glb/.test(r.url)).sort((a, b) => a.t - b.t).map(r => /k\d{4}/.exec(r.url)[0])
  sonuc.soguk = {
    hazirMs: sogukMs,
    ozet: ozetle(sogukListe),
    tablaIstekSayisi: tablaIstekleri.length,
    tablaKumesiAyni: tablaIstekleri.length === 20 && tablaIds.every(id => tablaIstekleri.includes(id)),
    tablaSirasiTablaSirasi: tablaIstekleri.join() === tablaIds.join(),
    yakinIstegi: sogukListe.filter(r => /yakin\.glb/.test(r.url)).length,
    // Kendi gizli yüzü: yalnız yakın model, tabla isteklerinin tümü başladıktan ve tabla hazır olduktan sonra.
    kendiYuz: (() => {
      const glb = sogukListe.filter(r => /\.glb/.test(r.url)).sort((a, b) => a.t - b.t)
      const sonTabla = Math.max(...glb.filter(r => /tabla\.glb/.test(r.url)).map(r => r.t))
      const k = glb.filter(r => r.url.includes(kendi))
      return { istek: k.map(r => yol(r.url).split('/').pop()), tablaSonrasi: k.every(r => r.t >= sonTabla), tablaDaKendisiVar: tablaIds.includes(kendi) }
    })(),
    rakipHedefi: { tablada: tablaIds.includes(rakipHedefi), tablaSirasi: tablaIds.indexOf(rakipHedefi), istekSirasi: tablaIstekleri.indexOf(rakipHedefi), yakinIstendi: sogukListe.some(r => r.url.includes(`${rakipHedefi}-yakin`)) },
    urlKimlikIceriyor: /k\d{4}/.test(A.url()),
    gecmisUzunlugu: await A.evaluate(() => history.length),
    tabla: await tablaBilgi(A)
  }

  // --- 2. Sıcak açılış (aynı bağlam, yenile) ---
  agA.sifirla()
  const t1 = Date.now()
  await A.reload()
  await tablaHazir(A)
  sonuc.sicak = { hazirMs: Date.now() - t1, ozet: ozetle(agA.liste) }
  await bekle(500)

  // --- 3. Kare ve dokunma ---
  const aktifA = (await A.locator('.oyun__durum').textContent()).includes('Sıra sende')
  const [aktif, pasif] = aktifA ? [A, B] : [B, A]
  if (aktif !== A) { // A'yı aktif yapmak için B sırayı versin
    await B.getByRole('button', { name: 'Sırayı ver' }).click()
    await A.locator('.oyun__durum', { hasText: 'Sıra sende' }).waitFor({ timeout: 15_000 })
  }
  void pasif
  await sakin(A)
  await A.evaluate(() => { window.__olc.kareler = []; window.__olc.dokunma = []; window.__olc.kaydet = true })
  const yuvalar = A.locator('.yuva')
  for (let i = 0; i < 14; i++) { await dokun(A, yuvalar.nth(i % 7)); await bekle(60) }
  await sakin(A)
  const kapamaKareleri = await A.evaluate(() => { const k = window.__olc.kareler; window.__olc.kareler = []; return k })
  // İnceleme: uzun bas, sürükleyerek döndür.
  agA.sifirla()
  const incelenen = yuvalar.nth(11)
  const ib = await incelenen.boundingBox()
  await A.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2)
  await A.mouse.down()
  await bekle(600)
  await A.mouse.up()
  await A.locator('.tabla__odak').waitFor()
  await bekle(800)
  const yakinIstekleri = agA.liste.filter(r => /yakin\.glb/.test(r.url)).map(r => /k\d{4}/.exec(r.url)[0])
  await A.evaluate(() => { window.__olc.kareler = [] })
  const ob = await A.locator('.tabla__odak').boundingBox()
  await A.mouse.move(ob.x + ob.width * 0.3, ob.y + ob.height * 0.5)
  await A.mouse.down()
  for (let i = 0; i < 40; i++) { await A.mouse.move(ob.x + ob.width * (0.3 + 0.4 * Math.sin(i / 6)), ob.y + ob.height * 0.5); await bekle(16) }
  await A.mouse.up()
  const donusKareleri = await A.evaluate(() => { const k = window.__olc.kareler; window.__olc.kaydet = false; return k })
  const odakBilgi = await tablaBilgi(A)
  await A.getByRole('button', { name: 'Kapat' }).click()
  // Kendi gizli yüzü: yalnız basılınca.
  agA.sifirla()
  const gizli = A.getByRole('button', { name: 'Karakterime bak' })
  const gb = await gizli.boundingBox()
  await A.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2)
  await A.mouse.down()
  await bekle(900)
  await A.mouse.up()
  const kendiIstekleri = agA.liste.filter(r => /\.glb/.test(r.url)).map(r => yol(r.url))
  const dokunma = await A.evaluate(() => window.__olc.dokunma)
  sonuc.etkilesim = {
    kapamaKareP95: yuzde(kapamaKareleri, 0.95), kapamaKareSayisi: kapamaKareleri.length,
    donusKareP95: yuzde(donusKareleri, 0.95), donusKareSayisi: donusKareleri.length,
    dokunmaP95: yuzde(dokunma, 0.95), dokunmaMedyan: yuzde(dokunma, 0.5), dokunmaSayisi: dokunma.length,
    incelemeYakinIstekleri: yakinIstekleri, incelenenKimlik: await incelenen.getAttribute('data-id'),
    kendiYuzIstekleri: kendiIstekleri, kendiKimlik: kendi,
    odak: odakBilgi
  }

  // --- 4. Gizli sekme: polling ve çizim ---
  const sayac = async (s, ms) => {
    agA.sifirla()
    const b0 = await tablaBilgi(s)
    await bekle(ms)
    const b1 = await tablaBilgi(s)
    return { api: agA.liste.filter(r => yol(r.url).startsWith('/lab-api/')).length, cizim: b1?.kareSayisi != null ? b1.kareSayisi - b0.kareSayisi : null }
  }
  const gorunurAktif = await sayac(A, 6000)
  await A.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const gizliSekme = await sayac(A, 6000)
  await A.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await bekle(500)
  // Sıra rakipte (bekleyen istemci) sorgu sıklığı.
  await A.getByRole('button', { name: 'Sırayı ver' }).click()
  await bekle(1000)
  const bekleyen = await sayac(A, 10_000)
  await B.getByRole('button', { name: 'Sırayı ver' }).click()
  await A.locator('.oyun__durum', { hasText: 'Sıra sende' }).waitFor({ timeout: 15_000 })
  const aktifSorgu = await sayac(A, 20_000)
  sonuc.sorgu = {
    not: 'lab-api istekleri, A istemcisi',
    aktif6sn: gorunurAktif, gizli6sn: gizliSekme,
    bekleyenDakikada: +(bekleyen.api * 6).toFixed(1), aktifDakikada: +(aktifSorgu.api * 3).toFixed(1)
  }

  // --- 5. Hızlı yön değişimi ---
  for (let i = 0; i < 6; i++) { await A.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 844, height: 390 }); await bekle(120) }
  await bekle(800)
  sonuc.yon = { yuva: await A.locator('.yuva').count(), yerlesim: (await tablaBilgi(A))?.yerlesim }

  // --- 6. Bağlam kaybı ---
  const kayipVar = await A.evaluate(() => typeof window.__oyunTabla?.baglamKaybi === 'function')
  if (kayipVar) {
    await A.evaluate(() => window.__oyunTabla.baglamKaybi())
    await A.waitForFunction(() => window.__oyunTabla.bilgi().baglam === 'hazir', null, { timeout: 15_000 }).catch(() => {})
    await bekle(600)
    const b = await tablaBilgi(A)
    await A.screenshot({ path: join(KANIT, `${etiket}-baglam-sonrasi.png`) })
    sonuc.baglamKaybi = { durum: b.baglam, cagri: b.cagri, ucgen: b.ucgen, kayipSayisi: b.kayipSayisi }
  }
  else sonuc.baglamKaybi = 'ölçülemedi: kanca yok'

  // --- 7. Ardışık eller: kaynak eğilimi ---
  const eller = []
  for (let e = 0; e < ELLER; e++) {
    const gAk = await gorunum(oda.id, oda.a)
    const benAktif = gAk.el?.siraBende
    const [T, D] = benAktif ? [A, B] : [B, A]
    await T.getByRole('button', { name: 'Tahmin et' }).click()
    await dokun(T, T.locator('.yuva').nth(e % 20))
    await T.getByRole('alertdialog').getByRole('button', { name: /^Evet/ }).click()
    await T.getByRole('button', { name: 'Tekrar oyna' }).waitFor({ timeout: 15_000 })
    await D.getByRole('button', { name: 'Tekrar oyna' }).waitFor({ timeout: 15_000 })
    // Uzun inceleme benzeri: her elde bir kartı aç-kapat.
    await T.getByRole('button', { name: 'Tekrar oyna' }).click()
    await D.getByRole('button', { name: 'Tekrar oyna' }).click()
    // Yeni el: API'deki el kimliği değişip DOM yeni tablayı gösterene kadar bekle.
    let yeni = null
    for (let i = 0; i < 60 && !(yeni?.el && yeni.el.id !== gAk.el.id); i++) { await bekle(250); yeni = await gorunum(oda.id, oda.a) }
    await A.locator(`.yuva[data-id="${yeni.el.tabla[0].id}"]`).waitFor({ timeout: 60_000 })
    await Promise.all([tablaHazir(A), tablaHazir(B)])
    await sakin(A)
    const ab = A.locator('.yuva').nth(e % 20)
    const bb = await ab.boundingBox()
    await A.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
    await A.mouse.down(); await bekle(600); await A.mouse.up()
    await A.locator('.tabla__odak').waitFor()
    await bekle(400)
    await A.getByRole('button', { name: 'Kapat' }).click()
    await bekle(300)
    eller.push({ el: e + 1, ...(await tablaBilgi(A)), ...(await heap(cdpA)) })
  }
  sonuc.eller = eller

  // --- 8. Yavaş ağ (yalnız model indirmesi kısıtlı; uygulama yüklendikten sonra) ---
  {
    const oda2 = await (await fetch(`${taban}/lab-api/odalar`, { method: 'POST' })).json()
    const b1 = await tarayici.newContext(cihaz)
    const b2 = await tarayici.newContext(cihaz)
    const s1 = await b1.newPage()
    const s2 = await b2.newPage()
    const ag = await agKaydi(s1)
    await s1.goto(`${taban}/lab/oyun?oda=${oda2.id}&oturum=${oda2.a}`)
    await s2.goto(`${taban}/lab/oyun?oda=${oda2.id}&oturum=${oda2.b}`)
    await s2.getByRole('button', { name: 'Odaya katıl' }).click()
    await s2.getByRole('button', { name: 'Hazırım' }).click()
    await s1.getByRole('button', { name: 'Hazırım' }).waitFor()
    // Sahne modülleri (three dahil) dev sunucusunda sıkıştırmasız; ölçüm yalnız model aktarımını kısıtlasın.
    const modul = sogukListe.filter(r => /\/_nuxt\/.+\.(m?js|ts)(\?|$)/.test(yol(r.url) + (new URL(r.url).search || ''))).map(r => r.url)
    await s1.evaluate(u => Promise.all(u.map(x => import(x).catch(() => null))), modul)
    const profil = { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }
    await ag.cdp.send('Network.emulateNetworkConditions', profil)
    ag.sifirla()
    const t = Date.now()
    await s1.getByRole('button', { name: 'Hazırım' }).click()
    await s1.locator('.tabla').waitFor()
    // İlk yüz ve yarısı görünene kadar geçen süre (kademeli gösterim).
    const ilkYuz = await s1.waitForFunction(() => (window.__oyunTabla?.bilgi()?.gorunenBust ?? 0) >= 1, null, { timeout: 120_000, polling: 100 }).then(() => Date.now() - t).catch(() => null)
    const onYuz = await s1.waitForFunction(() => (window.__oyunTabla?.bilgi()?.gorunenBust ?? 0) >= 10, null, { timeout: 120_000, polling: 100 }).then(() => Date.now() - t).catch(() => null)
    const g1 = await gorunum(oda2.id, oda2.a)
    const yuklenirken = { hazir: await s1.locator('.tabla[data-hazir="true"]').count() > 0, siraBende: g1.el?.siraBende, tahminDugmesiKapali: await s1.getByRole('button', { name: 'Tahmin et' }).isDisabled().catch(() => null) }
    await tablaHazir(s1)
    sonuc.yavasAg = { profil: 'yavaş 4G benzeri: 1,6 Mbit/s indirme, 750 kbit/s yükleme, 150 ms gecikme (CDP); uygulama JS önceden yüklü', hazirMs: Date.now() - t, ilkYuzMs: ilkYuz, onYuzMs: onYuz, ozet: ozetle(ag.liste), yuklenirken }
    await b1.close()
    await b2.close()
  }

  // --- 9. Başarısız dosya ---
  {
    const oda3 = await (await fetch(`${taban}/lab-api/odalar`, { method: 'POST' })).json()
    const b1 = await tarayici.newContext(cihaz)
    const b2 = await tarayici.newContext(cihaz)
    const s1 = await b1.newPage()
    const s2 = await b2.newPage()
    await s1.goto(`${taban}/lab/oyun?oda=${oda3.id}&oturum=${oda3.a}`)
    await s2.goto(`${taban}/lab/oyun?oda=${oda3.id}&oturum=${oda3.b}`)
    await s2.getByRole('button', { name: 'Odaya katıl' }).click()
    await s2.getByRole('button', { name: 'Hazırım' }).click()
    await s1.getByRole('button', { name: 'Hazırım' }).waitFor()
    // Hazır olmadan önce tablo bilinmez: ilk tabla isteğini düşür.
    let hedef = null
    let deneme = 0
    await s1.route(/k\d{4}-tabla\.glb/, (r) => {
      const id = /k\d{4}/.exec(r.request().url())[0]
      hedef ??= id
      if (id === hedef) { deneme++; return r.abort('connectionreset') }
      return r.continue()
    })
    await s1.getByRole('button', { name: 'Hazırım' }).click()
    await tablaHazir(s1)
    await bekle(500)
    const eksikEtiket = await s1.locator('.yuva__eksik').count()
    const tekrarDugme = s1.getByRole('button', { name: 'Tekrar yükle' })
    const dugmeVar = await tekrarDugme.count() > 0
    await s1.unroute(/k\d{4}-tabla\.glb/)
    let sonra = null
    if (dugmeVar) {
      await tekrarDugme.click()
      await s1.waitForFunction(() => !document.querySelector('.yuva__eksik'), null, { timeout: 15_000 }).catch(() => {})
      sonra = await s1.locator('.yuva__eksik').count()
    }
    sonuc.basarisizDosya = { kimlik: hedef, denemeSayisi: deneme, eksikEtiket, tekrarYukleDugmesi: dugmeVar, tekrarSonrasiEksik: sonra }
    await b1.close()
    await b2.close()
  }

  sonuc.sayfaHatalari = hatalar
  await A.screenshot({ path: join(KANIT, `${etiket}-tabla.png`) })
  writeFileSync(join(KANIT, `olcum-${etiket}.json`), JSON.stringify(sonuc, null, 1) + '\n')
  console.log(JSON.stringify({ soguk: sonuc.soguk.ozet, hazir: sonuc.soguk.hazirMs, sicak: sonuc.sicak, etkilesim: { ...sonuc.etkilesim, odak: undefined }, sorgu: sonuc.sorgu, baglam: sonuc.baglamKaybi, son: eller.at(-1), ilk: eller[0], yavas: sonuc.yavasAg.hazirMs, basarisiz: sonuc.basarisizDosya, hatalar: hatalar.length }))
  await tarayici.close()
}
finally {
  kapat()
}
