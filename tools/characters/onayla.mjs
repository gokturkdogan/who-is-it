// Görsel inceleme notlarından onay kaydını yazar: node tools/characters/onayla.mjs
// Onaylı = doğrulamadan geçmiş (characters:verify) ve inceleme notlarında bekleyen olarak işaretlenmemiş kimlikler.
// Onay kaynağı açıkça yazılır; insan/telefon onayı ayrı bir alandır ve burada verilmez.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { KATALOG } from '../../server/katalog/index.ts'
import { kok } from './ortak.mjs'
import { CIKTI } from './katalog-hatti.mjs'

const notlar = JSON.parse(readFileSync(join(kok, 'tools/characters/katalog/inceleme-notlari.v1.json'), 'utf8'))
const rapor = JSON.parse(readFileSync(join(CIKTI, 'dogrulama-raporu.json'), 'utf8'))
const hataliKimlik = new Set(rapor.hatalar.map(h => h.split(':')[0].split('/')).flat())
const bekleyen = new Set(notlar.bekleyen.map(b => b.id))
const incelenenSayfa = Object.entries(notlar.sayfalar).filter(([, d]) => d === 'incelendi').map(([s]) => Number(s))
const incelenen = new Set(KATALOG.karakterler.filter((_, i) => incelenenSayfa.includes(Math.floor(i / 20) + 1)).map(k => k.id))

const onayli = KATALOG.karakterler.map(k => k.id).filter(id => incelenen.has(id) && !bekleyen.has(id) && !hataliKimlik.has(id))
const kayit = {
  surum: 'v1',
  kaynak: 'asistan-gorsel-inceleme (25 sayfa, gerçek three.js malzemeleri, masaüstü)',
  insanOnayi: false,
  telefonKontrolu: 'bekliyor (docs/telefon-kontrol-listesi.md)',
  tarih: new Date().toISOString().slice(0, 10),
  onayli,
  bekleyen: notlar.bekleyen
}
writeFileSync(join(kok, 'tools/characters/katalog/onay.v1.json'), JSON.stringify(kayit, null, 1) + '\n')
console.log(`Onaylı ${onayli.length}/${KATALOG.karakterler.length} · bekleyen ${bekleyen.size} · incelenen sayfa ${incelenenSayfa.length}/25 · doğrulama hatası ${hataliKimlik.size}`)
