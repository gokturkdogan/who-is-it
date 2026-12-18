import { betikOzetleri, cspMetni } from '../guvenlik/csp'

// HTML belgelerinde CSP, belgedeki satır içi betiklerin özetleriyle kurulur (build kimliği her derlemede değişir).
export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev) return // Vite HMR satır içi betik ve websocket kullanır
  nitroApp.hooks.hook('render:document', (belge, { event }) => {
    setResponseHeader(event, 'content-security-policy', cspMetni(betikOzetleri(belge.html)))
    // Belge paylaşılan önbellekte saklanmaz; her açılışta yeniden doğrulanır (oda sayfası oturuma bağlı).
    setResponseHeader(event, 'cache-control', 'private, no-cache')
  })
})
