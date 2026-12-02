// Instagram açıklaması (saf fonksiyon, test edilir).
const etiket = (e) => (e.startsWith("#") ? e : "#" + e.replace(/\s+/g, ""));
const kes = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "…");
// CC lisanslı görsellerin atfı (varsa)
const atif = (ic) => (Array.isArray(ic.gorselAtif) && ic.gorselAtif.length ? ["", "📷", ...new Set(ic.gorselAtif)] : []);

export function instagram(ic, dil) {
  const v = ic[dil];
  return kes([v.baslik, "", v.aciklama, "", `${v.cta} ➜`, "", v.kaynak, ...atif(ic), "", v.etiketler.map(etiket).join(" ")].join("\n"), 2200);
}
