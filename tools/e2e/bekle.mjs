// Verilen adres 200 dönene kadar bekler (en çok 5 dk): node tools/e2e/bekle.mjs <url>
const url = process.argv[2]
for (let i = 0; i < 600; i++) {
  try { if ((await fetch(url)).ok) process.exit(0) } catch { /* henüz yok */ }
  await new Promise(r => setTimeout(r, 500))
}
console.error('Bekleme süresi doldu: ' + url)
process.exit(1)
