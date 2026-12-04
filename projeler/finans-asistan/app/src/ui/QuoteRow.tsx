import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { findAsset, resolveAsset } from '../../../shared/catalog';
import type { Quote } from '../../../shared/types';
import { fmtPrice } from '../core/format';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Sparkline } from './Chart';
import { ChangePill, tap } from './kit';

/** Apple Stocks tarzı satır: sembol/ad, gün içi sparkline, fiyat ve değişim kutusu. */
export const QuoteRow = memo(function QuoteRow({ symbol, quote, onPress, last, right }: { symbol: string; quote?: Quote; onPress: (s: string) => void; last?: boolean; right?: React.ReactNode }) {
  const c = useColors();
  const { api, lang } = useStore();
  const [spark, setSpark] = useState<number[]>([]);
  useEffect(() => {
    let alive = true;
    api.history(symbol, '1d').then((h) => alive && setSpark(h.candles.map((x) => x.c)), () => undefined);
    return () => {
      alive = false;
    };
  }, [api, symbol, quote?.time]);
  const name = findAsset(symbol)?.name ?? symbol;
  // Endekslerde para birimi simgesi gösterilmez (puan)
  const cur = resolveAsset(symbol)?.category === 'index' ? undefined : quote?.currency;
  const prev = quote ? quote.price - quote.change : undefined;
  return (
    <Pressable
      testID={`row-${symbol}`}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${fmtPrice(lang, quote?.price, cur)}`}
      onPress={() => { tap(); onPress(symbol); }}
      style={({ pressed }) => [pressed && { backgroundColor: c.fill }]}
    >
      <View style={[s.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[ty.headline, { color: c.text }]} numberOfLines={1}>{symbol}</Text>
          <Text style={[ty.footnote, { color: c.muted }]} numberOfLines={1}>{name}</Text>
        </View>
        <Sparkline values={spark} up={(quote?.change ?? 0) >= 0} baseline={prev} />
        <View style={{ alignItems: 'flex-end', marginLeft: 10, minWidth: 92 }}>
          <Text testID={`price-${symbol}`} style={[ty.body, ty.mono, { color: c.text, fontWeight: '500' }]} numberOfLines={1}>{fmtPrice(lang, quote?.price, cur)}</Text>
          <ChangePill pct={quote?.changePct} testID={`chg-${symbol}`} />
        </View>
        {right}
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 8, paddingRight: 16, marginLeft: 16 },
});
