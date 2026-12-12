// Dados derivados das páginas de música e de artista: o que cada seção mostra e as rotas.
import { chordSymbol, easyVersion, getTuning, notePt, parseChordLine, parseNote, simplifyQuality, toUnicode } from '../theory';
import type { EasyVersion } from '../theory/easy';
import { artistSlug, reportIssueUrl, songDisplayTitle, type SongData } from './songs';
import { url } from './url';

interface SongEntry {
  id: string;
  data: SongData;
}

export interface EasySongVersion extends EasyVersion {
  /** As formas fáceis, na ordem, separadas pelos trechos da música. */
  sections: { section: string; shapes: string[] }[];
}

export interface SongPageSections {
  version: boolean;
  progression: boolean;
  easy: EasySongVersion | null;
  strum: boolean;
  notes: boolean;
  outsidePlaylist: boolean;
}

/** Uma versão fácil para a música inteira (um capotraste só), separada por trecho. */
function easyForSong(s: SongData): EasySongVersion | null {
  const sections = s.progression ?? [];
  const all = sections.flatMap((p) => p.chords);
  const ev = all.length > 0 ? easyVersion(all) : null;
  if (!ev) return null;
  // o esquema só aceita acordes válidos, então as formas casam um a um com os trechos
  if (ev.shapes.length !== all.length) {
    return { ...ev, sections: [{ section: 'trecho', shapes: ev.shapes }] };
  }
  let i = 0;
  return {
    ...ev,
    sections: sections.map((p) => {
      const shapes = ev.shapes.slice(i, i + p.chords.length);
      i += p.chords.length;
      return { section: p.section, shapes };
    }),
  };
}

/** Quais seções opcionais a página mostra: nenhuma seção vazia. */
export function songPageSections(s: SongData): SongPageSections {
  return {
    version: s.version !== undefined,
    progression: (s.progression?.length ?? 0) > 0,
    easy: easyForSong(s),
    strum: s.strum !== undefined,
    notes: !!s.notes,
    outsidePlaylist: !s.fromPlaylist,
  };
}

/** Acorde da batida: o primeiro do trecho, ou a tônica. */
export function strumChord(s: SongData): string {
  return s.progression?.[0]?.chords[0] ?? s.key;
}

/** Frase da versão fácil, a partir do que de fato mudou. */
export function easyNote(ev: EasyVersion): string {
  if (!ev.changed) return 'Os acordes deste trecho já são os mais fáceis.';
  const pairs = new Map<string, string>();
  for (const symbol of ev.original) {
    const t = parseChordLine(symbol.trim())[0];
    if (t?.kind !== 'chord') continue;
    const simple = chordSymbol(t.root, simplifyQuality(t.quality));
    if (simple !== chordSymbol(t.root, t.quality) || t.bass !== null) pairs.set(toUnicode(symbol), simple);
  }
  const parts: string[] = [];
  if (pairs.size > 0) {
    parts.push(`simplificamos ${[...pairs].map(([a, b]) => `${a} → ${b}`).join(', ')}`);
  }
  if (ev.capo > 0) parts.push('trocamos pestana por forma aberta com capotraste');
  const text = parts.join(' e ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}. Soa parecido, não igual.`;
}

/** `Em` → `Mi menor`; `Bb` → `Si♭ maior`. */
export function keyNamePt(key: string): string {
  const minor = key.endsWith('m') && parseNote(key.slice(0, -1)) !== null;
  const note = parseNote(minor ? key.slice(0, -1) : key);
  if (!note) throw new Error(`keyNamePt: tom inválido "${key}"`);
  return `${notePt(note)} ${minor ? 'menor' : 'maior'}`;
}

export function songPath(id: string): string {
  return url(`/musicas/${id}/`);
}

export function artistPath(artist: string): string {
  return url(`/artistas/${artistSlug(artist)}/`);
}

export function songPageTitle(s: SongData): string {
  return `${songDisplayTitle(s)} – ${s.artist}: tom, afinação e acordes | Shut Up & Play`;
}

export function songPageDescription(s: SongData): string {
  const tuning = getTuning(s.tuning)!;
  const capo = s.capo > 0 ? `, capotraste na casa ${s.capo}` : '';
  return `${songDisplayTitle(s)}, de ${s.artist}, na guitarra: tom de ${keyNamePt(s.key)}, afinação ${tuning.name}${capo}. Onde ela ensina, acordes e fontes.`;
}

/** Link do "Reportar erro" da música, com a URL absoluta da página. */
export function songReportUrl(id: string, s: SongData, site: string | URL): string {
  return reportIssueUrl('musica', {
    id,
    title: `${songDisplayTitle(s)} – ${s.artist}`,
    pageUrl: new URL(songPath(id), site).href,
  });
}

/** Página do nível, se ela existe; senão `null` (mostra "nível N" sem link). */
export function levelHref(level: number, existing: ReadonlySet<number>): string | null {
  return existing.has(level) ? url(`/trilha/${level}/`) : null;
}

export const VERSION_PT: Record<NonNullable<SongData['version']>, string> = {
  estudio: 'estúdio',
  'ao-vivo': 'ao vivo',
  unplugged: 'unplugged (acústica)',
  remaster: 'remasterizada',
};

export const SOURCE_KIND_PT: Record<SongData['sources'][number]['kind'], string> = {
  tab: 'tablatura',
  cifra: 'cifra',
  licao: 'lição',
  artigo: 'artigo',
  wiki: 'wiki',
  oficial: 'oficial',
};

export function songStaticPaths(entries: SongEntry[]): { params: { id: string }; props: SongEntry }[] {
  return entries.filter((e) => e.data.verified).map((e) => ({ params: { id: e.id }, props: e }));
}

export function artistStaticPaths(
  entries: SongEntry[],
): { params: { slug: string }; props: { artist: string; songs: SongEntry[] } }[] {
  const bySlug = new Map<string, { artist: string; songs: SongEntry[] }>();
  for (const e of entries) {
    if (!e.data.verified) continue;
    const slug = artistSlug(e.data.artist);
    const group = bySlug.get(slug) ?? { artist: e.data.artist, songs: [] };
    group.songs.push(e);
    bySlug.set(slug, group);
  }
  return [...bySlug].map(([slug, g]) => ({
    params: { slug },
    props: {
      artist: g.artist,
      songs: g.songs.sort((a, b) => songDisplayTitle(a.data).localeCompare(songDisplayTitle(b.data), 'pt-BR')),
    },
  }));
}
