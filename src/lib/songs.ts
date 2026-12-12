import type { z } from 'astro/zod';
import { toRomaji } from 'wanakana';
import type { songSchema } from '../content/schemas';

export type SongData = z.infer<typeof songSchema>;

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

export function songSearchLinks(s: SongData): { youtube: string; spotify: string } {
  const q = encodeURIComponent(`${s.artist} ${s.titleOriginal}`);
  return {
    youtube: s.searchLinks?.youtube ?? `https://www.youtube.com/results?search_query=${q}`,
    spotify: s.searchLinks?.spotify ?? `https://open.spotify.com/search/${q}`,
  };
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
