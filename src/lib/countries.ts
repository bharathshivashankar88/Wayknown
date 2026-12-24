/**
 * Scene art per country. Every country uses the same structure:
 * a dusk base with the lights off, light layers revealed as the player answers,
 * and the fully lit painting for the finished stamp.
 */
export type SceneArt = {
  dusk: string;
  lights: { landmarks: string; streets: string };
  lit: string;
};

const base = `${import.meta.env.BASE_URL}scenes`;

const art = (iso: string): SceneArt => {
  const dir = `${base}/${iso.toLowerCase()}`;
  return {
    dusk: `${dir}/dusk.webp`,
    lights: { landmarks: `${dir}/lights-landmarks.webp`, streets: `${dir}/lights-streets.webp` },
    lit: `${dir}/lit.webp`,
  };
};

/** Countries whose illustrated stamp is ready. Others show a placeholder stamp. */
const SCENES: Record<string, SceneArt> = {
  JP: art('JP'),
};

export const sceneFor = (iso: string): SceneArt | null => SCENES[iso.toUpperCase()] ?? null;

/**
 * The picture at the top of Home. Until a country has its own hero image
 * (public/scenes/<iso>/hero.webp), it shows a crop of its journey painting.
 */
export type HeroArt = { src: string; position: string };

const HEROES: Record<string, HeroArt> = {
  JP: { src: `${base}/jp/journey.webp`, position: '50% 80%' },
};

export const heroFor = (iso: string): HeroArt | null => HEROES[iso.toUpperCase()] ?? null;
