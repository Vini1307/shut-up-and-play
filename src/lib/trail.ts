// Dados derivados das páginas da trilha (/trilha/ e /trilha/<nível>/).
import { songDisplayTitle, type SongData } from './songs';

/** Nomes dos 8 níveis (tabela "Trilha de aprendizado" do PROMPT.md), pelo número do nível. */
export const LEVEL_NAMES: readonly string[] = [
  'Primeiros passos',
  'Primeiros acordes e riffs',
  'Power chords, palm mute e shuffle',
  'Pentatônica, blues e primeiro solo',
  'Pestana e campo harmônico',
  'Tétrades e cor',
  'Peso e escalas exóticas',
  'Harmonia avançada e ritmo',
];

/** `/trilha/<n>/`, sem a base: o chamador aplica `url()`. */
export function levelPath(n: number): string {
  return `/trilha/${n}/`;
}

/** O que o site diz a quem cumpriu todos os critérios de todos os níveis publicados. */
export function trailDoneText(levels: number): string {
  return `Parabéns! Você concluiu os ${levels} níveis da trilha. Agora, mantenha a mão em dia com o treino e escolha músicas novas.`;
}

/**
 * Caminho da ferramenta de um conceito (`metronomo?bpm=60` → `/metronomo/?bpm=60`), sem a base:
 * o site usa `trailingSlash: 'always'`, então a barra vai antes da query.
 */
export function toolPath(tool: string): string {
  const q = tool.indexOf('?');
  const path = (q === -1 ? tool : tool.slice(0, q)).replace(/^\/+|\/+$/g, '');
  const query = q === -1 ? '' : tool.slice(q + 1);
  return `/${path}/${query ? `?${query}` : ''}`;
}

/**
 * Músicas verificadas com ao menos um exemplo do nível, com só os exemplos dele,
 * ordenadas pelo título exibido.
 */
export function songsForLevel(
  songs: SongData[],
  level: number,
): { song: SongData; examples: { conceptId: string; section: string }[] }[] {
  return songs
    .filter((s) => s.verified)
    .flatMap((song) => {
      const examples = song.examples
        .filter((e) => e.level === level)
        .map(({ conceptId, section }) => ({ conceptId, section }));
      return examples.length > 0 ? [{ song, examples }] : [];
    })
    .sort((a, b) => songDisplayTitle(a.song).localeCompare(songDisplayTitle(b.song), 'pt-BR'));
}

/**
 * Músicas de blues do nível, na ordem do conteúdo, sem as que já aparecem no bloco de músicas
 * do nível (`shownSongIds`): a mesma música não sai duas vezes na página.
 */
export function bluesForLevel<T extends { level: number; order: number; songId?: string | undefined }>(
  songs: readonly T[],
  level: number,
  shownSongIds: ReadonlySet<string>,
): T[] {
  return songs
    .filter((s) => s.level === level && !(s.songId !== undefined && shownSongIds.has(s.songId)))
    .sort((a, b) => a.order - b.order);
}
