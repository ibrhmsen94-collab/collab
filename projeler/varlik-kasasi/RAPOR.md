# Varlık Kasası (Vault) — RAPOR

Analizdeki #1 Saat Kasası, #2 Sanat Defteri, #3 Şarap Olgunluk, #6 Klasik Araç, #7 Mücevher fırsatlarını **tek çekirdekte** birleştiren, şifreli ve çevrimdışı çalışan PWA.

## Özellikler
- **Kategoriler:** saat, şarap, sanat, araç, mücevher, diğer. Şaraba özel rekolte, şişe adedi, içim penceresi.
- **Genel bakış:** toplam değer, maliyet, kazanç %, kategori kartları.
- **Yaklaşanlar (60 gün):** bakım, sigorta yenileme, "şimdi iç / zirve geçti" şarap uyarıları.
- **Eksik sigorta:** değeri sigorta bedelinden yüksek parçalar, açık tutarıyla.
- **Sigorta raporu:** fotoğraflı, seri numaralı, toplamlı A4 liste → Yazdır / PDF.
- **Değer geçmişi:** değer her değiştiğinde kaydedilir, mini grafik.
- **Fotoğraf:** parça başı 6 adet, cihazda 1280 px'e küçültülür.
- **İçe/dışa aktarma:** CSV (CellarTracker uyumlu: NV=1001, 9999 boş sayılır), şifreli yedek dosyası, yedekten geri yükleme.
- **Güvenlik:** AES-GCM 256 + PBKDF2-SHA256 (310.000 tur). Diskte yalnızca şifreli blob var. Hesap ve sunucu yok. 5 dakika işlem olmazsa otomatik kilit. Katı CSP.
- **Diller:** EN / TR / DE. **Para birimi:** EUR / USD / CHF / GBP / TRY. Açık/koyu tema, mobil uyumlu, kurulabilir PWA.

## Dosyalar
- `app/core.js`: hesaplar, CSV, şifreleme (saf, test edilebilir)
- `app/app.js`: arayüz
- `app/i18n.js`: diller
- `app/sw.js`, `app/manifest.webmanifest`: çevrimdışı çalışma ve kurulum
- `tests/core.test.mjs`: 9 birim testi
- `tests/e2e.mjs`: 21 adımlı Playwright akışı
- `ekran-goruntuleri/`: masaüstü ve mobil görüntüler

## Test
`npm test` → birim 9/9, uçtan uca 21/21 geçti. Kapsam: kasa oluşturma, örnek veri, ekleme, fotoğraf, arama, filtre, şifreli depolama kontrolü, rapor, PDF, CSV, yedek, yanlış parola, kalıcılık, 3 dil, geri yükleme, 390 px mobil.

## Çalıştırma
`npm run serve` → http://localhost:8090. Herhangi bir statik barındırmada (GitHub Pages, Netlify, Cloudflare Pages) olduğu gibi çalışır.

## Sınırlar
- iOS ana ekran widget'ı PWA ile yapılamaz; yerel SwiftUI/WidgetKit sürümü Xcode gerektirir.
- Piyasa değeri otomatik çekilmez. Chrono24 ve Wine-Searcher API'leri ücretli/kapalı; değer kullanıcı girişiyle tutulur.
- Parola unutulursa veri kurtarılamaz (bilinçli tasarım).
