import { supabase } from './supabase';
import type { Country, CountryScore, WorldScore } from './types';

let countriesCache: Country[] | null = null;

export async function getCountries(): Promise<Country[]> {
  if (countriesCache) return countriesCache;
  const { data, error } = await supabase.from('countries').select('iso2,name,region,continent').order('name');
  if (error) throw error;
  countriesCache = data as Country[];
  return countriesCache;
}

export async function getMyScores(): Promise<{ world: WorldScore | null; countries: CountryScore[] }> {
  const [w, c] = await Promise.all([
    supabase.from('world_scores').select('world_score,been_index,know_index,traveller_type,percentile').maybeSingle(),
    supabase.from('country_scores').select('country_iso,been,know,score,is_home'),
  ]);
  if (w.error) throw w.error;
  if (c.error) throw c.error;
  return {
    world: w.data as WorldScore | null,
    countries: (c.data ?? []).map((r: any) => ({ ...r, been: Number(r.been), know: Number(r.know), score: Number(r.score) })),
  };
}

export async function recompute(): Promise<WorldScore> {
  const { data, error } = await supabase.rpc('recompute_my_scores');
  if (error) throw error;
  return data as WorldScore;
}
