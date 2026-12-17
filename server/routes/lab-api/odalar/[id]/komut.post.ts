import { HakemHatasi } from '../../../../game/hakem'
import { labKomut } from '../../../../lab/depo'

export default defineEventHandler(async (event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'no-store')
  const govde = await readBody(event)
  try {
    return labKomut(getRouterParam(event, 'id') ?? '', getHeader(event, 'x-lab-oturum') ?? '', govde)
  }
  catch (e) {
    if (e instanceof HakemHatasi) throw createError({ statusCode: 409, statusMessage: e.kod, data: { kod: e.kod } })
    throw e
  }
})
