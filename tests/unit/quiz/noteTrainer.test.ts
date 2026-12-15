import { describe, expect, it } from 'vitest';
import { FAR_CENTS, MATCH_HOLD_MS, MAX_GAP_MS, buildDeck, createNoteMatcher } from '../../../src/quiz/noteTrainer';
import { makeRng } from '../../../src/quiz/rng';
import { midiToFreq, type PitchClass } from '../../../src/theory';

const LA = 9;
const SI = 11;
const NATURALS = [0, 2, 4, 5, 7, 9, 11];

/** Alimenta o matcher a cada 10 ms, de `from` a `to` (inclusive); devolve a última saída. */
function feed(m: ReturnType<typeof createNoteMatcher>, freq: number | null, from: number, to: number) {
  let out = m.push(freq, from);
  for (let t = from + 10; t <= to; t += 10) out = m.push(freq, t);
  return out;
}

describe('buildDeck', () => {
  const seeds = Array.from({ length: 100 }, (_, i) => i + 1);

  it('naturais em 10: as 7 primeiras são as 7 naturais, e só entram naturais', () => {
    for (const seed of seeds) {
      const deck = buildDeck('naturais', 10, makeRng(seed));
      expect(deck).toHaveLength(10);
      expect([...deck.slice(0, 7)].sort((a, b) => a - b)).toEqual(NATURALS);
      expect(deck.every((pc) => NATURALS.includes(pc))).toBe(true);
    }
  });

  it('todas: o conjunto inteiro aparece antes de repetir', () => {
    for (const seed of seeds) {
      const deck = buildDeck('todas', 24, makeRng(seed));
      expect(new Set(deck.slice(0, 12)).size).toBe(12);
      expect(new Set(deck.slice(12)).size).toBe(12);
    }
  });

  it('nenhuma nota se repete a menos de 3 posições, inclusive nas emendas', () => {
    for (const set of ['naturais', 'todas'] as const) {
      for (const seed of seeds) {
        const deck = buildDeck(set, 60, makeRng(seed));
        deck.forEach((pc, i) => {
          expect(pc).not.toBe(deck[i - 1]);
          expect(pc).not.toBe(deck[i - 2]);
        });
      }
    }
  });
});

describe('createNoteMatcher', () => {
  it('constantes', () => {
    expect(MATCH_HOLD_MS).toBe(150);
    expect(FAR_CENTS).toBe(30);
    expect(MAX_GAP_MS).toBe(100);
  });

  it.each([110, 220, 440])('Lá em %i Hz acerta depois de 150 ms seguidos', (hz) => {
    const m = createNoteMatcher(440);
    m.setTarget(LA);
    expect(feed(m, hz, 1000, 1140)).toEqual({ matched: false, heard: null });
    expect(m.push(hz, 1150)).toEqual({ matched: true, heard: { pc: LA, cents: 0 } });
  });

  it('100 ms, silêncio e mais 100 ms não acertam', () => {
    const m = createNoteMatcher(440);
    m.setTarget(LA);
    expect(feed(m, 110, 0, 100).matched).toBe(false);
    expect(m.push(null, 110)).toEqual({ matched: false, heard: null });
    expect(feed(m, 110, 120, 220).matched).toBe(false);
  });

  it('outra nota no meio zera a contagem; trocar de oitava não', () => {
    const m = createNoteMatcher(440);
    m.setTarget(LA);
    feed(m, 110, 0, 100);
    m.push(midiToFreq(47), 110);
    expect(feed(m, 110, 120, 260).matched).toBe(false);
    m.setTarget(LA);
    feed(m, 110, 300, 400);
    expect(feed(m, 220, 410, 450).matched).toBe(true);
  });

  it('quadro travado: duas leituras a 500 ms não acertam nem informam; as seguintes, sim', () => {
    for (const target of [LA, SI] as const) {
      const m = createNoteMatcher(440);
      m.setTarget(target);
      m.push(110, 0);
      expect(m.push(110, 500)).toEqual({ matched: false, heard: null });
      expect(feed(m, 110, 510, 640)).toEqual({ matched: false, heard: null });
      expect(m.push(110, 650)).toEqual({ matched: target === LA, heard: { pc: LA, cents: 0 } });
    }
  });

  it('um intervalo de até MAX_GAP_MS não zera a contagem', () => {
    const m = createNoteMatcher(440);
    m.setTarget(LA);
    m.push(110, 0);
    m.push(110, MAX_GAP_MS);
    expect(m.push(110, 2 * MAX_GAP_MS).matched).toBe(true);
  });

  it('com a4 = 432, 432 Hz é Lá com 0 cents', () => {
    const m = createNoteMatcher(432);
    m.setTarget(LA);
    expect(feed(m, 432, 0, 150)).toEqual({ matched: true, heard: { pc: LA, cents: 0 } });
  });

  it('a nota errada vira `heard` depois de 150 ms e não acerta', () => {
    const m = createNoteMatcher(440);
    m.setTarget(LA);
    expect(feed(m, midiToFreq(47), 0, 140).heard).toBeNull();
    expect(feed(m, midiToFreq(47), 150, 200)).toEqual({ matched: false, heard: { pc: SI, cents: 0 } });
  });

  it('setTarget zera a contagem', () => {
    const m = createNoteMatcher(440);
    m.setTarget(SI);
    feed(m, 110, 0, 140);
    m.setTarget(LA);
    expect(feed(m, 110, 150, 290).matched).toBe(false);
    expect(m.push(110, 300).matched).toBe(true);
  });

  describe('a nota do acerto anterior ainda soando', () => {
    function afterMatch(next: PitchClass = SI) {
      const m = createNoteMatcher(440);
      m.setTarget(LA);
      expect(feed(m, 110, 0, 150).matched).toBe(true);
      feed(m, 110, 160, 900); // a pausa do acerto
      m.setTarget(next);
      return m;
    }

    it('não vira `heard` enquanto soa sem interrupção', () => {
      expect(feed(afterMatch(), 110, 910, 2000)).toEqual({ matched: false, heard: null });
    });

    it('um quadro travado não a libera', () => {
      const m = afterMatch();
      feed(m, 110, 910, 1200);
      expect(feed(m, 110, 1700, 2000).heard).toBeNull();
    });

    it('depois de um silêncio, vira', () => {
      const m = afterMatch();
      feed(m, 110, 910, 1200);
      m.push(null, 1210);
      expect(feed(m, 110, 1220, 1370).heard).toEqual({ pc: LA, cents: 0 });
    });

    it('depois de outra nota, vira', () => {
      const m = afterMatch(0);
      feed(m, 110, 910, 1200);
      m.push(midiToFreq(47), 1210);
      expect(feed(m, 110, 1220, 1370).heard).toEqual({ pc: LA, cents: 0 });
    });

    it('o silêncio durante a pausa já libera a nota', () => {
      const m = createNoteMatcher(440);
      m.setTarget(LA);
      feed(m, 110, 0, 150);
      m.push(null, 300);
      m.setTarget(SI);
      expect(feed(m, 110, 900, 1050).heard).toEqual({ pc: LA, cents: 0 });
    });
  });
});
