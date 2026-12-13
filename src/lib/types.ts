export type Country = { iso2: string; name: string; region: string; continent: string };

export type CountryScore = {
  country_iso: string;
  been: number;
  know: number;
  score: number;
  is_home: boolean;
};

export type WorldScore = {
  world_score: number;
  been_index: number;
  know_index: number;
  traveller_type: 'Worldly' | 'Tourist' | 'Armchair Explorer' | 'Newcomer';
  percentile: number | null;
};

export type Visit = {
  id: number;
  country_iso: string;
  days: number | null;
  region_codes: string[] | null;
  evidence_type: string;
  created_at: string;
};

export type ChallengeQuestion = {
  id: number;
  category: string;
  difficulty: number;
  prompt: string;
  options: string[];
};

export type ChallengeCountry = { iso2: string; name: string; question_count: number };
