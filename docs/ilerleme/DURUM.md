# Kim Saklı?
Son: Faz 05 GEÇTİ (yerel PostgreSQL 17). Drizzle+pg, migration, FOR UPDATE + işlem kimliği + sürüm tek transaction. test:db 12/12: tek koltuk kazananı, tek devir, güvenli tekrar, rollback. Neon denenmedi.
Açık iş: Neon doğrulama, API/oturum (Faz 06), zamanlanmış db:clean, telefon testi, onaylı modeller.
Karar: JSONB yalnız el verisi; koltuk room_players'ta; DB saati; süre 15 dk/2 sa/20 dk; davet tek kullanım.
Yerel DB: docker kimsakli-pg (tmpfs), .env.local.
Sıradaki komut `/kim-sakli 06`.
