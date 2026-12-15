import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTE_TRAINER,
  NOTE_SECONDS,
  noteTrainerSearch,
  readNoteTrainerParams,
} from '../../../src/lib/noteTrainerParams';

describe('noteTrainerParams', () => {
  it('o padrão é naturais sem tempo e não aparece na URL', () => {
    expect(DEFAULT_NOTE_TRAINER).toEqual({ set: 'naturais', seconds: 0 });
    expect(noteTrainerSearch(DEFAULT_NOTE_TRAINER)).toBe('');
    expect(readNoteTrainerParams('')).toEqual({ options: DEFAULT_NOTE_TRAINER, canonicalSearch: null });
  });

  it('escreve a URL do exemplo', () => {
    expect(noteTrainerSearch({ set: 'todas', seconds: 6 })).toBe('?notas=todas&tempo=6');
  });

  it('ida e volta de todas as opções', () => {
    for (const set of ['naturais', 'todas'] as const) {
      for (const seconds of NOTE_SECONDS) {
        const o = { set, seconds };
        expect(readNoteTrainerParams(noteTrainerSearch(o))).toEqual({ options: o, canonicalSearch: null });
      }
    }
  });

  it.each(['?notas=xis', '?tempo=5', '?tempo=', '?tempo=abc', '?notas=naturais&tempo=0'])(
    '%s cai no padrão e some da URL',
    (search) => {
      expect(readNoteTrainerParams(search)).toEqual({ options: DEFAULT_NOTE_TRAINER, canonicalSearch: '' });
    },
  );

  it('um inválido não derruba o outro', () => {
    const r = readNoteTrainerParams('?notas=todas&tempo=99');
    expect(r).toEqual({ options: { set: 'todas', seconds: 0 }, canonicalSearch: '?notas=todas' });
  });

  it('tempo só vale na forma exata, e a ordem é notas, tempo', () => {
    expect(readNoteTrainerParams('?tempo=06').canonicalSearch).toBe('');
    expect(readNoteTrainerParams('?tempo=6&notas=todas').canonicalSearch).toBe('?notas=todas&tempo=6');
  });

  it('parâmetros de fora ficam', () => {
    expect(readNoteTrainerParams('?x=1&tempo=6').canonicalSearch).toBeNull();
    expect(readNoteTrainerParams('?x=1&tempo=7').canonicalSearch).toBe('?x=1');
  });
});
