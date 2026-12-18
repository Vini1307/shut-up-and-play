import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  EASY_SHAPES,
  OPEN_SHAPES,
  chordSymbol,
  easyVersion,
  generateVoicings,
  getTuning,
  isEasyShape,
  simplifyQuality,
} from '../../../src/theory';

const easySymbols = EASY_SHAPES.map((s) => chordSymbol(s.root, s.quality));

describe('simplifyQuality', () => {
  it('aplica o mapa fixo', () => {
    expect(simplifyQuality('7m')).toBe('maior');
    expect(simplifyQuality('7m9')).toBe('7m');
    expect(simplifyQuality('m9')).toBe('m7');
    expect(simplifyQuality('6')).toBe('maior');
    expect(simplifyQuality('add9')).toBe('maior');
    expect(simplifyQuality('sus2')).toBe('maior');
    expect(simplifyQuality('sus4')).toBe('maior');
    expect(simplifyQuality('aum')).toBe('maior');
    expect(simplifyQuality('9')).toBe('7');
    expect(simplifyQuality('13')).toBe('7');
    expect(simplifyQuality('7-sustenido-9')).toBe('7');
    expect(simplifyQuality('m7')).toBe('menor');
    expect(simplifyQuality('m7b5')).toBe('dim');
    expect(simplifyQuality('dim7')).toBe('dim');
  });
  it('não muda o resto', () => {
    for (const q of ['maior', 'menor', 'dim', '5', '7', '11'] as const) {
      expect(simplifyQuality(q)).toBe(q);
    }
  });
});

describe('easyVersion', () => {
  it('simplifica qualidades sem pestana quando já cabe', () => {
    const v = easyVersion(['C7M', 'Am7', 'Dm7', 'G7'])!;
    expect(v.capo).toBe(0);
    expect(v.shapes).toEqual(['C', 'Am', 'Dm', 'G7']);
    expect(v.original).toEqual(['C7M', 'Am7', 'Dm7', 'G7']);
    expect(v.changed).toBe(true);
  });
  it('usa pestana para F, B♭, C', () => {
    const v = easyVersion(['F', 'B♭', 'C'])!;
    expect(v.capo).toBeGreaterThan(0);
    expect(v.shapes.every((s) => easySymbols.includes(s))).toBe(true);
    expect(v.easyCount).toBe(3);
    expect(v.changed).toBe(true);
  });
  it('descarta o baixo de acorde com barra e marca changed', () => {
    const v = easyVersion(['E/G#', 'A'])!;
    expect(v.shapes).toEqual(['E', 'A']);
    expect(v.capo).toBe(0);
    expect(v.changed).toBe(true);
  });
  it('diz que não há o que simplificar', () => {
    const v = easyVersion(['G', 'C', 'D'])!;
    expect(v.changed).toBe(false);
    expect(v.capo).toBe(0);
  });
  it('simplifica Bm7(b5) para dim', () => {
    expect(easyVersion(['Bm7(b5)'])!.shapes).toEqual(['Bdim']);
  });
  it('devolve null sem acordes', () => {
    expect(easyVersion(['xyz'])).toBeNull();
    expect(easyVersion([])).toBeNull();
  });
  it('mantém ordem e repetições', () => {
    expect(easyVersion(['C', 'G', 'C'])!.shapes).toEqual(['C', 'G', 'C']);
  });
  it('ignora símbolos que não são acorde no meio', () => {
    expect(easyVersion(['C', 'xyz', 'G'])!.shapes).toEqual(['C', 'G']);
  });
});

describe('OPEN_SHAPES', () => {
  it('cada forma aberta tem a digitação anotada, sem pestana, na afinação padrão', () => {
    const padrao = getTuning('padrao')!;
    for (const o of OPEN_SHAPES) {
      const v = generateVoicings(o.root, o.quality, padrao).find(
        (x) => x.frets.map((f) => f ?? 'x').join('') === o.frets,
      );
      expect(v, `${chordSymbol(o.root, o.quality)} ${o.frets}`).toBeDefined();
      expect(v!.barre).toBeUndefined();
    }
  });
  it('isEasyShape aceita as formas fáceis e as abertas, e recusa pestana', () => {
    expect(isEasyShape('Fmaj7')).toBe(true);
    expect(isEasyShape('Dsus4')).toBe(true);
    expect(isEasyShape('Am')).toBe(true);
    expect(isEasyShape('F')).toBe(false);
    expect(isEasyShape('Bm')).toBe(false);
    expect(isEasyShape('xyz')).toBe(false);
  });
  it('as extensões abertas não são pestana: E9, E7(♯9), E13, A11 e A13', () => {
    for (const s of ['E9', 'E7#9', 'E13', 'A11', 'A13']) expect(isEasyShape(s), s).toBe(true);
    expect(isEasyShape('E7#9')).toBe(true);
  });
  it('13 e 7(♯9) viram 7, como o 9, mesmo quando já são abertos', () => {
    expect(easyVersion(['E9', 'G', 'A'])).toMatchObject({ shapes: ['E7', 'G', 'A'], capo: 0, changed: true, easyCount: 3 });
    expect(easyVersion(['E7#9', 'G', 'A'])).toMatchObject({ shapes: ['E7', 'G', 'A'], capo: 0, changed: true, easyCount: 3 });
    expect(easyVersion(['A7#9', 'D', 'E'])).toMatchObject({ shapes: ['A7', 'D', 'E'], capo: 0, changed: true, easyCount: 3 });
    expect(easyVersion(['A13', 'D', 'E'])!.shapes).toEqual(['A7', 'D', 'E']);
  });
});

