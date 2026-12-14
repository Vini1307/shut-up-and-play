import { describe, expect, it } from 'vitest';
import {
  HAND_LABELS,
  TECHNIQUES,
  TECHNIQUE_IDS,
  getTechnique,
  techniquePath,
  techniqueStaticPaths,
  techniquesIndexPath,
} from '../../../src/lib/techniques';

describe('techniques', () => {
  it('12 técnicas, ids únicos, na ordem da tabela', () => {
    expect(TECHNIQUE_IDS).toHaveLength(12);
    expect(new Set(TECHNIQUE_IDS).size).toBe(12);
    expect(TECHNIQUE_IDS[0]).toBe('palm-mute');
    expect(TECHNIQUE_IDS[11]).toBe('slide-bottleneck');
  });

  it('7 da mão da palheta e 5 da mão do braço', () => {
    expect(TECHNIQUES.filter((t) => t.hand === 'direita')).toHaveLength(7);
    expect(TECHNIQUES.filter((t) => t.hand === 'esquerda')).toHaveLength(5);
  });

  it('a mão aparece como "Mão da palheta" e "Mão do braço"', () => {
    expect(HAND_LABELS).toEqual({ direita: 'Mão da palheta', esquerda: 'Mão do braço' });
  });

  it('getTechnique devolve título e mão', () => {
    expect(getTechnique('batida-funk')).toEqual({
      id: 'batida-funk',
      title: 'Batida funk em semicolcheias',
      hand: 'direita',
    });
  });

  it('techniquePath e techniquesIndexPath', () => {
    expect(techniquePath('bend').endsWith('/tecnicas/bend/')).toBe(true);
    expect(techniquesIndexPath().endsWith('/tecnicas/')).toBe(true);
  });

  it('techniqueStaticPaths: uma rota por técnica', () => {
    const paths = techniqueStaticPaths();
    expect(paths).toHaveLength(12);
    expect(paths[0]).toEqual({ params: { tecnica: 'palm-mute' }, props: { id: 'palm-mute' } });
  });
});
