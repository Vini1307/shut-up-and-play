import { describe, expect, it } from 'vitest';
import { panelSongs } from '../../../src/lib/panelSongs';
import type { SongData } from '../../../src/lib/songs';

const entry = (id: string, over: Partial<SongData> = {}) => ({
  id,
  data: { titleOriginal: id, artist: 'A', key: 'Em', tuning: 'padrao', capo: 0, fromPlaylist: false, verified: true, ...over } as SongData,
});

describe('panelSongs', () => {
  it('só as verificadas, em ordem de título', () => {
    expect(panelSongs([entry('b'), entry('rascunho', { verified: false }), entry('a')]).map((s) => s.id)).toEqual(['a', 'b']);
  });
  it('leva à home o que a escolha do dia usa, sem trocar nada', () => {
    const over = { key: 'F#m', tuning: 'drop-d', capo: 2, fromPlaylist: true, titleLatin: 'Gurenge' } as const;
    expect(panelSongs([entry('x', over)])).toEqual([
      { id: 'x', title: 'x - Gurenge', artist: 'A', path: '/musicas/x/', key: 'F#m', tuning: 'drop-d', capo: 2, fromPlaylist: true },
    ]);
    expect(panelSongs([entry('y')])[0]!.fromPlaylist).toBe(false);
  });
});
