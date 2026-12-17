import { saglikYaniti } from '#shared/saglik'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  return saglikYaniti()
})
