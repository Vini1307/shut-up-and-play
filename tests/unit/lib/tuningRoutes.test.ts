import { describe, expect, it } from 'vitest';
import { tuningPath, tuningStaticPaths } from '../../../src/lib/tuningRoutes';

describe('tuningStaticPaths', () => {
  it('gera 15 canônicas e 3 aliases', () => {
    const paths = tuningStaticPaths();
    expect(paths).toHaveLength(18);
    expect(paths.filter((p) => p.props.alias)).toHaveLength(3);
    const alias = paths.find((p) => p.params.id === 'drop-d-bemol')!;
    expect(alias.props).toEqual({ tuningId: 'drop-c-sustenido', alias: true });
    const canon = paths.find((p) => p.params.id === 'drop-d')!;
    expect(canon.props).toEqual({ tuningId: 'drop-d', alias: false });
  });
});

describe('tuningPath', () => {
  it('usa a base', () => {
    expect(tuningPath('drop-d')).toBe('/shut-up-and-play/afinacoes/drop-d/');
  });
});
