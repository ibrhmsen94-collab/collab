# Ortak lisans modülü

`license.js` — sunucusuz Gumroad / Lemon Squeezy lisans doğrulaması (tarayıcıdan doğrudan API, ikisi de CORS `*`).
- `provider: 'none'` → tüm özellikler açık (ücretsiz yayın).
- Anahtar etkinleştirme, 7 günde bir yeniden doğrulama, ağ yoksa 45 gün tolerans, geçersizse Pro kapanır.
- Lemon Squeezy'de product/store ID eşleşmesi kontrol edilir (başka mağazanın anahtarı geçmez).
- `openUnlockDialog`: satın al linki (yalnız https) + anahtar girişi.
- Kopyalar: varlik-kasasi, gun-sayaci, lp-defteri, emlak-brosur-eklentisi. `tests/kopya.test.mjs` hepsinin aynı olduğunu doğrular.
- Test: `npm test` 10/10.
