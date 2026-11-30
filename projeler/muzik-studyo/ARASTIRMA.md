# Piyasa araştırması — sözlü, telifsiz müzik üretimi (Kasım 2026)

## 1. Üretim araçları

| Araç | Tür | Sözlü vokal | Ücret | Ticari kullanım | Değerlendirme |
|---|---|---|---|---|---|
| **ACE-Step 1.5** (ACE Studio + StepFun) | Açık kaynak, yerel | Var (50+ dil, Türkçe dahil) | Ücretsiz (MIT) | Kod MIT; çıktılarda platform kısıtı yok | **Seçildi.** Turbo model <4 GB VRAM ile çalışıyor, GPU'da 10 sn/şarkı, CPU'da (bu sunucu) ~9 dk/şarkı. |
| ACE-Step 1.5 XL (4B) | Açık kaynak | Var | Ücretsiz | Aynı | Daha kaliteli; ≥12 GB VRAM gerekiyor. GPU'lu bilgisayarda kullanılabilir. |
| YuE (HKUST / M-A-P) | Açık kaynak | Var | Ücretsiz | Apache-2.0 | Yalnız NVIDIA GPU; yavaş. |
| DiffRhythm | Açık kaynak | Var | Ücretsiz | Apache-2.0 | Tam şarkı üretiyor; donanım gereksinimi belirsiz. |
| Stable Audio Open / MusicGen | Açık kaynak | Yok (enstrümantal) | Ücretsiz | Lisansa göre kısıtlı | Sözlü şarkı için uygun değil. |
| Suno | Kapalı, web | Var, en iyi kalite | Ücretsiz plan var | **Ücretsiz planda yalnız kişisel, ticari değil**; 2026 koşullarıyla ücretli planda da indirme kotası var | Ücretsiz planla "telifsiz" kullanım mümkün değil. |
| Udio | Kapalı, web | Var | Ücretsiz plan kısıtlı | Ücretsiz planda kısıtlı, indirme sınırlı | Aynı sorun. |
| ElevenLabs Music, Lyria 3 | Kapalı, API | Var | Ücretli / token | Lisanslı veriyle eğitildiği belirtiliyor | Dağıtım için "temiz" seçenek, ama ücretli. |

**Sonuç:** Hem ücretsiz hem de ticari kullanıma açık tek gerçek seçenek yerel çalışan açık kaynak modeller. Bunların en hızlısı ve en kalitelisi ACE-Step 1.5. Sistem bunun üzerine kuruldu.

## 2. Hukuki notlar (kısa)
- Bu repodaki şarkı sözleri özgün; ACE-Step kodu MIT. Üretilen ses için bir platformun kullanım şartı bağlamıyor.
- Tamamen yapay zekâ ile üretilmiş eserler AB ve ABD'de çoğu zaman telif koruması **almaz**. Yani "telifsiz" kullanmak serbest, ama başkasının kopyalamasını da engelleyemezsin.
- Dağıtım platformlarının politikaları farklı:
  - **Bandcamp**: yapay zekâ müziğini yasakladı.
  - **TIDAL**: yapay zekâ müziğini kabul ediyor, ama gelir ödemiyor.
  - **Spotify / Apple Music**: içeriği etiketleyerek kabul ediyor; spam filtresi var.
  - **TuneCore / Believe**: yalnız lisanslı veriyle eğitilmiş modellerin çıktısını kabul ediyor.
  - **CD Baby**: kabul etmiyor.
  - Yükleme öncesi her platformun güncel kuralı kontrol edilmeli.

## 3. Kanallar (kullanım ve gelir)
1. **Kendi videoların** (Reels / Shorts / TikTok, `gunluk-reels` projesi): en güvenli kullanım, telif ihtarı riski yok.
2. **YouTube "No Copyright Music" kanalı**: parçalar ve söz videoları yüklenir, açıklamaya kullanım şartı yazılır. Gelir YouTube reklamından gelir.
3. **Stok müzik siteleri** (Pixabay Music vb.): yapay zekâ kuralları siteden siteye değişiyor, yüklemeden önce kontrol gerekir.
4. **Yayın platformları**: Spotify, Apple ve Deezer'a, AI etiketini kabul eden bir distribütörle (DistroKid / RouteNote) gönderilebilir. Kabul garanti değil.

## Kaynaklar
- [ACE-Step 1.5 (NYU Shanghai RITS)](https://rits.shanghai.nyu.edu/ai/ace-step-1-5-open-source-music-generation-that-rivals-commercial-ai/)
- [ACE-Step 1.5 GitHub README](https://github.com/ace-step/ACE-Step-1.5)
- [SiliconFlow – açık kaynak müzik modelleri 2026](https://www.siliconflow.com/articles/best-open-source-music-generation-models)
- [YuE](https://www.itechguides.com/directory/ai-music-generators/yue/)
- [Suno – ticari olmayan kullanım](https://help.suno.com/en/articles/9602241)
- [Suno ToS ticari kullanım (conductatlas)](https://conductatlas.com/platform/suno/suno-terms-of-service/commercial-use-restrictions-by-subscription-tier/)
- [AI Music Licensing 2026 (dubspot)](https://blog.dubspot.com/ai-music-licensing-explained-2026)
- [LabelGrid – 2026 AI dağıtım politikaları](https://labelgrid.com/blog/content-distribution/ai-music-distribution-policy-how-every-platform-treats-ai-in-2026/)
- [Bandcamp AI yasağı (Hollywood Reporter)](https://www.hollywoodreporter.com/music/music-industry-news/bandcamp-bans-ai-music-on-platform-1236473722/)
- [TIDAL AI politikası](https://www.tidal.com/ai-policy)
- [TuneCore GenAI politikası](https://support.tunecore.com/hc/en-ca/articles/46914166185236-TuneCore-s-GenAI-Policy)
- [Digital Music News – platform AI kuralları](https://digitalmusicnews.com/2026/03/06/ai-rules-at-major-streaming-platforms)
