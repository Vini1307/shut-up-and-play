import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChordExplorer } from '../../../src/components/chord/ChordExplorer';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { generateVoicings } from '../../../src/theory';

vi.mock('../../../src/audio/engine', () => ({
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

// Nenhum par (raiz × tipo do MVP × afinação) dá zero digitações com o gerador real
// (varredura das 12 × 13 × 15 combinações). Para cobrir o caso "sem digitação", o gerador
// é envolvido num vi.fn que, por padrão, chama o real; um teste troca a implementação.
vi.mock('../../../src/theory', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/theory')>();
  return { ...real, generateVoicings: vi.fn(real.generateVoicings) };
});

const PATH = '/shut-up-and-play/acordes/la/menor/';

function visit(search: string) {
  window.history.replaceState(null, '', PATH + search);
}

function select(): HTMLSelectElement {
  return screen.getByLabelText('Afinação') as HTMLSelectElement;
}

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  visit('');
});
afterEach(() => {
  cleanup();
  vi.mocked(generateVoicings).mockReset(); // volta ao gerador real
});

describe('ChordExplorer', () => {
  it('?afinacao=padrao com drop-d salvo mostra Padrão, mantém a query e não mexe em $settings', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    visit('?afinacao=padrao');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(select().value).toBe('padrao');
    expect(window.location.search).toBe('?afinacao=padrao');
    expect($settings.get().tuning).toBe('drop-d');
  });

  it('alias na URL vira o ID canônico e o select mostra a afinação', () => {
    visit('?afinacao=drop-d-bemol');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(window.location.search).toBe('?afinacao=drop-c-sustenido');
    expect(window.location.pathname).toBe(PATH);
    expect(select().value).toBe('drop-c-sustenido');
    expect(select().selectedOptions[0]!.textContent).toContain('Drop C♯');
  });

  it('?afinacao inválido cai na afinação salva e some da URL', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    visit('?afinacao=xyz');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(select().value).toBe('drop-d');
    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe(PATH);
  });

  it('afinação do link não sobrescreve a salva', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    visit('?afinacao=open-g');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(select().value).toBe('open-g');
    expect($settings.get().tuning).toBe('drop-d');
  });

  it('trocar o select depois de abrir um link grava a escolha e a URL', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    visit('?afinacao=open-g');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    fireEvent.change(select(), { target: { value: 'drop-c' } });
    expect($settings.get().tuning).toBe('drop-c');
    expect(window.location.search).toBe('?afinacao=drop-c');
    expect(select().value).toBe('drop-c');
  });

  it('sem query e com afinação salva não padrão, a URL ganha ?afinacao=', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(select().value).toBe('drop-d');
    expect(window.location.search).toBe('?afinacao=drop-d');
  });

  it('sem query e com afinação salva padrão, a URL fica sem query', () => {
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(window.location.search).toBe('');
  });

  it('trocar o select grava em $settings e na URL, sem recarregar', () => {
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    fireEvent.change(select(), { target: { value: 'open-g' } });
    expect($settings.get().tuning).toBe('open-g');
    expect(window.location.search).toBe('?afinacao=open-g');
    expect(window.location.pathname).toBe(PATH);
    expect(select().value).toBe('open-g');
  });

  it('o select agrupa as 15 afinações por família, com nome e notas', () => {
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(select().options).toHaveLength(15);
    const groups = [...select().querySelectorAll('optgroup')].map((g) => g.label);
    expect(groups).toEqual(['Padrão', 'Abaixadas', 'Drop', 'Abertas', '7 cordas']);
    const padrao = [...select().options].find((o) => o.value === 'padrao')!;
    expect(padrao.textContent).toBe('Padrão · E A D G B E');
  });

  it('clicar "Graus" grava labelMode e marca o botão com aria-pressed', () => {
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    const graus = screen.getByRole('button', { name: 'Graus' });
    expect(graus.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: 'Dedos' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(graus);
    expect($settings.get().labelMode).toBe('graus');
    expect(graus.getAttribute('aria-pressed')).toBe('true');
  });

  it('mostra o cartão do acorde na afinação escolhida', () => {
    visit('?afinacao=open-g');
    render(<ChordExplorer rootSlug="la" quality="menor" />);
    expect(screen.getByRole('heading', { name: 'Am' })).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Diagrama de Am/);
  });

  it('sem digitação: mensagem amigável e botão que volta para a afinação padrão', async () => {
    const real = (await vi.importActual<typeof import('../../../src/theory')>('../../../src/theory'))
      .generateVoicings;
    vi.mocked(generateVoicings).mockImplementation((root, q, tuning, opts) =>
      tuning.id === 'open-g' ? [] : real(root, q, tuning, opts),
    );
    visit('?afinacao=open-g');
    render(<ChordExplorer rootSlug="la" quality="aum" />);
    expect(
      screen.getByText('Não achamos uma digitação confortável de A+ em Open G.'),
    ).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Ver na afinação padrão' }));
    });
    expect($settings.get().tuning).toBe('padrao');
    expect(select().value).toBe('padrao');
    expect(window.location.search).toBe('');
    expect(screen.queryByText(/Não achamos uma digitação/)).toBeNull();
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Diagrama de A\+/);
  });
});
