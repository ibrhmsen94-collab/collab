import { DICTS, LANGS, placeholders, translator } from './i18n';

describe('i18n', () => {
  const en = Object.keys(DICTS.en).sort();
  it.each(LANGS)('%s: anahtar kümesi İngilizce ile aynı', (l) => {
    expect(Object.keys(DICTS[l]).sort()).toEqual(en);
  });
  it.each(LANGS)('%s: boş çeviri yok', (l) => {
    for (const [k, v] of Object.entries(DICTS[l])) expect([k, v.trim().length > 0]).toEqual([k, true]);
  });
  it.each(LANGS)('%s: yer tutucular eşleşir', (l) => {
    for (const k of en) expect([k, placeholders(DICTS[l][k as keyof typeof DICTS.en])]).toEqual([k, placeholders(DICTS.en[k as keyof typeof DICTS.en])]);
  });
  it('parametre yerleştirme', () => {
    expect(translator('tr')('trade.buy', { symbol: 'AAPL' })).toBe('AAPL Al');
    expect(translator('de')('common.source', { source: 'X', time: 'Y' })).toBe('Quelle: X · Y');
  });
  it('tüm risk bulgusu kodlarının çevirisi var', () => {
    const codes = ['invalid_input', 'leverage_blocked', 'leverage_warning', 'sell_exceeds_holding', 'sell_ok', 'insufficient_cash', 'no_stop', 'stop_above_price', 'stop_too_tight', 'risk_too_high', 'risk_high', 'risk_ok', 'poor_reward_risk', 'concentration_critical', 'concentration', 'category_concentration', 'high_correlation', 'empty', 'low_diversification', 'position_overweight', 'category_overweight', 'high_avg_correlation', 'high_volatility', 'drawdown_critical', 'drawdown_warning', 'few_stops', 'low_cash', 'fx_unavailable'];
    for (const c of codes) expect(en).toContain(`risk.${c}`);
  });
  it('garanti/kesin kazanç vaadi içermez', () => {
    for (const l of LANGS) for (const v of Object.values(DICTS[l])) expect(v).not.toMatch(/guaranteed (profit|return)|garantili kazanç|garantierte(n)? (Gewinn|Rendite)|risk-free|risksiz/i);
  });
});
