import { describe, expect, it } from 'vitest';
import { getTuning } from '../../../src/theory';
import { describeTab, layoutTab, parseTab, tabSteps, tabToText } from '../../../src/tab';

const std = getTuning('padrao')!;
const openG = getTuning('open-g')!;
const lay = (src: string) => layoutTab(parseTab(src, 6), std);

describe('layoutTab', () => {
  it('legato e slide na linha da corda', () => {
    const l = lay('5.5{h} 7.5 7.5{sl} 9.5');
    expect(l.rows[4]).toEqual(['5h', '7', '7/', '9']);
    expect(l.widths).toEqual([3, 2, 3, 2]);
  });
  it('pull-off, slide para baixo, bend e vibrato', () => {
    expect(lay('7.5{h} 5.5').rows[4]).toEqual(['7p', '5']);
    expect(lay('7.5{sl} 5.5').rows[4]![0]).toBe('7\\');
    expect(lay('7.3{b 2}').rows[2]).toEqual(['7b9']);
    expect(lay('7.3{b 1}').rows[2]).toEqual(['7b8']);
    expect(lay('7.3{v}').rows[2]).toEqual(['7~']);
  });
  it('rótulos', () => {
    expect(lay('r').labels).toEqual(['e', 'B', 'G', 'D', 'A', 'E']);
    expect(layoutTab([], getTuning('meio-tom-abaixo')!).labels).toEqual(['e♭', 'B♭', 'G♭', 'D♭', 'A♭', 'E♭']);
    expect(layoutTab([], getTuning('7-cordas-padrao')!).labels).toHaveLength(7);
  });
});

describe('tabToText', () => {
  it('desenha cordas e P.M. por colunas seguidas', () => {
    const text = tabToText(lay('0.6{pm} 0.6{pm} 3.6'));
    const lines = text.split('\n');
    expect(lines).toHaveLength(7);
    expect(lines[0]).toBe('   P.M.');
    expect(lines[6]).toBe('E|-0-0-3-|');
    expect(lines[1]).toBe('e|-------|');
  });
  it('palm mute não alarga colunas; rótulo vai até o fim do trecho', () => {
    expect(tabToText(lay('0.6{pm} 0.6{pm} 0.6{pm} 0.6{pm} 3.6 5.6'))).toBe(
      [
        '   P.M.----',
        'e|-------------|',
        'B|-------------|',
        'G|-------------|',
        'D|-------------|',
        'A|-------------|',
        'E|-0-0-0-0-3-5-|',
      ].join('\n'),
    );
    const l = lay('0.6{pm} 0.6{pm} 3.6');
    expect(l.widths).toEqual([2, 2, 2]);
    expect(l.pmRun).toEqual([true, true, false]);
    expect(l.annotations.pm).toEqual(['P.M.', '', '']);
  });
  it('rótulos sobrepostos ganham um espaço', () => {
    const t = tabToText(lay('0.6{tp} 0.6 0.6{tp}')).split('\n')[0]!;
    expect(t).toBe('   trem. trem.');
  });
  it('tp seguidos formam um trecho: trem. uma vez e traços; barra quebra o trecho', () => {
    const l = lay('0.6{tp} 0.6{tp} 0.6{tp} 0.6{tp} | 5.3{tp}');
    expect(l.tpRun).toEqual([true, true, true, true, false, true]);
    expect(l.annotations.tp).toEqual(['trem.', '', '', '', '', 'trem.']);
    expect(tabToText(l)).toBe(
      [
        '   trem.---  trem.',
        'e|---------|---|',
        'B|---------|---|',
        'G|---------|-5-|',
        'D|---------|---|',
        'A|---------|---|',
        'E|-0-0-0-0-|---|',
      ].join('\n'),
    );
  });
  it('ph seguidos formam um trecho; pausa quebra o trecho', () => {
    const l = lay('7.3{ph} 7.3{ph v}');
    expect(l.phRun).toEqual([true, true]);
    expect(l.annotations.ph).toEqual(['P.H.', '']);
    expect(tabToText(l)).toBe(
      ['   P.H.-', 'e|------|', 'B|------|', 'G|-7-7~-|', 'D|------|', 'A|------|', 'E|------|'].join('\n'),
    );
    expect(lay('7.3{ph} r 7.3{ph}').annotations.ph).toEqual(['P.H.', '', 'P.H.']);
  });
  it('só imprime anotações com conteúdo; bar vira | e espaço', () => {
    expect(tabToText(lay('0.6 | 3.6')).split('\n')).toHaveLength(6);
    const t = tabToText(lay('0.6{sd ph tp} | 3.6{su}')).split('\n');
    expect(t[0]).toContain('↓');
    expect(t[0]).toContain('↑');
    expect(t[1]).toContain('P.H.');
    expect(t[2]).toContain('trem.');
    expect(t[3]).toBe('e|------|---|');
    expect(t[3]!.split('|').length).toBe(4);
  });
});

