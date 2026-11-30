import { useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NewsItem } from '../../../shared/types';
import { useChat } from '../assistant';
import { fmtTime } from '../core/format';
import { useAsync } from '../hooks';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Button, LargeTitle, Segmented, tap } from '../ui/kit';

export function NewsScreen({ header }: { header: React.ReactElement }) {
  const { t, lang, api, data, mode } = useStore();
  const c = useColors();
  const [tab, setTab] = useState<'general' | 'watch'>('general');
  const watch = data.watchlist.slice(0, 5);
  const res = useAsync<NewsItem[]>(
    async () => (tab === 'general' ? api.news() : (await Promise.all(watch.map((s) => api.news(s)))).flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 40)),
    [api, tab, watch.join(','), mode],
  );
  const chat = useChat();
  const items = res.data ?? [];
  const summary = chat.messages.filter((m) => m.role === 'assistant').slice(-1)[0];

  const summarize = () => {
    const lines = items.slice(0, 12).map((n) => `- ${n.title} (${n.source}, ${n.publishedAt})`).join('\n');
    chat.send(`${t('news.prompt')}\n\n${lines}`, { screen: 'news' });
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(n) => n.id}
      initialNumToRender={8}
      removeClippedSubviews
      ListHeaderComponent={
        <View>
          {header}
          <LargeTitle>{t('tab.news')}</LargeTitle>
          <View style={{ paddingHorizontal: 16 }}>
            <Segmented testID="news-tab" value={tab} onChange={setTab} options={[{ value: 'general', label: t('news.general') }, { value: 'watch', label: t('news.watchlist') }]} />
            <View style={{ marginTop: 12 }}>
              <Button testID="news-summary" kind="tinted" label={`✦ ${t('news.aiSummary')}`} onPress={summarize} disabled={!items.length || chat.busy} />
            </View>
          </View>
          {summary ? (
            <View testID="news-summary-card" style={[s.card, { backgroundColor: c.card }]}>
              {(summary.notices ?? []).map((n) => <Text key={n} style={[ty.footnote, { color: c.warn, marginBottom: 6 }]}>{n}</Text>)}
              <Text style={[ty.callout, { color: c.text, lineHeight: 22 }]}>{summary.content || t('ai.thinking')}</Text>
              {summary.error ? <Text style={[ty.footnote, { color: c.down }]}>{summary.error}</Text> : null}
              <Text style={[ty.caption, { color: c.muted, marginTop: 8 }]}>{t('ai.disclaimer')}</Text>
            </View>
          ) : null}
          {!res.loading && !items.length ? <Text style={[ty.body, { color: c.muted, textAlign: 'center', margin: 24 }]}>{t('news.empty')}</Text> : null}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable testID={`news-${item.id}`} accessibilityRole="link" onPress={() => { tap(); void Linking.openURL(item.url); }} style={({ pressed }) => [s.card, { backgroundColor: pressed ? c.fill : c.card }]}>
          <Text style={[ty.caption, { color: c.muted, fontWeight: '600' }]}>{item.source.toLocaleUpperCase()} · {fmtTime(lang, item.publishedAt)}{item.symbols.length ? ` · ${item.symbols.join(', ')}` : ''}</Text>
          <Text style={[ty.headline, { color: c.text, marginTop: 4 }]}>{item.title}</Text>
          {item.summary ? <Text style={[ty.subhead, { color: c.muted, marginTop: 4 }]} numberOfLines={3}>{item.summary}</Text> : null}
        </Pressable>
      )}
      contentContainerStyle={{ paddingBottom: 110 }}
    />
  );
}

const s = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 14 },
});
