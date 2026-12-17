// Yerel .env.local varsa yükler. Değerler hiçbir çıktıya yazılmaz.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const kok = fileURLToPath(new URL('../../', import.meta.url))

export function ortamYukle() {
  const yol = kok + '.env.local'
  if (existsSync(yol)) process.loadEnvFile(yol)
}

export function gerekli(ad: string): string {
  const deger = process.env[ad]
  if (!deger) throw new Error(`${ad} tanımlı değil. .env.example dosyasına bak.`)
  return deger
}
