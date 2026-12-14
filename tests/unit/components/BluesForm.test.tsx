import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BluesForm } from '../../../src/components/blues/BluesForm';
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

  it('turnaround: legenda; resolve a remove', () => {
    render(<BluesForm />);
    expect(screen.getByText(/turnaround, volta para o começo/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resolve na tônica' }));
    expect(screen.queryByText(/turnaround, volta para o começo/)).toBeNull();
    expect(cells()[11]!.textContent).toContain('E7');
    expect(window.location.search).toBe('?final=resolve');
  });
});
