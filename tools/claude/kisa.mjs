// Node 24. Sadece sabit proje komutları. Uzun çıktıları diske yazmaz.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
if (realpathSync(process.cwd()) !== realpathSync(root)) {
  console.error('Yanlış çalışma dizini. Komutu betiğin ait olduğu proje kökünde çalıştır.')
  process.exit(2)
}
const pkg = new URL('../../package.json', import.meta.url)
const scripts = ['check', 'lint', 'typecheck', 'build', 'test', 'test:e2e', 'test:deal', 'verify:release']
const [name, ...extra] = process.argv.slice(2)
if (extra.length || !scripts.includes(name)) {
  console.error('Kullanım: node tools/claude/kisa.mjs ' + scripts.join('|'))
  process.exit(2)
}
if (!existsSync(pkg) || !JSON.parse(readFileSync(pkg, 'utf8')).scripts?.[name]) {
  console.error('ÇALIŞTIRILMADI · package.json içinde ' + name + ' henüz yok.')
  process.exit(2)
}

const child = spawn('pnpm', ['run', name], {
  cwd: root, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, NO_COLOR: '1' }
})
let tail = '', first = '', lines = 0
function collect(raw) {
  const line = stripVTControlCharacters(raw).trim()
  if (!line) return
  lines++
  const diagnostic = /(?:\b(?:fail(?:ed|ure)?|hata|exception|assertion)\b|\w*error\b|ERR_[A-Z_]+)/i
  if (!first && !line.startsWith('> ') && diagnostic.test(line) && !/\b0 (?:errors?|failed)\b/i.test(line)) {
    first = line.slice(0, 360)
  }
  tail = (tail + line.slice(0, 500) + '\n').slice(-2600)
}
for (const stream of [child.stdout, child.stderr]) {
  let partial = ''
  stream.setEncoding('utf8')
  stream.on('data', chunk => {
    const parts = (partial + chunk).split(/[\r\n]+/)
    partial = parts.pop().slice(0, 600)
    for (const part of parts) collect(part)
  })
  stream.on('end', () => collect(partial))
}
child.on('error', e => {
  console.error('Başlatılamadı: pnpm · ' + e.code)
  process.exitCode = 2
})
child.on('close', (code, signal) => {
  if (process.exitCode) return
  process.exitCode = code ?? 1
  const failed = process.exitCode !== 0
  console.log([name, failed ? 'HATA' : 'GEÇTİ', signal ?? code, lines + ' satır'].join(' · '))
  const summary = tail.trim().split('\n').slice(failed ? -16 : -3).join('\n')
  const shown = summary.slice(failed ? -2400 : -360)
  if (failed && first && !shown.includes(first)) console.log(first)
  if (shown) console.log(shown)
})
