#!/usr/bin/env node
// Günün TR+EN videolarını Instagram'a (Reels) yükler.
// Kullanım: node paylas/index.mjs TARIH [--kuru]   (--kuru: hiçbir şey yüklemez, planı yazdırır)
// Ortam: IG_USER_ID IG_ACCESS_TOKEN (GitHub Secrets). Yoksa atlanır.
// Sonuç cikti/TARIH/PAYLASIM-DURUM.json'a yazılır; başarıyla yüklenen tekrar yüklenmez.
// Yenilenen token YENI_IG_TOKEN dosyasına yazılır (Action bunu GitHub Secrets'a geri kaydeder).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { instagram } from "./metin.mjs";
import * as IG from "./instagram.mjs";
import { veriKok } from "../kanal.mjs";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
const DILLER = ["tr", "en"];

export function plan(env, durum, dir) {
  const hazir = !!(env.IG_USER_ID && env.IG_ACCESS_TOKEN);
  return DILLER.map((d) => {
    const k = `instagram-${d}`;
    if (!hazir) return { k, atla: "kimlik bilgisi yok" };
    if (durum[k]?.tamam) return { k, atla: "zaten paylaşıldı" };
    if (dir && !existsSync(join(dir, `reels-${dir.split("/").pop()}-${d}.mp4`))) return { k, atla: "video yok" };
    return { k, d };
  });
}

async function main() {
  const args = process.argv.slice(2);
  const tarih = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
  if (!tarih) { console.error("Kullanım: node paylas/index.mjs TARIH [--kuru]"); process.exit(1); }
  const VERI = veriKok();
  const ic = JSON.parse(readFileSync(join(VERI, "icerik", `${tarih}.json`), "utf8"));
  const dir = join(VERI, "cikti", tarih);
  const durumYol = join(dir, "PAYLASIM-DURUM.json");
  const durum = existsSync(durumYol) ? JSON.parse(readFileSync(durumYol, "utf8")) : {};
  const env = process.env;
  const isler = plan(env, durum, dir);
  for (const i of isler) console.log(i.atla ? `- ${i.k}: atlandı (${i.atla})` : `- ${i.k}: yüklenecek`);
  if (args.includes("--kuru")) return;

  let token = null, hata = 0;
  for (const i of isler.filter((x) => !x.atla)) {
    if (!token) {
      token = env.IG_ACCESS_TOKEN;
      try { const y = await IG.tokenYenile(token); if (y) { token = y; writeFileSync(join(KOK, "YENI_IG_TOKEN"), y); } }
      catch (e) { console.warn("Instagram token yenilenemedi, mevcut token kullanılıyor:", e.message); }
    }
    try {
      const sonuc = await IG.reelsYukle(token, env.IG_USER_ID, join(dir, `reels-${tarih}-${i.d}.mp4`), instagram(ic, i.d));
      durum[i.k] = { tamam: true, zaman: new Date().toISOString(), ...sonuc };
      console.log(`✓ ${i.k}`, JSON.stringify(sonuc));
    } catch (e) {
      hata++;
      durum[i.k] = { tamam: false, zaman: new Date().toISOString(), hata: e.message.slice(0, 500) };
      console.error(`✗ ${i.k}: ${e.message}`);
    }
    writeFileSync(durumYol, JSON.stringify(durum, null, 2));
  }
  if (hata) process.exit(3);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
