# Ofis kuralları
- Dil: Türkçe. Kısa yanıt, gereksiz açıklama yok.
- İş kuyruğu: `projeler/KUYRUK.md`. Her proje bir başlık; durum: `BEKLIYOR` → `DEVAM` → `BITTI` / `ENGEL`.
- Her projenin çıktısı `projeler/<proje-adi>/` altında; kısa rapor `projeler/<proje-adi>/RAPOR.md`.
- Akış: `gelistirici` ajanı uygular → `denetci` ajanı inceler → düzeltme → commit.
- Kuyruk boşsa hiçbir şey yapma, hemen bitir (token tasarrufu).
- Git: commit ve push otomatik izinlidir (kullanıcının kalıcı izni). İş bitince onay sormadan commit et ve oturumun çalışma dalına push et. Push reddedilirse `git fetch` + merge yapıp tekrar dene.
- Ana dal `main`. Oturum başında hook `origin/main`'i otomatik birleştirir. İş bitip push edilince onay sormadan `main`'e PR aç.
- Silme, yayınlama, ücretli/dış servis gerektiren adımlarda dur, `ENGEL` yaz ve nedenini belirt.
- Test atlama/devre dışı bırakma yok; başarısız test raporlanır.
