# YAYIN KILAVUZU — en kolaydan en kapsamlıya

Her şey hazır. Sizin yapmanız gereken yalnız **hesap açmak, 1 dosyayı doldurmak, 1 zip yüklemek**.
(Hesap açma ve yayınlama size ait işlemlerdir; bu yüzden kuyrukta `ENGEL` olarak işaretli.)

## 0) Tek ayar dosyası: `store.config.json`
| Alan | Ne yazılır |
|---|---|
| `brand`, `contactEmail` | Marka adı (varsayılan Quietware) ve iletişim e-postası |
| `imprint.*` | Ad soyad, adres (Almanya'da Impressum zorunlu, § 5 DDG). `vatId` boşsa satır gizlenir |
| `apps.<id>.provider` | `none` (her şey ücretsiz) · `gumroad` · `lemonsqueezy` |
| `apps.<id>.productId` | Gumroad: ürün ayarlarındaki **product ID** · Lemon Squeezy: **product ID** (sayı) |
| `apps.<id>.storeId` | Yalnız Lemon Squeezy: mağaza ID (önerilir) |
| `apps.<id>.checkoutUrl` | Satın alma sayfası linki (https). Boşsa "Buy Pro" düğmesi gizlenir |
| `extension.*` | Chrome eklentisi için aynı alanlar + `chromeStoreUrl` |
| `printables.*` | Etsy/Gumroad ürün linkleri (boşsa düğme gizlenir) |

Sonra: `cd projeler/magaza-sitesi && npm run release` (Impressum/e-posta boşsa durur; denemek için `npm run build`) → `cikti/site.zip`, `cikti/listing-brochure.zip`, `cikti/chrome-store/*.png`.
Hatalı link/eksik productId varsa derleme durur ve nedenini söyler.

## 1) Siteyi yayınla (5 dk, ücretsiz) — ÖNERİLEN: Cloudflare Pages
1. dash.cloudflare.com → hesap aç → Workers & Pages → Create → Pages → **Upload assets**.
2. Proje adı `quietware` → `cikti/site.zip` dosyasını sürükle → Deploy.
3. Adres: `https://quietware.pages.dev` (kendi alan adınızı Custom domains'ten bağlayın).
- Alternatif: **Netlify Drop** (app.netlify.com/drop) — `dist/` klasörünü sürükle. Hesapsız yüklenen site kısa süre sonra silinir; ücretsiz hesapla "claim" edin.
- Alternatif: **GitHub Pages** — `dist/` içeriğini bir `gh-pages` dalına koyun (otomatik yayın kurulmadı, bilerek).
- `_headers` dosyası Netlify ve Cloudflare'de güvenlik başlıklarını ve service worker önbellek ayarını uygular.

## 2) Ödeme / lisans (15 dk) — ÖNERİLEN: Lemon Squeezy (AB KDV'sini satıcı adına öder)
**Lemon Squeezy**: Store aç → Products → New → fiyat (Vault 39 €, Days 19 €, LP Ledger 79 €, Brochure Pro 29 €) → **License keys: ON** (activation limit 3–5) → Publish → ürün ID + store ID + checkout linki → `store.config.json` → `npm run release` → yeniden yükle.
**Gumroad**: New product → Digital → fiyat → Settings'te **"Generate a unique license key per sale"** açık → product ID'yi kopyala → `provider: "gumroad"`.
Uygulama tarafı hazır: anahtar girilir, tarayıcıdan doğrudan doğrulanır, 7 günde bir yenilenir, internet yoksa 45 gün çalışmaya devam eder.

## 3) Basılabilir defterler (Etsy + Gumroad, 20 dk)
Dosyalar: `projeler/koleksiyoner-defterleri/cikti/paketler/*.zip` + görseller `cikti/gorseller/*.png`.
- **Gumroad** (en kolay): New product → Digital → zip yükle → kapak = görsel → fiyat → Publish.
- **Etsy**: Shop Manager → Add listing → Type: **Digital** → görseller → zip yükle → başlık/etiketler `koleksiyoner-defterleri/RAPOR.md`'den. (İlan başı 0,20 $.)
- Linkleri `printables` alanına yazıp siteyi yeniden derleyin.

## 4) Chrome Web Store (30 dk + inceleme 1–3 gün)
1. chrome.google.com/webstore/devconsole → geliştirici kaydı (**5 $ tek sefer**).
2. New item → `cikti/listing-brochure.zip` yükle.
3. Store listing: açıklama `nis-dijital-urunler/SATIS.md` §3; görseller `cikti/chrome-store/` (1280×800 ×3, 440×280 tanıtım).
4. Privacy: tek amaç "property listing → printable brochure"; izin gerekçeleri: `activeTab` (tıklanan sayfayı okumak), `scripting` (çıkarıcıyı çalıştırmak), `storage` (marka ayarları). Veri toplanmıyor. Gizlilik politikası URL: `https://<siteniz>/privacy.html`.
5. Ücretli Pro için `extension.provider` ayarlayıp yeniden derleyin ve zip'i güncelleyin (sürüm numarasını `manifest.json`'da artırın).

## 5) Duyuru (ücretsiz trafik)
- Vault: r/Watches, r/wine, WatchUSeek, Uhrforum.de · Days: r/digitalnomad, r/expats, Toytown Germany · LP Ledger: LinkedIn (family office / private markets grupları), Hacker News "Show HN".
- Product Hunt'a üçü birlikte "Quietware" olarak.

## Hızlı sıra
Impressum + e-postayı doldur → `npm run release` → Cloudflare Pages'e `provider: none` ile hemen yayınla → Lemon Squeezy hesabı onaylanınca ID'leri yaz, `npm run release` ve yeniden yükle → Etsy/Gumroad defterler → Chrome Web Store.
