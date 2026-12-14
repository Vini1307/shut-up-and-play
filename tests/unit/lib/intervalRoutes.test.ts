import { describe, expect, it } from 'vitest';
import {
  INTERVAL_IDS,
  intervalPath,
  intervalStaticPaths,
  intervalTitle,
  intervalsIndexPath,
  resolveIntervalParam,
  resolveRootParam,
  resolveTuningParam,
} from '../../../src/lib/intervalRoutes';

describe('intervalPath', () => {
  it('formato /intervalos/<id>/ sem query nos padrões', () => {
    expect(intervalPath('quinta-justa').endsWith('/intervalos/quinta-justa/')).toBe(true);
    expect(intervalPath('quinta-justa', { root: 'la', tuning: 'padrao' }).endsWith('/intervalos/quinta-justa/')).toBe(true);
  });
  it('acrescenta tônica e afinação', () => {
    expect(intervalPath('quinta-justa', { root: 'mi', tuning: 'drop-d' }).endsWith('?tonica=mi&afinacao=drop-d')).toBe(true);
  });
  it('keepPadrao mantém afinacao=padrao', () => {
    expect(intervalPath('tritono', { tuning: 'padrao', keepPadrao: true }).endsWith('/tritono/?afinacao=padrao')).toBe(true);
  });
});

describe('intervalsIndexPath', () => {
  it('omite os padrões', () => {
    expect(intervalsIndexPath().endsWith('/intervalos/')).toBe(true);
    expect(intervalsIndexPath({ id: 'quinta-justa', root: 'la', tuning: 'padrao' }).endsWith('/intervalos/')).toBe(true);
  });
  it('inclui o que foge do padrão', () => {
    expect(
      intervalsIndexPath({ id: 'tritono', root: 'mi', tuning: 'drop-d' }).endsWith(
        '/intervalos/?intervalo=tritono&tonica=mi&afinacao=drop-d',
      ),
    ).toBe(true);
  });
});

describe('intervalStaticPaths / intervalTitle', () => {
  it('12 caminhos', () => {
    const p = intervalStaticPaths();
    expect(p.length).toBe(12);
    expect(p.map((x) => x.params.intervalo)).toEqual([...INTERVAL_IDS]);
    expect(p[0]!.props.id).toBe(p[0]!.params.intervalo);
  });
  it('título', () => {
    expect(intervalTitle('quinta-justa')).toBe('Quinta justa (5J)');
  });
});

describe('resolveRootParam', () => {
  it('padrão e válido não reescrevem', () => {
    expect(resolveRootParam('')).toEqual({ root: 'la', canonicalSearch: null });
    expect(resolveRootParam('?tonica=mi')).toEqual({ root: 'mi', canonicalSearch: null });
  });
  it('inválido cai em Lá e remove o parâmetro', () => {
    expect(resolveRootParam('?tonica=xx')).toEqual({ root: 'la', canonicalSearch: '' });
    expect(resolveRootParam('?tonica=constructor')).toEqual({ root: 'la', canonicalSearch: '' });
    expect(resolveRootParam('?afinacao=drop-d&tonica=xx')).toEqual({ root: 'la', canonicalSearch: '?afinacao=drop-d' });
  });
});

describe('resolveIntervalParam', () => {
  it('padrão e válido', () => {
    expect(resolveIntervalParam('')).toEqual({ id: 'quinta-justa', canonicalSearch: null });
    expect(resolveIntervalParam('?intervalo=terca-menor')).toEqual({ id: 'terca-menor', canonicalSearch: null });
  });
  it('inválido', () => {
    expect(resolveIntervalParam('?intervalo=x&tonica=mi')).toEqual({ id: 'quinta-justa', canonicalSearch: '?tonica=mi' });
  });
});

describe('resolveTuningParam', () => {
  it('reexporta', () => {
    expect(resolveTuningParam('?afinacao=drop-d', 'padrao').tuning).toBe('drop-d');
  });
});
