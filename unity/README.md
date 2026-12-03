# Sandık Devir (Unity)

Top atıp sandık kulelerini devirdiğin 3B fizik oyunu. Tüm oyun kodla kuruluyor: sahne, modeller, dokular, sesler ve arayüz. Proje harici model, ses ya da paket gerektirmiyor.

## Kurulum

1. **Unity Hub**'da Unity 6 (6000.0 LTS veya daha yeni) kur. Android için kurulumda **Android Build Support** modülünü (OpenJDK ve Android SDK/NDK dahil) seç.
2. Unity Hub > **New project** > **Universal 3D** şablonu ile yeni bir proje oluştur.
3. Bu klasördeki `Assets/SandikDevir` klasörünü yeni projenin `Assets` klasörüne kopyala.
4. Unity açılınca betikler derlenir ve `Assets/SandikDevir/Materials` otomatik oluşur.
5. Menüden **Sandık Devir > Oyun sahnesini aç**, sonra **Play**.

Herhangi bir sahnede Play'e basmak da oyunu başlatır; şablonun kendi kamerası ve ışığı kapatılır.

## Android

- **Sandık Devir > Android APK oluştur**: Telefona elden kurulacak APK'yı `Builds/Android/SandikDevir.apk` olarak üretir.
- **Sandık Devir > Android App Bundle oluştur (Play Store)**: Play Store için AAB üretir. Önce *Project Settings > Player > Android > Publishing Settings* bölümünden kendi keystore'unu seçmelisin.

Derleme menüsü şu ayarları kendisi uygular:
- Paket adı `com.sandikdevir.game`, sürüm 3.0, dikey ekran.
- IL2CPP derleyici, ARM64 mimarisi (Play Store'un istediği).
- En düşük Android 7.0 (API 24), hedef olarak kurulu en yeni API.
- İnternet ve depolama izni yok, şifresiz HTTP kapalı, çentikli ekranlarda tam ekran.
- Uygulama simgesi.

## Oyun

- **Zorluk:** Kolay / Normal / Zor. Top sayısını, top ağırlığını ve puan çarpanını değiştirir.
- **Diller:** Türkçe, İngilizce, Almanca. İlk açılışta cihaz diline göre seçilir.
- **Ayarlar:** Grafik kalitesi (gölge, post-processing, kenar yumuşatma), ses seviyesi, titreşim, ilerlemeyi sıfırlama.
- **Bölümler:** 14 farklı dizilim; sonrasında büyüyerek tekrar eder.
- **Blok türleri:**
  - Renkli sandık.
  - Ağır taş sandık (5. bölümden itibaren).
  - Patlayan sandık (3. bölümden itibaren). Yakındakileri fırlatır ve zincirleme patlar.
  - Uzun tahta.
- **Toplar:** Sürekli çarpışma algılaması kullanıyor (ContinuousDynamic, 90 Hz fizik), bu yüzden sandıkların içinden geçmez.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `Scripts/Runtime/SandikGame.cs` | Sahne, kamera, top makinesi, fizik, bölüm akışı, efektler |
| `Scripts/Runtime/Levels.cs` | 14 dizilim, blok türleri, bölüm üretimi |
| `Scripts/Runtime/GameUI.cs` | HUD, menü, ayarlar ve sonuç kartı (uGUI) |
| `Scripts/Runtime/Sfx.cs` | Kodla üretilen sesler |
| `Scripts/Runtime/Procedural.cs` | Yuvarlatılmış sandık modeli, dokular, simge |
| `Scripts/Runtime/Loc.cs` | Çeviriler, kayıtlı ayarlar, zorluk tablosu |
| `Scripts/Runtime/GameAssets.cs` | Derlemeye giren URP materyal şablonları |
| `Scripts/Editor/SandikDevirEditor.cs` | Menü: sahne, Android ayarları, APK/AAB derleme |
