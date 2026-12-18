import { createHash } from 'node:crypto'

/**
 * Asgari içerik güvenliği politikası. Satır içi betiklere yalnız özetleriyle izin verilir ('unsafe-inline' yok).
 * WebGL için ek izin gerekmez; meshopt çözücü WebAssembly derlediği için 'wasm-unsafe-eval' gerekir.
 * Satır içi stil: SSR'da üretilen konum stilleri (yuva kutuları) için 'unsafe-inline' yalnız style-src'de.
 */
export function cspMetni(betikOzetleri: string[] = []): string {
  return [
    `default-src 'self'`,
    `script-src 'self' 'wasm-unsafe-eval'${betikOzetleri.map(o => ` '${o}'`).join('')}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `worker-src 'self' blob:`,
    `media-src 'none'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'self'`
  ].join('; ')
}

const SATIR_ICI = /<script\b([^>]*)>([\s\S]*?)<\/script>/g

/** Çalıştırılabilir satır içi betiklerin (importmap dahil, JSON veri hariç) sha256 özetleri. */
export function betikOzetleri(html: string): string[] {
  const ozetler = new Set<string>()
  for (const [, nitelik, govde] of html.matchAll(SATIR_ICI)) {
    if (/\ssrc\s*=/.test(nitelik!) || /type\s*=\s*"application\/json"/.test(nitelik!) || !govde) continue
    ozetler.add('sha256-' + createHash('sha256').update(govde).digest('base64'))
  }
  return [...ozetler]
}
