import type { z } from 'astro/zod';
import { toRomaji } from 'wanakana';
import type { GENRES, songSchema } from '../content/schemas';
import { parseChordSymbol, type ChordQualityId } from '../theory';

export type SongData = z.infer<typeof songSchema>;
export type Genre = (typeof GENRES)[number];

/** Nome do gênero na interface; o slug fica para valores, URLs e ids. */
export const GENRE_LABELS: Record<Genre, string> = {
  metal: 'Metal',
  'nu-metal': 'Nu metal',
  grunge: 'Grunge',
  punk: 'Punk',
  rock: 'Rock',
  blues: 'Blues',
  soul: 'Soul',
  funk: 'Funk',
  'j-rock': 'J-rock',
  'j-pop': 'J-pop',
  'city-pop': 'City pop',
  anisong: 'Anisong',
};

export function genreLabel(genre: string): string {
  return GENRE_LABELS[genre as Genre] ?? genre;
}

const JAPANESE = /[぀-ヿ㐀-鿿]/;

/**
 * Separa a parte em japonês de um título de exibição (`紅蓮華 - Gurenge`): `ja` leva o
 * `lang="ja"` e só existe quando há kana ou kanji. `rest` é o que sobra, com o ` - Gurenge`.
 */
export function splitJapaneseTitle(title: string): { ja: string | null; rest: string } {
  if (!JAPANESE.test(title)) return { ja: null, rest: title };
  const cut = title.indexOf(' - ');
  return cut < 0 ? { ja: title, rest: '' } : { ja: title.slice(0, cut), rest: title.slice(cut) };
}

/** Corta um texto em trechos, para pôr `lang="ja"` só nos que têm kana ou kanji. */
export function splitJapaneseRuns(text: string): { text: string; ja: boolean }[] {
  return text
    .split(/([぀-ヿ㐀-鿿]+)/)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, ja: JAPANESE.test(part) }));
}

const REPO_ISSUES = 'https://github.com/Vini1307/shut-up-and-play/issues/new';

/** Formulário "Sugerir música". */
export const SUGGEST_SONG_URL = `${REPO_ISSUES}?template=sugerir-musica.yml`;

/** `紅蓮華 - Gurenge`, ou só o título original quando não há `titleLatin`. */
export function songDisplayTitle(s: SongData): string {
  return s.titleLatin ? `${s.titleOriginal} - ${s.titleLatin}` : s.titleOriginal;
}

/** Slug ASCII do artista: minúsculas, sem acento; japonês passa por romaji. */
export function artistSlug(artist: string): string {
  const slug = toRomaji(artist)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) throw new Error(`artistSlug: slug vazio para "${artist}"`);
  return slug;
}

/** Links de busca no YouTube e no Spotify para um texto livre (`"música artista"`). */
export function searchLinks(text: string): { youtube: string; spotify: string } {
  const q = encodeURIComponent(text);
  return {
    youtube: `https://www.youtube.com/results?search_query=${q}`,
    spotify: `https://open.spotify.com/search/${q}`,
  };
}

export function songSearchLinks(s: SongData): { youtube: string; spotify: string } {
  const found = searchLinks(`${s.artist} ${s.titleOriginal}`);
  return {
    youtube: s.searchLinks?.youtube ?? found.youtube,
    spotify: s.searchLinks?.spotify ?? found.spotify,
  };
}

/** Músicas verificadas com um acorde do tipo em `progression`, por artista; `section` é a primeira parte que o tem. */
export function songsWithQuality(
  songs: { id: string; data: SongData }[],
  quality: ChordQualityId,
): { id: string; song: SongData; section: string }[] {
  // o baixo depois da barra não muda o tipo: D/F# é maior
  const has = (symbol: string) => parseChordSymbol(symbol.split('/')[0]!)?.quality === quality;
  return songs
    .flatMap(({ id, data }) => {
      const part = data.verified ? data.progression?.find((p) => p.chords.some(has)) : undefined;
      return part ? [{ id, song: data, section: part.section }] : [];
    })
    .sort((a, b) => a.song.artist.localeCompare(b.song.artist, 'pt-BR'));
}

/** Músicas verificadas com um exemplo do conceito: as da playlist primeiro, depois por artista. */
export function songsForConcept(
  songs: { id: string; data: SongData }[],
  conceptId: string,
): { id: string; song: SongData; section: string }[] {
  return songs
    .flatMap(({ id, data }) => {
      const ex = data.verified ? data.examples.find((e) => e.conceptId === conceptId) : undefined;
      return ex ? [{ id, song: data, section: ex.section }] : [];
    })
    .sort(
      (a, b) =>
        Number(b.song.fromPlaylist) - Number(a.song.fromPlaylist) ||
        a.song.artist.localeCompare(b.song.artist, 'pt-BR'),
    );
}

/** Dificuldade 1–5 a partir do menor nível dos exemplos. */
export function songDifficulty(s: SongData): 1 | 2 | 3 | 4 | 5 {
  const min = Math.min(...s.examples.map((e) => e.level));
  if (min <= 1) return 1;
  if (min === 2) return 2;
  if (min <= 4) return 3;
  if (min <= 6) return 4;
  return 5;
}

/** Link do formulário de issue pré-preenchido com título e página. */
export function reportIssueUrl(
  kind: 'musica' | 'acorde',
  ref: { id: string; title: string; pageUrl: string },
): string {
  const template = kind === 'musica' ? 'corrigir-musica.yml' : 'corrigir-acorde.yml';
  const prefix = kind === 'musica' ? '[Música]' : '[Acorde]';
  const params = new URLSearchParams({
    template,
    title: `${prefix} ${ref.title}`,
    pagina: ref.pageUrl,
  });
  return `${REPO_ISSUES}?${params.toString()}`;
}
