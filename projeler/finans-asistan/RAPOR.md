# finans-asistan — RAPOR

Bu proje, tüm piyasaları (hisse, BIST, endeks, kripto, döviz, emtia, ETF) kapsayan bir finans uygulaması. Arayüz Apple tarzında, yapay zekâ asistanı sisteme entegre ve kağıt işlem (simülasyon) desteği var. Gerçek emir verilmez.

> **Dürüst uyarı:** Hiçbir yazılım, risk kontrolü veya yapay zekâ zararı tamamen önleyemez. Stop-loss emirleri fiyat boşluklarında aşılabilir. Göstergeler yalnızca geçmişi anlatır. Uygulama yatırım tavsiyesi vermez.

## Yapı
```
finans-asistan/
  arastirma/REFERANSLAR.md   referans uygulamalar ve alınan özellikler
  shared/                    sunucu ve uygulamanın ortak kullandığı saf TS modülleri (bağımlılık yok)
    indicators.ts            SMA, EMA, RSI, MACD, Bollinger, ATR, Stokastik, VWAP, destek/direnç,
                             volatilite, Sharpe, maks. düşüş, korelasyon, tarihsel VaR, teknik özet
    risk.ts                  işlem öncesi risk kontrolü, portföy sağlık puanı, profiller
    alerts.ts                alarm değerlendirici (8 tür, bekleme süresi, tek seferlik)
    portfolio-risk.ts        EUR değerleme, tarihe hizalı korelasyon/değer serisi, işlem öncesi rapor (sunucu ve demo modu ortak)
    fx.ts                    EUR kur çiftleri (13 para birimi), alt birimler (GBp ÷100); kur yoksa null
    catalog.ts, mock-market.ts, types.ts
  server/                    Node 22 + TypeScript + Fastify
    src/providers/           CoinGecko, Frankfurter (ECB), Yahoo chart, Mock; MarketService (TTL+LRU, in-flight dedupe, toplu fiyat)
    src/news/rss.ts          sabit allowlist RSS/Atom toplayıcı, DTD reddi, HTML temizleme
    src/ai/                  Claude asistanı (toolRunner + betaZodTool, 7 araç, SSE)
    src/security/auth.ts     isteğe bağlı HMAC imzalı cihaz jetonu
    src/security/budget.ts   asistan için günlük istek/token bütçesi
    src/app.ts               rotalar, helmet, CORS allowlist, rate limit, sıkıştırma, zod doğrulama
    test/                    vitest (11 dosya)
  app/                       Expo SDK 58 + React Native + TypeScript
    App.tsx                  sekmeler (blur tab bar), gezinme, biyometrik kilit, ön planda alarm kontrolü
    src/screens/             Piyasalar, İzleme, Varlık detayı, Kağıt işlem, Portföy, Haberler, Asistan, Ayarlar, Uyarı merkezi
    src/api/                 istemci (önbellek, toplu sorgu, SSE/XHR) + çevrimdışı demo uygulaması
    src/core/                portföy/kağıt işlem, biçimlendirme, grafik geometrisi, depolama, alarm
    src/notifications.ts     expo-notifications + expo-background-task
    e2e/smoke.js             Playwright web duman testi
  ekran-goruntuleri/         e2e sırasında alınan 10 ekran görüntüsü (390×844, deviceScaleFactor 2)
```

## Özellikler
- **Piyasalar:** 7 kategori, 46 katalog varlığı, arama (Türkçe ı/İ ve aksan duyarsız). Katalog dışındaki geçerli semboller Yahoo üzerinden açılabilir.
- **Varlık detayı:**
  - fiyat, kaynak ve veri zamanı
  - grafik (alan dolgulu çizgi, önceki kapanış çizgisi, sürükleyerek değer okuma), 1G/1H/1A/3A/1Y/5Y aralıkları
  - temel istatistikler ve 14 kalemlik teknik özet
  - AI yorumu, haberler, alarm kurma, izleme listesine ekleme
  - Al/Sat ve "Asistana sor" (sembol bağlamıyla)
- **Kağıt işlem:**
  - İşlem onaylanmadan önce risk kontrolü zorunlu: hesap riski %, 2×ATR stop önerisi, riske göre azami adet, yoğunlaşma, kategori payı, korelasyon, kaldıraç ve ödül/risk oranı kontrol edilir.
  - Kritik bulgu işlemi engeller. Uyarı varsa "okudum" onayı gerekir.
  - Stop-loss / take-profit girilirse otomatik alarm kurulur.
