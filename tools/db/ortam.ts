// Yerel .env.local varsa yükler. Değerler hiçbir çıktıya yazılmaz.
// KS_ORTAM_DOSYASI ile başka bir Git dışı dosya seçilebilir (ör. .env.baska.local); yalnız .env*.local adları kabul edilir.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const kok = fileURLToPath(new URL('../../', import.meta.url))

export function ortamYukle() {
  const ad = process.env.KS_ORTAM_DOSYASI ?? '.env.local'
  if (!/^\.env(\.[a-z0-9-]+)?\.local$/.test(ad)) throw new Error('KS_ORTAM_DOSYASI yalnız .env*.local olabilir.')
  const yol = kok + ad
  if (process.env.KS_ORTAM_DOSYASI && !existsSync(yol)) throw new Error(`${ad} bulunamadı.`)
  if (existsSync(yol)) process.loadEnvFile(yol)
}

export function gerekli(ad: string): string {
  const deger = process.env[ad]
  if (!deger) throw new Error(`${ad} tanımlı değil. .env.example dosyasına bak.`)
  return deger
}
