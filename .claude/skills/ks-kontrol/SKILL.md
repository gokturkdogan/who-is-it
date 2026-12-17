---
name: ks-kontrol
description: Tek bir yerel kontrolü kısa çıktıyla çalıştır.
argument-hint: "[ayar | check | build | test:deal | test:e2e]"
disable-model-invocation: true
---

Seçim «$ARGUMENTS». Yalnız aşağıdaki sabit seçeneklerden tam birini kabul et. Kullanıcı metnini kabukta çalıştırma.
- Boş veya ayar → node tools/claude/butce.mjs
- check → node tools/claude/kisa.mjs check
- build → node tools/claude/kisa.mjs build
- test:deal → node tools/claude/kisa.mjs test:deal
- test:e2e → node tools/claude/kisa.mjs test:e2e

Diğer girişte kullanım göster. Komutu yalnız bir kez çalıştır. Değişiklik yapma. Sonucu ve varsa ilk anlamlı hatayı kısaca bildir. Eksik komutu geçti sayma.
