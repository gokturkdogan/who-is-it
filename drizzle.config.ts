import { defineConfig } from 'drizzle-kit'

// Migration üretimi bağlantı gerektirmez. Uygulama: pnpm db:migrate (DATABASE_URL_DIRECT).
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/sema.ts',
  out: './server/db/migrations',
  strict: true
})
