// Node 24. Proje talimatlarını karakter olarak sayar. Tokenizer veya API kullanmaz.
import { readFileSync, readdirSync, realpathSync, existsSync } from 'node:fs'
import { matchesGlob } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'

const base = realpathSync(fileURLToPath(new URL('../../', import.meta.url)))
if (realpathSync(process.cwd()) !== base) {
  console.error('Yanlış çalışma dizini. Claude Code ve Terminal aynı proje kökünde açılmalı. Betiğin kökü: ' + base)
  process.exit(2)
}
const required = ['CLAUDE.md', '.gitignore', '.claude/settings.json', 'docs/ilerleme/DURUM.md',
  'oyun-plani/URUN.md', 'oyun-plani/UYGULAMA.md', 'oyun-plani/fazlar', 'tools/claude/kisa.mjs',
  ...['kim-sakli', 'ks-kontrol', 'ks-incele'].map(n => '.claude/skills/' + n + '/SKILL.md')]
const missing = required.filter(f => !existsSync(f))
if (missing.length) {
  console.error('Eksik dosya veya dizin: ' + missing.join(', ') + '. Gizli .claude dizinini de çıkardığından emin ol.')
  process.exit(2)
}
const read = path => readFileSync(path, 'utf8')
const count = path => Array.from(read(path)).length
const md = path => readdirSync(path, { recursive: true }).filter(x => x.endsWith('.md')).sort()
const cfg = JSON.parse(read('.claude/settings.json'))
assert(cfg.respectGitignore && cfg.env?.CLAUDE_CODE_GLOB_NO_IGNORE === 'false', 'Arama ayarlarını kontrol et.')
const root = count('CLAUDE.md')
const status = count('docs/ilerleme/DURUM.md')
const skill = count('.claude/skills/kim-sakli/SKILL.md')
assert(root <= 850 && status <= 600, 'CLAUDE.md ≤850, DURUM.md ≤600 karakter olmalı.')
assert(!/^@|[\s]@(?:\.?\/|[\w.-]+\/)/m.test(read('CLAUDE.md')), 'Otomatik belge içe aktarımını denetle.')
assert(!md('.claude').includes('CLAUDE.md'), 'İkinci başlangıç dosyası bulundu.')
const skills = md('.claude/skills').filter(x => x.endsWith('/SKILL.md'))
for (const file of skills) {
  const text = read('.claude/skills/' + file)
  assert(/^---\r?\n[\s\S]*?\r?\n---/.test(text), file)
  assert.equal(/^name: (.+)$/m.exec(text)?.[1], file.split('/')[0], 'Komut adı ile dizin uyuşmuyor.')
  assert(/^disable-model-invocation: true$/m.test(text.split('---')[1]), 'Otomatik beceri: ' + file)
}
const rules = md('.claude/rules').map(file => {
  const text = read('.claude/rules/' + file)
  // Bu projedeki çift tırnaklı, satır başına bir glob biçimini denetle.
  const header = /^---\r?\npaths:\r?\n([\s\S]+?)\r?\n---/.exec(text)
  assert(header, 'Koşulsuz kural veya geçersiz başlık: ' + file)
  const paths = header[1].split(/\r?\n/).map(line => {
    const item = /^  - "([^"]+)"$/.exec(line)
    assert(item && item[1] !== '**/*', 'Kural yolunu denetle: ' + line)
    return item[1]
  })
  return { name: file.slice(0, -3), paths, size: Array.from(text).length }
})
const actual = new Set(rules.map(r => r.name))
for (const name of ['api', 'arayuz', 'dagitim', 'modeller', 'oyun', 'sahne', 'test', 'veritabani', 'yayin']) {
  assert(actual.has(name), 'Eksik kural: ' + name)
}
const selected = path => rules.filter(r => r.paths.some(g => matchesGlob(path, g)))
assert.equal(selected('docs/ilerleme/DURUM.md').length, 0)
const phases = md('oyun-plani/fazlar')
assert.deepEqual(phases, Array.from({ length: 14 }, (_, i) => String(i).padStart(2, '0') + '.md'))
const sizes = phases.map(file => {
  const path = 'oyun-plani/fazlar/' + file
  const active = selected(path)
  assert(active.length > 0 && active.length <= 2, 'Faz kapsamını denetle: ' + file)
  const size = root + status + skill + count(path) + active.reduce((n, r) => n + r.size, 0)
  assert(size <= 5900, 'Faz başlangıcı 5900 karakteri aştı: ' + file)
  if (process.argv.includes('--detay')) console.log(file.slice(0, 2), size, active.map(r => r.name).join(', '))
  return size
})
const mean = Math.round(sizes.reduce((a, b) => a + b) / sizes.length)
console.log('Proje kökü · ' + base + ' · yerel dosyalar doğrulandı')
console.log('Kök ' + root + ' · durum ' + status + ' · ' + rules.length + ' koşullu kural · ' + skills.length + ' elle çağrılan komut')
console.log('14 faz başlangıcı, karakter · ortalama ' + mean + ' · en az ' + Math.min(...sizes) + ' · en çok ' + Math.max(...sizes))
console.log('Yalnız proje metni. Çalışma dosyaları, sohbet, araçlar ve ek talimatlar hariç.')