describe('P.H. numa nota só', () => {
  it('a coluna cabe o rótulo e cada P.H. começa sobre a sua nota', () => {
    const l = lay('7.3 7.3{ph} 7.3 7.3{ph v}');
    expect(l.widths).toEqual([2, 5, 2, 5]);
    const lines = tabToText(l).split('\n');
    expect(lines[0]).toBe('     P.H.   P.H.');
    expect(lines[3]).toBe('G|-7-7----7-7~---|');
    expect(lines[0]!.indexOf('P.H.')).toBe(lines[3]!.indexOf('7', 4));
    expect(lines[0]!.lastIndexOf('P.H.')).toBe(lines[3]!.lastIndexOf('7'));
  });
  it('um trecho de P.H. não alarga; pm e tp também não', () => {
    expect(lay('7.3{ph} 7.3{ph} 7.3').widths).toEqual([2, 2, 2]);
    expect(lay('0.6{pm} 3.6').widths).toEqual([2, 2]);
    expect(lay('0.6{tp} 3.6').widths).toEqual([2, 2]);
  });
});

describe('tabSteps', () => {
  it('cada nota leva a corda e se é abafada', () => {
    expect(tabSteps(parseTab('(x.6 2.5)', 6), std)[0]!.notes).toEqual([
      { midi: 40, string: 6, muted: true },
      { midi: 47, string: 5, muted: false },
    ]);
    expect(tabSteps(parseTab('r', 6), std)[0]!.notes).toEqual([]);
  });
  it('midis em afinação padrão e Open G', () => {
    expect(tabSteps(parseTab('0.6', 6), std)[0]!.midis).toEqual([40]);
    expect(tabSteps(parseTab('3.1', 6), std)[0]!.midis).toEqual([67]);
    expect(tabSteps(parseTab('0.6', 6), openG)[0]!.midis).toEqual([38]);
    expect(tabSteps(parseTab('12.3', 6), openG)[0]!.midis).toEqual([67]);
  });
  it('bend, curto, tremolo, pausa e barras', () => {
    expect(tabSteps(parseTab('7.3{b 2}', 6), std)[0]).toMatchObject({ midis: [62], bendTo: 64 });
    expect(tabSteps(parseTab('x.6', 6), std)[0]!.short).toBe(true);
    expect(tabSteps(parseTab('0.6{pm}', 6), std)[0]!.short).toBe(true);
    expect(tabSteps(parseTab('0.6', 6), std)[0]!.short).toBe(false);
    expect(tabSteps(parseTab('0.6{tp}', 6), std)[0]!.tremolo).toBe(true);
    const s = tabSteps(parseTab('0.6 | r 2.5', 6), std);
    expect(s.map((x) => x.column)).toEqual([0, 2, 3]);
    expect(s[1]).toEqual({ midis: [], notes: [], short: false, tremolo: false, column: 2 });
    expect('bendTo' in s[0]!).toBe(false);
  });
});

describe('describeTab', () => {
  const d = (src: string) => describeTab(parseTab(src, 6), std);
  it('textos em pt-BR', () => {
    expect(d('0.6{pm}')).toEqual(['Corda 6 solta (Mi), palm mute']);
    expect(d('7.3{b 2}')).toEqual(['Corda 3, casa 7 (Ré), bend de 1 tom até a casa 9']);
    expect(d('7.3{b 1}')).toEqual(['Corda 3, casa 7 (Ré), bend de meio tom até a casa 8']);
    expect(d('5.5{h} 7.5')[0]).toBe('Corda 5, casa 5 (Ré), hammer-on para a casa 7');
    expect(d('7.5{h} 5.5')[0]).toBe('Corda 5, casa 7 (Mi), pull-off para a casa 5');
    expect(d('5.5{sl} 7.5')[0]).toBe('Corda 5, casa 5 (Ré), slide até a casa 7');
    expect(d('(2.5 2.4)')).toEqual(['Acorde: corda 5 casa 2, corda 4 casa 2']);
    expect(d('(0.6 2.5){sd}')).toEqual(['Acorde: corda 6 solta, corda 5 casa 2, palhetada para baixo']);
    expect(d('x.6')).toEqual(['Corda 6 abafada (x)']);
    expect(d('0.6{ph} 0.6{tp v} | r')).toEqual([
      'Corda 6 solta (Mi), pinch harmonic',
      'Corda 6 solta (Mi), tremolo, vibrato',
      'Pausa',
    ]);
  });
});
