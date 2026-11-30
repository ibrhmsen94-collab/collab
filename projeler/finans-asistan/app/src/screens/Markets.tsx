import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATALOG, CATEGORIES, normalizeSymbol, searchCatalog } from '../../../shared/catalog';
import type { Category } from '../../../shared/types';
import { useQuotes } from '../hooks';
import { useNav } from '../nav';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Banner, LargeTitle, Row, SearchField, tap } from '../ui/kit';
import { QuoteRow } from '../ui/QuoteRow';

export function MarketsScreen({ header }: { header: React.ReactElement }) {
  const { t, mode } = useStore();
  const c = useColors();
  const nav = useNav();
  const [cat, setCat] = useState<Category>('index');
  const [q, setQ] = useState('');
  const list = useMemo(() => (q.trim() ? searchCatalog(q, 30) : CATALOG.filter((a) => a.category === cat)), [q, cat]);
  const symbols = useMemo(() => list.map((a) => a.symbol), [list]);
  const { quotes } = useQuotes(symbols);
  const custom = q.trim() ? normalizeSymbol(q) : null;
  const showCustom = custom && !list.some((a) => a.symbol === custom);

  return (
    <FlatList
      data={list}
      keyExtractor={(a) => a.symbol}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View>
          {header}
          <LargeTitle>{t('tab.markets')}</LargeTitle>
          <SearchField testID="market-search" placeholder={t('common.search')} value={q} onChangeText={setQ} accessibilityLabel={t('common.search')} />
          {mode === 'demo' ? <Banner testID="demo-banner" level="warning">{t('common.demoBanner')}</Banner> : null}
          {!q.trim() ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="tablist">
              {CATEGORIES.map((k) => (
                <Pressable key={k} testID={`cat-${k}`} accessibilityRole="tab" accessibilityState={{ selected: cat === k }} onPress={() => { tap(); setCat(k); }} style={[s.chip, { backgroundColor: cat === k ? c.text : c.fill }]}>
                  <Text style={[ty.subhead, { color: cat === k ? c.bg : c.text, fontWeight: '600' }]}>{t(`cat.${k}`)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <View style={[s.groupTop, { backgroundColor: c.card }]} />
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={{ backgroundColor: c.card, marginHorizontal: 16 }}>
          <QuoteRow symbol={item.symbol} quote={quotes.get(item.symbol)} onPress={nav.openAsset} last={index === list.length - 1} />
        </View>
      )}
      ListFooterComponent={
        <View>
          <View style={[s.groupBottom, { backgroundColor: c.card }]} />
          {showCustom ? (
            <View style={{ marginHorizontal: 16, marginTop: 12, borderRadius: 10, overflow: 'hidden', backgroundColor: c.card }}>
              <Row testID="open-custom" title={`${custom}`} subtitle="Yahoo Finance" chevron onPress={() => nav.openAsset(custom as string)} last />
            </View>
          ) : null}
          {q.trim() && !list.length && !showCustom ? <Text style={[ty.body, { color: c.muted, textAlign: 'center', marginTop: 24 }]}>{t('common.noResults')}</Text> : null}
          <Text style={[ty.footnote, { color: c.muted, marginHorizontal: 32, marginTop: 10 }]}>{t('common.delayed')}</Text>
        </View>
      }
      contentContainerStyle={{ paddingBottom: 110 }}
    />
  );
}

const s = StyleSheet.create({
  chips: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  chip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  groupTop: { height: 4, marginHorizontal: 16, borderTopLeftRadius: 10, borderTopRightRadius: 10, marginTop: 4 },
  groupBottom: { height: 4, marginHorizontal: 16, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
});
