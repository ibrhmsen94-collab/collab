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

## uyku-takibi
- Durum: BITTI (gerçek cihaz testi ve mağaza yayını kullanıcıda)
- Amaç: Ek cihaz gerektirmeyen, gizlilik öncelikli uyku takibi ve akıllı alarm (iOS + Android + web/PWA).
- Gereksinimler:
  - Telefon sensörleri (ivmeölçer, isteğe bağlı mikrofon seviyesi) veya sensörsüz pasif tahminle uyku algılama.
  - Hedef uyku dolunca hafif uykuda uyandırma; yatış hatırlatması, alarm, sabah özeti bildirimleri.
  - İzinler, güvenlik (veri yalnızca cihazda), Apple tarzı arayüz; popüler uygulamalar araştırılır (`projeler/uyku-takibi/ARASTIRMA.md`).
- Teknoloji: Expo (React Native) + TypeScript
- Bitti sayılır: testler geçer, web önizlemede uçtan uca akış çalışır, RAPOR.md yazılmıştır.

## ai-para-takip
- Durum: DEVAM (zamanlanmış görevlerle sürekli)
- Amaç: Yapay zekâ ile para kazanma fırsatlarını takip edip haftalık rapor ve günlük fırsat bildirimi üretmek.
- Çıktı: `projeler/ai-para-takip/raporlar/YYYY-MM-DD.md`, günlük notlar `projeler/ai-para-takip/haberler.md`.

## nis-dijital-urunler
- Durum: BITTI (analiz + 3 ürün uygulandı; bkz. RAPOR.md §8)
- Amaç: Varlıklı/niş kitleye yönelik widget, eklenti ve şablon fırsatlarının piyasa analizi.
- Çıktı: `projeler/nis-dijital-urunler/RAPOR.md` (62 fırsat, puanlama, ilk 10, ortak mimari).

## varlik-kasasi
- Durum: BITTI (yayın ve ödeme hesabı kullanıcıda)
- Amaç: Saat/şarap/sanat/araç/mücevher için şifreli, çevrimdışı koleksiyon kaydı (PWA).
- Çıktı: `projeler/varlik-kasasi/` · birim 12/12, e2e 21/21 (denetim düzeltmeleri dahil).

## gun-sayaci
- Durum: BITTI (yayın kullanıcıda)
- Amaç: Schengen 90/180 ve 183 gün vergi ikametgahı sayacı (PWA).
- Çıktı: `projeler/gun-sayaci/` · birim 12/12, e2e 15/15 (denetim düzeltmeleri dahil).

## emlak-brosur-eklentisi
- Durum: BITTI (Chrome Web Store kaydı kullanıcıda)
- Amaç: İlan sayfasından markalı A4 lüks broşür üreten Chrome MV3 eklentisi.
- Çıktı: `projeler/emlak-brosur-eklentisi/` · e2e 10/10 (denetim düzeltmeleri dahil) · paket: `listing-brochure.zip`.

## shopify-lux-eklentileri
- Durum: ENGEL — Shopify Partner hesabı + geliştirme mağazası gerekli.
- Amaç: Bekleme listesi/tahsis (#24), randevulu satış (#20), Dijital Ürün Pasaportu (#21).

## ortak
- Durum: BITTI
- Amaç: Sunucusuz Gumroad/Lemon Squeezy lisans modülü (Pro katmanları için).
- Çıktı: `projeler/ortak/` · test 10/10.

## lp-defteri
- Durum: BITTI (yayın kullanıcıda)
- Amaç: Bireysel LP'ler için çevrimdışı, şifreli private markets portföyü (IRR/TVPI/DPI, J-eğrisi).
- Çıktı: `projeler/lp-defteri/` · birim 8/8, e2e 22/22.

## koleksiyoner-defterleri
- Durum: ENGEL — üretim BITTI; Etsy/Gumroad hesabı ve yayın kullanıcıda.
- Amaç: Saat, şarap ve vasiyet/aile dosyası için premium basılabilir PDF defterler (EN/DE, A4/Letter).
- Çıktı: `projeler/koleksiyoner-defterleri/cikti/` · 12 PDF, 6 liste görseli, 3 satış paketi · test 18/18.

## magaza-sitesi
- Durum: ENGEL — site/paketler hazır; hosting, ödeme ve Chrome geliştirici hesabı (5 $) kullanıcıda.
- Amaç: Tüm ürünler için tek ayarla derlenen vitrin sitesi + yayın kılavuzu.
- Çıktı: `projeler/magaza-sitesi/` (`YAYIN.md`, `cikti/site.zip`, `cikti/listing-brochure.zip`, `cikti/chrome-store/`) · test 5/5.
