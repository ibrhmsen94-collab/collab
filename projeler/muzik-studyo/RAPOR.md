# Müzik Stüdyosu — Rapor

## Sistem
- **Üretim motoru:** ACE-Step 1.5 turbo. Açık kaynak (MIT), ücretsiz, sözlü vokal üretiyor, 50+ dil destekliyor (TR/EN/DE dahil). Neden seçildiği ve alternatifler `ARASTIRMA.md` içinde.
- **Hazır şarkılar:** `uygulama/sarkilar/` altında MP3 dosyaları (192 kbps) ve her birinin söz dosyası (`.txt`). Sözlerin hepsi özgün.
- **Yeni şarkı ekleme:** `uretim/sarkilar.json` dosyasına başlık, tarz, söz ve BPM eklenir, ardından `bash uretim/kur.sh` çalıştırılır. Betik kurulumu, model indirmeyi, üretimi ve katalog güncellemesini tek komutta yapar.
- **Donanım ve süre:**
  - GPU'da (NVIDIA, ≥4 GB) şarkı başına birkaç saniye; GPU varsa 5Hz dil modeli de devreye girer, kalite artar.
  - Bu sunucunun CPU'sunda (4 çekirdek, bf16) 2 dakikalık şarkı ~8 dakika sürüyor.

## Hazır şarkılar (10)
| # | Şarkı | Tarz | Dil | Süre |
|---|---|---|---|---|
| 1 | Gece Yolu | Türkçe pop | TR | 2:00 |
| 2 | Neon Heart | Synthwave | EN | 2:00 |
| 3 | Sokak Ritmi | Türkçe rap | TR | 1:50 |
| 4 | Golden Hour Coffee | Lo-fi | Enstrümantal | 2:00 |
| 5 | Rüzgârın Kızı | Anadolu folk | TR | 2:00 |
| 6 | Rise Again | Sinematik rock | EN | 1:50 |
| 7 | Sommerlicht | Dance-pop | DE | 1:50 |
| 8 | Deep Focus | Ambient | Enstrümantal | 2:00 |
| 9 | Kalbim Yorgun | Türkçe slow / R&B | TR | 2:00 |
| 10 | Run Wild | Phonk / trap | EN | 1:40 |

Vokaller Whisper ile yazıya döktürülerek kontrol edildi; TR, EN ve DE sözler anlaşılır çıkıyor.
Ses düzeyi −16 ile −19 dB arasında.

## Uygulama: Ses Atölyesi (`uygulama/`)
PWA olarak yazıldı. Tarayıcıdan açılınca "Ana ekrana ekle / Yükle" ile iOS, Android, Windows, macOS ve Linux'ta uygulama gibi kurulur ve çevrimdışı çalışır.

**Stüdyo**
- 12 tarz şablonu: Pop, Lo-fi, Trap, Phonk, Synthwave, House, Rock, R&B, Anadolu Folk, Hicaz/Arabesk, Ambient, Sinematik.
- Ton: anahtar, dizi (majör, minör, armonik minör, hicaz, dorian, miksolidyen) ve ±12 yarım ton transpoz.
- Ritim: tempo, swing, akor dizisi.
- Sesler: 7 akor sesi, 5 çalım tipi, 4 bas türü.

**Sözler**
- Bölümler `[Verse]` / `[Chorus]` etiketleriyle yazılır.
- Türkçe ve İngilizce hece bölme yapılır, heceler otomatik melodiye yerleşir.
- Sözler formant sentezli kadın ya da erkek vokalle ünlülere göre söylenir; çalarken karaoke satırı görünür.

**Ritim ve mikser**
- 16 adımlı davul dizici (kick, snare, hi-hat açık/kapalı, clap) ve rastgele varyasyon.
- 4 kanallı mikser: ses seviyesi, sessize alma, reverb ve delay.

**Kayıt ve proje**
- Şarkının tamamı WAV olarak dışa aktarılır.
- Projeler cihaza kaydedilir; JSON olarak dışa ve içe aktarılabilir.

**Kütüphane**
- Hazır şarkılarda ve kendi ses dosyalarında ton ile tempo birbirinden bağımsız değişir.
- Değiştirilmiş hâli WAV olarak kaydedilebilir.
- Şarkının sözleri stüdyoya aktarılıp remix yapılabilir.

## Test
- `test/e2e.js` (Playwright) şunları doğruluyor:
  - hece bölme, düzenleme, çalma,
  - tarz, ton ve enstrüman değişimi,
  - davul hücresi, söz uygulama ve karaoke,
  - WAV kodlayıcı ve bozuk proje doğrulaması,
  - kütüphanede ton/tempo ile çalma,
  - mobilde taşma olmaması ve konsol hatası olmaması.
- Çalıştırmak için önce `python3 -m http.server 8765` (uygulama/ klasöründe), ardından `node test/e2e.js`.
- Denetçi incelemesindeki bulgular düzeltildi: XSS kaçışı, içe aktarılan projelerin doğrulanması, eksik PWA ikonları, SW güncelleme stratejisi ve test eksikleri.

## Sınırlar
- Uygulamadaki sentez vokal "melodi rehberi" niteliğinde, gerçek insan sesi değil. Gerçekçi vokal ACE-Step ile üretilen hazır şarkılarda var.
- Tamamen yapay zekâ ile üretilmiş eserler çoğu ülkede telif koruması almaz, ve bazı dağıtım platformları bu tür müziği kabul etmez (bkz. ARASTIRMA.md §2).
