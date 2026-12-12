import { describe, expect, it } from 'vitest';
import {
  beatsPerBar,
  buildBar,
  defaultAccents,
  tapTempo,
  tempoName,
  type Accent,
} from '../../../src/audio/metronome/pattern';

const bar = (o: Partial<Parameters<typeof buildBar>[0]> = {}) =>
  buildBar({ meter: '4/4', subdivision: 1, swing: 50, accents: defaultAccents(o.meter ?? '4/4'), ...o });

describe('beatsPerBar / defaultAccents', () => {
  it('conta os pulsos de cada compasso', () => {
    expect(['2/4', '7/4', '6/8', '9/8', '12/8', '7/8'].map((m) => beatsPerBar(m as never))).toEqual([2, 7, 2, 3, 4, 7]);
  });
  it('acento no 1 e 7/8 em 2+2+3', () => {
    expect(defaultAccents('4/4').join('')).toBe('annn');
    expect(defaultAccents('7/8').join('')).toBe('ananann');
  });
});

describe('buildBar', () => {
  it('4/4 em semínimas', () => {
    const c = bar();
    expect(c.map((x) => x.atBeats)).toEqual([0, 1, 2, 3]);
    expect(c[0]?.level).toBe('acento');
    expect(c[1]?.level).toBe('normal');
  });
  it('colcheias retas', () => {
    const c = bar({ subdivision: 2 });
    expect(c).toHaveLength(8);
    expect(c[1]).toMatchObject({ atBeats: 0.5, level: 'sub', beat: 0 });
  });
  it('swing de 67 na colcheia', () => {
    expect(bar({ subdivision: 2, swing: 67 })[1]?.atBeats).toBeCloseTo(0.67, 3);
  });
  it('tercina', () => {
    const c = bar({ subdivision: 3 });
    expect(c).toHaveLength(12);
    expect(c[1]?.atBeats).toBeCloseTo(1 / 3, 3);
  });
  it('semicolcheias com swing 67', () => {
    const t = bar({ subdivision: 4, swing: 67 }).slice(0, 4).map((x) => x.atBeats);
    [0, 0.335, 0.5, 0.835].forEach((v, i) => expect(t[i]).toBeCloseTo(v, 3));
  });
  it('12/8: 3 colcheias por pulso e swing ignorado', () => {
    const c = bar({ meter: '12/8', swing: 67, subdivision: 2 });
    expect(c).toHaveLength(12);
    expect(c.slice(0, 6).map((x) => x.level)).toEqual(['acento', 'sub', 'sub', 'normal', 'sub', 'sub']);
    expect(c).toEqual(bar({ meter: '12/8', swing: 50, subdivision: 1 }));
  });
  it('7/8: cada colcheia é um tempo', () => {
    const c = bar({ meter: '7/8' });
    expect(c.map((x) => x.level)).toEqual(['acento', 'normal', 'acento', 'normal', 'acento', 'normal', 'normal']);
    expect(c.map((x) => x.atBeats)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('tempo mudo some com as subdivisões', () => {
    const accents: Accent[] = ['a', 'm', 'n', 'n'];
    const c = bar({ subdivision: 2, accents });
    expect(c.filter((x) => x.atBeats >= 1 && x.atBeats < 2)).toHaveLength(0);
    expect(c).toHaveLength(6);
  });
});

describe('tapTempo', () => {
  it('média dos intervalos', () => expect(tapTempo([0, 500, 1000, 1500])).toBe(120));
  it('reinicia depois de pausa longa', () => expect(tapTempo([0, 500, 4000, 4500])).toBe(120));
  it('uma batida não basta', () => expect(tapTempo([0])).toBeNull());
  it('prende em 250', () => expect(tapTempo([0, 100, 200])).toBe(250));
  it('prende em 30', () => expect(tapTempo([0, 2000])).toBe(30));
});

describe('tempoName', () => {
  it('nomeia as faixas', () => {
    expect([59, 60, 75, 76, 100, 108, 120, 155, 156, 176].map(tempoName)).toEqual([
      'Largo', 'Adagio', 'Adagio', 'Andante', 'Andante', 'Moderato', 'Allegro', 'Allegro', 'Vivace', 'Presto',
    ]);
  });
});
