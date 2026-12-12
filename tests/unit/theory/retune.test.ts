import { describe, expect, it } from 'vitest';
import { describeInterval, getTuning, retuneSteps } from '../../../src/theory';

const t = (id: string) => getTuning(id)!;
const byString = (steps: ReturnType<typeof retuneSteps>, n: number) =>
  steps.find((s) => s.stringNumber === n)!;

describe('retuneSteps', () => {
  it('padrão → drop-d: só a corda 6 afrouxa', () => {
    const steps = retuneSteps(t('padrao'), t('drop-d'));
    expect(steps).toHaveLength(6);
    expect(steps[0]).toMatchObject({
      stringNumber: 6,
      action: 'afrouxar',
      semitones: -2,
      text: 'Corda 6: afrouxe 1 tom, de Mi para Ré.',
    });
    for (const n of [5, 4, 3, 2, 1]) expect(byString(steps, n).action).toBe('manter');
    expect(steps.map((s) => s.stringNumber)).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it('padrão → meio tom abaixo: todas afrouxam meio tom, em grafia bemol', () => {
    const steps = retuneSteps(t('padrao'), t('meio-tom-abaixo'));
    for (const s of steps) {
      expect(s.action).toBe('afrouxar');
      expect(s.semitones).toBe(-1);
    }
    expect(byString(steps, 1)).toMatchObject({ from: 'Mi', to: 'Mi♭' });
  });

  it('padrão → open-g', () => {
    const steps = retuneSteps(t('padrao'), t('open-g'));
    for (const n of [6, 5, 1]) {
      expect(byString(steps, n).action).toBe('afrouxar');
      expect(byString(steps, n).semitones).toBe(-2);
    }
    for (const n of [4, 3, 2]) expect(byString(steps, n).action).toBe('manter');
  });

  it('padrão → padrão: tudo manter, com texto', () => {
    const steps = retuneSteps(t('padrao'), t('padrao'));
    expect(steps.every((s) => s.action === 'manter')).toBe(true);
    expect(steps[0]!.text).toBe('Corda 6: fica em Mi.');
  });

  it('apertar usa texto de aperto', () => {
    const up = retuneSteps(t('drop-d'), t('padrao'));
    expect(up[0]).toMatchObject({ stringNumber: 6, action: 'apertar', semitones: 2 });
    expect(up[0]!.text).toBe('Corda 6: aperte 1 tom, de Ré para Mi.');
  });

  it('apertar meio tom com sustenido', () => {
    const steps = retuneSteps(t('padrao'), t('open-e'));
    expect(byString(steps, 3).text).toBe('Corda 3: aperte meio tom, de Sol para Sol♯.');
  });

  it('padrão → 7 cordas: corda 7 extra primeiro', () => {
    const steps = retuneSteps(t('padrao'), t('7-cordas-padrao'));
    expect(steps).toHaveLength(7);
    expect(steps[0]).toMatchObject({ stringNumber: 7, action: 'extra', from: null, to: 'Si' });
    expect(steps[0]!.text).toBe('Corda 7 (extra): Si.');
    for (const n of [6, 5, 4, 3, 2, 1]) expect(byString(steps, n).action).toBe('manter');
  });

  it('7 cordas → padrão: avisa para ignorar a corda 7', () => {
    const steps = retuneSteps(t('7-cordas-padrao'), t('padrao'));
    expect(steps).toHaveLength(7);
    expect(steps[0]).toMatchObject({
      stringNumber: 7,
      action: 'extra',
      to: '',
      text: 'Tire ou ignore a corda 7.',
    });
  });
});

describe('describeInterval', () => {
  it('descreve em tons', () => {
    expect(describeInterval(1)).toBe('meio tom');
    expect(describeInterval(2)).toBe('1 tom');
    expect(describeInterval(3)).toBe('1 tom e meio');
    expect(describeInterval(4)).toBe('2 tons');
    expect(describeInterval(5)).toBe('2 tons e meio');
    expect(describeInterval(7)).toBe('3 tons e meio');
  });
});
