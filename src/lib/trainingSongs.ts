// Músicas do "Treino de hoje", montadas no build: só o que dá para tocar com o que o nível ensina.
import { getTuning } from '../theory';
import { songDisplayTitle, type SongData } from './songs';
import { songsForLevel } from './trail';
import type { TrainingSong } from './training';

/** O que interessa de um nível (src/content/levels). */
export interface SongLevel {
  level: number;
  tracks: Record<'acordes-ritmo' | 'riffs-solo', { conceptIds: string[] }>;
}

/**
 * Músicas verificadas com um exemplo do nível em Acordes & Ritmo ou Riffs & Solo: os de teoria e
 * ouvido são de escuta. O trecho é o do primeiro exemplo que serve; `training` nele muda o texto
 * ou o deixa de fora.
 */
export function trainingSongs(
  entries: readonly { id: string; data: SongData }[],
  { level, tracks }: SongLevel,
): TrainingSong[] {
  const concepts = new Set([...tracks['acordes-ritmo'].conceptIds, ...tracks['riffs-solo'].conceptIds]);
  const idOf = new Map(entries.map((e) => [e.data, e.id]));
  return songsForLevel(
    entries.map((e) => e.data),
    level,
  ).flatMap(({ song }) => {
    const example = song.examples.find(
      (e) => e.level === level && concepts.has(e.conceptId) && e.training !== false,
    );
    if (!example) return [];
    const id = idOf.get(song)!;
    return {
      id,
      title: songDisplayTitle(song),
      artist: song.artist,
      path: `/musicas/${id}/`,
      section: example.training || example.section,
      ...(song.tuning !== 'padrao'
        ? { tuning: { name: getTuning(song.tuning)!.name, path: `/afinacoes/${song.tuning}/` } }
        : {}),
    };
  });
}
