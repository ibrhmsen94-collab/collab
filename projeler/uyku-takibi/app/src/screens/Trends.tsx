import { View } from 'react-native';
import { clock, hm, trend, type Night } from '../core/stats';
import { useStore } from '../store';
import { useColors } from '../theme';
import { WeekBars } from '../ui/charts';
import { Card, Stat, Txt } from '../ui/kit';

export function Trends({ list, now }: { list: Night[]; now: number }) {
  const c = useColors();
  const { data, t } = useStore();
  const g = data.settings.goalMin;
  const tr = trend(list, now, g);
  return (
    <View>
      <Card>
        <Txt kind="headline" style={{ marginBottom: 14 }}>{t('trend.week')}</Txt>
        <WeekBars list={list} now={now} goalMin={g} lang={data.settings.lang} />
      </Card>
      {tr.count ? (
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
            <View style={{ width: '50%' }}><Stat testID="avg" label={t('trend.avg')} value={hm(tr.avgAsleep)} /></View>
            <View style={{ width: '50%' }}><Stat label={t('trend.score')} value={String(tr.avgScore)} /></View>
            <View style={{ width: '50%' }}><Stat testID="debt" label={t('trend.debt')} value={hm(tr.debt)} color={tr.debt > 120 ? c.warn : c.good} /></View>
            <View style={{ width: '50%' }}><Stat label={t('trend.consistency')} value={t('trend.consistencyVal', { n: tr.bedtimeSd })} color={tr.bedtimeSd > 60 ? c.warn : c.good} /></View>
            {tr.avgBedtime !== null ? <View style={{ width: '50%' }}><Stat label={t('trend.avgBed')} value={clock(tr.avgBedtime)} /></View> : null}
          </View>
        </Card>
      ) : (
        <Card><Txt kind="sub">{t('trend.empty')}</Txt></Card>
      )}
    </View>
  );
}
