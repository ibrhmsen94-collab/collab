import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { MIN, mod, suggestedBedtime } from '../core/sleep';
import { clock, clockOf, hm, type Night } from '../core/stats';
import type { Session } from '../core/types';
import { useStore } from '../store';
import { font, rounded, useColors } from '../theme';
import { Hypnogram, StageBar } from '../ui/charts';
import { Button, Card, Ring, Row, Section, Stat, StepperRow, Txt } from '../ui/kit';
import type { TKey } from '../i18n';

export function NightCard({ n, goalMin }: { n: Night; goalMin: number }) {
  const c = useColors();
  const { t } = useStore();
  const m = n.summary;
  const scoreColor = m.score >= 80 ? c.good : m.score >= 60 ? c.primary : c.warn;
  const short = goalMin - m.asleepMin;
  return (
    <Card testID="night-card">
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Ring progress={m.score / 100} color={scoreColor} size={112} stroke={11} label={`${t('today.score')} ${m.score}`}>
          <Text testID="score" style={{ fontSize: 34, fontWeight: '700', color: c.text, fontFamily: rounded }}>{m.score}</Text>
          <Text style={{ fontSize: 11, color: c.muted, fontFamily: font }}>{t('today.score')}</Text>
        </Ring>
        <View style={{ flex: 1, marginLeft: 18 }}>
          <Txt kind="caption">{t('today.asleep')}</Txt>
          <Text testID="asleep" style={{ fontSize: 34, fontWeight: '700', color: c.text, fontFamily: rounded }}>
            {Math.floor(m.asleepMin / 60)}<Text style={{ fontSize: 17, color: c.muted }}> {t('h')} </Text>
            {m.asleepMin % 60}<Text style={{ fontSize: 17, color: c.muted }}> {t('min')}</Text>
          </Text>
          <Txt kind="caption" color={short <= 0 ? c.good : c.warn}>
            {short <= 0 ? `✓ ${t('today.goalMet')}` : t('today.goalShort', { t: hm(short) })}
          </Txt>
          <Txt kind="caption" style={{ marginTop: 2 }}>{clockOf(m.sleepStart)} – {clockOf(m.sleepEnd)} · {t(`src.${n.session.source}` as TKey)}</Txt>
        </View>
      </View>
      {m.stages.length ? (
        <View style={{ marginTop: 18 }}>
          <Hypnogram stages={m.stages} start={n.session.start} end={n.session.end} />
          <View style={{ marginTop: 14 }}><StageBar deep={m.deepMin} light={m.lightMin} awake={m.awakeMin} /></View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 }}>
        <Stat label={t('today.inBed')} value={hm(m.inBedMin)} />
        <Stat label={t('today.efficiency')} value={`${Math.round(m.efficiency * 100)}%`} testID="efficiency" />
        {m.stages.length ? <Stat label={t('today.latency')} value={`${m.latencyMin} ${t('min')}`} /> : null}
        {m.stages.length ? <Stat label={t('today.awakenings')} value={String(m.awakenings)} /> : null}
        {n.session.noise?.length ? <Stat label={t('today.noisy')} value={`${m.noisyMin} ${t('min')}`} /> : null}
      </View>
      {m.stages.length ? <Txt kind="caption" style={{ marginTop: 10 }}>{t('stage.note')}</Txt> : null}
    </Card>
  );
}

function ManualSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  const { data, t, addSession } = useStore();
  const [bed, setBed] = useState(suggestedBedtime(data.settings));
  const [wake, setWake] = useState(data.settings.wakeMin);
  const save = () => {
    const now = Date.now();
    const d = new Date(now);
    d.setHours(Math.floor(wake / 60), wake % 60, 0, 0);
    if (d.getTime() > now) d.setDate(d.getDate() - 1);
    const end = d.getTime();
    const dur = mod(wake - bed, 1440) || 1440;
    const s: Session = { id: `m${end}`, start: end - dur * MIN, end, source: 'manual', activity: [] };
    addSession(s);
    onClose();
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" transparent={false} onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg, padding: 16, paddingTop: 24 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <Text onPress={onClose} accessibilityRole="button" style={{ color: c.primary, fontSize: 17, fontFamily: font }}>{t('cancel')}</Text>
          <Txt kind="headline">{t('manual.title')}</Txt>
          <Text testID="manual-save" onPress={save} accessibilityRole="button" style={{ color: c.primary, fontSize: 17, fontWeight: '600', fontFamily: font }}>{t('save')}</Text>
        </View>
        <Section footer={hm(mod(wake - bed, 1440))}>
          <StepperRow testID="m-bed" label={t('manual.bed')} value={bed} display={clock(bed)} step={15} min={0} max={1425} wrap onChange={setBed} />
          <StepperRow testID="m-wake" label={t('manual.wake')} value={wake} display={clock(wake)} step={15} min={0} max={1425} wrap onChange={setWake} />
        </Section>
      </View>
    </Modal>
  );
}

export function Summary({ list, candidate, onStart }: {
  list: Night[]; candidate: { start: number; end: number } | null; onStart: () => void;
}) {
  const c = useColors();
  const { data, t, addSession, removeSession, trimUsage } = useStore();
  const [manual, setManual] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const s = data.settings;
  const last = list[0];
  const history = useMemo(() => list.slice(1, 15), [list]);

  return (
    <View>
      <Card style={{ backgroundColor: c.tint }}>
        <Txt kind="sub" color={c.text} testID="bedtime-hint">
          ☾ {t('today.bedtime', { t: clock(suggestedBedtime(s)), w: clock(s.wakeMin) })}
        </Txt>
        <Button testID="start-sleep" label={t('today.start')} onPress={onStart} />
        <Txt kind="caption" center style={{ marginTop: 8 }}>{t('today.startHint')}</Txt>
      </Card>

      {candidate ? (
        <Card testID="passive-card">
          <Txt kind="headline">{t('passive.title')}</Txt>
          <Txt kind="sub" style={{ marginTop: 4 }}>
            {t('passive.body', { a: clockOf(candidate.start), b: clockOf(candidate.end), d: hm(Math.round((candidate.end - candidate.start) / MIN)) })}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button testID="passive-yes" label={t('passive.yes')} onPress={() => addSession({ id: `p${candidate.start}`, ...candidate, source: 'passive', activity: [] })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button testID="passive-no" kind="tinted" label={t('passive.no')} onPress={() => trimUsage(candidate.end)} />
            </View>
          </View>
        </Card>
      ) : null}

      <Txt kind="title" style={{ marginBottom: 10, marginTop: 6 }}>{t('today.lastNight')}</Txt>
      {last ? <NightCard n={last} goalMin={s.goalMin} /> : (
        <Card testID="empty"><Txt kind="headline">{t('today.empty')}</Txt><Txt kind="sub" style={{ marginTop: 4 }}>{t('today.emptyHint')}</Txt></Card>
      )}

      <Section header={t('today.history')}>
        {history.map((n) => (
          <View key={n.session.id}>
            <Row
              testID={`hist-${n.session.id}`}
              label={new Date(n.session.end).toLocaleDateString(s.lang, { weekday: 'short', day: 'numeric', month: 'short' })}
              value={`${hm(n.summary.asleepMin)} · ${n.summary.score}`}
              onPress={() => setOpen(open === n.session.id ? null : n.session.id)}
            />
            {open === n.session.id ? (
              <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
                <NightCard n={n} goalMin={s.goalMin} />
                <Row label={t('delete')} destructive onPress={() => removeSession(n.session.id)} />
              </View>
            ) : null}
          </View>
        ))}
        <Row testID="add-manual" label={`＋ ${t('today.addManual')}`} onPress={() => setManual(true)} />
      </Section>
      {last ? (
        <Pressable onPress={() => removeSession(last.session.id)} accessibilityRole="button" testID="delete-last">
          <Text style={{ color: c.danger, textAlign: 'center', fontSize: 15, fontFamily: font, marginBottom: 12 }}>{t('delete')} · {t('today.lastNight')}</Text>
        </Pressable>
      ) : null}
      <ManualSheet visible={manual} onClose={() => setManual(false)} />
    </View>
  );
}
