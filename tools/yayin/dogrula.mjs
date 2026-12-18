// Yayın öncesi otomatik doğrulama: pnpm verify:release
// Kurallar, dağıtım, 3B dosya bütünlüğü, DB yarışları, build, paket ve günlük taraması, tarayıcı (Chromium + WebKit)
// ve bağımlılık denetimi sırayla çalışır. Bir adım kırılsa da diğerleri çalışır; sonunda hepsi raporlanır.
// Eksik koşul (DB yok, beklenmeyen atlanan test, ağ yok) başarı sayılmaz. Manuel kanıtlar ayrı listelenir, geçti sayılmaz.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const kok = new URL('../../', import.meta.url).pathname
const KAYIT = join(kok, 'test-results/verify-release')
const KANIT = join(kok, 'docs/ilerleme/kanit/11')
mkdirSync(KAYIT, { recursive: true })
mkdirSync(KANIT, { recursive: true })
if (existsSync(join(kok, '.env.local'))) process.loadEnvFile(join(kok, '.env.local'))

const E2E_JSON = join(KAYIT, 'e2e.json')
/** Bilerek tek ekranda/tek tarayıcıda çalışan testlerin atlama gerekçeleri. Bunlar dışındaki her atlama hatadır. */
const IZINLI_ATLAMA = new Set([
  'Tek boyut yeterli', 'API testleri ekran boyutundan bağımsız', 'Akış tek boyutta yeterli (boyutlar Faz 04)', 'CDP (Chromium) ile tek boyut'
])

function e2eDenetle() {
  const r = JSON.parse(readFileSync(E2E_JSON, 'utf8'))
  const say = { gecti: 0, kaldi: 0, atlandi: 0, beklenmeyenAtlama: [] }
  const gez = (s) => {
    for (const alt of s.suites ?? []) gez(alt)
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests) {
        const son = t.results.at(-1)
        if (t.status === 'skipped' || son?.status === 'skipped') {
          say.atlandi++
          const neden = t.annotations.find(a => a.type === 'skip')?.description ?? '(gerekçesiz)'
          if (!IZINLI_ATLAMA.has(neden)) say.beklenmeyenAtlama.push(`${t.projectName} › ${spec.title}: ${neden}`)
        }
        else if (t.status === 'expected') say.gecti++
        else say.kaldi++
      }
    }
  }
  gez(r)
  const tamam = say.kaldi === 0 && say.beklenmeyenAtlama.length === 0 && say.gecti > 0
  return { tamam, ozet: `${say.gecti} geçti, ${say.kaldi} kaldı, ${say.atlandi} atlandı (izinli)${say.beklenmeyenAtlama.length ? `, BEKLENMEYEN ATLAMA ${say.beklenmeyenAtlama.length}: ${say.beklenmeyenAtlama.slice(0, 3).join(' | ')}` : ''}` }
}

/** Yalnız çalışan pakete giren (sunucu node_modules) paketlerdeki yüksek/kritik açıklar başarısızlık; derleme araçları uyarı. */
function denetimDenetle(cikti) {
  let r
  try { r = JSON.parse(cikti) }
  catch { return { tamam: false, ozet: 'pnpm audit çıktısı okunamadı (ağ yok olabilir): başarı sayılmadı' } }
  const calisan = new Set(existsSync(join(kok, '.output/server/node_modules')) ? readdirSync(join(kok, '.output/server/node_modules')).flatMap(d => (d.startsWith('@') ? readdirSync(join(kok, '.output/server/node_modules', d)).map(x => `${d}/${x}`) : [d])) : [])
  const istemci = new Set(['three', 'vue', 'vue-router', 'uqr', '@fontsource-variable/nunito'])
  const ciddi = Object.values(r.advisories ?? {}).filter(a => ['high', 'critical'].includes(a.severity))
  const calisanda = ciddi.filter(a => calisan.has(a.module_name) || istemci.has(a.module_name))
  const araclar = [...new Set(ciddi.filter(a => !calisanda.includes(a)).map(a => a.module_name))]
  return {
    tamam: calisanda.length === 0,
    ozet: `çalışan pakette yüksek/kritik ${calisanda.length}${calisanda.length ? ': ' + [...new Set(calisanda.map(a => a.module_name))].join(', ') : ''} · yalnız derleme aracında ${ciddi.length - calisanda.length} (${araclar.join(', ')}; .output içinde yok)`
  }
}

