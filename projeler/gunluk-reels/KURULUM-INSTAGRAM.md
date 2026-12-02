# Instagram otomatik paylaşım kurulumu (bir kerelik, ≈15 dk)

Sistem: `.github/workflows/instagram-paylas.yml` her gün 18:07'de (İstanbul) ve çalışma dalına her push'ta, son 3 günün
paylaşılmamış TR+EN videolarını aipluspremium hesabına Reels olarak yükler. Açıklama `paylas/metin.mjs` ile üretilir.
Anahtarlar yalnızca GitHub Secrets'ta durur: depo → Settings → Secrets and variables → Actions → New repository secret.

1. Instagram uygulaması → Ayarlar → Hesap türü ve araçlar → **Profesyonel hesaba geç** (İçerik üreticisi ya da İşletme).
2. developers.facebook.com → **My Apps → Create App** → kullanım: **Other** → tür: **Business**.
3. Uygulamaya **Instagram** ürününü ekle → **API setup with Instagram login**.
4. **Generate access tokens → Add account** → aipluspremium ile giriş, izinleri onayla
   (`instagram_business_basic`, `instagram_business_content_publish`).
5. Hesabın yanındaki **Generate token** → çıkan değeri `IG_ACCESS_TOKEN` secret'ı yap.
6. Aynı satırdaki sayısal **Instagram user ID**'yi `IG_USER_ID` secret'ı yap.
7. (İsteğe bağlı, önerilir) Token 60 günlüktür; otomatik yenilenmesi için github.com → Settings → Developer settings →
   Fine-grained tokens → yalnızca `collab` deposu, **Secrets: Read and write** → değeri `GH_PAT` secret'ı yap.

Uygulama "Development" modunda kalabilir; kendi hesabın için Meta onayı gerekmez.
Deneme: GitHub → Actions → **Instagram paylaş** → Run workflow → **kuru** işaretli (hiçbir şey yüklemez, planı gösterir).
Zamanlı çalışma için bu workflow dosyasının `main` dalında da bulunması gerekir (GitHub kuralı).
