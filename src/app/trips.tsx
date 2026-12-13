import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Body, Card, Display, ErrorText, Field, Screen } from '@/components/ui';
import { getCountries, getMyScores } from '@/lib/data';
import { colors, fonts, radius } from '@/lib/theme';
import type { Country, CountryScore } from '@/lib/types';

const CONTINENTS = ['Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania'];

export default function Trips() {
  const [countries, setCountries] = useState<Country[]>([]);
  const [scores, setScores] = useState<CountryScore[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([getCountries(), getMyScores()])
        .then(([c, s]) => { setCountries(c); setScores(s.countries); })
        .catch((e) => setError(e.message));
    }, []),
  );

  const byIso = useMemo(() => new Map(scores.map((s) => [s.country_iso, s])), [scores]);
  const q = query.trim().toLowerCase();
  const shown = q ? countries.filter((c) => c.name.toLowerCase().includes(q) || c.iso2.toLowerCase() === q) : countries;

  return (
    <Screen>
      <Body color={colors.muted}>Tap a country to add a trip. Amber means you've been; teal means you know it.</Body>
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="e.g. Japan" autoCorrect={false} />
      <ErrorText>{error}</ErrorText>
      {CONTINENTS.map((continent) => {
        const list = shown.filter((c) => c.continent === continent);
        if (!list.length) return null;
        return (
          <Card key={continent}>
            <Display size={20}>{continent}</Display>
            <View style={styles.tiles}>
              {list.map((c) => {
                const s = byIso.get(c.iso2);
                const been = (s?.been ?? 0) > 0;
                const know = !been && (s?.know ?? 0) > 0;
                return (
                  <Pressable key={c.iso2} accessibilityRole="button"
                    accessibilityLabel={`${c.name}${been ? ', visited' : know ? ', known' : ''}`}
                    onPress={() => router.push({ pathname: '/visit/[iso]', params: { iso: c.iso2 } })}
                    style={[styles.tile, been && { backgroundColor: colors.amber, borderColor: colors.amberDeep },
                      know && { backgroundColor: colors.tealTint, borderColor: colors.teal }]}>
                    <Body size={12} weight="bold" color={been ? colors.ink : know ? colors.tealDark : colors.muted}>{c.iso2}</Body>
                    <Body size={9} color={been ? colors.ink : colors.muted} style={{ fontFamily: fonts.body }}>
                      {c.name.length > 9 ? c.name.slice(0, 8) + '…' : c.name}
                    </Body>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tile: { width: 62, height: 52, borderRadius: radius.sm, backgroundColor: colors.paperDeep, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
