// Dados derivados das páginas de música e de artista: o que cada seção mostra e as rotas.
import {
  chordSymbol,
  easyVersion,
  getTuning,
  isEasyShape,
  notePt,
  parseChordLine,
  parseChordSymbol,
  parseNote,
  tokenSymbol,
  toUnicode,
  transposeTokens,
  uniformOffset,
  type TuningId,
} from '../theory';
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

/**
 * Uma versão fácil para a música inteira (um capotraste só), separada por trecho.
 * Só na afinação padrão: as formas e o capotraste do easyVersion partem dela.
 */
function easyForSong(s: SongData): EasySongVersion | null {
  if (s.tuning !== 'padrao') return null;
  const sections = s.progression ?? [];
  const all = sections.flatMap((p) => p.chords);
  const ev = all.length > 0 ? easyVersion(all, { key: s.key }) : null;
  if (!ev) return null;
  // o esquema só aceita acordes válidos, então as formas casam um a um com os trechos
  if (ev.shapes.length !== all.length) {
    throw new Error(`easyForSong: ${ev.shapes.length} formas para ${all.length} acordes`);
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

/** `o A`, `o A e o B`, `o A, o B e o C`. */
function listChords(symbols: string[]): string {
  const items = symbols.map((x) => `o ${x}`);
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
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

/** Semitons da afinação abaixada por igual (meio tom abaixo = -1); 0 nas outras. */
function loweredOffset(s: SongData): number {
  const off = uniformOffset(getTuning(s.tuning)!);
  return off !== null && off !== 0 ? off : 0;
}

/** O acorde/tom escrito (forma) como soa na afinação abaixada, com ♯/♭ da afinação. */
function soundingSymbol(symbol: string, s: SongData): string {
  const offset = loweredOffset(s);
  if (offset === 0) return symbol;
  const tokens = transposeTokens(parseChordLine(symbol), offset, getTuning(s.tuning)!.spelling);
  return toUnicode(tokens.map(tokenSymbol).join(''));
}

export interface SongTuningView {
  /** Afinação dos chips de acorde: `null` = desenho da padrão. */
  chipTuning: TuningId | null;
  /** Tom que soa, quando a afinação é abaixada por igual e o dado guarda a forma. */
  soundingKey: string | null;
}

/**
 * Afinação abaixada por igual (meio tom, um tom…): tom e acordes guardam a FORMA (docs/pesquisa/08),
 * então os chips usam o desenho da padrão e a ficha diz o tom que soa. Drop/aberta: o desenho
 * muda, os chips seguem a afinação.
 */
export function songTuningView(s: SongData): SongTuningView {
  if (s.tuning === 'padrao') return { chipTuning: null, soundingKey: null };
  if (loweredOffset(s) !== 0) return { chipTuning: null, soundingKey: soundingSymbol(s.key, s) };
  return { chipTuning: s.tuning as TuningId, soundingKey: null };
}

/**
 * O que a batida toca: a forma do trecho na afinação da música, para soar como o disco.
 * Na abaixada por igual, o acorde vai como soa (a forma Em em meio tom abaixo soa E♭m) e o
 * motor monta a digitação na afinação da música, que cai no mesmo desenho da forma.
 */
export function strumSound(s: SongData): { chord: string; tuningId: TuningId } {
  return { chord: soundingSymbol(strumChord(s), s), tuningId: s.tuning as TuningId };
}

/** Frase da versão fácil, a partir do que de fato mudou. */
export function easyNote(ev: EasyVersion): string {
  if (!ev.changed) {
    // sem mudança, capo 0 e formas = acordes originais: nomeia como a música escreve (B♭, não A♯)
    const hard = [...new Set(ev.original.filter((_, i) => !isEasyShape(ev.shapes[i]!)).map(toUnicode))];
    if (ev.easyCount >= ev.shapes.length || hard.length === 0) {
      return 'Os acordes deste trecho já são os mais fáceis.';
    }
    return `Não achamos versão mais fácil: ${listChords(hard)} ${hard.length === 1 ? 'continua' : 'continuam'} com pestana.`;
  }
  // a qualidade que ficou é a da forma (o capotraste muda a raiz, não a qualidade)
  const pairs = new Map<string, string>();
  ev.original.forEach((symbol, i) => {
    const t = parseChordLine(symbol.trim())[0];
    const shape = parseChordSymbol(ev.shapes[i]!);
    if (t?.kind !== 'chord' || !shape) return;
    const used = chordSymbol(t.root, shape.quality);
    if (used !== chordSymbol(t.root, t.quality) || t.bass !== null) pairs.set(toUnicode(symbol), used);
  });
  const parts: string[] = [];
  if (pairs.size > 0) {
    parts.push(`simplificamos ${[...pairs].map(([a, b]) => `${a} → ${b}`).join(', ')}`);
  }
  if (ev.capo > 0) parts.push('trocamos pestana por forma aberta com capotraste');
  let text = parts.join(' e ');
  const hard = [...new Set(ev.shapes.filter((x) => !isEasyShape(x)).map(toUnicode))];
  if (ev.easyCount < ev.shapes.length && hard.length > 0) {
    text += `, mas ${listChords(hard)} ${hard.length === 1 ? 'continua' : 'continuam'} com pestana`;
  }
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}. Soa parecido, não igual.`;
}

/** `Em` → `Mi menor`; `Bb` → `Si♭ maior`. Com `tonicOnly`, `E` → `Mi`. */
export function keyNamePt(key: string, tonicOnly = false): string {
  const minor = key.endsWith('m') && parseNote(key.slice(0, -1)) !== null;
  const note = parseNote(minor ? key.slice(0, -1) : key);
  if (!note) throw new Error(`keyNamePt: tom inválido "${key}"`);
  return tonicOnly ? notePt(note) : `${notePt(note)} ${minor ? 'menor' : 'maior'}`;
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
  const { soundingKey } = songTuningView(s);
  const sounds = soundingKey ? ` (soa ${keyNamePt(soundingKey, s.tonicOnly)})` : '';
  return `${songDisplayTitle(s)}, de ${s.artist}, na guitarra: tom de ${keyNamePt(s.key, s.tonicOnly)}${sounds}, afinação ${tuning.name}${capo}. Onde ela ensina, acordes e fontes.`;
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
