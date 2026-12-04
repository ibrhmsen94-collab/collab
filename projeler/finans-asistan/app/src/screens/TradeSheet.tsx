import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fxSymbolsFor, toEurFactor } from '../../../shared/fx';
import { PROFILES, type Finding } from '../../../shared/risk';
import type { Pretrade } from '../api/types';
import { fmtMoney, fmtNum, fmtPct, fmtPrice, parseDecimal } from '../core/format';
import { applyTrade } from '../core/portfolio';
import { useQuotes } from '../hooks';
import type { T, TKey } from '../i18n';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Banner, Button, Field, LevelBadge, Section, Segmented, SwitchRow, success, warnHaptic } from '../ui/kit';

/** Risk bulgusunu kullanıcının dilinde, parametreleri biçimlendirerek gösterir. */
export function findingText(t: T, f: Finding, fmt: (n: number) => string): string {
  const p: Record<string, string | number> = { ...(f.params ?? {}) };
  if (typeof p.suggestedStop === 'number') p.suggestedStop = fmt(p.suggestedStop);
  const key = `risk.${f.code}` as TKey;
  const s = t(key, p);
  return s === key ? f.message : s;
}

export function TradeSheet({ symbol, side, onClose }: { symbol: string; side: 'buy' | 'sell'; onClose: () => void }) {
  const { t, lang, api, data, update } = useStore();
  const c = useColors();
  const pos = data.account.positions.find((p) => p.symbol === symbol);
  // Önce sembol, sonra teklifteki para biriminin kuru (bilinmeyen sonekler için de doğru kur)
  const base = useQuotes([symbol]);
  const q = base.quotes.get(symbol);
  const fxq = useQuotes(fxSymbolsFor([q?.currency || pos?.currency || '']));
  const quotes = useMemo(() => new Map([...base.quotes, ...fxq.quotes]), [base.quotes, fxq.quotes]);
  const [qty, setQty] = useState(side === 'sell' && pos ? String(pos.qty) : '');
  const [stop, setStop] = useState(pos?.stopLoss ? String(pos.stopLoss) : '');
  const [take, setTake] = useState('');
  const [lev, setLev] = useState(1);
  const [check, setCheck] = useState<Pretrade | null>(null);
  const [ack, setAck] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const qn = parseDecimal(qty);
  const sn = stop ? parseDecimal(stop) : undefined;
  const tn = take ? parseDecimal(take) : undefined;
  // Kur yoksa 1 varsayılmaz: işlem engellenir (risk kontrolü de fx_unavailable döner)
  const fx = q ? toEurFactor(q.currency, quotes) : null;
  const cur = q?.currency ?? pos?.currency ?? 'USD';
  const invalid = qn == null || qn <= 0 || sn === null || tn === null;
  const reset = () => { setCheck(null); setAck(false); setMsg(null); };

  const runCheck = async () => {
    if (invalid || !q) {
      setMsg({ ok: false, text: t('trade.err.invalid') });
      return;
    }
    setBusy(true);
    try {
      const r = await api.pretrade({
        symbol, side, qty: qn as number, price: q.price, stopLoss: sn ?? undefined, takeProfit: tn ?? undefined, leverage: lev > 1 ? lev : undefined,
        positions: data.account.positions.map((p) => ({ symbol: p.symbol, qty: p.qty, avgPrice: p.avgPrice, stopLoss: p.stopLoss })),
        cash: data.account.cash, profile: data.settings.riskProfile,
      });
      setCheck(r);
      setAck(false);
      if (r.level !== 'info') warnHaptic();
    } catch {
      setMsg({ ok: false, text: t('trade.err.invalid') });
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!check || !q || qn == null) return;
    if (lev > 1) return setMsg({ ok: false, text: t('trade.err.leverage') });
    if (fx == null || check.fxToEur == null) return setMsg({ ok: false, text: t('trade.err.fx') });
    const r = applyTrade(data.account, { id: `tr-${Date.now()}`, symbol, side, qty: qn, price: q.price, currency: q.currency, fxToEur: fx, stopLoss: sn ?? undefined, takeProfit: tn ?? undefined, time: Date.now() });
    if (!r.ok) return setMsg({ ok: false, text: t(`trade.err.${r.error}`) });
    update((d) => {
      const alerts = [...d.alerts];
      // Stop-loss / take-profit girildiyse otomatik alarm
      if (side === 'buy' && sn) alerts.push({ id: `al-${Date.now()}-s`, kind: 'stop_loss', symbol, threshold: sn, active: true, once: true });
      if (side === 'buy' && tn) alerts.push({ id: `al-${Date.now()}-t`, kind: 'take_profit', symbol, threshold: tn, active: true, once: true });
      return { ...d, account: r.account, alerts };
    });
    success();
    setMsg({ ok: true, text: t('trade.done') });
    setTimeout(onClose, 600);
  };

  const L = PROFILES[data.settings.riskProfile];
  const canConfirm = !!check && check.allowed && (check.level === 'info' || ack) && lev === 1 && !busy;
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" transparent={false} onRequestClose={onClose} visible>
      <View style={{ flex: 1, backgroundColor: c.bg }} testID="trade-sheet">
        <View style={[s.bar, { borderBottomColor: c.separator }]}>
          <Pressable testID="trade-cancel" accessibilityRole="button" onPress={onClose} hitSlop={10}><Text style={[ty.body, { color: c.primary }]}>{t('common.cancel')}</Text></Pressable>
          <Text style={[ty.headline, { color: c.text }]}>{t(side === 'buy' ? 'trade.buy' : 'trade.sell', { symbol })}</Text>
          <View style={{ width: 60 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Banner level="info">{t('trade.paper')}</Banner>
          <Section>
            <Field label={t('trade.price')} value={fmtPrice(lang, q?.price, cur)} editable={false} />
            <Field testID="trade-qty" label={t('trade.qty')} value={qty} onChangeText={(v) => { setQty(v); reset(); }} placeholder="0" />
            {side === 'buy' ? <Field testID="trade-stop" label={t('trade.stop')} value={stop} onChangeText={(v) => { setStop(v); reset(); }} placeholder={t('trade.optional')} /> : null}
            {side === 'buy' ? <Field testID="trade-take" label={t('trade.take')} value={take} onChangeText={(v) => { setTake(v); reset(); }} placeholder={t('trade.optional')} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, paddingLeft: 16 }}>
              <Text style={[ty.body, { color: c.text, width: 130 }]}>{t('trade.notional')}</Text>
              <Text testID="trade-notional" style={[ty.body, ty.mono, { color: c.text, flex: 1, textAlign: 'right' }]}>{qn && q ? `${fmtPrice(lang, qn * q.price, cur)}${fx != null ? ` ≈ ${fmtMoney(lang, qn * q.price * fx)}` : ''}` : '–'}</Text>
            </View>
          </Section>
          {side === 'buy' ? (
            <Section header={t('trade.leverage')} footer={t('trade.leverageNote')}>
              <View style={{ padding: 8 }}>
                <Segmented testID="lev" value={lev} onChange={(v) => { setLev(v); reset(); }} options={[1, 2, 5].map((v) => ({ value: v, label: `${v}×` }))} />
              </View>
            </Section>
          ) : null}
          <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
            <Button testID="trade-check" kind="tinted" label={t('trade.check')} onPress={runCheck} disabled={busy || invalid} />
          </View>
          {check ? (
            <Section header={`${t('level.' + check.level as TKey)} · ${t('set.riskProfile')}: ${t(`profile.${data.settings.riskProfile}`)}`} footer={check.disclaimer && t('risk.disclaimer')}>
              <View testID="trade-findings">
                {check.findings.map((f, i) => (
                  <View key={f.code + i} style={[s.finding, { borderBottomColor: c.separator }]}>
                    <LevelBadge level={f.level} />
                    <Text testID={`finding-${f.code}`} style={[ty.subhead, { color: c.text, flex: 1 }]}>{findingText(t, f, (n) => fmtPrice(lang, n / (check.fxToEur || 1), cur))}</Text>
                  </View>
                ))}
              </View>
              {check.riskPct != null ? <Text style={[ty.footnote, s.note, { color: c.muted }]}>{t('trade.riskOf', { pct: fmtPct(lang, check.riskPct * 100, false) })}</Text> : null}
              {side === 'buy' && check.suggestedStop != null && !sn ? (
                <View style={[s.note, { flexDirection: 'row', alignItems: 'center' }]}>
                  <Text style={[ty.footnote, { color: c.muted, flex: 1 }]}>{t('trade.suggestedStop', { price: fmtPrice(lang, check.suggestedStop, cur) })}</Text>
                  <Button testID="use-stop" small kind="tinted" label={t('trade.useSuggested')} onPress={() => { setStop(String(Math.round((check.suggestedStop as number) * 100) / 100)); setCheck(null); }} />
                </View>
              ) : null}
              {check.maxQtyByRisk != null ? <Text testID="trade-maxqty" style={[ty.footnote, s.note, { color: c.muted }]}>{t('trade.maxQty', { qty: fmtNum(lang, check.maxQtyByRisk, 4) })} ({fmtPct(lang, L.maxRiskPerTrade * 100, false)})</Text> : null}
              {check.allowed && check.level === 'warning' ? <SwitchRow testID="trade-ack" title={t('trade.ack')} value={ack} onChange={setAck} last /> : null}
              {!check.allowed ? <Text testID="trade-blocked" style={[ty.subhead, s.note, { color: c.critical, fontWeight: '600' }]}>{t('trade.blocked')}</Text> : null}
            </Section>
          ) : null}
          {msg ? <Text testID="trade-msg" style={[ty.subhead, { color: msg.ok ? c.up : c.down, textAlign: 'center', marginTop: 12 }]}>{msg.text}</Text> : null}
          <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
            <Button testID="trade-confirm" kind={side === 'buy' ? 'up' : 'down'} label={t('trade.confirm')} onPress={confirm} disabled={!canConfirm} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  finding: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, paddingRight: 16, marginLeft: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  note: { marginHorizontal: 16, marginVertical: 8 },
});
