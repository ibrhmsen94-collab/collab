import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuotes } from '../hooks';
import { useNav } from '../nav';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Banner, LargeTitle, tap } from '../ui/kit';
import { QuoteRow } from '../ui/QuoteRow';

export function WatchlistScreen({ header }: { header: React.ReactElement }) {
  const { t, data, toggleWatch, mode } = useStore();
  const c = useColors();
  const nav = useNav();
  const [editing, setEditing] = useState(false);
  const { quotes } = useQuotes(data.watchlist);
  const unread = data.inbox.filter((i) => !i.read).length;
  const list = data.watchlist;

  return (
    <FlatList
      data={list}
      keyExtractor={(s) => s}
      initialNumToRender={12}
      removeClippedSubviews
      ListHeaderComponent={
        <View>
          {header}
          <View style={s.toolbar}>
            <Pressable testID="watch-edit" accessibilityRole="button" onPress={() => { tap(); setEditing((e) => !e); }} hitSlop={10}>
              <Text style={[ty.body, { color: c.primary }]}>{editing ? t('common.done') : '✎'}</Text>
            </Pressable>
            <Pressable testID="open-alerts" accessibilityRole="button" accessibilityLabel={`${t('alert.center')}${unread ? `, ${unread}` : ''}`} onPress={() => { tap(); nav.openAlerts(); }} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ fontSize: 20, color: c.primary }}>🔔</Text>
              {unread ? <View style={[s.dot, { backgroundColor: c.down }]}><Text testID="unread-count" style={[ty.caption, { color: '#fff', fontWeight: '700' }]}>{unread}</Text></View> : null}
            </Pressable>
          </View>
          <LargeTitle>{t('tab.watchlist')}</LargeTitle>
          {mode === 'demo' ? <Banner level="warning">{t('common.demoBanner')}</Banner> : null}
          {!list.length ? <Text testID="watch-empty" style={[ty.body, { color: c.muted, margin: 24, textAlign: 'center' }]}>{t('watch.empty')}</Text> : <View style={[s.top, { backgroundColor: c.card }]} />}
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={{ backgroundColor: c.card, marginHorizontal: 16 }}>
          <QuoteRow
            symbol={item}
            quote={quotes.get(item)}
            onPress={editing ? () => undefined : nav.openAsset}
            last={index === list.length - 1}
            right={editing ? (
              <Pressable testID={`unwatch-${item}`} accessibilityRole="button" accessibilityLabel={`${t('watch.remove')} ${item}`} onPress={() => { tap(); toggleWatch(item); }} hitSlop={8} style={[s.remove, { backgroundColor: c.down }]}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>−</Text>
              </Pressable>
            ) : null}
          />
        </View>
      )}
      ListFooterComponent={list.length ? <View style={[s.bottom, { backgroundColor: c.card }]} /> : undefined}
      contentContainerStyle={{ paddingBottom: 110 }}
    />
  );
}

const s = StyleSheet.create({
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6, minHeight: 32, alignItems: 'center' },
  dot: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginLeft: -6, marginTop: -12, paddingHorizontal: 4 },
  remove: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  top: { height: 4, marginHorizontal: 16, borderTopLeftRadius: 10, borderTopRightRadius: 10, marginTop: 8 },
  bottom: { height: 4, marginHorizontal: 16, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
});
