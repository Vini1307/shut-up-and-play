import { describe, expect, it } from 'vitest';
import { createConductor, STABLE_MS } from '../../../src/maestro/conductor';
import type { HandsReading } from '../../../src/maestro/gestures';

const hand = (degree: HandsReading['degree'], extra: Partial<HandsReading> = {}): HandsReading => ({
  degree,
  tilted: false,
  kind: 'triades',
  volume: 0.5,
  ...extra,
});
const FIST = hand(0);
const cue = (degree: number, tilted = false, kind = 'triades') => ({ degree, tilted, kind });

/** Alimenta o maestro a cada 16 ms com `r`, de `from` até `to` (ms), e junta o que tocou. */
function feed(c: ReturnType<typeof createConductor>, r: HandsReading | null, from: number, to: number) {
  const played: unknown[] = [];
  let last = c.push(r, from);
  if (last.play) played.push(last.play);
  for (let t = from + 16; t <= to; t += 16) {
    last = c.push(r, t);
    if (last.play) played.push(last.play);
  }
  return { played, last };
}

describe('maestro', () => {
  it('toca uma vez, depois de 150 ms estável', () => {
    const c = createConductor('triades');
    expect(STABLE_MS).toBe(150);
    const early = feed(c, hand(1), 0, 140);
    expect(early.played).toEqual([]);
    expect(early.last.current).toBeNull();
    const rest = feed(c, hand(1), 156, 400);
    expect(rest.played).toEqual([cue(1)]);
    expect(rest.last.current).toEqual(cue(1));
  });

  it('o mesmo gesto mantido não repete', () => {
    const c = createConductor('triades');
    expect(feed(c, hand(1), 0, 2000).played).toHaveLength(1);
  });

  it('tremor de 1 quadro não toca nem reinicia a contagem', () => {
    const c = createConductor('triades');
    feed(c, hand(1), 0, 96);
    expect(c.push(hand(2), 112).play).toBeNull();
    // o quadro errado não zerou a contagem: o 1 toca no primeiro quadro depois dos 150 ms
    expect(c.push(hand(1), 128).play).toBeNull();
    expect(c.push(hand(1), 150).play).toEqual(cue(1));
  });

  it('um quadro errado não derruba o gesto que já tocou nem o faz repetir', () => {
    const c = createConductor('triades');
    feed(c, hand(1), 0, 300);
    c.push(hand(3), 316);
    expect(feed(c, hand(1), 332, 800).played).toEqual([]);
  });

  it('gesto novo estável troca o acorde', () => {
    const c = createConductor('triades');
    feed(c, hand(1), 0, 300);
    const r = feed(c, hand(5), 316, 700);
    expect(r.played).toEqual([cue(5)]);
    expect(r.last.current).toEqual(cue(5));
  });

  it('tremor entre dois números de dedos: só troca depois de estável', () => {
    const c = createConductor('triades');
    const played: unknown[] = [];
    for (let i = 0, t = 0; i < 40; i++, t += 16) {
      const o = c.push(hand(i % 2 ? 2 : 3), t);
      if (o.play) played.push(o.play);
    }
    expect(played).toEqual([]);
  });

  it('punho e de novo o gesto repete', () => {
    const c = createConductor('triades');
    feed(c, hand(3), 0, 300);
    const fist = feed(c, FIST, 316, 600);
    expect(fist.played).toEqual([]);
    expect(fist.last.current).toBeNull();
    expect(feed(c, hand(3), 616, 900).played).toEqual([cue(3)]);
  });

  it('mão sumida, por qualquer tempo, não toca; voltar com o mesmo gesto não repete', () => {
    const c = createConductor('triades');
    feed(c, hand(3), 0, 300);
    const gone = feed(c, null, 316, 5000);
    expect(gone.played).toEqual([]);
    expect(gone.last.current).toEqual(cue(3)); // o acorde atual não é cortado
    expect(feed(c, hand(3), 5016, 6000).played).toEqual([]);
  });

  it('mão sumida e depois punho e gesto: repete', () => {
    const c = createConductor('triades');
    feed(c, hand(3), 0, 300);
    feed(c, null, 316, 600);
    feed(c, FIST, 616, 900);
    expect(feed(c, hand(3), 916, 1200).played).toEqual([cue(3)]);
  });

  it('a mão do grau aparecendo já com gesto: toca depois de estável, sem ter passado por punho', () => {
    const c = createConductor('triades');
    expect(feed(c, null, 0, 500).played).toEqual([]);
    expect(feed(c, hand(4), 516, 800).played).toEqual([cue(4)]);
  });

  it('inclinar troca o acorde', () => {
    const c = createConductor('triades');
    feed(c, hand(1), 0, 300);
    expect(feed(c, hand(1, { tilted: true }), 316, 600).played).toEqual([cue(1, true)]);
  });

  it('o tipo vem da mão direita; punho mantém o último; sem a direita volta ao da página', () => {
    const c = createConductor('triades');
    expect(feed(c, hand(1, { kind: 'tetrades' }), 0, 300).played).toEqual([cue(1, false, 'tetrades')]);
    // punho da direita: kind null mas com volume = mantém tetrades, nada novo toca
    expect(feed(c, hand(1, { kind: null }), 316, 700).played).toEqual([]);
    expect(feed(c, hand(2, { kind: null }), 716, 1000).played).toEqual([cue(2, false, 'tetrades')]);
    // direita some (kind e volume nulos): tipo da página
    expect(feed(c, hand(2, { kind: null, volume: null }), 1016, 1300).played).toEqual([cue(2, false, 'triades')]);
  });

  it('volume: o da direita, 0,8 sem ela, e o último quando a mão some', () => {
    const c = createConductor('triades');
    expect(c.push(hand(1, { volume: 0.3 }), 0).volume).toBe(0.3);
    expect(c.push(hand(1, { volume: null, kind: null }), 16).volume).toBe(0.8);
    expect(c.push(null, 32).volume).toBe(0.8);
    expect(c.push(hand(1, { volume: 0.6 }), 48).volume).toBe(0.6);
    expect(c.push(null, 64).volume).toBe(0.6);
  });

  it('reset esquece tudo', () => {
    const c = createConductor('triades');
    feed(c, hand(3), 0, 300);
    c.reset();
    expect(feed(c, hand(3), 316, 600).played).toEqual([cue(3)]);
  });
});
