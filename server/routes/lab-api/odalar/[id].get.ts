import { HakemHatasi } from '../../../game/hakem'
import { labGorunum } from '../../../lab/depo'

export default defineEventHandler((event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    return labGorunum(getRouterParam(event, 'id') ?? '', getHeader(event, 'x-lab-oturum') ?? '')
  }
  catch (e) {
    if (e instanceof HakemHatasi) throw createError({ statusCode: 404, statusMessage: e.kod })
    throw e
  }
})
