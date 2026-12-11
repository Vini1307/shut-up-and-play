import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChordCard } from '../../../src/components/chord/ChordCard';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { getTuning, parseNote } from '../../../src/theory';
import { playStrum, preloadSamples } from '../../../src/audio/engine';

vi.mock('../../../src/audio/engine', () => ({
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const padrao = getTuning('padrao')!;
const A = parseNote('A')!;

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(playStrum).mockClear();
});
afterEach(cleanup);

describe('ChordCard', () => {
  it('volta à digitação 1 ao trocar de acorde', () => {
    const C = parseNote('C')!;
    const { rerender } = render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    const next = screen.getByRole('button', { name: 'Próxima digitação' });
    fireEvent.click(next);
    fireEvent.click(next);
    expect(screen.getByText(/^Digitação 3 de/)).toBeTruthy();
    rerender(<ChordCard root={C} quality="maior" tuning={padrao} />);
    expect(screen.getByText(/^Digitação 1 de/)).toBeTruthy();
  });

  it('carrega as amostras ao apontar ou focar um botão de tocar', () => {
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    vi.mocked(preloadSamples).mockClear();
    const down = screen.getByRole('button', { name: /Tocar para baixo/ });
    fireEvent.pointerDown(down);
    expect(preloadSamples).toHaveBeenCalledTimes(1);
    fireEvent.focus(screen.getByRole('button', { name: /Tocar para cima/ }));
    expect(preloadSamples).toHaveBeenCalledTimes(2);
  });

  it('Lá menor mostra símbolo, nome, notas e fórmula', () => {
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    expect(screen.getByText('Am')).toBeTruthy();
    expect(screen.getByText('Lá menor')).toBeTruthy();
    expect(screen.getByText('A C E')).toBeTruthy();
    expect(screen.getByText('1 ♭3 5')).toBeTruthy();
  });

  it('labelMode "notas" mostra C no marcador da corda 2 (Si, casa 1)', () => {
    const { container } = render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    // índice 4 = corda Si (2ª), casa 1; em "dedos" mostra o indicador
    const marker = () => container.querySelector('[data-string="4"][data-fret="1"]');
    expect(marker()?.textContent).toBe('1');
    act(() => $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'notas' }));
    expect(marker()?.textContent).toBe('C');
  });

  it('"▼ Tocar para baixo" chama playStrum com 5 eventos', async () => {
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '▼ Tocar para baixo' }));
    });
    expect(playStrum).toHaveBeenCalledTimes(1);
    const events = vi.mocked(playStrum).mock.calls[0]![0];
    expect(events).toHaveLength(5);
    expect(events[0]!.stringIndex).toBe(1);
  });

  it('se o áudio falhar mostra o aviso e o diagrama continua', async () => {
    vi.mocked(playStrum).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '▲ Tocar para cima' }));
    });
    expect(screen.getByRole('status').textContent).toContain('Não foi possível carregar o áudio');
    expect(screen.getByRole('img')).toBeTruthy();
  });

  it('navega entre digitações e lista as instruções dedo a dedo', () => {
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    expect(screen.getByText(/Digitação 1 de \d+/)).toBeTruthy();
    expect(screen.getByText('Indicador na casa 1 da corda Si (2ª)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Próxima digitação' }));
    expect(screen.getByText(/Digitação 2 de \d+/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Digitação anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Digitação anterior' }));
    expect(screen.getByText(/Digitação (\d+) de \1/)).toBeTruthy();
  });

  it('canhoto espelha o diagrama sem mudar notas', () => {
    const { container } = render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    const x = () =>
      Number(container.querySelector('[data-string="4"][data-fret="1"] circle')!.getAttribute('cx'));
    const before = x();
    act(() => $settings.set({ ...DEFAULT_SETTINGS, leftHanded: true }));
    expect(x()).not.toBe(before);
    expect(screen.getByText('A C E')).toBeTruthy();
  });

  it('aria-label do diagrama descreve as cordas em português', () => {
    render(<ChordCard root={A} quality="menor" tuning={padrao} />);
    const label = screen.getByRole('img').getAttribute('aria-label')!;
    expect(label).toMatch(/^Diagrama de Am: corda 6 não tocar, corda 5 solta/);
  });
});
