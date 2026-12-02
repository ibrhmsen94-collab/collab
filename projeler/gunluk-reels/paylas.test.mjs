import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { instagram } from "./paylas/metin.mjs";
import { plan } from "./paylas/index.mjs";

const ic = JSON.parse(readFileSync(new URL("./icerik/2026-11-27.json", import.meta.url)));

test("Instagram metni ≤2200 karakter, etiketli", () => {
  for (const d of ["tr", "en"]) {
    const m = instagram(ic, d);
    assert.ok(m.length <= 2200 && m.includes("#") && m.includes(ic[d].baslik));
  }
  const uzun = structuredClone(ic);
  uzun.tr.aciklama = "x".repeat(5000);
  assert.ok(instagram(uzun, "tr").length <= 2200);
});

test("plan: kimlik yoksa atlanır, paylaşılmış olan tekrar yüklenmez", () => {
  assert.deepEqual(plan({}, {}).map((x) => x.atla), ["kimlik bilgisi yok", "kimlik bilgisi yok"]);
  const p = plan({ IG_USER_ID: "1", IG_ACCESS_TOKEN: "t" }, { "instagram-tr": { tamam: true } });
  assert.equal(p[0].atla, "zaten paylaşıldı");
  assert.equal(p[1].d, "en");
});
