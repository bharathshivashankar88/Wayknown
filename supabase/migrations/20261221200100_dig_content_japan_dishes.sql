-- First Daily Dig: dishes from Japan. editor_share = estimated share of players who name it.
with p as (
  insert into public.dig_prompts (country_iso, category, prompt, seconds, review_status, source)
  values ('JP', 'food', 'Name dishes from Japan', 60, 'approved',
          'Editor list; shares are estimates until 100 plays are finished')
  returning id
)
insert into public.dig_answers (prompt_id, canonical, aliases, editor_share)
select p.id, a.canonical, a.aliases, a.share from p, (values
  ('Sushi', array['nigiri','maki','sushi roll','makizushi','nigirizushi'], 0.90),
  ('Ramen', array['shoyu ramen','miso ramen','tonkotsu ramen','tonkotsu'], 0.75),
  ('Tempura', array['tenpura'], 0.35),
  ('Sashimi', array[]::text[], 0.30),
  ('Miso soup', array['miso','misoshiru','miso shiru'], 0.30),
  ('Udon', array['kitsune udon','kake udon'], 0.25),
  ('Gyoza', array['gyouza','dumplings','japanese dumplings'], 0.15),
  ('Teriyaki', array['chicken teriyaki','teriyaki chicken'], 0.15),
  ('Mochi', array['daifuku','mochi ice cream'], 0.15),
  ('Soba', array['zaru soba','buckwheat noodles'], 0.12),
  ('Onigiri', array['omusubi','rice ball','rice balls'], 0.12),
  ('Edamame', array[]::text[], 0.10),
  ('Yakitori', array[]::text[], 0.08),
  ('Katsu curry', array['japanese curry','kare raisu','curry rice','katsukare'], 0.08),
  ('Tonkatsu', array['katsu','pork cutlet'], 0.07),
  ('Takoyaki', array['octopus balls'], 0.06),
  ('Dorayaki', array[]::text[], 0.06),
  ('Okonomiyaki', array[]::text[], 0.04),
  ('Sukiyaki', array[]::text[], 0.04),
  ('Shabu-shabu', array['shabu shabu'], 0.04),
  ('Yakisoba', array[]::text[], 0.04),
  ('Natto', array['nattou'], 0.03),
  ('Unagi', array['unadon','unaju','eel rice'], 0.03),
  ('Katsudon', array[]::text[], 0.03),
  ('Tamagoyaki', array['japanese omelette','dashimaki'], 0.03),
  ('Karaage', array['kara age','japanese fried chicken'], 0.03),
  ('Gyudon', array['beef bowl','gyuudon'], 0.02),
  ('Oyakodon', array[]::text[], 0.02),
  ('Taiyaki', array[]::text[], 0.02),
  ('Dango', array['mitarashi dango'], 0.02),
  ('Omurice', array['omuraisu'], 0.02),
  ('Kaiseki', array['kaiseki ryori'], 0.02),
  ('Oden', array[]::text[], 0.01),
  ('Tsukemen', array[]::text[], 0.01),
  ('Umeboshi', array['pickled plum'], 0.01),
  ('Chawanmushi', array[]::text[], 0.008),
  ('Kushikatsu', array['kushiage'], 0.006),
  ('Korokke', array['croquette'], 0.006),
  ('Agedashi tofu', array['agedashi dofu'], 0.006),
  ('Nikujaga', array[]::text[], 0.005),
  ('Tsukemono', array['japanese pickles'], 0.005),
  ('Ochazuke', array['chazuke'], 0.005),
  ('Monjayaki', array['monja'], 0.004),
  ('Mentaiko', array['tarako'], 0.004),
  ('Okayu', array['japanese rice porridge'], 0.003),
  ('Hiyashi chuka', array['hiyashi chuuka'], 0.003)
) as a(canonical, aliases, share);

-- Japan runs from launch until the next prompt is scheduled
insert into public.dig_schedule (play_date, prompt_id)
select date '2026-12-22', id from public.dig_prompts where country_iso = 'JP' and prompt = 'Name dishes from Japan';