- **Portföy:**
  - EUR değerleme, gerçekleşen ve gerçekleşmemiş K/Z, günlük değişim, dağılım çubuğu
  - sağlık puanı (0–100), risk uyarıları (bilgi/uyarı/kritik), işlem geçmişi, AI değerlendirmesi
- **Haberler:** genel ve izleme listesi sekmeleri, AI özeti.
- **Asistan:**
  - akışlı sohbet, hazır sorular, araç kullanımı göstergesi, durdurma
  - ekran bağlamı: sembol veya portföy
  - refusal, max_tokens ve yedek model bildirimleri
- **Alarmlar:**
  - fiyat üstü/altı, günlük % değişim, RSI üstü/altı, stop-loss, take-profit, portföy düşüşü
  - uygulama içi uyarı merkezi, yerel bildirim, arka plan kontrolü
- **Ayarlar:**
  - dil (EN/TR/DE), para birimi (EUR), risk profili (muhafazakâr/dengeli/agresif)
  - bildirimler, yenileme aralığı, Face ID/Touch ID kilidi
  - sunucu adresi ve bağlantı testi, verileri silme
- **Çevrimdışı demo modu:** Sunucuya ulaşılamazsa uygulama yerleşik, deterministik demo veriye geçer ve bunu açıkça belirtir. Risk kontrolü ve göstergeler yerelde hesaplanır.

## AI asistan (sunucu)
- `@anthropic-ai/sdk` 1.14.0 kullanılır. Asistan `client.beta.messages.toolRunner` ile çalışır ve 7 aracı `betaZodTool` (zod) ile tanımlanmıştır: `get_quotes`, `get_history`, `technical_analysis`, `get_news`, `portfolio_risk`, `pretrade_check`, `compare_assets`.
- İstek parametreleri:
  - model `claude-opus-5-5` (`ASSISTANT_MODEL` ile değiştirilebilir)
  - `stream: true`, `max_tokens: 16000` (maliyet/kötüye kullanım sınırı; akış korunur)
  - `thinking: {type: "adaptive"}`, `output_config: {effort: "medium"}`
  - `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`. SDK tipi bunu doğrudan destekliyor, ek bir uyarlama gerekmedi.
  - `max_iterations: 8`, `thread: false`
- Araç girdilerinde `eager_input_streaming: true` açık. Şemalar betaZodTool tarafından doğrulanır ve geçersiz girdi reddedilir.
- **stop_reason kontrolü:** `refusal` ve `max_tokens` durumları istemciye `notice` olayı olarak iletilir.
- **Hata yönetimi:** SDK'nın tipli hata sınıfları en özelden genele sıralı bir zincirle eşlenir: Authentication/PermissionDenied, RateLimit, BadRequest, NotFound, ConnectionTimeout, Connection, InternalServer, APIError.
- **Prompt caching:** Sistem istemi sabittir ve `cache_control: ephemeral` ile önbelleğe alınır. Dil, zaman, ekran ve portföy bağlamı son kullanıcı mesajına eklenir; böylece önbellek öneki bozulmaz.
- **Sistem istemi:** Yatırım tavsiyesi olmadığını belirtir, risk-önce yaklaşımı uygular, garanti vaadini yasaklar. Kaynak ve veri zamanını söyletir. Kullanıcının dilinde (EN/TR/DE) yanıt verir, varsayılan para birimi EUR'dur.
- **Bağlantı iptali:** İstemci bağlantıyı yanıt bitmeden kapatırsa (`reply.raw` 'close' + `writableFinished` kontrolü) SDK isteği `AbortSignal` ile iptal edilir. Önceki sürümde `req.raw` 'close' gövde okununca tetiklendiği için her istek iptal oluyordu; gerçek HTTP dinleyicili test eklendi.
- **Günlük bütçe:** cihaz (geçerli jeton) veya IP başına günlük istek ve token sınırı (`ASSISTANT_DAILY_REQUESTS`=50, `ASSISTANT_DAILY_TOKENS`=400000). Token, tüm araç döngüsü turlarının `usage` toplamından (girdi + çıktı + önbelleğe yazma) sayılır; aşımda 429 `assistant_budget_exceeded`.
- **Anahtar yoksa:** `POST /api/assistant/chat` 503 `assistant_unavailable` döner. Uygulama bu durumda yerel demo yanıtına geçer.
- **Testler:** SDK sahte istemciyle değiştirilir, ağ kullanılmaz.

