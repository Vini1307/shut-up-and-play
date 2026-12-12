import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROGRESSION_ID,
  MAX_BARS,
  parseBars,
  presetToState,
  readProgressionState,
  serializeBars,
  writeProgressionState,
  type ProgressionState,
} from '../../../src/lib/progressionState';
import { keySlug } from '../../../src/theory';

const fb: ProgressionState = {
  tonic: { letter: 'C', alt: 0 },
  mode: 'maior',
  bars: [['I'], ['V'], ['vi'], ['IV']],
  bpm: 80,
};

describe('parseBars / serializeBars', () => {
  it('descarta graus inválidos', () => {
    expect(parseBars('I-xyz-V')).toEqual([['I'], ['V']]);
  });
  it('corta em MAX_BARS', () => {
    const twenty = Array(20).fill('I').join('-');
    expect(parseBars(twenty)).toHaveLength(MAX_BARS);
  });
  it('compasso dividido faz round-trip', () => {
    expect(parseBars('i-VI-vi7_v7')[2]).toEqual(['vi7', 'v7']);
    expect(serializeBars(parseBars('i-VI-vi7_v7'))).toBe('i-VI-vi7_v7');
  });
  it('compasso dividido com um grau inválido vira compasso simples', () => {
    expect(parseBars('I_xyz-V')).toEqual([['I'], ['V']]);
  });
  it('exporta o id da progressão padrão', () => {
    expect(DEFAULT_PROGRESSION_ID).toBe('pop-i-v-vi-iv');
  });
});

describe('readProgressionState', () => {
  it('tônica fora de keyTonics vira a preferida da mesma altura', () => {
    const r = readProgressionState('?tom=sol-sustenido&modo=maior&p=I-V', fb);
    expect(r.state.tonic).toEqual({ letter: 'A', alt: -1 });
    expect(r.canonicalSearch).toContain('tom=la-bemol');
    expect(r.canonicalSearch).toBe('?tom=la-bemol&modo=maior&p=I-V&bpm=80');
  });

  it('p vazio cai nas barras do fallback e reescreve', () => {
    const r = readProgressionState('?p=', fb);
    expect(r.state.bars).toEqual(fb.bars);
    expect(r.canonicalSearch).not.toBeNull();
  });

  it('URL canônica não pede reescrita', () => {
    const r = readProgressionState('?tom=la&modo=menor&p=i-VI-III-VII&bpm=80', fb);
    expect(r.canonicalSearch).toBeNull();
    expect(r.state.mode).toBe('menor');
    expect(r.state.tonic).toEqual({ letter: 'A', alt: 0 });
  });

  it('sem nenhum parâmetro usa o fallback sem reescrever', () => {
    const r = readProgressionState('', fb);
    expect(r.state).toEqual(fb);
    expect(r.canonicalSearch).toBeNull();
  });

  it('bpm é limitado a 40–200 e inválido vira 80', () => {
    expect(readProgressionState('?bpm=999', fb).state.bpm).toBe(200);
    expect(readProgressionState('?bpm=5', fb).state.bpm).toBe(40);
    const bad = readProgressionState('?bpm=abc', fb);
    expect(bad.state.bpm).toBe(80);
    expect(bad.canonicalSearch).not.toBeNull();
  });

  it('modo e tom inválidos caem no fallback e reescrevem', () => {
    const r = readProgressionState('?tom=xx&modo=zzz&p=I-V&bpm=90', fb);
    expect(r.state.tonic).toEqual(fb.tonic);
    expect(r.state.mode).toBe('maior');
    expect(r.canonicalSearch).toBe('?tom=do&modo=maior&p=I-V&bpm=90');
  });
});

describe('writeProgressionState', () => {
  it('emite os 4 parâmetros em ordem e faz round-trip', () => {
    const q = writeProgressionState({ ...fb, tonic: { letter: 'F', alt: 1 }, bpm: 120 });
    expect(q).toBe('?tom=fa-sustenido&modo=maior&p=I-V-vi-IV&bpm=120');
    expect(readProgressionState(q, fb).canonicalSearch).toBeNull();
    expect(keySlug({ letter: 'F', alt: 1 })).toBe('fa-sustenido');
  });
});

describe('presetToState', () => {
  const marusa = { id: 'marusa', name: 'Marusa', mode: 'maior' as const, bars: ['IV7M', 'vi7_v7'], defaultTonic: 're-bemol' };

  it('divide o compasso com "_" e usa o tom padrão, a 80 BPM', () => {
    expect(presetToState(marusa)).toEqual({
      tonic: { letter: 'D', alt: -1 },
      mode: 'maior',
      bars: [['IV7M'], ['vi7', 'v7']],
      bpm: 80,
    });
    expect(presetToState(marusa, 120).bpm).toBe(120);
  });

  it('lança erro com defaultTonic inválido', () => {
    expect(() => presetToState({ ...marusa, defaultTonic: 'xis' })).toThrow(/defaultTonic inválido/);
  });
});
