// Karakter araçları için ortak yollar. Yalnız geliştirici bilgisayarında çalışır.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const kok = fileURLToPath(new URL('../../', import.meta.url))
export const blenderSurumu = '5.3'
export const mpfbSurumu = '2.0.18'

export function blenderYolu() {
  const adaylar = [process.env.BLENDER, '/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/usr/local/bin/blender']
  const yol = adaylar.find(a => a && existsSync(a))
  if (!yol) throw new Error('Blender bulunamadı. BLENDER ortam değişkeniyle yolu ver.')
  return yol
}

export function mpfbKullaniciVerisi() {
  const tabanlar = {
    darwin: join(homedir(), 'Library/Application Support/Blender'),
    linux: join(homedir(), '.config/blender'),
    win32: join(process.env.APPDATA ?? '', 'Blender Foundation/Blender')
  }
  const taban = tabanlar[process.platform]
  if (!taban) throw new Error('Desteklenmeyen platform: ' + process.platform)
  return join(taban, blenderSurumu, 'extensions/.user/blender_org/mpfb/data')
}

export const varlikPaketi = {
  ad: 'makehuman_system_assets',
  lisans: 'CC0-1.0',
  dosya: join(kok, 'assets-source/mpfb/makehuman_system_assets_cc0.zip'),
  adresler: [
    'https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip',
    'https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
  ]
}
