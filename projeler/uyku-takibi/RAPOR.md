# Uykum — rapor

Ek cihaz gerektirmeyen, gizlilik öncelikli uyku takibi ve akıllı alarm. Expo SDK 58 (React Native 0.88) + TypeScript; tek kod tabanı: iOS, Android, web/PWA. Türkçe/İngilizce, açık/koyu tema, Apple HIG tarzı arayüz.

## Algılama (3 kademe, cihaza göre otomatik)
1. **Telefon yatakta (sensörlü):** ivmeölçer 10 Hz → dakikalık hareket → Cole-Kripke + Webster aktigrafi → uyanık/hafif/derin, dalış süresi, verim, uyanma sayısı, puan (0–100). İsteğe bağlı mikrofon yalnızca ses seviyesi ölçer (horlama/gürültü dakikası).
2. **Sensörsüz pasif tahmin:** gece telefonun kullanılmadığı en uzun aralık (≥3 sa, 00–05 arasını kapsayan) sabah "Uyudun mu?" kartıyla onaylatılır.
3. **Elle ekleme.**

**Yeterli uyku algılama:** takip sırasında her dakika; hedef süre dolduysa ve kullanıcı hafif uykudaysa "Yeterli uykuyu aldın" alarmı. Ayrıca kalkıştan önceki 0–60 dk pencerede hafif uykuda akıllı alarm, en geç saatte kesin alarm, 9 dk erteleme, uyanış puanlaması.

## Bildirimler
Yatış hatırlatması (önerilen yatış = kalkış − hedef − 15 dk, rahatlama süresi ayarlı), sabah özeti, akıllı/yeterli uyku alarmı (anlık), uygulama öldürülse bile çalan güvenlik alarmı (tam zamanlı sistem bildirimi). Web'de servis çalışanı bildirimi + bip.

## İzinler (app.json)
- iOS: hareket, mikrofon (arka plan ses oturumu), Face ID açıklama metinleri; gizlilik manifesti (izleme yok, veri toplama yok).
- Android: bildirim, tam zamanlı alarm, titreşim, uyanık tutma, biyometrik, mikrofon; konum/kişiler/depolama/üstte gösterme engelli.
- Tüm izinler yalnızca kullanıcı dokunuşuyla ve amacı yazılarak istenir; hepsi isteğe bağlı, reddedilince uygulama çalışmaya devam eder.

## Güvenlik ve gizlilik
- Veriler yalnızca cihazda (uygulama alanı); hesap, ağ isteği, analitik yok. Android `allowBackup:false`, iOS yedekten hariç.
- Ses kaydı saklanmaz: 8 kHz kayıt 30 dk'da bir silinip yenilenir, takip bitince ve açılışta (çökme sonrası) silinir.
- Face ID/parmak izi kilidi; arka planda içerik örtülür; uyku modundan çıkışta yeniden doğrulama.
- Depodan/içe gelen veri doğrulanır (aralık sınırları, kimlik deseni); web'de katı CSP (`script-src 'self'`), referrer yok.

## Doğrulama
- `npm test`: 20 birim testi geçiyor. `npm run typecheck`: hatasız.
- `node e2e/smoke.js`: web derlemesinde 3 uçtan uca akış geçiyor (karşılama → plan → izinler → uyku modu → alarm → özet; pasif tahmin + elle ekleme + koyu tema; sensörlü gece hipnogramı). Ekranlar: `ekran-goruntuleri/`.
- Gerçek iOS/Android cihazda denenmedi.

## Denetim
Denetçinin 12 bulgusundan uygulananlar: eksik dakikaların zamanla hizalanması (kapanma/askıya almada saat kayması), veri gelmeyen dakikaların derin uyku sayılmaması, mikrofon/sensör yaşam döngüsü yarışları, artık ses dosyası temizliği, uyku modundan kilit atlatma, oturum kaydı-silme sırası, 16 saati aşan yarım takibin kaybolmadan kaydı, iOS yedek hariç tutma, Android 14 tam zamanlı alarm izni + bildirim izni yoksa uyarı, CSP'den `unsafe-inline` kaldırma, yeni testler.

Bilinen sınırlar (platform kaynaklı):
- iOS'ta akıllı alarm için uygulama önde kalmalı (ekran karartılmış); mikrofon açıksa arka plan ses oturumu takibi sürdürür. Kapalıyken yalnız kesin saatli alarm çalar. Sleep Cycle da aynı yöntemi kullanır.
- Android 12+ cihazdan cihaza aktarım kuralı (`dataExtractionRules`) özel yapılandırma eklentisi gerektirir; eklenmedi.
- Evreler hareketten tahmindir; REM ayrımı ve nabız (Apple Watch/Health Connect) entegrasyonu yok.

## Dosyalar
- Uygulama: `app/` (çekirdek algoritmalar `app/src/core/`).
- Kurulabilir web sürümü: `telefon-uygulamasi/`. Mağaza derlemesi `adet-takibi/YAYINLAMA.md` ile aynı EAS akışını kullanır (`app/eas.json`).
- Araştırma: `ARASTIRMA.md`.