describe('easyVersion grafa as formas pelo tom resultante', () => {
  it('群青 (B♭ maior, capo 5): B♭ C Am Dm, sem A♯', () => {
    const v = easyVersion(['Eb', 'F', 'Dm', 'Gm'], { key: 'Bb' })!;
    expect(v.capo).toBe(5);
    expect(v.shapes).toEqual(['B♭', 'C', 'Am', 'Dm']);
  });
  it('tom menor: Dm sem capo grafa B♭, não A♯', () => {
    expect(easyVersion(['Dm', 'C', 'Bb', 'A'], { key: 'Dm' })!.shapes).toEqual(['Dm', 'C', 'B♭', 'A']);
  });
  it('sem o tom, segue em sustenidos', () => {
    expect(easyVersion(['Dm', 'C', 'Bb', 'A'])!.shapes).toEqual(['Dm', 'C', 'A♯', 'A']);
  });
});

describe('easyVersion não piora acorde aberto', () => {
  it('IGNITE: mantém o Fmaj7 aberto (não vira F com pestana)', () => {
    const v = easyVersion(['Fmaj7', 'G', 'Em7', 'Am'])!;
    expect(v.capo).toBe(0);
    expect(v.shapes).toEqual(['F7M', 'G', 'Em', 'Am']);
    expect(v.easyCount).toBe(4);
    expect(v.changed).toBe(true);
  });
  it('acorde aberto cuja forma simples tem pestana fica como está', () => {
    const v = easyVersion(['Fmaj7', 'C'])!;
    expect(v.shapes).toEqual(['F7M', 'C']);
    expect(v.changed).toBe(false);
    expect(v.easyCount).toBe(2);
  });
  it('a forma simples fácil ainda vence (Dsus4 → D)', () => {
    expect(easyVersion(['Dsus4', 'D', 'Asus2', 'A'])!.shapes).toEqual(['D', 'D', 'A', 'A']);
  });
  it('o capotraste não troca um acorde aberto por pestana (G não vira F no capo 2)', () => {
    const v = easyVersion(['D', 'A', 'Bm', 'F#m', 'G', 'A', 'Bm'])!;
    expect(v.capo).toBe(7);
    expect(v.shapes).toEqual(['G', 'D', 'Em', 'Bm', 'C', 'D', 'Em']);
    expect(v.easyCount).toBe(6);
  });

  const songsDir = join(process.cwd(), 'src/content/songs');
  const songProgressions = readdirSync(songsDir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => parseYaml(readFileSync(join(songsDir, f), 'utf8')) as { progression?: { chords: string[] }[] })
    .map((d) => (d.progression ?? []).flatMap((p) => p.chords))
    .filter((c) => c.length > 0);
  const progressions = [
    ...songProgressions,
    ['Fmaj7', 'G', 'Em7', 'Am'],
    ['Fmaj7', 'Bb', 'C'],
    ['Cadd9', 'F', 'Bb'],
    ['Bm7', 'E', 'F#m', 'C#m'],
    ['Esus4', 'E', 'Ab', 'Db'],
    ['Gmaj7', 'Cmaj7', 'F', 'Bb'],
  ];
  it.each(progressions.map((p) => [p.join(' '), p]))(
    'nenhum acorde aberto/fácil vira forma difícil: %s',
    (_, chords) => {
      const v = easyVersion(chords)!;
      chords.forEach((c, i) => {
        if (isEasyShape(c)) expect(isEasyShape(v.shapes[i]!), `${c} → ${v.shapes[i]} (capo ${v.capo})`).toBe(true);
      });
      // nunca mais pestanas que a original
      expect(v.easyCount).toBeGreaterThanOrEqual(chords.filter(isEasyShape).length);
    },
  );
});
