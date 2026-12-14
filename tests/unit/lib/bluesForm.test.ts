import { describe, expect, it } from 'vitest';
import { resolveChord } from '../../../src/components/chord/ChordPopover';
import {
  BLUES_SHUFFLE_HREF,
  DEFAULT_BLUES,
  bluesBars,
  bluesBuilderHref,
  bluesMode,
  bluesSearch,
  bluesTonic,
  bluesView,
  readBluesParams,
  type BluesChords,
  type BluesOptions,
} from '../../../src/lib/bluesForm';
import { parseBars, readProgressionState, serializeBars } from '../../../src/lib/progressionState';
import { ROOTS, keySlug, parseKeySlug, preferredTonic, toPitchClass } from '../../../src/theory';

const syms = (o: Partial<BluesOptions>) => bluesView({ ...DEFAULT_BLUES, ...o }).map((b) => b.symbol);

describe('bluesView', () => {
  it('Mi com sétima', () => {
    expect(syms({}).join(' ')).toBe('E7 E7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7');
    const labels = bluesView(DEFAULT_BLUES).map((b) => b.degreeLabel);
    expect(labels[0]).toBe('I7');
    expect(labels[11]).toBe('V7');
  });
  it('quick change', () => expect(syms({ quick: true })[1]).toBe('A7'));
  it('final resolve', () => expect(syms({ ending: 'resolve' })[11]).toBe('E7'));
  it('power em Lá', () => {
    const s = syms({ tonic: 'la', chords: 'power' });
    expect(s[0]).toBe('A5');
    expect(s[4]).toBe('D5');
    expect(s[8]).toBe('E5');
  });
  it('menor em Mi', () => {
    expect(syms({ chords: 'menor' }).join(' ')).toBe('Em7 Em7 Em7 Em7 Am7 Am7 Em7 Em7 C7 B7 Em7 B7');
    const l = bluesView({ ...DEFAULT_BLUES, chords: 'menor' }).map((b) => b.degreeLabel);
    expect([l[0], l[4], l[8], l[9]]).toEqual(['i7', 'iv7', 'VI7', 'V7']);
    expect(bluesMode({ ...DEFAULT_BLUES, chords: 'menor' })).toBe('menor');
  });
  it('menor: quick change põe iv7 no compasso 2; resolve põe i7 no 12', () => {
    expect(bluesBars({ ...DEFAULT_BLUES, chords: 'menor', quick: true })[1]).toEqual(['iv7']);
    expect(bluesBars({ ...DEFAULT_BLUES, chords: 'menor', ending: 'resolve' })[11]).toEqual(['i7']);
  });
  it('Lá♭ menor é escrito como Sol♯ menor (preferredTonic), como no resto do site', () => {
    const s = syms({ tonic: 'la-bemol', chords: 'menor' });
    expect(s.join(' ')).toBe('G♯m7 G♯m7 G♯m7 G♯m7 C♯m7 C♯m7 G♯m7 G♯m7 E7 D♯7 G♯m7 D♯7');
    expect(bluesBuilderHref({ ...DEFAULT_BLUES, tonic: 'la-bemol', chords: 'menor' })).toContain('tom=sol-sustenido');
  });
  it('Mi♭ menor empata (6♭ contra 6♯) e fica Mi♭ menor, com C♭7 no compasso 9', () => {
    const o = { ...DEFAULT_BLUES, tonic: 'mi-bemol', chords: 'menor' as const };
    expect(keySlug(bluesTonic(o))).toBe('mi-bemol');
    const s = syms(o);
    expect([s[0], s[4], s[8], s[9]]).toEqual(['E♭m7', 'A♭m7', 'C♭7', 'B♭7']);
  });
  it('Lá♭ com sétima continua Lá♭ (maior)', () => expect(syms({ tonic: 'la-bemol' })[0]).toBe('A♭7'));
  it('Si♭ com sétima', () => {
    const s = syms({ tonic: 'si-bemol' });
    expect([s[0], s[4], s[8]]).toEqual(['B♭7', 'E♭7', 'F7']);
  });
});

describe('todas as combinações', () => {
  for (const r of ROOTS) {
    for (const chords of ['setima', 'power', 'menor'] as BluesChords[]) {
      for (const quick of [false, true]) {
        for (const ending of ['turnaround', 'resolve'] as const) {
          const o: BluesOptions = { tonic: r.slug, chords, quick, ending };
          it(`${r.slug} ${chords} ${quick} ${ending}`, () => {
            const bars = bluesBars(o);
            expect(bars).toHaveLength(12);
            expect(parseBars(serializeBars(bars))).toEqual(bars);
            for (const v of bluesView(o)) expect(resolveChord(v.symbol)).not.toBeNull();
            expect(readBluesParams(bluesSearch(o)).canonicalSearch).toBeNull();
            expect(readBluesParams(bluesSearch(o)).options).toEqual(o);
          });
        }
      }
    }
  }
});

describe('readBluesParams', () => {
  it('inválidos caem no padrão', () => {
    expect(readBluesParams('?acordes=jazz&tom=xx&quick=2')).toEqual({ options: DEFAULT_BLUES, canonicalSearch: '' });
  });
  it('válidos ficam', () => {
    expect(readBluesParams('?tom=la&acordes=menor&quick=1&final=resolve')).toEqual({
      options: { tonic: 'la', chords: 'menor', quick: true, ending: 'resolve' },
      canonicalSearch: null,
    });
  });
  it('mantém os válidos, ordena e descarta extras', () => {
    expect(readBluesParams('?quick=1&x=1&tom=la&acordes=jazz').canonicalSearch).toBe('?tom=la&quick=1');
  });
  it('sem query', () => expect(readBluesParams('').canonicalSearch).toBeNull());
  it('padrões explícitos são retirados', () => {
    expect(readBluesParams('?tom=mi').canonicalSearch).toBe('');
  });
});

describe('bluesSearch', () => {
  it('padrão é vazio', () => expect(bluesSearch(DEFAULT_BLUES)).toBe(''));
});

describe('bluesBuilderHref', () => {
  it('lido de volta pelo montador', () => {
    for (const r of ROOTS) {
      for (const chords of ['setima', 'power', 'menor'] as BluesChords[]) {
        const o: BluesOptions = { ...DEFAULT_BLUES, tonic: r.slug, chords, quick: true };
        const href = bluesBuilderHref(o);
        expect(href).toContain('/campo-harmonico/?');
        const search = href.slice(href.indexOf('?'));
        const { state } = readProgressionState(search, {
          tonic: parseKeySlug('la')!, mode: 'maior', bars: [['I']], bpm: 80,
        });
        expect(keySlug(state.tonic)).toBe(keySlug(preferredTonic(toPitchClass(r.note), bluesMode(o))));
        expect(state.tonic).toEqual(bluesTonic(o));
        expect(state.mode).toBe(bluesMode(o));
        expect(state.bars).toEqual(bluesBars(o));
        expect(state.bpm).toBe(80);
      }
    }
  });
});

describe('BLUES_SHUFFLE_HREF', () => {
  it('metrônomo em shuffle', () => expect(BLUES_SHUFFLE_HREF.endsWith('/metronomo/?bpm=80&sub=2&swing=67')).toBe(true));
});
