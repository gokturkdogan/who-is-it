// Davet belirteci yalnız bu sekmenin belleğinde tutulur: URL'ye, depolamaya veya Nuxt yüküne yazılmaz.
const bellek = new Map<string, string>()

export const davetKoy = (odaId: string, belirtec: string) => { bellek.set(odaId, belirtec) }
export const davetAl = (odaId: string) => bellek.get(odaId) ?? null
