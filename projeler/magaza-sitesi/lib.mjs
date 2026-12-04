// Saf yardımcılar (test edilebilir)
export const PROVIDERS = ['none', 'gumroad', 'lemonsqueezy'];
export const httpsOrEmpty = (u, where) => { if (u && !/^https:\/\/[^\s"'<>]+$/.test(u)) throw new Error(`${where}: https:// ile başlayan geçerli bir link olmalı`); return u || ''; };
export function licenseOf(c, where) {
  if (!PROVIDERS.includes(c.provider)) throw new Error(`${where}: provider ${PROVIDERS.join('|')} olmalı`);
  if (c.provider !== 'none' && !String(c.productId || '').trim()) throw new Error(`${where}: provider '${c.provider}' için productId zorunlu`);
  return { provider: c.provider, productId: String(c.productId || '').trim(), storeId: String(c.storeId || '').trim(), checkoutUrl: httpsOrEmpty(c.checkoutUrl, where) };
}
export function injectConfig(src, lic) {
  const line = `export const LICENSE = ${JSON.stringify(lic)};`;
  if (!/^export const LICENSE = .*;$/m.test(src)) throw new Error('config.js içinde LICENSE satırı yok');
  return src.replace(/^export const LICENSE = .*;$/m, () => line);
}
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function render(html, vars) {
  for (const [k, v] of Object.entries(vars)) if (!v) html = html.replace(new RegExp(`<(a|p)\\b[^>]*data-need="${k.replace('.', '\\.')}"[^>]*>[\\s\\S]*?</\\1>`, 'g'), '');
  html = html.replace(/ data-need="[^"]*"/g, '');
  return html.replace(/\{\{([\w.]+)\}\}/g, (m, k) => { if (!(k in vars)) throw new Error(`bilinmeyen yer tutucu ${m}`); return esc(vars[k]); });
}


/** Yayına çıkmadan doldurulması gereken yer tutucular (Impressum, e-posta) */
export function placeholders(cfg) {
  const bad = [];
  const chk = (k, v) => { v = String(v ?? ''); if (!v.trim() || /\[[^\]]*\]/.test(v) || /@example\.(com|org)$/i.test(v)) bad.push(k); };
  chk('contactEmail', cfg.contactEmail);
  for (const k of ['name', 'street', 'city']) chk(`imprint.${k}`, cfg.imprint?.[k]);
  return bad;
}
