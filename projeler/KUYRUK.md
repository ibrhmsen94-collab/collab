# Proje kuyruğu

Yeni proje eklemek için aşağıdaki şablonu kopyala. Ajan `BEKLIYOR` olanları sırayla alır.

<!-- ŞABLON
## proje-adi
- Durum: BEKLIYOR
- Amaç: (tek cümle)
- Gereksinimler:
  - ...
- Teknoloji: (boş bırakılırsa ajan seçer)
- Bitti sayılır: (kabul ölçütü)
-->

## adet-takibi
- Durum: BITTI (mağaza yayını kullanıcıda; bkz. projeler/adet-takibi/YAYINLAMA.md)
- Amaç: Gizlilik öncelikli, Türkçe/İngilizce adet takibi mobil uygulaması (iOS + Android).
- Gereksinimler:
  - Güncel uygulamalar araştırılıp referans alınır (`projeler/adet-takibi/arastirma/`).
  - Döngü kaydı, takvim, tahmin (adet/doğurgan pencere), belirti-ruh hali günlüğü, hatırlatma, istatistik.
  - Veriler yalnızca cihazda; hesap zorunlu değil.
- Teknoloji: Expo (React Native) + TypeScript
- Bitti sayılır: testler geçer, web önizlemede uçtan uca akış çalışır, RAPOR.md yazılmıştır.

## gunluk-reels
- Durum: DEVAM (sürekli; her gün 06:00 zamanlanmış görev — bkz. projeler/gunluk-reels/GUNLUK_GOREV.md)
- Amaç: Her gün TR+EN bilgilendirici dikey video (YouTube Shorts, Instagram Reels, TikTok).
- Gereksinimler:
  - Modern, gösterişli grafik/animasyon; 30 sn, 1080×1920.
  - Doğrulanmış kaynaklı içerik; platform başına paylaşım metni.
- Teknoloji: HyperFrames (HTML→video) + Node
- Bitti sayılır: o günün iki videosu + PAYLASIM.md commit/push edilmiş, kullanıcıya bildirilmiş.

## ai-para-takip
- Durum: DEVAM (zamanlanmış görevlerle sürekli)
- Amaç: Yapay zekâ ile para kazanma fırsatlarını takip edip haftalık rapor ve günlük fırsat bildirimi üretmek.
- Çıktı: `projeler/ai-para-takip/raporlar/YYYY-MM-DD.md`, günlük notlar `projeler/ai-para-takip/haberler.md`.

## dil-ogren
- Durum: BITTI (anahtarlar/yayın kullanıcıda; bkz. projeler/dil-ogren/RAPOR.md → ENGEL)
- Amaç: Maskotlu (Fino), yapay zekâ destekli, tüm platformlarda çalışan dil öğrenme uygulaması (LingoFox).
- Gereksinimler:
  - iOS/Android/Web; popüler dillerin çoğu (35 hedef dil).
  - Popüler uygulamaların sistemleri (seri, can, XP, rozet, aralıklı tekrar, YZ sohbet).
  - Google girişi, bildirim, güvenlik.
- Teknoloji: Expo (React Native) + TypeScript; sunucu Node + Hono + Claude API
- Bitti sayılır: testler geçer, web'de uçtan uca akış çalışır, RAPOR.md yazılmıştır.
