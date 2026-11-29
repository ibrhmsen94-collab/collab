import { useState } from 'react';
import { Alert, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { GoogleButton, googleConfigured } from '../components/GoogleButton';
import { Body, Button, Card, Chip, H, Row } from '../components/kit';
import { Fox } from '../components/Mascot';
import { LANGS } from '../data/languages';
import { BADGES, dayKey, level, levelStart } from '../engine/game';
import { UI_LANGS } from '../i18n';
import { API_URL, apiConfigured } from '../services/api';
import { ensurePermission, notificationsSupported } from '../services/notifications';
import { useApp } from '../store';
import { useColors } from '../theme';
import { GOALS, LEVELS } from './Onboarding';

function confirm(msg: string, ok: string, cancel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(msg) ?? false);
  return new Promise((r) => Alert.alert('', msg, [{ text: cancel, style: 'cancel', onPress: () => r(false) }, { text: ok, style: 'destructive', onPress: () => r(true) }]));
}

export function Profile() {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const p = app.data.progress;
  const s = app.data.settings;
  const [pickLang, setPickLang] = useState(false);
  const lv = level(p.xp);
  const week = Array.from({ length: 7 }, (_, k) => {
    const d = dayKey(app.now - (6 - k) * 86_400_000);
    return { d, xp: p.xpByDay[d] ?? 0 };
  });
  const maxXp = Math.max(p.dailyGoal, ...week.map((w) => w.xp));

  const stat = (label: string, value: string | number) => (
    <View style={{ flex: 1, minWidth: 130, borderWidth: 2, borderColor: c.border, borderRadius: 14, padding: 10 }}>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '900' }}>{value}</Text>
      <Text style={{ color: c.muted }}>{label}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Fox mood="happy" size={80} />
        <View>
          <H>{app.session?.name ?? t('prof.title')}</H>
          <Body muted>{t('prof.level', { n: lv })} · {p.xp - levelStart(lv)}/{levelStart(lv + 1) - levelStart(lv)} XP</Body>
        </View>
      </Row>
      <Row style={{ marginVertical: 8 }}>
        {stat(t('prof.streak'), `🔥 ${p.streak}`)}{stat(t('prof.xp'), `⚡ ${p.xp}`)}
        {stat(t('prof.lessons'), `📘 ${p.lessonsDone}`)}{stat(t('prof.freezes'), `🧊 ${p.freezes}`)}
      </Row>

      <Card>
        <H size={18}>{t('prof.week')}</H>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 6 }}>
          {week.map((w) => (
            <View key={w.d} style={{ flex: 1, alignItems: 'center' }} accessibilityLabel={`${w.d}: ${w.xp} XP`}>
              <View style={{ width: '70%', height: Math.max(4, (w.xp / maxXp) * 70), backgroundColor: w.xp >= p.dailyGoal ? c.gold : c.primary, borderRadius: 6 }} />
              <Text style={{ color: c.muted, fontSize: 11 }}>{w.d.slice(8)}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <H size={18}>{t('prof.badges')}</H>
        <Row>
          {BADGES.map((b) => {
            const on = p.badges.includes(b);
            return <Text key={b} style={{ padding: 8, borderRadius: 12, backgroundColor: on ? c.primarySoft : c.border, color: on ? c.text : c.muted, opacity: on ? 1 : 0.6 }}>{on ? '🏅' : '🔒'} {t(`badge.${b}`)}</Text>;
          })}
        </Row>
      </Card>

      <Card>
        <H size={18}>{t('prof.account')}</H>
        {app.session?.kind === 'google' ? (
          <><Body>{t('prof.signedIn', { n: app.session.name ?? 'Google' })}</Body><Button kind="ghost" label={t('prof.signOut')} onPress={app.signOut} /></>
        ) : (
          <>
            {app.session?.kind === 'guest' && <Body muted>{t('prof.guestOn')}</Body>}
            {googleConfigured && apiConfigured ? <GoogleButton /> : <Body muted>{t('prof.googleOff')}</Body>}
          </>
        )}
        <Body muted style={{ marginTop: 6, fontSize: 13 }}>{t('prof.server')}: {apiConfigured ? API_URL : t('prof.serverNone')}</Body>
      </Card>

      <Card>
        <H size={18}>{t('prof.settings')}</H>
        <Body muted>{t('onb.ui')}</Body>
        <Row style={{ marginVertical: 6 }}>{UI_LANGS.map((l) => <Chip key={l.code} label={l.label} selected={s.ui === l.code} onPress={() => app.setSettings({ ui: l.code })} />)}</Row>
        <Body muted>{t('prof.course')}</Body>
        <Row style={{ marginVertical: 6 }}>
          <Chip label={`${LANGS.find((l) => l.code === s.target)?.flag} ${LANGS.find((l) => l.code === s.target)?.native}`} selected onPress={() => setPickLang(!pickLang)} />
          <Button small kind="ghost" label={t('prof.change')} onPress={() => setPickLang(!pickLang)} testID="change-lang" />
        </Row>
        {pickLang && (
          <Row style={{ marginBottom: 6 }}>
            {LANGS.filter((l) => l.code !== s.ui).map((l) => (
              <Chip key={l.code} testID={`pl-${l.code}`} label={`${l.flag} ${l.native}${l.course ? '' : ' ✨'}`} selected={s.target === l.code}
                onPress={() => { app.setSettings({ target: l.code }); setPickLang(false); }} />
            ))}
          </Row>
        )}
        <Body muted>{t('onb.level')}</Body>
        <Row style={{ marginVertical: 6 }}>{LEVELS.map((l) => <Chip key={l} label={t(`level.${l}`)} selected={s.level === l} onPress={() => app.setSettings({ level: l })} />)}</Row>
        <Body muted>{t('onb.goal')}</Body>
        <Row style={{ marginVertical: 6 }}>{GOALS.map(([g, k]) => <Chip key={g} label={t(k)} selected={p.dailyGoal === g} onPress={() => app.setDailyGoal(g)} />)}</Row>
        {notificationsSupported ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 6, flexWrap: 'nowrap' }}>
              <Body>{t('prof.reminders')}</Body>
              <Switch testID="rem-switch" value={s.remindersOn} onValueChange={async (v) => app.setSettings({ remindersOn: v ? await ensurePermission() : false })} />
            </Row>
            {s.remindersOn && (
              <Row style={{ marginTop: 6 }}>
                <Body muted>{t('prof.reminderTime')}</Body>
                <Button small kind="ghost" label="−" onPress={() => app.setSettings({ reminderHour: (s.reminderHour + 23) % 24 })} />
                <Text style={{ color: c.text, fontWeight: '800', fontSize: 18 }}>{String(s.reminderHour).padStart(2, '0')}:00</Text>
                <Button small kind="ghost" label="+" onPress={() => app.setSettings({ reminderHour: (s.reminderHour + 1) % 24 })} />
              </Row>
            )}
          </>
        ) : <Body muted>{t('prof.notifWeb')}</Body>}
      </Card>

      <Card>
        <H size={18}>{t('prof.privacy')}</H>
        <Body muted>{t('prof.privacyText')}</Body>
        <Button kind="bad" testID="delete-all" label={t('prof.delete')} onPress={async () => {
          if (await confirm(t('prof.deleteConfirm'), t('common.delete'), t('common.cancel'))) await app.resetAll();
        }} />
      </Card>
    </ScrollView>
  );
}
