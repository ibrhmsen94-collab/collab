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
`npm test` → birim 12/12 (pencere sınırı, yıl sınırı, çakışma, azami kalış, aşım, sonraki boş gün, check-in), uçtan uca 15/15 (mobil dahil) geçti.

## Denetim (denetci) sonrası düzeltmeler
- "Bugün buradayım" başka ülkede devam eden seyahati kapatmıyordu; 183 gün sayımı şişiyordu. Artık eski seyahat çıkış gününde kapanıyor. Aynı ülkedeki devam eden seyahat de açık kalıyor.
- 2023-02-29 gibi geçersiz tarihler ve bitişi başlangıçtan önce olan kayıtlar içe aktarmada reddediliyor.
- Hesaplar yalnızca gereken tarih aralığını tarıyor; çok eski başlangıçlı kayıt arayüzü dondurmuyor.
- Service worker artık güncellemeleri arka planda alıyor.
- 90/180 pencere ve sınır günü hesapları denetimde doğru bulundu.

## Ücretli sürüm için genişletme alanı
Konumdan otomatik ülke algılama, takvim/uçuş e-postası içe aktarma, vergi danışmanına PDF rapor.

## Pro sürüm (lisans)
Ayar `config.js` (veya `magaza-sitesi/store.config.json` üzerinden). Varsayılan `provider: 'none'` = her şey ücretsiz. Ayrıntı: `../ortak/RAPOR.md`, yayın: `../magaza-sitesi/YAYIN.md`.
- Ücretsiz: Schengen sayacı ve seyahatler · Pro: planlayıcı, ülke başına 183 gün çubukları/uyarılar, içe aktarma (dışa aktarma ücretsiz — veri taşınabilirliği). Test: `tests/e2e-pro.mjs`.
