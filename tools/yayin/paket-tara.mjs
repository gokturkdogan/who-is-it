// Üretim paketi taraması (pnpm build sonrası): node tools/yayin/paket-tara.mjs
// Debug/lab rotaları, beklenmeyen API rotaları, yerel test verisi, özel ortam değerleri, kaynak haritası
// ve üretim hattının özel dosyaları .output içinde bulunmamalı. Sır değerleri ekrana yazılmaz.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const kok = new URL('../../', import.meta.url).pathname
const CIKTI = join(kok, '.output')
const hatalar = []
if (!existsSync(CIKTI)) { console.error('Önce pnpm build'); process.exit(1) }

const dosyalar = []
const gez = (d) => { for (const f of readdirSync(d)) { const y = join(d, f); if (statSync(y).isDirectory()) gez(y); else dosyalar.push(y) } }
gez(CIKTI)
const goreli = f => relative(CIKTI, f)
const metinMi = f => /\.(m?js|json|html|css|txt|map)$/.test(f) && !f.includes('/node_modules/')

// 1. Sunucu rotaları: yalnız izinli API uçları.
const IZINLI = new Set(['api/health.get', 'api/session.get', 'api/session.post', 'api/rooms.post', 'api/rooms/_id/state.get',
  'api/rooms/_id/actions.post', 'api/rooms/_id/invite.post', 'api/invites/accept.post', 'api/cron/temizle.get', 'renderer'])
const rotalar = dosyalar.map(goreli).filter(f => f.startsWith('server/chunks/routes/') && f.endsWith('.mjs')).map(f => f.replace('server/chunks/routes/', '').replace('.mjs', ''))
for (const r of rotalar) if (!IZINLI.has(r)) hatalar.push(`beklenmeyen sunucu rotası: ${r}`)
for (const r of IZINLI) if (!rotalar.includes(r)) hatalar.push(`eksik sunucu rotası: ${r}`)

// 2. Herkese açık dosyalar: kaynak haritası, özel üretim dosyaları, ham kaynak yok.
for (const f of dosyalar.map(goreli).filter(f => f.startsWith('public/'))) {
  if (/\.map$/.test(f)) hatalar.push(`herkese açık kaynak haritası: ${f}`)
  if (/(durum|uretim\.v1|dogrulama-raporu|son-calisma|inceleme-notlari|onay\.v1)\.json$|\/\.yuz\/|\.(blend|py|f32|env)$/.test(f)) hatalar.push(`özel dosya yayında: ${f}`)
  if (f.startsWith('public/modeller/') && !/^public\/modeller\/v1\/(k\d{4}-(tabla|yakin)\.glb|dokular\/[a-f0-9]{24}\.webp)$/.test(f)) hatalar.push(`beklenmeyen model dosyası: ${f}`)
}
const glb = dosyalar.filter(f => /public\/modeller\/v1\/k\d{4}-(tabla|yakin)\.glb$/.test(f)).length
if (glb === 0) hatalar.push('yayında hiç model yok (pnpm models:publish)')

// 3. İçerik: lab/debug, yerel test verisi, özel değerler.
const YASAK = [
  [/\/lab-api\//, 'lab API yolu'], [/lab-modeller/, 'lab model yolu'], [/labGorunum|labKomut/, 'lab hakemi'],
  [/kimsakli_(test|e2e)/, 'yerel test veritabanı adı'], [/DATABASE_URL_TEST/, 'test DB değişkeni'], [/127\.0\.0\.1:54329/, 'yerel Postgres adresi'],
  [/tohumluRastgele/, 'test RNG'], [/oyun-plani\/ornek/, 'örnek kod'], [/__oyunTabla/, 'dev ölçüm kancası'], [/__olc\b/, 'ölçüm betiği'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'özel anahtar']
]
// .env.local değerleri (yalnız uzun ve özel olanlar): değer yazılmaz, yalnız anahtar adı raporlanır.
const sirlar = []
if (existsSync(join(kok, '.env.local'))) {
  for (const satir of readFileSync(join(kok, '.env.local'), 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/.exec(satir)
    if (m && m[2].length >= 8) {
      sirlar.push([m[1], m[2]])
      try { const u = new URL(m[2]); if (u.password) sirlar.push([`${m[1]} parolası`, decodeURIComponent(u.password)]) } catch { /* URL değil */ }
    }
  }
}
let taranan = 0
for (const f of dosyalar.filter(metinMi)) {
  const icerik = readFileSync(f, 'utf8')
  taranan++
  const gorece = goreli(f)
  const herkese = gorece.startsWith('public/')
  for (const [desen, ad] of YASAK) {
    // Sunucu paketinde lab yolları yalnız "yok" kontrolü olarak geçebilir; herkese açık pakette hiç geçmemeli.
    if (desen.test(icerik) && (herkese || !/lab/.test(ad))) hatalar.push(`${ad}: ${gorece}`)
  }
  for (const [ad, deger] of sirlar) if (icerik.includes(deger)) hatalar.push(`özel ortam değeri (${ad}): ${gorece}`)
}

console.log(`Paket taraması: ${dosyalar.length} dosya, ${taranan} metin tarandı · rota ${rotalar.length} · model ${glb} · özel değer anahtarı ${sirlar.length} · hata ${hatalar.length}`)
for (const h of hatalar.slice(0, 30)) console.error('  ' + h)
process.exit(hatalar.length ? 1 : 0)
