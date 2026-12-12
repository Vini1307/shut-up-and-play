import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SongSearch, type SongSearchMeta } from '../../../src/components/song/SongSearch';
import { buildSearchIndex } from '../../../src/lib/songSearch';
import { songSchema } from '../../../src/content/schemas';

const mk = (over: Record<string, unknown>) =>
  songSchema.parse({
    key: 'Em',
    tuning: 'padrao',
    genre: 'rock',
    examples: [{ conceptId: 'x', section: 'riff', level: 1 }],
    ...over,
  });

const songs = [
  { id: 'lisa--gurenge', data: mk({ titleOriginal: '紅蓮華', titleLatin: 'Gurenge', artist: 'LiSA', genre: 'anisong' }) },
  { id: 'nirvana--come-as-you-are', data: mk({ titleOriginal: 'Come As You Are', artist: 'Nirvana', genre: 'grunge', tuning: 'meio-tom-abaixo' }) },
  { id: 'ac-dc--back-in-black', data: mk({ titleOriginal: 'Back in Black', artist: 'AC/DC' }) },
];
const index = buildSearchIndex(songs);
const meta: Record<string, SongSearchMeta> = Object.fromEntries(
  index.map((e) => [e.id, { difficulty: 1, tuningName: e.tuning === 'padrao' ? 'Padrão' : 'Meio tom abaixo' }]),
);

function renderAt(search: string) {
  history.replaceState(null, '', `/shut-up-and-play/musicas/${search}`);
  return render(<SongSearch index={index} meta={meta} />);
}
const param = (k: string) => new URLSearchParams(location.search).get(k);
afterEach(cleanup);

describe('SongSearch', () => {
  it('kana acha a música e o contador usa o singular', () => {
    renderAt('');
    expect(screen.getByText('3 músicas')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Buscar música ou artista'), { target: { value: 'ぐれんげ' } });
    expect(screen.getByText('1 música')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Gurenge/ });
    expect(link.getAttribute('href')).toContain('/musicas/lisa--gurenge/');
    expect(link.querySelector('[lang="ja"]')?.textContent).toBe('紅蓮華');
    expect(screen.queryByText(/Come As You Are/)).toBeNull();
  });

  it('filtro de gênero restringe e entra na URL', () => {
    renderAt('');
    fireEvent.change(screen.getByLabelText('Gênero'), { target: { value: 'grunge' } });
    expect(screen.getByText('1 música')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Come As You Are/ })).toBeTruthy();
    expect(param('genero')).toBe('grunge');
  });

  it('URL com valor desconhecido: descarta e reescreve', () => {
    renderAt('?q=come&afinacao=xyz');
    expect((screen.getByLabelText('Buscar música ou artista') as HTMLInputElement).value).toBe('come');
    expect((screen.getByLabelText('Afinação') as HTMLSelectElement).value).toBe('');
    expect(screen.getByRole('option', { name: 'Todas' })).toBeTruthy();
    expect(param('q')).toBe('come');
    expect(param('afinacao')).toBeNull();
  });

  it('sem resultado: mensagem com link para sugerir', () => {
    renderAt('?q=zzzzzz');
    expect(screen.getByText(/Nenhuma música encontrada\./)).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Sugira uma no GitHub.' });
    expect(link.getAttribute('href')).toContain('template=sugerir-musica.yml');
    expect(screen.getByText('0 músicas')).toBeTruthy();
  });
});
