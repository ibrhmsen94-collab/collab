// Ortak lisans modülü — Gumroad veya Lemon Squeezy lisans anahtarıyla "Pro" kilidi.
// Sunucu gerekmez: her iki API de tarayıcıdan CORS ile, API anahtarı olmadan çağrılabilir.
// config.provider === 'none' iken tüm özellikler açıktır (ücretsiz yayın için).
const DAY = 86400000;
export const RECHECK_DAYS = 7, GRACE_DAYS = 45;

export async function verifyKey(config, key, fetchFn = fetch) {
  key = String(key || '').trim();
  if (!key) return { ok: false, error: 'invalid' };
  // Ürün kimliği olmadan başka ürünün/mağazanın anahtarı kabul edilmesin
  if (config.provider !== 'none' && !String(config.productId || '').trim()) return { ok: false, error: 'invalid' };
  let res;
  try {
    if (config.provider === 'gumroad') {
      res = await fetchFn('https://api.gumroad.com/v2/licenses/verify', {
        method: 'POST',
        body: new URLSearchParams({ product_id: config.productId, license_key: key, increment_uses_count: 'false' }),
      });
    } else if (config.provider === 'lemonsqueezy') {
      res = await fetchFn('https://api.lemonsqueezy.com/v1/licenses/validate', {
        method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ license_key: key }),
      });
    } else return { ok: true };
  } catch {
    return { ok: false, error: 'network' };
  }
  // Yalnız açık bir red 'invalid' sayılır; çözülemeyen gövde (captive portal), 429 ve 5xx → 'network' (kayıtlı lisans korunur)
  if (res.status >= 500 || res.status === 429) return { ok: false, error: 'network' };
  let j;
  try { j = await res.json(); } catch { return { ok: false, error: 'network' }; }
  if (!j || typeof j !== 'object') return { ok: false, error: 'network' };
  if (config.provider === 'gumroad') {
    if (j.success !== true && j.success !== false) return { ok: false, error: 'network' };
    const p = j.purchase || {};
    const ok = j.success === true && !p.refunded && !p.chargebacked && !p.disputed && !p.subscription_ended_at && !p.subscription_failed_at && !p.subscription_cancelled_at;
    return ok ? { ok: true } : { ok: false, error: 'invalid' };
  }
  if (j.valid !== true && j.valid !== false) return { ok: false, error: 'network' };
  const st = j.license_key?.status;
  const ok = j.valid === true && st !== 'expired' && st !== 'disabled'
    && String(j.meta?.product_id) === String(config.productId)
    && (!config.storeId || String(j.meta?.store_id) === String(config.storeId));
  return ok ? { ok: true } : { ok: false, error: 'invalid' };
}

export function createLicense({ app, config = { provider: 'none' }, storage = globalThis.localStorage, fetchFn = (...a) => fetch(...a), now = () => Date.now() }) {
  const K = 'lic:' + app;
  const configured = !!config && config.provider !== 'none' && !!config.provider;
  const read = () => { try { return JSON.parse(storage.getItem(K)) || null; } catch { return null; } };
  const write = (v) => { try { v ? storage.setItem(K, JSON.stringify(v)) : storage.removeItem(K); } catch {} };
  return {
    configured,
    checkoutUrl: config?.checkoutUrl || '',
    isPro() {
      if (!configured) return true;
      const r = read();
      return !!(r && r.ok && now() - r.checkedAt < GRACE_DAYS * DAY);
    },
    async activate(key) {
      const v = await verifyKey(config, key, fetchFn);
      if (v.ok) write({ key: String(key).trim(), ok: true, checkedAt: now() });
      return v;
    },
    /** Kayıtlı anahtarı ara sıra yeniden doğrular; ağ hatasında dokunmaz, geçersizse siler. */
    async refresh() {
      const r = read();
      if (!configured || !r || now() - r.checkedAt < RECHECK_DAYS * DAY) return;
      const v = await verifyKey(config, r.key, fetchFn);
      if (v.ok) write({ ...r, checkedAt: now() });
      else if (v.error === 'invalid') write(null);
    },
    deactivate() { write(null); },
    maskedKey() { const r = read(); return r?.key ? r.key.slice(0, 4) + '…' + r.key.slice(-4) : ''; },
  };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeHttp = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };

/** Kilidi açma penceresi. s: { title, body, buy, enter, activate, cancel, invalid, network } */
export function openUnlockDialog(lic, s) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dlg unlock';
    const buy = safeHttp(lic.checkoutUrl);
    d.innerHTML = `<form method="dialog">
      <h2>${esc(s.title)}</h2><p>${esc(s.body)}</p>
      ${buy ? `<a class="buy" href="${esc(buy)}" target="_blank" rel="noopener">${esc(s.buy)}</a>` : ''}
      <label>${esc(s.enter)}<input name="key" autocomplete="off" spellcheck="false"></label>
      <p class="err" role="alert"></p>
      <div class="actions"><span class="grow"></span><button value="cancel" formnovalidate>${esc(s.cancel)}</button><button class="primary" value="ok">${esc(s.activate)}</button></div>
    </form>`;
    document.body.appendChild(d);
    const form = d.querySelector('form'), err = d.querySelector('.err');
    form.addEventListener('submit', async (e) => {
      if (e.submitter?.value !== 'ok') return;
      e.preventDefault();
      err.textContent = '…';
      const v = await lic.activate(form.key.value);
      if (v.ok) { d.close('ok'); return; }
      err.textContent = v.error === 'network' ? s.network : s.invalid;
    });
    d.addEventListener('close', () => { const ok = d.returnValue === 'ok'; d.remove(); resolve(ok); });
    d.showModal();
  });
}
