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
