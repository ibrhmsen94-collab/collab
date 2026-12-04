# LP Ledger — Private Markets Portfolio (PWA)

Fonlara/doğrudan yatırımlara LP olarak giren varlıklı bireyler ve küçük family office'ler için çevrimdışı, şifreli portföy defteri. Araştırmada boşluk doğrulandı: mevcut araçlar (Allvue, Carta LP, Addepar) kurumsal ve pahalı; bireysel LP Excel kullanıyor.

## Özellikler
- Fon / doğrudan / SPV / co-invest kaydı; taahhüt, para birimi, vintage, baz para birimine kur.
- Akışlar: capital call, dağıtım, NAV, beklenen call. Son değerlemeden sonraki akışlarla NAV düzeltmesi.
- Metrikler: XIRR (Excel ile aynı sonuç), TVPI, DPI, RVPI, ödenmemiş taahhüt, önümüzdeki 90 günün call'ları, portföy J-eğrisi.
- CSV içe/dışa aktarma (EN/DE/TR akış adları, yerel sayı biçimi "10.000,50", formül enjeksiyonu koruması).
- AES-GCM 256 + PBKDF2 600k şifreleme, otomatik kilit, sekmeler arası kilit, çevrimdışı (sw `lp-v1`), EN/TR/DE.
- Ücretsiz: 2 fon · Pro (79 € önerilen): sınırsız fon + CSV. Ayar: `app/config.js`.

## Test
`npm test` → birim 7/7 (XIRR Excel doküman örneği 0.373362535), e2e 22 adım (lisanslı Gumroad senaryosu dahil). Ekran görüntüleri: `ekran-goruntuleri/`.

## Sınırlar
Yatırım tavsiyesi değildir. Lisans istemci taraflıdır (teknik kullanıcı atlatabilir; niş için kabul edildi).