const ADIMLAR = [
  { ad: 'Kurallar, tip, lint ve birim testleri', komut: 'pnpm check' },
  { ad: 'Katalog güncel', komut: 'pnpm catalog:check' },
  { ad: 'Dağıtım: 10.000 el (onaylı havuz)', komut: 'pnpm test:deal' },
  { ad: '3B dosya bütünlüğü ve lisans kaydı', komut: 'pnpm characters:verify' },
  { ad: 'Yayın modelleri (manifest özeti, yalnız onaylı)', komut: 'pnpm models:publish' },
  { ad: 'DB yarışları ve kalıcılık', komut: 'pnpm test:db', on: () => (process.env.DATABASE_URL_TEST ? null : 'DATABASE_URL_TEST yok') },
  { ad: 'Üretim derlemesi', komut: 'pnpm build' },
  { ad: 'Üretim paketi taraması', komut: 'node tools/yayin/paket-tara.mjs' },
  { ad: 'Sunucu günlüğü (davet, çerez, hedef yok)', komut: 'node tools/yayin/log-tara.mjs' },
  { ad: 'Geri dönüş (bakım modu) ve zamanlanmış temizlik', komut: 'node tools/yayin/bakim-cron.mjs', on: () => (process.env.DATABASE_URL_TEST ? null : 'DATABASE_URL_TEST yok') },
  {
    ad: 'Tarayıcı: Chromium + WebKit, 4 ekran (üretim derlemesi)',
    komut: 'pnpm exec playwright test --reporter=list,json',
    env: { PLAYWRIGHT_JSON_OUTPUT_NAME: E2E_JSON },
    on: () => (process.env.DATABASE_URL_TEST ? null : 'DATABASE_URL_TEST yok: oyun ve API testleri atlanırdı'),
    son: e2eDenetle
  },
  { ad: 'Lab: kaynak yönetimi ve yerel oyun', komut: 'pnpm test:lab' },
  { ad: 'Bağımlılık açıkları', komut: 'pnpm audit --prod --json', cikisOnemsiz: true, son: (_k, cikti) => denetimDenetle(cikti) }
]

const MANUEL = [
  { ad: 'Gerçek telefon kontrolü (Faz 09 görsel + Faz 10 performans)', durum: () => (readFileSync(join(kok, 'docs/telefon-kontrol-listesi.md'), 'utf8').includes('BEKLİYOR') ? 'BEKLİYOR' : 'dosyaya bak') },
  { ad: 'İnsan görsel onayı (500 karakter)', durum: () => (JSON.parse(readFileSync(join(kok, 'tools/characters/katalog/onay.v1.json'), 'utf8')).insanOnayi ? 'VAR' : 'BEKLİYOR (yalnız asistan incelemesi)') },
  { ad: 'Vercel önizleme: gerçek TLS, __Host- çerez, WebKit/Safari, iki telefon (Faz 12)', durum: () => 'BEKLİYOR' }
]

const sonuclar = []
for (const [i, a] of ADIMLAR.entries()) {
  const engel = a.on?.()
  const bas = Date.now()
  if (engel) {
    sonuclar.push({ ad: a.ad, durum: 'ÇALIŞTIRILMADI', ozet: engel, sn: 0 })
    console.log(`✘ ${a.ad}: çalıştırılmadı (${engel})`)
    continue
  }
  console.log(`… ${a.ad}`)
  if (a.env?.PLAYWRIGHT_JSON_OUTPUT_NAME) rmSync(E2E_JSON, { force: true }) // eski rapor yeni sonuç sayılmasın
  const r = spawnSync(a.komut, { cwd: kok, shell: true, encoding: 'utf8', env: { ...process.env, ...a.env }, maxBuffer: 256 * 2 ** 20 })
  const cikti = (r.stdout ?? '') + (r.stderr ?? '')
  writeFileSync(join(KAYIT, `${String(i + 1).padStart(2, '0')}.log`), cikti)
  let tamam = r.status === 0 || a.cikisOnemsiz
  let ozet = cikti.trim().split('\n').filter(Boolean).slice(-2).join(' ⏎ ').slice(0, 300)
  if (a.son) {
    try {
      const s = a.son(r.status, r.stdout ?? '')
      tamam = tamam && s.tamam
      ozet = s.ozet
    }
    catch (e) {
      tamam = false
      ozet = `son denetim çalışamadı: ${e.message}`
    }
  }
  const sn = Math.round((Date.now() - bas) / 1000)
  sonuclar.push({ ad: a.ad, durum: tamam ? 'GEÇTİ' : 'KALDI', ozet, sn, gunluk: `test-results/verify-release/${String(i + 1).padStart(2, '0')}.log` })
  console.log(`${tamam ? '✓' : '✘'} ${a.ad} (${sn} sn): ${ozet}`)
}

const manuel = MANUEL.map(m => ({ ad: m.ad, durum: m.durum() }))
const gecen = sonuclar.filter(s => s.durum === 'GEÇTİ').length
const genel = gecen === sonuclar.length ? 'GEÇTİ' : 'KALDI'
writeFileSync(join(KANIT, 'verify-release.json'), JSON.stringify({ tarih: new Date().toISOString(), otomatik: genel, adimlar: sonuclar, manuel }, null, 1) + '\n')
console.log(`\nOtomatik: ${genel} (${gecen}/${sonuclar.length})`)
for (const m of manuel) console.log(`Manuel: ${m.ad}: ${m.durum}`)
console.log('Manuel kanıtlar otomatik sonuca dahil değildir; yayın için ayrıca gerekir.')
process.exit(genel === 'GEÇTİ' ? 0 : 1)
