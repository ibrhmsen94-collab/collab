---
name: reels-video-uretim
description: Use when producing, re-rendering or fixing the vertical 30-second TR+EN info videos (daily Reels or GTA 6 channel) in projeler/gunluk-reels — voiceover with Chatterbox, realistic photo template, HyperFrames render, gallery delivery; also when /opt/cb-venv is missing, voice fails the Whisper check, text overflows, or images fail to download.
---

# Reels / GTA 6 video üretimi (TR + EN, 1080×1920, 30 sn)

Hat: `icerik/TARIH.json` → görseller indirilir → Chatterbox seslendirme (Whisper denetimli) → HyperFrames render → `cikti/TARIH/reels-TARIH-{tr,en}.mp4` + `PAYLASIM.md` → galeriye yükleme.
Kod: `projeler/gunluk-reels/`. Ayrıntılı günlük adımlar: `GUNLUK_GOREV.md` (bilgi) ve `kanallar/gta6/GOREV.md` (GTA 6). Bu beceri o dosyaların özeti + bilinen tuzaklardır.

## 0. Ortam (yeni konteynerde ilk iş)
`ls /opt/cb-venv/bin/python` yoksa: `bash .claude/skills/reels-video-uretim/kur.sh` (≈10 dk, ilk seste model iner).
Kurulmazsa `SES_MOTORU=yedek` ile Piper(TR)/Kokoro(EN) kullanılır — kalitesi düşük, kullanıcıya söyle.

## 1. Komutlar
| İş | Komut (`projeler/gunluk-reels/` içinde) |
|---|---|
| Bugünün tarihi | `node -e "import('./uret.mjs').then(m=>console.log(m.bugun()))"` |
| Test | `node --test` (atlanmaz) |
| Bilgi videosu | `node uret.mjs TARIH` |
| GTA 6 videosu | `KANAL=gta6 node uret.mjs TARIH` |
| Hızlı deneme | `... node uret.mjs TARIH --taslak` |
| Gerçek foto ara | `node gorsel-ara.mjs "<EN sorgu>" --n 10 --onizle /tmp/kolaj.jpg` (`--kaynak nasa` uzay/bilim) |
| Kare kontrol | `ffmpeg -ss 7 -i X.mp4 -frames:v 1 k7.jpg` (0.5, 7, 19, 24.5, 28.5 sn) |
| Galeri satırı | `node galeri.mjs TARIH <tr_url> <en_url>` (GTA: `KANAL=gta6`) |

## 2. İçerik JSON sözleşmesi
Şema örneği: `icerik/2026-11-25.json` (bilgi), `kanallar/gta6/icerik/2026-11-28.json` (GTA). Sınırlar `uret.mjs` → `SINIR`.
- `seslendirme`: dil başına **6 cümle**, sahneler 0-4 / 4-10 / 10-16 / 16-22 / 22-27 / 27-30 sn. Kapanış ≤ 4 kelime.
- Sayılar **yazıyla**, kısaltma/simge yok ("yüzde", "kilometre"). Sığmazsa `uret.mjs` hata verir → cümleyi kısalt, hızlandırmaya güvenme (max 1.35×).
- `gorseller`: 6 URL (GTA'da `gorsel-katalog.json` adları), `gorselAtif`: flickr/wikimedia için zorunlu, `tr/en.gorselKaynak` kısa satır.
- Metinde kesme işareti (`'`) kullanma — değişken JSON'u bozar.
- TR/EN doğal yazılır, sayılar iki dilde aynı. Uydurma kaynak/URL yok; her sayı ≥ 2 güvenilir kaynakla doğrulanır. GTA'da spoiler serbest, başlıkta "SPOILER" belirt.

## 3. Bilinen tuzaklar → çözüm
| Belirti | Çözüm |
|---|---|
| Whisper kapısı sürekli reddediyor (kısa cümle) | Cümleyi 3-4 kelimeye çıkar/değiştir; tek kelime kapanış kullanma |
| Wikimedia 429 | `gorsel-ara.mjs` Openverse/NASA kullanır; UA taklidi yapma |
| Openverse 401 | `page_size` ≤ 20 (araç zaten öyle); 1 dk bekle |
| Flickr 403 / "başka görsel seç" | O görseli değiştir |
| Node `fetch` ENOTFOUND | Proxy yüzünden; indirmeler `curl` ile yapılır |
| EN büyük harfte noktalı İ | Şablon `lang` = `V.dil`; elle büyük harf yazma |
| Gri pus / flaş ilk karede | GSAP flaşta `immediateRender:false` |
| Metin taşıyor | Güvenli alan y 288-1248, x 120-888; metni kısalt, yeniden render |
| Ağ engeli (host denied) | Ortam "collab" izinli hostları: wikimedia, rockstargames, akamaized, openverse, staticflickr, nasa |

## 4. Teslim
1. Kare kontrolü + `denetci` ajanı ile doğruluk incelemesi, bulguları düzelt.
2. Artifact `asset: true`, `url: https://claude.ai/artifact/HLbVYda1atZmYiADcYyCeS`, `file_paths: [tr.mp4, en.mp4]` (mutlak).
3. `galeri.mjs` → ArtifactData `set`, `collection: videolar`, `doc_id: TARIH` (GTA: `gta6-TARIH`), `file_path: .../galeri-satir.json`.
4. Instagram'a `instagram-paylas.yml` (Actions) yükler, kurulum `KURULUM-INSTAGRAM.md`. YouTube/TikTok elle: istediğinde mp4'leri `SendUserFile` (display `attach`) ile tek tek gönder, zip'leme.
5. Commit + push yalnızca `claude/affectionate-hawking-t8ex5a`. Aynı videoyu galeriye iki kez yükleme.
