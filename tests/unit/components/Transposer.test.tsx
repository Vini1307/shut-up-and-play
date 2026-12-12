import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Transposer, describeShift } from '../../../src/components/harmony/Transposer';
import { $settings, DEFAULT_SETTINGS } from '../../../src/stores/settings';

function renderAt(search: string) {
  history.replaceState(null, '', `/shut-up-and-play/transpositor/${search}`);
  return render(<Transposer />);
}
const result = () => screen.getByTestId('resultado');
const param = (k: string) => new URLSearchParams(location.search).get(k);

beforeEach(() => {
  $settings.set({ ...DEFAULT_SETTINGS });
});
afterEach(cleanup);

describe('Transposer', () => {
  it('G D/F# Em C, +2: A, E/G♯, F♯m e D (baixo transposto junto)', () => {
    renderAt(`?acordes=${encodeURIComponent('G D/F# Em C')}&semitons=2`);
    expect(result().textContent).toBe('A E/G♯ F♯m D');
  });

  it('texto que não é acorde fica igual e marcado "não reconhecido"', () => {
    renderAt(`?acordes=${encodeURIComponent('Intro: G | Em (2x)')}&semitons=2`);
    expect(result().textContent).toBe('Intro: A | F♯m (2x)');
    const intro = within(result()).getByText('Intro:');
    const times = within(result()).getByText('(2x)');
    expect(intro.getAttribute('title')).toBe('não reconhecido');
    expect(times.getAttribute('title')).toBe('não reconhecido');
    expect(within(result()).getByText('|').getAttribute('title')).toBeNull();
  });

  it('mantém as quebras de linha na saída', () => {
    renderAt(`?acordes=${encodeURIComponent('G D\nEm C')}&semitons=0`);
    expect(result().textContent).toBe('G D\nEm C');
  });

  it('grafia ♭ e ♯ sobre C +1', () => {
    renderAt(`?acordes=C&semitons=1`);
    fireEvent.click(screen.getByRole('button', { name: '♭' }));
    expect(result().textContent).toBe('D♭');
    expect($settings.get().accidentals).toBe('flat');
    fireEvent.click(screen.getByRole('button', { name: '♯' }));
    expect(result().textContent).toBe('C♯');
    expect($settings.get().accidentals).toBe('sharp');
  });

  it('botões de meio tom andam de 1 em 1 e param em ±11', () => {
    renderAt(`?acordes=C&semitons=10`);
    fireEvent.click(screen.getByRole('button', { name: '+½ tom' }));
    expect(param('semitons')).toBe('11');
    fireEvent.click(screen.getByRole('button', { name: '+½ tom' }));
    expect(param('semitons')).toBe('11');
    fireEvent.click(screen.getByRole('button', { name: '−½ tom' }));
    expect(param('semitons')).toBe('10');
  });

  it('afinação meio tom abaixo e Eb Ab Db: capotraste 0 com as formas E A D', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'meio-tom-abaixo' });
    renderAt(`?acordes=${encodeURIComponent('Eb Ab Db')}&semitons=0`);
    const rows = screen.getAllByRole('row');
    const first = within(rows[1]!).getAllByRole('cell');
    expect(first[0]!.textContent).toBe('0');
    expect(first[1]!.textContent).toBe('E A D');
    expect(screen.getByText('Sem capotraste')).toBeTruthy();
  });

  it('resumo do melhor capotraste: G D Em C, +2 pede casa 2', () => {
    renderAt(`?acordes=${encodeURIComponent('G D Em C')}&semitons=2`);
    expect(screen.getByText('Capotraste na casa 2')).toBeTruthy();
    expect(screen.getAllByRole('row')).toHaveLength(4); // cabeçalho + 3 sugestões
  });

  it('afinação drop: mostra o aviso e o select fica em padrão', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    renderAt('');
    expect(
      screen.getByText('Drop e afinações abertas mudam cordas diferentes, então o guia usa a afinação padrão.'),
    ).toBeTruthy();
    const select = screen.getByLabelText('Em qual afinação está a sua guitarra?') as HTMLSelectElement;
    expect(select.value).toBe('padrao');
    expect([...select.options].some((o) => o.value === 'drop-d')).toBe(false);
  });

  it('afinação uniforme do ajuste vem primeiro e selecionada', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'd-padrao' });
    renderAt('');
    const select = screen.getByLabelText('Em qual afinação está a sua guitarra?') as HTMLSelectElement;
    expect(select.value).toBe('d-padrao');
    expect(select.options[0]!.value).toBe('d-padrao');
  });

  it('semitons=99 vira 0 e a URL é reescrita', () => {
    renderAt('?semitons=99');
    expect(param('semitons')).toBe('0');
    expect(result().textContent).toBe('G D Em C');
  });

  it('semitons que não é número vira 0', () => {
    renderAt('?semitons=abc&acordes=Am');
    expect(param('semitons')).toBe('0');
    expect(param('acordes')).toBe('Am');
  });

  it('o botão Copiar manda o texto transposto ao clipboard', async () => {
    const writes: string[] = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (s: string) => void writes.push(s) },
    });
    renderAt(`?acordes=${encodeURIComponent('Intro: G\nEm')}&semitons=2`);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    await screen.findByText('Copiado');
    expect(writes).toEqual(['Intro: A\nF♯m']);
  });
});

describe('Transposer: entrada e avisos', () => {
  it('digitar "-3" nos semitons dá −3 e "12" não zera', () => {
    renderAt('?acordes=C&semitons=2');
    const input = screen.getByLabelText('Semitons') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '-3' } });
    expect(input.value).toBe('-3');
    expect(param('semitons')).toBe('-3');
    expect(result().textContent).toBe('A');
    fireEvent.change(input, { target: { value: '12' } });
    expect(input.value).toBe('12');
    expect(param('semitons')).toBe('-3');
    fireEvent.blur(input);
    expect(input.value).toBe('-3');
  });

  it('o aviso de afinações não uniformes some ao escolher outra afinação', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    renderAt('');
    const msg = /Drop e afinações abertas/;
    expect(screen.queryByText(msg)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Em qual afinação está a sua guitarra?'), {
      target: { value: 'd-padrao' },
    });
    expect(screen.queryByText(msg)).toBeNull();
  });

  it('a legenda de "não reconhecido" só aparece com trecho não reconhecido', () => {
    renderAt(`?acordes=${encodeURIComponent('G | Em')}`);
    expect(screen.queryByText(/Sublinhado pontilhado/)).toBeNull();
    cleanup();
    renderAt(`?acordes=${encodeURIComponent('Intro: G')}`);
    expect(screen.getByText('Sublinhado pontilhado = não reconhecido.')).toBeTruthy();
  });

  it('Copiar com falha mostra "Não deu para copiar"', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => Promise.reject(new Error('negado')) },
    });
    renderAt('?acordes=C');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    await screen.findByText('Não deu para copiar');
  });
});

describe('describeShift', () => {
  it('escreve tons e meios tons em português', () => {
    expect(describeShift(0)).toBe('no tom original');
    expect(describeShift(1)).toBe('sobe ½ tom');
    expect(describeShift(2)).toBe('sobe 1 tom');
    expect(describeShift(3)).toBe('sobe 1 tom e ½');
    expect(describeShift(4)).toBe('sobe 2 tons');
    expect(describeShift(-1)).toBe('desce ½ tom');
    expect(describeShift(-11)).toBe('desce 5 tons e ½');
  });
});
