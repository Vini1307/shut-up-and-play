import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { songsForLevel } from '../../../src/lib/trail';
import { songDisplayTitle, type SongData } from '../../../src/lib/songs';
import type { TrainingLevel } from '../../../src/lib/training';
import { PUBLISHED_LEVELS, TRACK_IDS } from '../../../src/lib/trailProgress';
import type { Progress } from '../../../src/stores/progress';

const root = join(process.cwd(), 'src/content');
const read = (path: string) => parse(readFileSync(join(root, path), 'utf8'));

const songs = readdirSync(join(root, 'songs')).map((f) => ({
  id: f.replace(/\.yaml$/, ''),
  data: read(`songs/${f}`) as SongData,
}));
const idOf = new Map(songs.map((s) => [s.data, s.id]));

/** Os níveis publicados como a página do treino os entrega, com o conteúdo real. */
export const trainingLevels: TrainingLevel[] = PUBLISHED_LEVELS.map((level) => {
  const data = read(`levels/${level}.yaml`);
  return {
    level,
    criteria: Object.fromEntries(
      TRACK_IDS.map((t) => [t, data.tracks[t].criterion]),
    ) as TrainingLevel['criteria'],
    ...data.training,
    songs: songsForLevel(songs.map((s) => s.data), level).map(({ song, examples }) => ({
      id: idOf.get(song)!,
      title: songDisplayTitle(song),
      artist: song.artist,
      path: `/musicas/${idOf.get(song)}/`,
      section: [...new Set(examples.map((e) => e.section))].join(', '),
    })),
  };
});

/** Progresso com os critérios cumpridos: `{ 'riffs-solo': 2 }` cumpre os níveis 0 a 2 dessa trilha. */
export function progressUpTo(done: Partial<Record<(typeof TRACK_IDS)[number], number>>): Progress {
  const p: Progress = { criteria: {}, quizzes: {} };
  for (const [track, last] of Object.entries(done)) {
    for (let n = 0; n <= last; n++) {
      const id = `n${n}-${track}`;
      if (track === 'teoria' || track === 'ouvido') p.quizzes[id] = [1, 1];
      else p.criteria[id] = ['2026-01-01', '2026-01-02'];
    }
  }
  return p;
}
