# Gün Sayacı (Days) — RAPOR

Analizdeki #9 Çok Ülkeli Gün Sayacı: Schengen 90/180 kuralı ve 183 gün vergi ikametgahı takibi için PWA.

## Özellikler
- **Schengen 90/180:** son 180 günde kullanılan ve kalan gün halkası. Aynı gün birden çok Schengen ülkesinde bulunmak tek gün sayılır.
- **Aşım durumu:** sınır aşıldıysa tekrar girilebilecek ilk gün gösterilir.
- **Kalış planlayıcı:** "X tarihinde girersem en geç ne zamana kadar kalabilirim?" (geçmiş kullanım ve pencereden düşen günler hesaba katılır).
- **Ülke başına yıllık gün:** çubuk grafikte 183 çizgisi; ayarlanabilir uyarı eşiği (varsayılan 150).
- **"Bugün buradayım":** tek dokunuşla dünkü/bugünkü seyahati uzatır veya yeni seyahat açar.
- **Seyahatler:** ekleme, düzenleme, silme; bitişi boş seyahat "devam ediyor" sayılır.
- **Veri:** JSON dışa/içe aktarma (geçersiz kayıtlar elenir); yalnızca cihazda (localStorage).
- **Diller:** EN / TR / DE. Ülke adları tarayıcının yerel diliyle gösterilir.
- **Kurallar:** giriş ve çıkış günleri tam gün sayılır. Hukuki/vergi uyarısı uygulama içinde yer alır.

## Test
`npm test` → birim 10/10 (pencere sınırı, yıl sınırı, çakışma, azami kalış, aşım, sonraki boş gün, check-in), uçtan uca 15/15 (mobil dahil) geçti.

## Ücretli sürüm için genişletme alanı
Konumdan otomatik ülke algılama, takvim/uçuş e-postası içe aktarma, vergi danışmanına PDF rapor.
