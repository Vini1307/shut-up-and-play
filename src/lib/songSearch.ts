import { isJapanese, toHiragana, toRomaji } from 'wanakana';
import { artistSlug, songDisplayTitle, type SongData } from './songs';

export interface SearchEntry {
  id: string;
  title: string;
  artist: string;
  artistSlug: string;
  genre: string;
  tuning: string;
  keys: string[];
}

const KANA = /[぀-ヿ]/;

/** NFKC, minúsculas, sem diacríticos latinos, katakana→hiragana, espaços colapsados. */
export function normalizeQuery(s: string): string {
  const base = s
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    // Só marcas latinas: preserva dakuten/handakuten do kana (U+3099/U+309A).
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC');
  return toHiragana(base, { passRomaji: true }).replace(/\s+/g, ' ').trim();
}

/** Forma normalizada e, se houver kana, a versão em romaji. */
function variants(text: string): string[] {
  const n = normalizeQuery(text);
  if (!n) return [];
  const out = [n];
  if (KANA.test(n)) out.push(toRomaji(n).replace(/\s+/g, ' ').trim());
  return out;
}

// Chaves de título e de artista por entrada, usadas só na ordenação.
const rankKeys = new WeakMap<SearchEntry, { titles: string[]; artists: string[] }>();

export function buildSearchIndex(songs: { id: string; data: SongData }[]): SearchEntry[] {
  return songs.map(({ id, data }) => {
    const titles = [data.titleOriginal, data.titleLatin ?? ''].flatMap(variants);
    const artists = variants(data.artist);
    const terms = data.searchTerms.flatMap(variants);
    const entry: SearchEntry = {
      id,
      title: songDisplayTitle(data),
      artist: data.artist,
      artistSlug: artistSlug(data.artist),
      genre: data.genre,
      tuning: data.tuning,
      keys: [...new Set([...titles, ...artists, ...terms])],
    };
    rankKeys.set(entry, { titles, artists });
    return entry;
  });
}

export function searchSongs(
  index: SearchEntry[],
  query: string,
  filters: { genre?: string; tuning?: string } = {},
): SearchEntry[] {
  const q = normalizeQuery(query);
  const pool = index.filter(
    (e) => (!filters.genre || e.genre === filters.genre) && (!filters.tuning || e.tuning === filters.tuning),
  );
  const byTitle = (a: SearchEntry, b: SearchEntry) => a.title.localeCompare(b.title);
  if (!q) return [...pool].sort(byTitle);

  // Consulta só em kana também vale como romaji (ぐれんげ → gurenge).
  const forms = [q];
  if (isJapanese(q) && KANA.test(q)) forms.push(toRomaji(q));
  const wordSets = forms.map((f) => f.split(' ').filter(Boolean));

  const matches = pool.filter((e) => wordSets.some((words) => words.every((w) => e.keys.some((k) => k.includes(w)))));

  const rank = (e: SearchEntry): number => {
    const r = rankKeys.get(e) ?? { titles: [normalizeQuery(e.title)], artists: [normalizeQuery(e.artist)] };
    if (forms.some((f) => r.titles.some((t) => t.startsWith(f)))) return 0;
    if (forms.some((f) => r.artists.some((a) => a.startsWith(f)))) return 1;
    return 2;
  };
  return matches.sort((a, b) => rank(a) - rank(b) || byTitle(a, b));
}
