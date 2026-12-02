// Instagram API (Instagram Login) istemcisi: Reels yükle + uzun ömürlü token yenile.
// Gizli değerler yalnızca ortam değişkeninden (GitHub Secrets) gelir; hiçbiri loglanmaz.
import { readFileSync, statSync } from "node:fs";

const IG = "https://graph.instagram.com/v23.0";
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function istek(url, opt = {}, ad = "istek") {
  const r = await fetch(url, opt);
  const metin = await r.text();
  let json = null;
  try { json = metin ? JSON.parse(metin) : null; } catch {}
  if (!r.ok) throw new Error(`${ad} başarısız (HTTP ${r.status}): ${metin.slice(0, 400)}`);
  return { r, json };
}

export async function tokenYenile(token) {
  const { json } = await istek(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`, {}, "Instagram token yenile");
  return json.access_token;
}

export async function reelsYukle(token, kullaniciId, dosya, aciklama) {
  const boyut = statSync(dosya).size;
  const { json: kap } = await istek(`${IG}/${kullaniciId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ media_type: "REELS", upload_type: "resumable", caption: aciklama, share_to_feed: "true", access_token: token }),
  }, "Instagram kapsayıcı");
  await istek(kap.uri, { method: "POST", headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(boyut) }, body: readFileSync(dosya) }, "Instagram yükle");
  for (let i = 0; i < 60; i++) {
    await bekle(10000);
    const { json } = await istek(`${IG}/${kap.id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`, {}, "Instagram durum");
    if (json.status_code === "FINISHED") break;
    if (json.status_code === "ERROR" || json.status_code === "EXPIRED") throw new Error(`Instagram işleme hatası: ${json.status || json.status_code}`);
    if (i === 59) throw new Error("Instagram işleme 10 dakikada bitmedi");
  }
  const { json: yay } = await istek(`${IG}/${kullaniciId}/media_publish`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: kap.id, access_token: token }),
  }, "Instagram yayınla");
  return { id: yay.id };
}
