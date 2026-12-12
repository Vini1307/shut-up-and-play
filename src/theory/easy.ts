import { chordSymbol, type ChordQualityId } from './chords';
import { capoShapes, capoSuggestions, parseChordLine } from './transpose';

const SIMPLER: Partial<Record<ChordQualityId, ChordQualityId>> = {
  '7m': 'maior',
  add9: 'maior',
  sus2: 'maior',
  sus4: 'maior',
  aum: 'maior',
  '9': '7',
  m7: 'menor',
  m7b5: 'dim',
  dim7: 'dim',
};

export function simplifyQuality(q: ChordQualityId): ChordQualityId {
  return SIMPLER[q] ?? q;
}

export interface EasyVersion {
  capo: number;
  shapes: string[];
  original: string[];
  changed: boolean;
  easyCount: number;
}

/** Versão fácil: qualidades simples, sem baixo e com o capotraste que mais cabe nas formas abertas. */
export function easyVersion(chords: string[]): EasyVersion | null {
  const parsed = chords.flatMap((symbol) => {
    const t = parseChordLine(symbol.trim())[0];
    return t?.kind === 'chord' ? [{ symbol, ...t }] : [];
  });
  if (parsed.length === 0) return null;
  const simple = parsed.map((c) => ({ root: c.root, quality: simplifyQuality(c.quality) }));
  const best = capoSuggestions(simple, { tuningOffset: 0, maxCapo: 7 })[0]!;
  const shapes = capoShapes(simple, best.capo).map((c) => chordSymbol(c.root, c.quality));
  const simplified = parsed.some((c, i) => c.bass !== null || c.quality !== simple[i]!.quality);
  return {
    capo: best.capo,
    shapes,
    original: parsed.map((c) => c.symbol),
    changed: best.capo !== 0 || simplified,
    easyCount: best.easy,
  };
}
