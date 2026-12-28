import { BRAND } from './brand';

/** Hands a picture and its words to the phone's share menu, or saves the picture on a computer. Returns what to tell the player. */
export async function sendPicture(card: { blob: Blob; url: string }, name: string, text: string): Promise<string> {
  const file = new File([card.blob], `${BRAND}-${name.toLowerCase().replace(/\s+/g, '-')}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return ''; // they closed the share menu
    }
  }
  const a = document.createElement('a');
  a.href = card.url;
  a.download = file.name;
  a.click();
  return 'Picture saved. Post it anywhere.';
}
