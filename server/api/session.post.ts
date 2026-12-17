import { istemciIp, sinirla } from '../guvenlik/istek'
import { oturumBagla } from '../guvenlik/oturum'

// Tarayıcıya anonim oturum bağlar (varsa korur). Sır yalnız HttpOnly çerezde.
export default defineEventHandler(async (event) => {
  await sinirla(event, `oturum:ip:${istemciIp(event)}`, 60, 600)
  oturumBagla(event)
  return { tamam: true }
})
