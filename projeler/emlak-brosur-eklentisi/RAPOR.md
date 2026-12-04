# İlandan Lüks Broşür (Listing to Luxury Brochure) — RAPOR

Analizdeki #33: emlak danışmanları için Chrome MV3 eklentisi. Açık olan ilan sayfasını okur ve danışmanın markasıyla baskıya hazır, 2 sayfalık A4 broşür üretir.

## Özellikler
- **Veri çıkarma:** schema.org JSON-LD (RealEstateListing, Residence, Offer, @graph), Open Graph etiketleri ve metin desenleri.
- **Desteklenen kalıplar:** €/CHF/£/$/TL fiyatlar, m²/qm, Zimmer/oda/rooms, Schlafzimmer/bedrooms, Badezimmer/bathrooms. Bu sayede ImmoScout, Idealista, Rightmove, Sahibinden gibi farklı portallarda çalışacak şekilde tasarlandı; gerçek portallarda henüz denenmedi.
- **Görseller:** lazy-load (data-src), srcset içinden en büyük boy; logo, ikon ve küçük görseller elenir.
- **Popup:** tüm alanlar düzenlenebilir; 8'e kadar fotoğraf seçilir (ilki kapak); fiyat gizlenebilir ("talep üzerine").
- **Danışman markası:** ad, ofis, telefon, e-posta, web, vurgu rengi; tarayıcı hesabıyla senkronize kalır.
- **3 şablon:** Klasik fildişi, Noir, Minimal beyaz. Broşür dili EN/TR/DE; arayüz tarayıcı dilinde.
- **Broşür:** kapak fotoğrafı, adres, başlık, fiyat ve 4 temel bilgi; 2. sayfada uyarlanabilir galeri, açıklama, iletişim kartı. Tam 2 A4 sayfa PDF.
- **Güvenlik:**
  - Yalnızca `activeTab`, `scripting`, `storage` izinleri var; arka plan betiği ve uzak sunucu yok.
  - Tüm metinlerin HTML'i kaçışlanır, yalnızca http(s) görsel adreslerine izin verilir, renk değeri doğrulanır.

## Test
`npm test` → 10/10 uçtan uca adım geçti:
- İki farklı ilan yapısından veri çıkarma
- Popup → broşür akışı
- PDF'in tam 2 sayfa olması
- Noir şablon, fiyat gizleme, XSS denemesi
- Eklentinin gerçek Chromium'a hatasız yüklenmesi

## Denetim (denetci) sonrası düzeltmeler
- Listede olmayan para birimi (SEK, PLN, CAD…) artık sessizce EUR'ya dönmüyor.
- "€ 4,2 Mio." / "Millionen" / "milyon" fiyatları doğru okunuyor. Fiyat ayrıştırma yerel biçimleri tanıyor.
- Logo/ikon filtresi yalnızca dosya yoluna bakıyor; "silicon" gibi adlar içeren gerçek fotoğraflar artık atılmıyor.
- Sayfa adresinin görsel diye alınması hatası giderildi.
- Kullanılmayan "orijinal ilan" etiketi kaldırıldı.

## Paket
`npm run zip` → `listing-brochure.zip` (Chrome Web Store'a yüklenecek dosya).

## Sınırlar
- Bazı portallar başka sitelerden görsel yüklenmesini (hotlink) engelleyebilir. Bu durumda broşürde o fotoğraf boş kalır.
- Lisans/ödeme entegrasyonu (ör. Lemon Squeezy lisans anahtarı) mağaza ve ödeme hesabı açıldıktan sonra eklenecek.

## Pro sürüm (lisans)
Ayar `config.js` (veya `magaza-sitesi/store.config.json` üzerinden). Varsayılan `provider: 'none'` = her şey ücretsiz. Ayrıntı: `../ortak/RAPOR.md`, yayın: `../magaza-sitesi/YAYIN.md`.
- Ücretsiz: ayda 3 broşür (altbilgide küçük kredi satırı) · Pro: sınırsız, kredi satırı yok. e2e 13/13. Güncel paket: `../magaza-sitesi/cikti/listing-brochure.zip`.
