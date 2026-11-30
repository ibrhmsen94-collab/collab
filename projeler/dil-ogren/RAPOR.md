# LingoFox — rapor

Yapay zekâ destekli, maskotlu dil öğrenme uygulaması. **iOS, Android ve Web** (tek kod: Expo SDK 58 / React Native + TypeScript). Yapay zekâ ve Google girişi için ayrı, küçük bir güvenli sunucu (Node + Hono + Claude API).

## Ne yapıldı
- **Maskot Fino** (özgün tilki, SVG): 5 ruh hâli; derste, sonuç ekranında, sohbette ve bildirimlerde konuşur.
- **35 hedef dil.** 12'si hazır A1 içerikle (EN, ES, FR, DE, IT, PT, TR, RU, AR, JA, KO, ZH — 6 ünite, 45 kavram, Latin dışı yazılarda okunuş). Diğer 23 dil (NL, PL, SV, EL, HI, TH, VI, UK, HE, FA…) “✨ YZ ile hazırla” ile aynı müfredatı yapay zekâdan çevirip yerelde saklar.
- **Arayüz dili:** İngilizce, Türkçe, Almanca (cihaz diline göre otomatik).
- **Alıştırmalar:** kelime seç, anlamını bul, dinle-seç (TTS, yavaş mod), yaz (aksan/küçük yazım hatası toleransı), eşleştir. Yanlışlar ders sonunda tekrar sorulur.
- **Oyunlaştırma (piyasa araştırması: `arastirma/pazar.md`):** seri + seri dondurucu (7 günde 1, en fazla 2), XP/seviye, 5 can + 30 dk'da 1 dolum, günlük hedef, ünite yolu + taç, 8 rozet, haftalık XP grafiği.
- **Aralıklı tekrar (Leitner):** zayıf kelimeler önce; “Tekrar” sekmesi can kaybettirmez ve 1 can kazandırır.
- **Yapay zekâ (Claude, sunucu üzerinden):** Fino sohbet + 7 rol yapma senaryosu (kafe, otel, yol sorma…), anında düzeltme/çeviri/ipucu; “Neden? Fino'ya sor” hata açıklaması; YZ dilleri için ünite çevirisi.
- **Bildirimler:** yerel günlük hatırlatma (saat seçilebilir) + akşam 21:00 “serin tehlikede”; o gün ders yapıldıysa o günün bildirimi atlanır. Sunucudan tüm kullanıcılara duyuru (`POST /admin/push`, Expo Push).
- **Google ile giriş** (isteğe bağlı) veya misafir oturumu.

## Güvenlik
- API anahtarı **yalnızca sunucuda**; uygulamada hiçbir gizli bilgi yok.
- Google kimlik jetonu sunucuda Google'ın açık anahtarlarıyla doğrulanır (imza, issuer, audience, email_verified); sonra kısa ömürlü HS256 oturum jetonu verilir (Google 7 gün, misafir 1 gün).
- Jeton mobilde Keychain/Keystore'da (SecureStore, yalnızca bu cihaz), webde sadece sekme ömrü (sessionStorage).
- Oran sınırlama: kullanıcı başına dakikalık + günlük kota, IP başına misafir oturumu sınırı, tüm sistem için günlük maliyet tavanı.
- Sohbet geçmişindeki Fino cevapları sunucu imzalı (HMAC, oturuma bağlı): istemci modelin ağzına sahte söz koyamaz.
- Zod ile katı girdi doğrulama (bilinmeyen alan red, uzunluk sınırları, dil beyaz listesi), 32 KB gövde sınırı, CORS izin listesi, güvenlik başlıkları, sabit zamanlı yönetici anahtarı karşılaştırması.
- Prompt injection'a karşı: kullanıcı metni yalnızca veri; sabit sistem kuralları; yapılandırılmış (JSON şemalı) model çıktısı; ünite çıktısı istenen kimliklere ve uzunluğa göre süzülür.
- Hatalarda içerik/kişisel veri loglanmaz, istemciye ayrıntı sızmaz. Üretimde yalnızca HTTPS sunucu adresi kabul edilir.
- İlerleme verisi cihazda; “Tüm verilerimi sil” sunucudaki push jetonunu da siler. Bozuk/elle değiştirilmiş yerel veri güvenle varsayılanlara düşer.

