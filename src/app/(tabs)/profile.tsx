import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { BookIcon, FlagIcon } from '@/components/icons';
import { Body, Button, Card, Display, ErrorText, Field, Screen, SectionHeader } from '@/components/ui';
import { getCountries, getMyScores, recompute } from '@/lib/data';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';
import type { Country, CountryScore, WorldScore } from '@/lib/types';

const TYPES = [
  { name: 'Tourist', hint: 'High Been, low Know' },
  { name: 'Worldly', hint: 'High Been, high Know' },
  { name: 'Newcomer', hint: 'Starting out' },
  { name: 'Armchair Explorer', hint: 'High Know, low Been' },
] as const;

const CONTINENTS = ['Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania'];
const STAMP_COLORS = [colors.teal, colors.amberDeep, '#8E4B2E', '#3E6E8E', '#6E7B3A', '#B5562F'];

export default function Progress() {
  const { session } = useSession();
  const [world, setWorld] = useState<WorldScore | null>(null);
  const [scores, setScores] = useState<CountryScore[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [name, setName] = useState('');
  const [home, setHome] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useFocusEffect(
    useCallback(() => {
      supabase.from('profiles').select('display_name,home_country').maybeSingle().then(({ data }) => {
        setName(data?.display_name ?? '');
        setHome(data?.home_country ?? '');
      });
      Promise.all([getMyScores(), getCountries()])
        .then(([s, c]) => { setWorld(s.world); setScores(s.countries); setCountries(c); })
        .catch((e) => setError(e.message));
    }, []),
  );

  const type = world?.traveller_type ?? 'Newcomer';
  const beenCount = scores.filter((s) => s.been > 0 && !s.is_home).length;
  const knowCount = scores.filter((s) => s.know > 0 && !s.is_home).length;

  // A stamp per continent where you have been to at least one country
  const earned = useMemo(() => {
    const cont = new Map(countries.map((c) => [c.iso2, c.continent]));
    return new Set(scores.filter((s) => s.been > 0 && !s.is_home).map((s) => cont.get(s.country_iso)));
  }, [scores, countries]);

  async function save() {
    if (!session) return;
    setBusy(true); setError(null); setSaved(false);
    const code = home.trim().toUpperCase();
    if (code && !countries.some((c) => c.iso2 === code)) {
      setBusy(false);
      return setError('Home country must be a 2-letter country code, such as IN.');
    }
    const { error } = await supabase.from('profiles')
      .update({ display_name: name.trim() || null, home_country: code || null })
      .eq('id', session.user.id);
    if (error) { setBusy(false); return setError(error.message); }
    const w = await recompute().catch(() => null);
    if (w) setWorld(w);
    setBusy(false); setSaved(true);
  }

  return (
    <Screen>
      <Display size={24} style={{ textAlign: 'center' }}>Your Journey</Display>

      <View style={{ alignItems: 'center', gap: 4 }}>
        <GlobeEmblem />
        <View style={styles.ribbon}>
          <Display size={26} bold style={{ color: colors.ink }}>{type}</Display>
        </View>
        <Display size={64} bold style={{ lineHeight: 72, marginTop: 6 }}>{world?.world_score ?? 0}</Display>
        <Body size={15} weight="medium" color={colors.body}>World Score</Body>
        <Body size={13} color={colors.muted}>Been index {world?.been_index ?? 0}  ·  Know index {world?.know_index ?? 0}</Body>
      </View>

      <View style={styles.grid}>
        {TYPES.map((t) => {
          const active = t.name === type;
          return (
            <View key={t.name} style={[styles.typeCell, active && styles.typeCellActive]}>
              <Body size={14} weight="semibold" color={colors.ink} style={{ fontFamily: fonts.display }}>{t.name}</Body>
              <Body size={11} color={colors.muted}>{t.hint}</Body>
            </View>
          );
        })}
      </View>

      <Card style={styles.stats}>
        <View style={styles.stat}>
          <View style={styles.statTop}><FlagIcon color={colors.amberDeep} /><Display size={32} bold>{beenCount}</Display></View>
          <Body size={13} color={colors.body}>Countries Been</Body>
        </View>
        <View style={styles.divider} />
        <View style={styles.stat}>
          <View style={styles.statTop}><BookIcon color={colors.teal} /><Display size={32} bold>{knowCount}</Display></View>
          <Body size={13} color={colors.body}>Countries Known</Body>
        </View>
      </Card>

      <SectionHeader>Continent stamps</SectionHeader>
      <View style={styles.stamps}>
        {CONTINENTS.map((c, i) => {
          const got = earned.has(c);
          return (
            <View key={c} style={[styles.stamp, { borderColor: got ? STAMP_COLORS[i] : colors.line, opacity: got ? 1 : 0.55 }]}
              accessible accessibilityLabel={`${c} stamp ${got ? 'earned' : 'not earned yet'}`}>
              <View style={[styles.stampInner, { backgroundColor: got ? STAMP_COLORS[i] : colors.paperDeep }]}>
                <Mountain color={got ? colors.paper : colors.dot} />
              </View>
              <Body size={11} weight="semibold" color={got ? colors.ink : colors.muted} style={{ textAlign: 'center' }}>{c}</Body>
            </View>
          );
        })}
      </View>

      <SectionHeader>Settings</SectionHeader>
      <Card>
        <Field label="Display name" value={name} onChangeText={setName} />
        <Field label="Home country code (not counted in your score)" value={home} onChangeText={setHome} autoCapitalize="characters" maxLength={2} placeholder="IN" />
        <ErrorText>{error}</ErrorText>
        {saved ? <Body color={colors.tealDark}>Saved.</Body> : null}
        <Button label="Save" onPress={save} busy={busy} />
      </Card>
      <Body size={12} color={colors.muted} style={{ textAlign: 'center' }}>MVP preview: you are using the shared demo account.</Body>
    </Screen>
  );
}

function GlobeEmblem() {
  return (
    <Svg width={150} height={132} viewBox="0 0 150 132" accessibilityElementsHidden>
      {/* laurels */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Ellipse key={`l${i}`} cx={22 + i * 3} cy={100 - i * 16} rx={6} ry={11} fill={colors.amberDeep} opacity={0.85} transform={`rotate(-35 ${22 + i * 3} ${100 - i * 16})`} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <Ellipse key={`r${i}`} cx={128 - i * 3} cy={100 - i * 16} rx={6} ry={11} fill={colors.amberDeep} opacity={0.85} transform={`rotate(35 ${128 - i * 3} ${100 - i * 16})`} />
      ))}
      {/* globe */}
      <Circle cx={75} cy={58} r={44} fill={colors.teal} />
      <Path d="M52 40c8-6 18-4 20 4s-6 10-4 18 10 8 6 16-14 6-18-2-10-6-10-14 0-16 6-22z" fill={colors.amberSoft} />
      <Path d="M86 30c8 2 16 8 18 18s-6 8-10 14-2 14-8 14-6-10-4-18-6-8-6-16 4-14 10-12z" fill={colors.amberSoft} />
      <Circle cx={75} cy={58} r={44} fill="none" stroke={colors.ink} strokeWidth={2} />
      <Path d="M31 58h88M75 14c-16 14-16 74 0 88M75 14c16 14 16 74 0 88" stroke={colors.ink} strokeWidth={1} opacity={0.35} fill="none" />
      {/* stand */}
      <Path d="M70 102h10l6 14H64z" fill={colors.amberDeep} />
      <Path d="M54 116h42v6H54z" fill={colors.ink} />
    </Svg>
  );
}

function Mountain({ color }: { color: string }) {
  return (
    <Svg width={34} height={26} viewBox="0 0 34 26">
      <Circle cx={25} cy={7} r={4} fill={color} opacity={0.8} />
      <Path d="M1 25 12 8l6 9 4-5 11 13z" fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  ribbon: { backgroundColor: colors.amberSoft, borderColor: colors.amberDeep, borderWidth: 1, paddingHorizontal: 26, paddingVertical: 4, borderRadius: radius.sm, marginTop: -14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeCell: { width: '48.5%', flexGrow: 1, flexBasis: '45%', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, gap: 2 },
  typeCellActive: { backgroundColor: colors.amberSoft, borderColor: colors.amberDeep, borderWidth: 2 },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18 },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.line },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  stamp: { width: '30.5%', borderWidth: 2, borderStyle: 'dashed', borderRadius: radius.sm, padding: 6, gap: 6, backgroundColor: colors.card },
  stampInner: { height: 64, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
