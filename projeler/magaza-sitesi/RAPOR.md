# Mağaza Sitesi (Quietware)

Tüm ürünler için tek statik site + üç PWA, tek ayar dosyasından derlenir.
- `store.config.json` → `npm run build` → `dist/` + `cikti/site.zip` (Cloudflare Pages/Netlify'a sürükle-bırak) + `cikti/listing-brochure.zip` (Chrome Web Store) + `cikti/chrome-store/` görselleri.
- Site: EN/DE dil seçimi (kalıcı), açık/koyu tema, CSP (`script-src 'self'`), çerez/analitik yok, `privacy.html` (DSGVO), `imprint.html` (§ 5 DDG yer tutucuları — doldurulmalı).
- Derleme her uygulamanın `config.js`'sine lisans ayarını enjekte eder; geçersiz sağlayıcı, eksik productId veya https olmayan link derlemeyi durdurur. Boş linkli düğmeler otomatik gizlenir.
- `_headers`: nosniff, no-referrer, DENY frame, sw.js no-cache.
- Test: `npm test` → lib birim testleri + test ayarıyla geçici derleme, tarayıcıda site/dil/linkler/yasal sayfalar ve 3 uygulamanın açılıp service worker kaydetmesi. 5/5 geçti. Yayın derlemesi `npm run release`: Impressum/e-posta yer tutucusu varsa durur.
- Yayın adımları: `YAYIN.md`.
