import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkAlerts, toInbox } from '../core/alerts';
import { fmtNum, fmtTime, parseDecimal } from '../core/format';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Field, LevelBadge, Row, Section } from '../ui/kit';

export function AlertCenter({ onClose }: { onClose: () => void }) {
  const { t, lang, data, update, api } = useStore();
  const c = useColors();
  const [dd, setDd] = useState('');
  const [busy, setBusy] = useState(false);

  const checkNow = async () => {
    setBusy(true);
    try {
      const now = Date.now();
      const res = await checkAlerts(data.alerts, data.valueHistory, { quotes: (s) => api.quotes(s), history: (s, r) => api.history(s, r) }, now);
      const inbox = toInbox(res.triggered, t, lang, now, res.currency);
      update((d) => ({ ...d, alerts: res.alerts, inbox: [...inbox, ...d.inbox].slice(0, 100) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }} testID="alert-center">
        <View style={[s.bar, { borderBottomColor: c.separator }]}>
          <View style={{ width: 60 }} />
          <Text style={[ty.headline, { color: c.text }]}>{t('alert.center')}</Text>
          <Pressable testID="alerts-close" accessibilityRole="button" onPress={() => { update((d) => ({ ...d, inbox: d.inbox.map((i) => ({ ...i, read: true })) })); onClose(); }} hitSlop={10}>
            <Text style={[ty.headline, { color: c.primary }]}>{t('common.done')}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <Section header={t('alert.recent')}>
            {data.inbox.slice(0, 30).map((i, k, arr) => (
              <View key={i.id} testID="inbox-item" style={[s.item, k < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator }]}>
                <LevelBadge level={i.level} />
                <View style={{ flex: 1 }}>
                  <Text style={[ty.subhead, { color: c.text, fontWeight: i.read ? '400' : '600' }]}>{i.body}</Text>
                  <Text style={[ty.caption, { color: c.muted }]}>{fmtTime(lang, i.time)}</Text>
                </View>
              </View>
            ))}
            {!data.inbox.length ? <Row title={<Text style={[ty.subhead, { color: c.muted }]}>{t('alert.inboxEmpty')}</Text>} last /> : null}
          </Section>
          <Section>
            <Row testID="alerts-check" title={busy ? t('common.loading') : t('alert.checkNow')} onPress={() => void checkNow()} />
            {data.inbox.length ? <Row title={t('alert.clear')} destructive onPress={() => update((d) => ({ ...d, inbox: [] }))} last /> : null}
          </Section>
          <Section header={t('alert.myAlerts')} footer={t('alert.bgNote')}>
            {data.alerts.map((a) => (
              <Row key={a.id} testID={`alert-${a.kind}`} title={`${a.symbol ?? t('tab.portfolio')} · ${t(`alert.kind.${a.kind}`)} ${fmtNum(lang, a.threshold, 4)}`} subtitle={a.active ? undefined : t('common.off')}
                right={<Pressable accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => update((d) => ({ ...d, alerts: d.alerts.filter((x) => x.id !== a.id) }))} hitSlop={10}><Text style={{ color: c.down }}>{t('common.delete')}</Text></Pressable>} />
            ))}
            {!data.alerts.length ? <Row title={<Text style={[ty.subhead, { color: c.muted }]}>{t('alert.none')}</Text>} /> : null}
            <Field testID="dd-threshold" label={t('alert.kind.portfolio_drawdown')} value={dd} onChangeText={setDd} placeholder="10" />
            <Row testID="dd-create" title={t('alert.create')} onPress={() => {
              const v = parseDecimal(dd);
              if (v == null || v <= 0 || v >= 100) return;
              update((d) => ({ ...d, alerts: [...d.alerts, { id: `al-${Date.now()}`, kind: 'portfolio_drawdown', threshold: v, active: true, cooldownMs: 86_400_000 }] }));
              setDd('');
            }} last />
          </Section>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  item: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, paddingRight: 16, marginLeft: 16 },
});
