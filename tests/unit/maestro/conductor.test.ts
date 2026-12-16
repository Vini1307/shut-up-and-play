import { describe, expect, it } from 'vitest';
import { createConductor, SIDE_GONE_MS, STABLE_MS } from '../../../src/maestro/conductor';
import { gestureChord } from '../../../src/maestro/chords';
import type { HandsReading } from '../../../src/maestro/gestures';
import { parseNote } from '../../../src/theory/notes';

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

  const GONE = (degree: HandsReading['degree'], extra: Partial<HandsReading> = {}) =>
    hand(degree, { kind: null, volume: null, ...extra });

  it('o tipo vem da mão direita; o punho dela mantém o último', () => {
    const c = createConductor('triades');
    expect(feed(c, hand(1, { kind: 'tetrades' }), 0, 300).played).toEqual([cue(1, false, 'tetrades')]);
    // punho da direita: kind null mas com volume = mantém tetrades, nada novo toca
    expect(feed(c, hand(1, { kind: null }), 316, 700).played).toEqual([]);
    expect(feed(c, hand(2, { kind: null }), 716, 1000).played).toEqual([cue(2, false, 'tetrades')]);
  });

  it('a direita some: o acorde que soa não muda, não repete e o volume fica', () => {
    const c = createConductor('triades');
    feed(c, hand(1, { kind: 'tetrades', volume: 0.3 }), 0, 300);
    const gone = feed(c, GONE(1), 316, 6000);
    expect(gone.played).toEqual([]);
    expect(gone.last.current).toEqual(cue(1, false, 'tetrades'));
    expect(gone.last.volume).toBe(0.3);
  });

  it('acorde novo com a direita ausente há menos de 1 s usa o último tipo e volume', () => {
    const c = createConductor('triades');
    expect(SIDE_GONE_MS).toBe(1000);
    feed(c, hand(1, { kind: 'tetrades', volume: 0.3 }), 0, 300);
    feed(c, GONE(1), 316, 400);
    const r = feed(c, GONE(2), 416, 900);
    expect(r.played).toEqual([cue(2, false, 'tetrades')]);
    expect(r.last.volume).toBe(0.3);
  });

  it('acorde novo com a direita ausente há 1 s ou mais usa o tipo da página e volume 0,8', () => {
    const c = createConductor('triades');
    feed(c, hand(1, { kind: 'tetrades', volume: 0.3 }), 0, 300);
    feed(c, GONE(1), 316, 1400);
    const r = feed(c, GONE(2, { tilted: true }), 1416, 1700);
    expect(r.played).toEqual([cue(2, true, 'triades')]);
    expect(r.last.volume).toBe(0.8);
  });

  it('repetir depois de punho, com a direita ausente há 1 s, usa o tipo da página', () => {
    const c = createConductor('triades');
    feed(c, hand(3, { kind: 'tetrades', volume: 0.3 }), 0, 300);
    feed(c, GONE(0), 316, 1500);
    const r = feed(c, GONE(3), 1516, 1800);
    expect(r.played).toEqual([cue(3, false, 'triades')]);
    expect(r.last.volume).toBe(0.8);
  });

  it('antes de a direita aparecer, vale o tipo da página e o volume 0,8', () => {
    const c = createConductor('tetrades');
    const r = feed(c, GONE(4), 0, 300);
    expect(r.played).toEqual([cue(4, false, 'tetrades')]);
    expect(r.last.volume).toBe(0.8);
  });

  it('volume: o da direita, e o último quando ela ou a mão do grau somem', () => {
    const c = createConductor('triades');
    expect(c.push(hand(1, { volume: 0.3 }), 0).volume).toBe(0.3);
    expect(c.push(GONE(1), 16).volume).toBe(0.3);
    expect(c.push(null, 32).volume).toBe(0.3);
    expect(c.push(hand(1, { volume: 0.6 }), 48).volume).toBe(0.6);
    expect(c.push(null, 64).volume).toBe(0.6);
  });

  it('inclinar num grau cujo acorde não muda não toca de novo (chordKey)', () => {
    const C = parseNote('C')!;
    const c = createConductor('triades', { chordKey: (q) => gestureChord(q, C, 'maior').symbol });
    expect(feed(c, hand(7), 0, 300).played).toEqual([cue(7)]);
    const tilt = feed(c, hand(7, { tilted: true }), 316, 700);
    expect(tilt.played).toEqual([]);
    expect(tilt.last.current).toEqual(cue(7));
    expect(feed(c, hand(1), 716, 1000).played).toEqual([cue(1)]);
    expect(feed(c, hand(1, { tilted: true }), 1016, 1300).played).toEqual([cue(1, true)]);
  });

  it('um quadro descartado como tremor não muda o tipo', () => {
    const c = createConductor('triades');
    feed(c, hand(1, { kind: 'triades' }), 0, 300);
    c.push(hand(1, { kind: 'tetrades' }), 316); // um quadro solto
    feed(c, hand(2, { kind: null }), 332, 700); // punho da direita: mantém o último tipo
    expect(c.push(hand(2, { kind: null }), 716).current).toEqual(cue(2, false, 'triades'));
  });

  describe('a 66 ms por quadro', () => {
    const feed66 = (c: ReturnType<typeof createConductor>, seq: (HandsReading | null)[], from = 0) =>
      seq.map((r, i) => c.push(r, from + i * 66));
    const plays = (o: { play: unknown }[]) => o.map((x, i) => (x.play ? i : -1)).filter((i) => i >= 0);

    it('troca limpa: toca no 4º quadro', () => {
      const c = createConductor('triades');
      feed66(c, Array(6).fill(hand(1)));
      const out = feed66(c, Array(8).fill(hand(5)), 400);
      expect(plays(out)).toEqual([3]);
    });

    it('tremor 3,3,2 repetido: o 3 é maioria e toca uma vez; o 2 nunca toca', () => {
      const c = createConductor('triades');
      const seq = Array.from({ length: 30 }, (_, i) => hand(i % 3 === 2 ? 2 : 3));
      const out = feed66(c, seq);
      expect(plays(out)).toEqual([3]);
      expect(out.filter((o) => o.play).map((o) => o.play)).toEqual([cue(3)]);
    });

    it('tremor 3,2,3,2 a partir do zero: nada toca', () => {
      const c = createConductor('triades');
      expect(plays(feed66(c, Array.from({ length: 30 }, (_, i) => hand(i % 2 ? 2 : 3))))).toEqual([]);
    });

    it('3,2,3,2 com o 3 já soando: nada re-toca', () => {
      const c = createConductor('triades');
      feed66(c, Array(6).fill(hand(3)));
      expect(plays(feed66(c, Array.from({ length: 30 }, (_, i) => hand(i % 2 ? 2 : 3)), 400))).toEqual([]);
    });

    it('mão abrindo 1 a 5, um quadro por dedo: só o 5 toca', () => {
      const c = createConductor('triades');
      const seq = [1, 1, 1, 1, 2, 3, 4, 5, 5, 5, 5, 5].map((d) => hand(d as 1));
      const out = feed66(c, seq);
      expect(out.filter((o) => o.play).map((o) => o.play)).toEqual([cue(1), cue(5)]);
    });

    it('perda de 1 quadro da direita: nem toque nem salto de volume', () => {
      const c = createConductor('triades');
      const seq = [
        ...Array(6).fill(hand(2, { kind: 'tetrades', volume: 0.6 })),
        GONE(2),
        ...Array(6).fill(hand(2, { kind: 'tetrades', volume: 0.6 })),
      ];
      const out = feed66(c, seq);
      expect(plays(out)).toEqual([3]);
      expect(out.every((o) => o.volume === 0.6 || o === out[0])).toBe(true);
      expect(out.slice(1).every((o) => o.volume === 0.6)).toBe(true);
    });
  });

  // Da troca do grau 1 para o 5, com 1 falha a cada `every` quadros, em todas as fases da falha.
  describe.each([33, 66])('troca com falhas, a %i ms por quadro', (dt) => {
    const FAULTS: [string, (i: number) => HandsReading | null][] = [
      ['esquerda lida errada', () => hand(4)],
      ['esquerda lida como o grau antigo', () => hand(1)],
      ['esquerda sumida', () => null],
      ['direita sumida', () => GONE(5)],
      ['direita oscilando entre 3 e 4', () => hand(5, { kind: 'tetrades' })],
    ];
    const cases = FAULTS.flatMap(([name, fault]) => [3, 4, 5, 6].map((every) => [name, every, fault] as const));

    it.each(cases)('%s, 1 em cada %i: toca uma vez, em até 400 ms', (_, every, fault) => {
      for (let phase = 0; phase < every; phase++) {
        const c = createConductor('triades');
        let t = 0;
        for (; t < 600; t += dt) c.push(hand(1), t);
        const start = t;
        const played: { at: number; cue: unknown }[] = [];
        for (let i = 0; t < start + 3000; i++, t += dt) {
          const o = c.push(i % every === phase ? fault(i) : hand(5), t);
          if (o.play) played.push({ at: t - start, cue: o.play });
        }
        expect(played.map((p) => p.cue), `fase ${phase}`).toEqual([cue(5)]);
        expect(played[0]!.at, `fase ${phase}`).toBeLessThanOrEqual(400);
      }
    });

    it('direita alternando 3 e 4 a cada quadro: o acorde novo toca no tempo de sempre, e só uma vez', () => {
      const c = createConductor('triades');
      let t = 0;
      for (; t < 600; t += dt) c.push(hand(1), t);
      const start = t;
      const at: number[] = [];
      for (let i = 0; t < start + 3000; i++, t += dt) {
        if (c.push(hand(5, { kind: i % 2 ? 'triades' : 'tetrades' }), t).play) at.push(t - start);
      }
      expect(at).toHaveLength(1);
      expect(at[0]).toBeLessThanOrEqual(198);
    });

    it('direita de 3 para 4 dedos, estável, com o mesmo grau: toca de novo no tipo novo, mesmo com falhas', () => {
      for (let phase = 0; phase < 3; phase++) {
        const c = createConductor('triades');
        let t = 0;
        for (; t < 600; t += dt) c.push(hand(1), t);
        const start = t;
        const played: { at: number; cue: unknown }[] = [];
        for (let i = 0; t < start + 2000; i++, t += dt) {
          const o = c.push(i % 3 === phase ? GONE(1) : hand(1, { kind: 'tetrades' }), t);
          if (o.play) played.push({ at: t - start, cue: o.play });
        }
        expect(played.map((p) => p.cue)).toEqual([cue(1, false, 'tetrades')]);
        expect(played[0]!.at).toBeLessThanOrEqual(400);
      }
    });

    it('a direita sai do quadro com uma última leitura errada: nada toca', () => {
      const c = createConductor('triades');
      let t = 0;
      for (; t < 600; t += dt) c.push(hand(1), t);
      c.push(hand(1, { kind: 'tetrades' }), t);
      for (let i = 0; i < 60; i++) expect(c.push(GONE(1), (t += dt)).play).toBeNull();
    });
  });

  it.each([100, 140, 250, 400])('aparelho lento, a %i ms por quadro: o gesto mantido toca, e o tremor não', (dt) => {
    const c = createConductor('triades');
    const steady = [0, 1, 2, 3].flatMap((i) => c.push(hand(1), i * dt).play ?? []);
    expect(steady).toEqual([cue(1)]);
    const d = createConductor('triades');
    for (let i = 0; i < 30; i++) expect(d.push(hand(i % 2 ? 2 : 3), i * dt).play).toBeNull();
  });

  it('reset esquece tudo', () => {
    const c = createConductor('triades');
    feed(c, hand(3), 0, 300);
    c.reset();
    expect(feed(c, hand(3), 316, 600).played).toEqual([cue(3)]);
  });
});
