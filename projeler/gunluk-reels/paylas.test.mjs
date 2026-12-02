import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "./paylas/metin.mjs";
import { plan } from "./paylas/index.mjs";

const ic = JSON.parse(readFileSync(new URL("./icerik/2026-11-27.json", import.meta.url)));

test("YouTube başlığı ≤100 karakter ve #Shorts içerir", () => {
  for (const d of ["tr", "en"]) {
    const m = M.youtube(ic, d);
    assert.ok(m.title.length <= 100 && m.title.includes("#Shorts"));
    assert.ok(m.description.length <= 4900);
    assert.equal(m.defaultLanguage, d);
  }
});

test("TikTok metni ≤2200 karakter, etiketli", () => {
  for (const d of ["tr", "en"]) {
    assert.ok(M.tiktok(ic, d).length <= 2200 && M.tiktok(ic, d).includes("#fyp"));
  }
});

test("uzun metin kesilir", () => {
  const uzun = structuredClone(ic);
  uzun.tr.aciklama = "x".repeat(5000);
  assert.ok(M.tiktok(uzun, "tr").length <= 2200);
  assert.ok(M.youtube(uzun, "tr").description.length <= 4900);
});

test("plan: kimliği olmayan platform atlanır, paylaşılmış olan tekrar yüklenmez", () => {
  const env = { TT_CLIENT_KEY: "k", TT_CLIENT_SECRET: "s", TT_REFRESH_TOKEN: "t" };
  const p = plan(env, { "tiktok-tr": { tamam: true } });
  const k = Object.fromEntries(p.map((x) => [x.k, x]));
  assert.equal(k["youtube-tr"].atla, "kimlik bilgisi yok");
  assert.equal(k["youtube-en"].atla, "kimlik bilgisi yok");
  assert.equal(k["tiktok-tr"].atla, "zaten paylaşıldı");
  assert.equal(k["tiktok-en"].p, "tiktok");
  assert.ok(!p.some((x) => x.k.startsWith("instagram")));
  assert.equal(p.length, 4);
});
