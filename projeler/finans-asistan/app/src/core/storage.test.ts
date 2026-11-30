import { DEFAULT_WATCHLIST, defaultData, parseData, parseSecure, serverUrlError } from './storage';

describe('kalıcı veri', () => {
  it('boş/bozuk veride varsayılan', () => {
    expect(parseData(null, 'tr')).toEqual(defaultData('tr'));
    expect(parseData('{bad', 'en').settings.lang).toBe('en');
    expect(parseData('[]', 'de').watchlist).toEqual(DEFAULT_WATCHLIST);
  });
  it('varsayılan para birimi EUR, sanal 10.000', () => {
    const d = defaultData('en');
    expect(d.settings.currency).toBe('EUR');
    expect(d.account.cash).toBe(10_000);
  });
  it('geçersiz alanlar ayıklanır', () => {
    const d = parseData(JSON.stringify({
      settings: { lang: 'fr', riskProfile: 'yolo', pollSec: 1, notifications: 'yes' },
      watchlist: ['aapl', 'AAPL', '../x', 5],
      account: { cash: -5, positions: [{ symbol: 'AAPL', qty: 1, avgPrice: 1 }, { symbol: 'X', qty: -1, avgPrice: 1 }] },
      alerts: [{ id: 'a', kind: 'price_above', threshold: 1, active: true }, { id: 'b', kind: 'evil', threshold: 1 }],
    }), 'tr');
    expect(d.settings).toEqual({ lang: 'tr', currency: 'EUR', riskProfile: 'balanced', notifications: false, pollSec: 30 });
    expect(d.watchlist).toEqual(['AAPL']);
    expect(d.account.cash).toBe(10_000);
    expect(d.account.positions).toHaveLength(1);
    expect(d.alerts.map((a) => a.id)).toEqual(['a']);
  });
  it('güvenli ayarlar: yalnız http(s) adres', () => {
    expect(parseSecure(JSON.stringify({ serverUrl: 'javascript:alert(1)', biometricLock: true }), 'http://d').serverUrl).toBe('http://d');
    expect(parseSecure(JSON.stringify({ serverUrl: 'https://api.example.com' }), 'http://d')).toEqual({ serverUrl: 'https://api.example.com', biometricLock: false, deviceToken: undefined });
    expect(parseSecure('{x', 'http://d').biometricLock).toBe(false);
  });
});

describe('sunucu adresi doğrulaması', () => {
  it('https zorunlu; http yalnız localhost', () => {
    expect(serverUrlError('https://api.example.com')).toBeNull();
    expect(serverUrlError('http://localhost:8787')).toBeNull();
    expect(serverUrlError('http://127.0.0.1:8787')).toBeNull();
    expect(serverUrlError('http://api.example.com')).toBe('https_required');
    expect(serverUrlError('http://192.168.1.5:8787')).toBe('https_required');
    for (const bad of ['javascript:alert(1)', 'ftp://x', 'https://user:pw@x.com', 'https://x.com/?a=1', 'nonsense']) expect(serverUrlError(bad)).toBe('invalid');
  });
  it('kayıtlı güvensiz adres varsayılana döner', () => {
    expect(parseSecure(JSON.stringify({ serverUrl: 'http://evil.example.com' }), 'http://localhost:8787').serverUrl).toBe('http://localhost:8787');
  });
});