## Çalıştırma
```bash
# Sunucu
cd projeler/finans-asistan/server
npm install
cp .env.example .env          # DATA_MODE=mock varsayılan; canlı veri için DATA_MODE=live
npm start                     # http://127.0.0.1:8787
npm test                      # vitest
npm run typecheck

# Uygulama
cd projeler/finans-asistan/app
npm install
npx expo start                # iOS/Android (Expo Go / dev build), web için: npx expo start --web
npm test                      # jest
npm run typecheck
npx expo export --platform web   # dist/

# Web uçtan uca duman testi (sunucu 8787'de mock modda, dist 8099'da)
npx serve -s dist -l 8099 &
NODE_PATH=$(npm root -g) node e2e/smoke.js http://localhost:8099 ../ekran-goruntuleri
```
Uygulamanın varsayılan sunucu adresi `app.json` dosyasındaki `extra.defaultServerUrl` alanıdır (`http://localhost:8787`). Bu adres Ayarlar'dan değiştirilebilir.

## Test sonuçları (bu oturumda gerçek çıktılar)
- **Sunucu tip denetimi:** `tsc --noEmit` hatasız.
- **Sunucu `vitest run`:**
  ```
  Test Files  11 passed (11)
       Tests  162 passed (162)
  ```
  Kapsam: göstergeler (bilinen değerler, Wilder RSI örnek serisi dahil), risk motoru, alarmlar, önbellek, sağlayıcı ayrıştırıcıları (sahte fetch), SSRF koruması, RSS (XXE reddi, XSS temizleme, yalnız https), rotalar (inject), güvenlik (başlıklar, CORS, rate limit, TRUST_PROXY, boyut sınırı, HMAC jeton, cihaz izolasyonu), asistan (parametreler, akış, refusal, hata zinciri, araçlar). Denetim sonrası eklenenler: gerçek HTTP dinleyiciyle SSE (iptal edilmeme + istemci kopunca iptal), günlük bütçe, kur yoksa kritik bulgu, GBp ve sonek→para birimi, tarihe göre hizalama, tek kaldıraç modeli, işaretli değişim alarmı.
