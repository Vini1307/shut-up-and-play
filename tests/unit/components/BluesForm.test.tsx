import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BluesForm, bluesSentence } from '../../../src/components/blues/BluesForm';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

const PATH = '/shut-up-and-play/blues/';
const visit = (search = '') => window.history.replaceState(null, '', PATH + search);

function cells(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('ol > li'));
}

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  visit();
});
afterEach(cleanup);

describe('BluesForm', () => {
  it('SSR: 12 células, E7 na primeira e B7 na última', () => {
    const html = renderToString(<BluesForm />);
    expect(html.match(/<li/g)).toHaveLength(12);
    const items = html.split('<li').slice(1);
    expect(items[0]).toContain('E7');
    expect(items[11]).toContain('B7');
  });

  it('quick change põe A7 no compasso 2 e escreve ?quick=1', () => {
    render(<BluesForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Quick change' }));
    expect(cells()[1]!.textContent).toContain('A7');
    expect(window.location.search).toBe('?quick=1');
  });

  it('blues menor em Lá: Am7 e F7 no compasso 9', () => {
    render(<BluesForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Lá' }));
    fireEvent.click(screen.getByRole('button', { name: 'Blues menor' }));
    expect(cells()[0]!.textContent).toContain('Am7');
    expect(cells()[8]!.textContent).toContain('F7');
    expect(window.location.search).toBe('?tom=la&acordes=menor');
  });

  it('?acordes=jazz cai no padrão e limpa a URL', () => {
    visit('?acordes=jazz');
    render(<BluesForm />);
    expect(window.location.search).toBe('');
    expect(screen.getByRole('button', { name: 'Com sétima' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('o href do montador muda com o tom', () => {
    render(<BluesForm />);
    const link = () => screen.getByRole('link', { name: 'Tocar em loop no montador' }).getAttribute('href');
    const before = link();
    fireEvent.click(screen.getByRole('button', { name: 'Lá' }));
    expect(link()).not.toBe(before);
  });

  it('?tom=la&acordes=menor&quick=1 é lido ao montar: botões e células', () => {
    visit('?tom=la&acordes=menor&quick=1');
    render(<BluesForm />);
    expect(window.location.search).toBe('?tom=la&acordes=menor&quick=1');
    const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
    expect(pressed('Lá')).toBe('true');
    expect(pressed('Mi')).toBe('false');
    expect(pressed('Blues menor')).toBe('true');
    expect(pressed('Com sétima')).toBe('false');
    expect(pressed('Quick change')).toBe('true');
    expect(cells()[0]!.textContent).toContain('Am7');
    expect(cells()[1]!.textContent).toContain('iv7');
    expect(cells()[1]!.textContent).toContain('Dm7');
    expect(cells()[8]!.textContent).toContain('F7');
  });

  it('a lista dos compassos tem role="list"', () => {
    render(<BluesForm />);
    expect(screen.getByRole('list', { name: 'Os 12 compassos' }).tagName).toBe('OL');
  });

  it('a frase do quick change segue os graus de cada tipo de acorde', () => {
    const base = { tonic: 'mi', quick: true, ending: 'turnaround' } as const;
    expect(bluesSentence({ ...base, chords: 'setima' })).toContain('o IV7 aparece já no compasso 2 e volta para o I7 no 3');
    expect(bluesSentence({ ...base, chords: 'power' })).toContain('o IV5 aparece já no compasso 2 e volta para o I5 no 3');
    const menor = bluesSentence({ ...base, chords: 'menor' });
    expect(menor).toContain('o iv7 aparece já no compasso 2 e volta para o i7 no 3');
    expect(menor).not.toMatch(/\bIV\b|\bI\b/);
    expect(bluesSentence({ ...base, quick: false, chords: 'menor' })).not.toContain('Quick change');
  });

  it('a frase de base não contradiz quick change nem resolve', () => {
    for (const quick of [false, true]) {
      for (const ending of ['turnaround', 'resolve'] as const) {
        const s = bluesSentence({ tonic: 'mi', chords: 'setima', quick, ending });
        expect(s).toContain('o I7, o IV7 e o V7');
        expect(s).not.toMatch(/quatro no I7|fecha com/);
      }
    }
  });

  it('"Variações" tem título visível, como Tom e Acordes', () => {
    render(<BluesForm />);
    for (const t of ['Tom', 'Acordes', 'Variações']) expect(screen.getByText(t, { selector: 'p' })).toBeTruthy();
  });

  it('turnaround: legenda; resolve a remove', () => {
    render(<BluesForm />);
    expect(screen.getByText(/turnaround, volta para o começo/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resolve na tônica' }));
    expect(screen.queryByText(/turnaround, volta para o começo/)).toBeNull();
    expect(cells()[11]!.textContent).toContain('E7');
    expect(window.location.search).toBe('?final=resolve');
  });
});
