export const finaleMinimumWords = 600;

export function isShortFinale(text: string, episodeNumber: number, plannedEpisodes: number) {
  if (episodeNumber < plannedEpisodes) return false;

  const words = text.match(/\p{L}+(?:[-’']\p{L}+)*/gu);
  return (words?.length ?? 0) < finaleMinimumWords;
}