## Doğrulama
- `app`: `npx jest` → 27 test geçti; `npx tsc --noEmit` hatasız.
- `server`: `npx vitest run` → 22 test geçti (kimlik, sahte jeton, kota, CORS, gövde sınırı, hata sızıntısı, push, imzalı sohbet, denetim regresyonları); `npx tsc --noEmit` hatasız.
- `node app/e2e/smoke.js`: web derlemesi + gerçek güvenlik katmanlı sahte-YZ sunucusu (`server/scripts/fake.ts`) ile uçtan uca: karşılama → dil seçimi → ders → “Neden?” → sonuç/seri/rozet → tekrar → Fino sohbet → profil → YZ dili (Felemenkçe) hazırlama. **Geçti.** Ekranlar: `ekran-goruntuleri/`.
- Gerçek Claude API, gerçek Google girişi ve gerçek iOS/Android cihaz **denenmedi** (anahtar/kimlik yok).

## Nasıl çalıştırılır
```bash
# Sunucu
cd server && npm install && cp .env.example .env   # .env'i doldur
npm start                                           # :8787
# Uygulama
cd app && npm install && cp .env.example .env       # EXPO_PUBLIC_API_URL=http://localhost:8787
npx expo start            # telefonda Expo Go ile QR, w = web
```

## Denetim
Denetçi ajanı 13 bulgu raporladı; hepsi düzeltildi ve yüksek önemliler için regresyon testi yazıldı:
kota sıfırlama (`DELETE /me`), kotası dolan isteklerin sistem tavanını tüketmesi, X-Forwarded-For sahteleme (artık vekilin eklediği son değer), geçersiz isteğin kota yemesi, sınırlayıcı bellek sızıntısı (periyodik temizlik), push kaydının yalnız Google girişinde yapılması / çıkışta silinmemesi / ölü jetonlar (DeviceNotRegistered temizliği, süreli jetonlar, push kaydına oran sınırı, eşzamansız toplu yazma), hedef dilin arayüz diliyle aynı kalması, sahte asistan turu (imza), yaz saatinde dondurucu hesabı, sohbette senaryo değişimi yarışı ve boş model cevabı.
Açık kalan: uzaktan push, `eas init` ile EAS projectId gelene kadar çalışmaz (yerel hatırlatmalar çalışır).

## Varsayımlar
- Model: `claude-opus-5-5`, düşük efor (sohbet hızı/maliyeti), sunucu taraflı yedek model (fallbacks) açık.
- Lig/sıralama, abonelik, konuşma tanıma eklenmedi (gerekçe `arastirma/pazar.md`).
- Bellek içi oran sınırlayıcı tek sunucu örneği içindir; ölçeklenince Redis gerekir.

## ENGEL (kullanıcı adımı gerekir)
1. **Anthropic API anahtarı** → `server/.env` `ANTHROPIC_API_KEY` (ücretli servis).
2. **Google OAuth istemci kimlikleri:** daha önce YouTube için kullanılan aynı Google Cloud projesinde *APIs & Services → Credentials → Create OAuth client ID* ile Web, iOS (`app.lingofox`), Android (`app.lingofox` + SHA-1) kimlikleri oluşturulmalı; kimlikler `app/.env` ve `server/.env GOOGLE_CLIENT_IDS`'e. Mevcut gizli anahtarlar GitHub Secrets'ta olduğundan okunamaz/aktarılamaz.
3. **Sunucu barındırma** (ör. Render/Fly.io/Railway, HTTPS) ve **mağaza yayını** (EAS, Apple 99 USD/yıl, Google Play 25 USD) — ücretli/dışa dönük.
4. Uzaktan push için EAS `projectId` (`eas init`).
