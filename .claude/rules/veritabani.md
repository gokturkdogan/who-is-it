---
paths:
  - "oyun-plani/fazlar/05.md"
  - "server/db/**/*"
  - "drizzle/**/*"
  - "drizzle.config.ts"
---

Neon PostgreSQL + Drizzle + pg. Çalışırken pooled, migration için direct URL. Oda kilidi, üyelik, işlem kimliği, sürüm kontrolü ve değişiklik aynı transaction ve istemcide. Tekrar aynı sonucu vermeli. İzole gerçek PostgreSQL ile yarış testi yap.
