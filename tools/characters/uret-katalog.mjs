// 500 karakterlik kataloğu gruplar halinde üretir: pnpm characters:build -- --from 1 --to 20 [--id k0042] [--zorla] [--grup 20]
// Girdi özeti ve dosya özeti tutan karakterler atlanır; kesintiden sonra kaldığı yerden devam eder.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blenderYolu, kok, mpfbKullaniciVerisi } from './ortak.mjs'
import { CIKTI, STANDART, atomikYaz, beklenenParcalar, durumOku, durumYaz, girdiOzeti, glbHazirla, sha, tarifler } from './katalog-hatti.mjs'

const arg = process.argv.slice(2)
const deger = (ad, v) => {
  const i = arg.indexOf(ad)
  return i >= 0 ? arg[i + 1] : v
}
const bas = Number(deger('--from', 1))
const son = Number(deger('--to', 500))
const grup = Number(deger('--grup', 20))
const zorla = arg.includes('--zorla')
const secili = new Set(arg.flatMap((a, i) => (a === '--id' ? [arg[i + 1]] : [])))

if (!existsSync(join(mpfbKullaniciVerisi(), 'hair/bob01/bob01.mhclo'))) {
  console.error('MPFB varlıkları eksik. Önce: pnpm models:setup')
  process.exit(2)
}

const hepsi = tarifler()
const durum = durumOku()
const dosyaGecerli = (k) => {
  const d = durum.karakterler[k.id]
  return d?.ok && ['tabla', 'yakin'].every((l) => {
    const yol = join(CIKTI, `${k.id}-${l}.glb`)
    return existsSync(yol) && sha(readFileSync(yol)) === d.dosyalar?.[l]?.sha256
  })
}
const hedef = hepsi.filter((k) => {
  const no = Number(k.id.slice(1))
  if (secili.size ? !secili.has(k.id) : (no < bas || no > son)) return false
  return zorla || durum.karakterler[k.id]?.girdi !== girdiOzeti(k.blender) || !dosyaGecerli(k)
})
const atlanan = (secili.size || son - bas + 1) - hedef.length
console.log(`Hedef ${hedef.length} karakter · atlanan (güncel) ${atlanan}`)

let basarili = 0
const hatali = []
const blender = blenderYolu()
const basla = Date.now()
for (let i = 0; i < hedef.length; i += grup) {
  const parca = hedef.slice(i, i + grup)
  const ara = join(CIKTI, '.ara', `grup-${Date.now()}`)
  mkdirSync(ara, { recursive: true })
  const tarifYolu = join(ara, 'tarifler.json')
  writeFileSync(tarifYolu, JSON.stringify({ standart: STANDART, karakterler: parca.map(k => k.blender) }))
  const s = spawnSync(blender, ['-b', '--python-exit-code', '1', '--python', join(kok, 'tools/characters/blender/katalog_bust.py'), '--', tarifYolu, ara], {
    cwd: kok, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024
  })
  const raporYolu = join(ara, 'rapor.jsonl')
  const satirlar = existsSync(raporYolu) ? readFileSync(raporYolu, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
  if (s.status !== 0 && !satirlar.length) console.error('Blender grubu başarısız:', (s.stderr || s.stdout).split('\n').filter(l => /Error|Traceback/.test(l)).slice(-5).join(' | '))

  for (const k of parca) {
    const r = satirlar.find(x => x.id === k.id)
    if (!r?.ok) {
      hatali.push({ id: k.id, hata: r?.hata ?? 'Blender çıktı üretmedi' })
      durum.karakterler[k.id] = { ...(durum.karakterler[k.id] ?? {}), sonHata: r?.hata ?? 'çıktı yok' }
      durumYaz(durum)
      continue
    }
    const beklenen = beklenenParcalar(k.blender)
    const dosyalar = {}
    let ok = true
    for (const lod of ['tabla', 'yakin']) {
      const sonuc = await glbHazirla(join(ara, `${k.id}-${lod}.glb`), join(CIKTI, `${k.id}-${lod}.glb`), beklenen)
      if (!sonuc.ok) {
        ok = false
        hatali.push({ id: k.id, hata: `${lod}: ${sonuc.hatalar.join(', ')}` })
        break
      }
      dosyalar[lod] = { sha256: sonuc.sha256, bayt: sonuc.bayt, ucgen: sonuc.ucgen, dokular: sonuc.dokular, malzemeler: sonuc.malzemeler }
    }
    if (!ok) {
      durum.karakterler[k.id] = { ...(durum.karakterler[k.id] ?? {}), sonHata: hatali.at(-1).hata }
      durumYaz(durum)
      continue
    }
    // Yüz tanımı yalnız yerel: CIKTI/.yuz/<id>.f32 (Git ve yayın dışı).
    const yuzKaynak = join(ara, r.yuz_tanimi)
    const yuzVeri = readFileSync(yuzKaynak)
    atomikYaz(join(CIKTI, '.yuz', `${k.id}.f32`), yuzVeri)
    durum.karakterler[k.id] = { ok: true, girdi: girdiOzeti(k.blender), dosyalar, blender: r.lod, yuzOzeti: sha(yuzVeri), zaman: new Date().toISOString() }
    durumYaz(durum)
    basarili++
  }
  rmSync(ara, { recursive: true, force: true })
  const gecen = (Date.now() - basla) / 1000
  console.log(`İlerleme ${Math.min(i + grup, hedef.length)}/${hedef.length} · ${basarili} başarılı · ${hatali.length} hatalı · ${gecen.toFixed(0)} sn`)
}
atomikYaz(join(CIKTI, 'son-calisma.json'), JSON.stringify({ zaman: new Date().toISOString(), basarili, hatali }, null, 1))
if (hatali.length) {
  console.log('Hatalı: ' + hatali.map(h => `${h.id} (${h.hata.slice(0, 80)})`).join('; '))
  console.log('Yeniden: pnpm characters:build -- ' + hatali.map(h => `--id ${h.id}`).join(' '))
  process.exit(1)
}
