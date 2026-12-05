# Günün haberi video görevi

İş bölümü: bulut görevi her gün 11:37 (Berlin) 2-4. maddeleri yapıp içerik JSON'unu push eder (görselsiz).
Bilgisayardaki Reels oturumu 12:31'de (Berlin) görselleri ekler ve 4b-10. maddeleri yapar. Video 13:00 UTC'den önce push edilmeli.

Çalışma dizini: `projeler/gunluk-reels/`. Dal: `main`. Tüm komutlar `KANAL=haber` ile çalışır.
Veriler: `kanallar/haber/icerik/TARIH.json`, çıktı `kanallar/haber/cikti/TARIH/`. Şablon (`sablon-gorsel/`), ses ve paylaşım kodu günlük reels ile ortak.
Paylaşım: `reels-paylas.yml` her gün 13:00 UTC (08:00 ET) yalnızca EN videoyu YouTube, Instagram, TikTok ve Facebook Sayfası'na yükler.

1. `git pull`. `TARIH` = bugünün ABD Doğu tarihi: `TZ=America/New_York date +%Y-%m-%d`.
   `kanallar/haber/cikti/TARIH/reels-TARIH-en.mp4` varsa bitir. `icerik/TARIH.json` varsa ve `gorseller` yoksa 4b maddesinden devam et
   (haber zaten araştırılıp doğrulandı; yeniden seçme). JSON hiç yoksa 2. maddeden başla.
2. **Haberi seç:** WebSearch ile son 24 saatin dünya çapındaki **en önemli tek haberini** bul (Reuters, AP, BBC, büyük gazeteler).
   Ölçüt: kaç kişiyi etkilediği + manşetlerde ne kadar geniş yer aldığı. Hafta sonu ya da sakin günde haftanın en önemli gelişmesi olabilir.
   Önceki `kanallar/haber/icerik/*.json` `konu` alanlarıyla aynı haberi tekrarlama (yeni gelişme varsa olur).
   **Seçme:** ölüm/şiddet ağırlıklı, kanlı ya da travmatik olaylar (bunlarda video yerine bir sonraki önemli haberi seç);
   doğrulanmamış iddia, söylenti, tek kaynaklı haber. Siyasi haberlerde taraf tutma, yalnızca olguları ver.
3. **Araştır:** en az 2 bağımsız güvenilir kaynakla 3 sayısal/olgusal gerçek + grafik için 4 karşılaştırma verisi doğrula.
   Emin olmadığın sayıyı kullanma. Tahmin/beklentiyse "tahmin" de. Finansal haberde açıklamaya "Not financial advice." ekle.
4. **İçerik yaz:** şema `icerik/2026-11-25.json` örneğindeki gibi (`GUNLUK_GOREV.md` 4. madde kuralları: 6 seslendirme cümlesi,
   sayılar yazıyla, kapanış ≤4 kelime). `etiket` "GÜNÜN HABERİ" / "TODAY'S NEWS", `baslik` kanca (soru ya da çarpıcı olgu),
   `cta` takip çağrısı ("Follow for daily news"). `etiketler`e "news" ve "breakingnews" ekle. Renkler: kırmızı/beyaz (`#ef4444`, `#f8fafc`).
   **Görseller:** `GUNLUK_GOREV.md` 4b maddesi (`node gorsel-ara.mjs`, yalnızca serbest lisans). Gerçek kişi fotoğrafı yerine
   yer, bina, bayrak, nesne fotoğrafı tercih et; haber ajansı fotoğrafı ve logo kullanma.
5. `node --test` geçmeli. `KANAL=haber node uret.mjs TARIH` → TR+EN mp4 + `PAYLASIM.md`.
6. **Kontrol:** `GUNLUK_GOREV.md` 6. madde (kareler + `denetci` ajanı ile doğruluk/kaynak kontrolü). Haber 13:00 UTC'den önce hazır olmalı.
7. **Galeri:** `GUNLUK_GOREV.md` 7. madde; farklar: `KANAL=haber node galeri.mjs TARIH <tr_url> <en_url>`,
   `doc_id: "haber-TARIH"`, `file_path: kanallar/haber/cikti/TARIH/galeri-satir.json`.
8. `RAPOR.md` "Üretim günlüğü"ne: `- TARIH — [Haber] konu — durum`.
9. Commit (`Haber TARIH: <konu>`) ve `git push origin main`. Reddedilirse `git pull --no-rebase` + tekrar; ağ hatasında 4 kez dene.
10. Kısa Türkçe özet: haber + galeri linki https://claude.ai/artifact/HLbVYda1atZmYiADcYyCeS

Kurallar: platformlara kendin yükleme yapma; hata olursa günlüğe `ENGEL` + neden yaz. Test atlama yok.
