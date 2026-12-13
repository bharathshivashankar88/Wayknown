import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Display, ErrorText, Field, Screen, Title } from '@/components/ui';
import { getCountries, recompute } from '@/lib/data';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import type { Country, Visit } from '@/lib/types';

export default function AddVisit() {
  const { iso } = useLocalSearchParams<{ iso: string }>();
  const { session } = useSession();
  const [country, setCountry] = useState<Country | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [days, setDays] = useState('');
  const [regions, setRegions] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [all, v] = await Promise.all([
      getCountries(),
      supabase.from('visits').select('id,country_iso,days,region_codes,evidence_type,created_at').eq('country_iso', iso).order('created_at'),
    ]);
    setCountry(all.find((c) => c.iso2 === iso) ?? null);
    if (v.error) setError(v.error.message);
    else setVisits(v.data as Visit[]);
  }

  useEffect(() => { load().catch((e) => setError(e.message)); }, [iso]);

  async function save() {
    if (!session) return;
    const d = days.trim() ? parseInt(days, 10) : null;
    if (d !== null && (isNaN(d) || d < 1 || d > 3660)) return setError('Days must be a number from 1 to 3660.');
    const regionList = regions.split(',').map((r) => r.trim()).filter(Boolean);
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('visits').insert({
      user_id: session.user.id,
      country_iso: iso,
      days: d,
      region_codes: regionList.length ? regionList : null,
      evidence_type: 'self',
    });
    if (error) { setBusy(false); return setError(error.message); }
    try { await recompute(); } catch (e: any) { setError(e.message); }
    setBusy(false);
    router.back();
  }

  async function remove(id: number) {
    const { error } = await supabase.from('visits').delete().eq('id', id);
    if (error) return setError(error.message);
    await recompute().catch(() => {});
    load();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: country?.name ?? 'Add a trip' }} />
      <Title eyebrow={country ? `${country.region} · ${country.continent}` : ''}>{country?.name ?? iso}</Title>

      <Card>
        <Display size={20}>Add a trip</Display>
        <Field label="How many days? (leave blank if unsure)" value={days} onChangeText={setDays} keyboardType="number-pad" placeholder="e.g. 7" />
        <Field label="Places or regions visited, comma separated (optional)" value={regions} onChangeText={setRegions} placeholder="e.g. Tokyo, Kyoto, Osaka" />
        <Text style={{ fontSize: 12, color: colors.muted }}>
          Trips you add here are self-reported and count at 80%. Photo and booking imports will verify them later.
        </Text>
        <ErrorText>{error}</ErrorText>
        <Button label="Save trip" onPress={save} busy={busy} />
      </Card>

      {visits.length > 0 && (
        <Card>
          <Display size={20}>Your trips here</Display>
          {visits.map((v) => (
            <View key={v.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ flex: 1, color: colors.body }}>
                {v.days ? `${v.days} days` : 'Days not given'}
                {v.region_codes?.length ? ` · ${v.region_codes.join(', ')}` : ''}
                {v.evidence_type !== 'self' ? ' · verified' : ''}
              </Text>
              {v.evidence_type === 'self' && (
                <Pressable accessibilityRole="button" accessibilityLabel="Delete trip" onPress={() => remove(v.id)} style={{ padding: 10 }}>
                  <Text style={{ color: colors.wrongText, fontWeight: '600' }}>Delete</Text>
                </Pressable>
              )}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
