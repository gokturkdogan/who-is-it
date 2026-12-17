---
name: kim-sakli
description: Tek faz uygula veya durumu özetle.
argument-hint: "[00–13 | durum]"
disable-model-invocation: true
---

Girdi «$ARGUMENTS». Yalnız durum veya tam iki haneli 00–13 kabul et. Diğerinde kullanım göster ve dur. Kabukta kullanma. Çalıştığın kökte CLAUDE.md ve oyun-plani yoksa başka dizine geçme, doğru proje kökünü iste.
docs/ilerleme/DURUM.md dosyasını oku. durum ise kayda göre özetle ve dur.
NN girilen iki rakamdır. Sayıysa Read ile oyun-plani/fazlar/NN.md aç. Yalnız o fazı uygula. Eksik ayrıntı için yalnız ilgili kaynak bölümüne bak. Engel varsa bağımsız işi tamamla. 12 önizleme, 13 açık yayın talebi gerektirir.
Mevcut check, ilgili test ve uygunsa build çalıştır. docs/ilerleme/NN.md içine sonuç, kanıt yolları ve eksikleri yaz. DURUM.md içeriğini son durum, açık iş, kritik karar ve sonraki komutla yenile (≤600 karakter). En çok 5 satırda özetle. Sonraki fazı başlatma.