- **Uygulama tip denetimi:** `tsc --noEmit` hatasız.
- **Uygulama `jest`:**
  ```
  Test Suites: 7 passed, 7 total
  Tests:       49 passed, 49 total
  ```
  Kapsam: i18n anahtar ve yer tutucu eşitliği (EN/TR/DE), sunucu adresi https kuralı, kuru olmayan pozisyonun toplam dışı kalması, işaretli değişim alarmı, biçimlendirme, kağıt işlem ve değerleme, depolama doğrulaması, grafik geometrisi, alarm ve gelen kutusu, API istemcisi (demo'ya geçiş, toplu sorgu ve birleştirme, 4xx/5xx ayrımı, cihaz jetonu, demo sohbet).
- **Web derlemesi:** `npx expo export --platform web` başarılı (`Exported: dist`, tek bundle ~790 KB).
- **E2E (`node e2e/smoke.js`):** `E2E OK`. Test edilen akış:
  1. Sunucu modunda piyasalar, kategori ve arama
  2. Detay ve aralık seçimi, alarm kurma (geçersiz girdi reddi dahil)
  3. Kağıt alış: stop yok uyarısı, önerilen stopun kullanımı, onay
  4. 5× kaldıraç → engellendi
  5. Portföy ve sağlık puanı, uyarı merkezinde alarmın tetiklenmesi
  6. Haber AI özeti (demo), asistan bağlamı ve ikinci mesaj
  7. Ayarlar: sunucu durumu, dil DE→TR, localhost dışı http adresinin reddi
  8. Sayfa yenileme sonrası kalıcılık
  9. Koyu tema
  10. Sunucuya ulaşılamayınca demo modu
  11. Konsol hatası yok
- **Ekran görüntüleri:** `ekran-goruntuleri/01…10-*.png`.
- **`npm audit`:**
  - Sunucu: 0 açık.
  - Uygulama: 20 orta düzey açık. Hepsi `glob` ve `minimatch` ReDoS açıkları; jest ve expo CLI araç zincirinden geliyor.
  - Uygulama `--omit=dev`: 3 orta düzey açık. Bunlar `expo` → `@expo/fingerprint` → `minimatch` zincirinde, derleme aracında; çalışma zamanı bundle'ına girmiyor. Düzeltme `--force` ile SDK sürümünü kırarak mümkün olduğundan uygulanmadı.

## Güvenlik önlemleri
- Anthropic API anahtarı yalnızca sunucu ortam değişkeninde tutulur. Uygulamada hiçbir API anahtarı yoktur.
- Yapılandırma hataları değer içermez (anahtar sızmaz). Logger `authorization`, `cookie` ve `x-api-key` başlıklarını gizler.
- `@fastify/helmet` ile CSP `default-src 'none'`, HSTS, nosniff, frame koruması ve CORP uygulanır.
- CORS yalnızca allowlist'teki kökenlere izin verir (`CORS_ORIGINS`).
- Rate limit anahtarı uç noktadan bağımsızdır: geçerli cihaz jetonu varsa cihaz, yoksa istemci IP'si (varsayılan 120/dk). Asistan için ayrı limit (10/dk) ve günlük bütçe var. Cihaz kaydı IP başına 3/saat.
- `TRUST_PROXY` (varsayılan kapalı): kapalıyken `X-Forwarded-For` yok sayılır; ters vekil arkasında `true`, atlama sayısı veya güvenilir IP/CIDR listesi verilir.
- Tüm girdiler zod ile doğrulanır. Semboller beyaz liste regex'inden geçer. İstek gövdesi en fazla 64 KB'dır. Bozuk JSON 400 döner, iç hata ayrıntısı sızdırılmaz.
- **SSRF koruması:** dış istekler yalnızca sabit host allowlist'ine, yalnızca https üzerinden yapılır. Yönlendirme izlenmez (`redirect: error`). Zaman aşımı ve yanıt boyutu sınırı uygulanır. RSS kaynakları sabittir; kullanıcı URL veremez.
- RSS'te DOCTYPE/ENTITY içeren belge reddedilir (XXE ve "billion laughs" koruması). HTML temizlenir; yalnız https bağlantılar kabul edilir.
- İsteğe bağlı cihaz kimlik doğrulaması (`REQUIRE_AUTH=true`, `AUTH_SECRET`):
  - Jeton HMAC-SHA256 imzalıdır ve süresi vardır; doğrulamada `timingSafeEqual` kullanılır.
  - Alarmlar cihazlar arasında yalıtılmıştır. Alarm ve push uçları geçerli cihaz jetonu ister (jetonsuz 401, kimlik doğrulama yapılandırılmamışsa 503 `device_auth_disabled`).
  - Authorization başlığı gönderilmişse geçerli olmak zorundadır; geçersiz jeton hiçbir uçta anonime düşmez (401 `invalid_token`).
- **Uygulama tarafı:**
  - `expo-local-authentication` ile Face ID/Touch ID kilidi; arka plana geçince yeniden kilitlenir ve uygulama değiştiricide içerik örtülür.
  - Sunucu adresi için https zorunlu; düz http yalnızca localhost/127.0.0.1 için kabul edilir (kayıtlı güvensiz adres varsayılana döner).
  - Hassas ayarlar (sunucu adresi, kilit, cihaz jetonu) `expo-secure-store` içinde, `WHEN_UNLOCKED_THIS_DEVICE_ONLY` ile tutulur.
  - Depolanan veri yüklenirken şema doğrulamasından geçer.
  - Android'de `allowBackup: false`.

## Varsayımlar
- Gezinme için adet-takibi örneğindeki gibi uygulama içi durum kullanıldı, Expo Router kullanılmadı. Varlık detayı bindirme ekran, işlem ve uyarı merkezi pageSheet modal olarak açılıyor.
- Sanal hesap 10.000 € ile başlıyor. Komisyon ve vergi simüle edilmiyor. Açığa satış ve kaldıraçlı işlem gerçekleştirilmiyor; kaldıraç yalnız risk kontrolünde değerlendiriliyor.
- Portföy değer serisi ve korelasyonlar ortak işlem günlerine (UTC gün anahtarı) hizalanarak hesaplanıyor; değer serisi güncel kurla yaklaşık (kur geçmişi ihmal edildi).
- **Kur:** EUR kuru alınamayan para biriminde 1 varsayılmaz. İşlem öncesi kontrol kritik `fx_unavailable` bulgusuyla işlemi engeller; portföyde o pozisyon toplamların dışında kalır ve sağlıkta kritik bulgu olarak görünür. Londra (.L) fiyatları peni (GBp) olarak ÷100 çevrilir. Sonek→para birimi eşlemesi (.T JPY, .HK HKD, .SW CHF, .TO CAD, .ST SEK, .OL NOK, .CO DKK, .AX AUD, .DE/.PA/.AS… EUR); bilinmeyen sonekte teklifteki para birimi kullanılır, USD uydurulmaz.
- **Kaldıraç (tek model):** teminat = adet × fiyat (nakitten çıkar), maruziyet = teminat × kaldıraç. Nakit kontrolü teminata; risk, pozisyon ağırlığı ve kategori payı maruziyete göre.
- **Günlük değişim alarmı işaretli:** +5 = %5 ve üzeri yükseliş, −5 = %5 ve üzeri düşüş.
- Risk profili sınırları:

  | Profil | İşlem başına risk | Pozisyon | Kripto payı | Kaldıraç |
  |---|---|---|---|---|
  | Muhafazakâr | %0,5 | %10 | %5 | 1× |
  | Dengeli | %1 | %20 | %15 | 1× |
  | Agresif | %2 | %30 | %30 | ≤2× |

- Mock veri, sembole göre tohumlanmış, ortalamaya dönen bir rastgele yürüyüştür. Gerçek fiyat değildir ve arayüzde "Demo" olarak işaretlenir.
- Sunucu, alarmları ve push jetonlarını bellekte tutar (yeniden başlatmada silinir). Kalıcı saklama için bir veritabanı gerekir.
- Asistanın SDK toolRunner'ı `thread: false` ile tam geçmiş gönderiyor (message threads betası kullanılmadı).

## Sınırlamalar / açık kalanlar
- **Canlı veri sağlayıcıları doğrulanamadı.** Bu ortamın ağ politikası Yahoo, CoinGecko ve Frankfurter hostlarını engelliyor. Ayrıştırıcılar fixture'larla test edildi; gerçek uç noktalarla doğrulanmadı. Yahoo'nun resmî olmayan chart uç noktası her an değişebilir veya engellenebilir.
- **Asistan gerçek API ile denenmedi** (anahtar yok). Akış, araçlar ve hata yolları sahte SDK ile test edildi.
- Sparkline'lar sembol başına ayrı `history` isteği yapıyor (önbellekli). Çok büyük listeler için toplu sparkline uç noktası eklenebilir.
- Arka plan kontrolü işletim sistemine bağlıdır: en sık ~15 dakikada bir çalışır, gecikebilir veya atlanabilir. Gerçek zamanlı değildir.
- Sunucu adresi kuralı nedeniyle telefondan yerel ağdaki geliştirme sunucusuna (ör. http://192.168.x.x) bağlanmak için https (ör. tünel) gerekir.
- Asistan bütçesi ve alarmlar bellek içindedir; çok örnekli dağıtımda paylaşılan depo (ör. Redis) gerekir.
- Web'de SecureStore yoktur; hassas ayarlar web'de AsyncStorage (localStorage) içinde tutulur.
- Native (iOS/Android) cihazda çalıştırma testi yapılmadı. Yalnızca web derlemesi ve e2e çalıştırıldı.

## ENGEL (dış servis / lisans / yayın gerektiren adımlar)
1. **Anthropic API anahtarı:** Asistanın gerçek yanıt vermesi için sunucuda `ANTHROPIC_API_KEY` tanımlanmalı. Bu ücretli bir servis.
2. **Gerçek push bildirimi gönderimi:**
   - Expo push servisi ve EAS projectId gerekiyor.
   - Sunucuda jeton kayıt uç noktası (`/api/push/register`) var ve `delivery: not_configured` döner; gönderim uygulanmadı.
   - Uygulamada yerel bildirimler çalışıyor.
3. **Broker / gerçek emir entegrasyonu:** Lisanslı aracı kurum ve yasal uyum gerektiriyor. Uygulamada yalnız kağıt işlem var.
4. **Ücretli veri lisansları:** Gerçek zamanlı, ticari kullanıma uygun borsa verisi (BIST, Xetra, NYSE vb.) lisans gerektiriyor. Mevcut kaynaklar gecikmeli ve ücretsiz; kullanım koşulları ticari yayın için ayrıca incelenmeli.
5. **Mağaza yayını:** App Store ve Google Play için geliştirici hesapları ve EAS build gerekiyor. Finans uygulamaları için mağaza politikaları ve bölgesel düzenlemeler (ör. yatırım tavsiyesi sınırları) ayrıca incelenmeli.
