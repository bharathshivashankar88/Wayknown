import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { DotMap } from '@/components/DotMap';
import { CompassRose, LogoMark, PlayIcon } from '@/components/icons';
import { Body, Button, Card, Display, ErrorText, Screen, SectionHeader } from '@/components/ui';
import { getMyScores } from '@/lib/data';
import { getTodayDig, type DigToday } from '@/lib/dig';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';
import type { ChallengeCountry, CountryScore, WorldScore } from '@/lib/types';

export default function Home() {
  const [scores, setScores] = useState<CountryScore[]>([]);
  const [world, setWorld] = useState<WorldScore | null>(null);
  const [journey, setJourney] = useState<ChallengeCountry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dig, setDig] = useState<DigToday | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getMyScores()
        .then((s) => { if (active) { setScores(s.countries); setWorld(s.world); setError(null); } })
        .catch((e) => active && setError(e.message));
      getTodayDig().then((d) => active && setDig(d)).catch(() => {});
      supabase.rpc('challenge_countries').then(({ data }) => active && setJourney(((data ?? []) as ChallengeCountry[])[0] ?? null));
      return () => { active = false; };
    }, []),
  );

  const been = useMemo(() => new Set(scores.filter((s) => s.been > 0 && !s.is_home).map((s) => s.country_iso)), [scores]);
  const know = useMemo(() => new Set(scores.filter((s) => s.know > 0 && !s.is_home).map((s) => s.country_iso)), [scores]);

  return (
    <Screen>
      <View style={styles.header}>
        <LogoMark />
        <Display size={28}>Wayknown</Display>
      </View>


      {dig && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Light up ${dig.country_name}: ${dig.prompt}`} onPress={() => router.push('/light')}>
          <View style={styles.digCard}>
            <View style={{ flex: 1, gap: 4 }}>
              <Body size={13} weight="semibold" color={colors.amberSoft}>TODAY · LIGHT UP {dig.country_name.toUpperCase()}</Body>
              <Display size={22} style={{ color: colors.paper }}>{dig.prompt}</Display>
              <Body size={13} color={colors.paperMuted}>
                {dig.status === 'finished' ? 'Played today · see your scene' : dig.status === 'in_progress' ? 'In progress · tap to continue' : `${dig.seconds} seconds · rare answers shine brightest`}
              </Body>
            </View>
            <View style={[styles.play, { backgroundColor: colors.amber }]}><PlayIcon color={colors.ink} /></View>
          </View>
        </Pressable>
      )}

      <Display size={30}>How well do you{'\n'}know the world?</Display>
      <ErrorText>{error}</ErrorText>

      <View style={styles.scoreRow}>
        <View>
          <Display size={84} bold style={{ lineHeight: 92 }}>{world?.world_score ?? 0}</Display>
          <Svg width={150} height={10} viewBox="0 0 150 10" accessibilityElementsHidden>
            <Path d="M2 7 C 40 2, 100 2, 148 5" stroke={colors.amberDeep} strokeWidth={3} fill="none" strokeLinecap="round" />
          </Svg>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Traveller type ${world?.traveller_type ?? 'Newcomer'}`}
          onPress={() => router.navigate('/profile')} style={styles.typePill}>
          <CompassRose color={colors.ink} size={22} />
          <Body size={17} weight="semibold" color={colors.ink} style={{ fontFamily: fonts.display }}>{world?.traveller_type ?? 'Newcomer'}</Body>
          <Body size={18} color={colors.ink}>›</Body>
        </Pressable>
      </View>

      <DotMap been={been} know={know} />

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.amber }]} />
          <Body size={14}>Been <Body size={14} weight="bold" color={colors.ink}>{been.size}</Body> {been.size === 1 ? 'country' : 'countries'}</Body>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.teal }]} />
          <Body size={14}>Know <Body size={14} weight="bold" color={colors.ink}>{know.size}</Body> {know.size === 1 ? 'country' : 'countries'}</Body>
        </View>
      </View>

      <Button label="Add a trip" variant="outline" onPress={() => router.push('/trips')} />

      {journey && (
        <>
          <SectionHeader onPress={() => router.navigate('/challenge')}>Continue your journey</SectionHeader>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/challenge')}>
            <Card style={styles.journey}>
              <View style={styles.journeyArt}>
                <Display size={26} bold style={{ color: colors.paper }}>{journey.iso2}</Display>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Display size={20}>{journey.name}</Display>
                <Body size={13} color={colors.muted}>A quick 5-question challenge</Body>
              </View>
              <View style={styles.play}><PlayIcon color={colors.paper} /></View>
            </Card>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  typePill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.amberSoft, borderWidth: 1, borderColor: colors.amber, borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 48 },
  legend: { flexDirection: 'row', justifyContent: 'space-around' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  journey: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  journeyArt: { width: 84, height: 72, borderRadius: radius.md, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  digCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.ink, borderRadius: radius.lg, padding: 18 },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
