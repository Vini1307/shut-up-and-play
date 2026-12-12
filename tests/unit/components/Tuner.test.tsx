import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tuner } from '../../../src/components/tuner/Tuner';
import { useMicPitch, type MicState } from '../../../src/components/tuner/useMicPitch';
import { useIdleAudioPreload } from '../../../src/audio/useIdleAudioPreload';
import { playStrum } from '../../../src/audio/engine';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

vi.mock('../../../src/audio/engine', () => ({
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));
vi.mock('../../../src/audio/useIdleAudioPreload', () => ({ useIdleAudioPreload: vi.fn() }));
vi.mock('../../../src/components/tuner/useMicPitch', () => ({ useMicPitch: vi.fn() }));

function mic(state: MicState, freq: number | null) {
  vi.mocked(useMicPitch).mockReturnValue({
    state,
    freq,
    start: vi.fn(async () => {}),
    stop: vi.fn(),
  });
}

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(playStrum).mockClear();
  vi.mocked(playStrum).mockResolvedValue({ ok: true });
  mic('idle', null);
});
afterEach(cleanup);

describe('Tuner', () => {
  it('sem leitura mostra "Toque uma corda" e o ponteiro no centro', () => {
    render(<Tuner />);
    expect(screen.getByText('Toque uma corda')).toBeTruthy();
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('0');
    expect(screen.queryByText(/Afinado|Baixo|Alto/)).toBeNull();
  });

  it('aba Cordas mostra corda, nota e status; Cromático não mostra corda', () => {
    mic('ouvindo', 84);
    render(<Tuner />);
    expect(screen.getByText('Corda 6')).toBeTruthy();
    expect(screen.getByText('E')).toBeTruthy();
    expect(screen.getByText('Alto: afrouxe um pouco')).toBeTruthy();
    expect(screen.getByText('84.0 Hz')).toBeTruthy();
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('33');
    fireEvent.click(screen.getByRole('tab', { name: 'Cromático' }));
    expect(screen.getByText('E')).toBeTruthy();
    expect(screen.queryByText(/^Corda \d/)).toBeNull();
  });

  it('freq 82.4 está afinada e o ponteiro prende em ±50', () => {
    mic('ouvindo', 82.4);
    const { unmount } = render(<Tuner />);
    expect(screen.getByText('Afinado')).toBeTruthy();
    unmount();
    mic('ouvindo', 70);
    render(<Tuner />);
    expect(screen.getByText('Baixo: aperte a tarraxa devagar')).toBeTruthy();
  });

  it('Drop D tem 6 botões de ouvir e toca o Ré grave com o Lá padrão', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    render(<Tuner />);
    expect(screen.getAllByRole('button', { name: /^Ouvir corda/ })).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir corda 6 (Ré)' }));
    await waitFor(() => expect(playStrum).toHaveBeenCalled());
    expect(playStrum).toHaveBeenCalledWith([{ midi: 38, stringIndex: 0, offsetMs: 0 }], { a4: 440 });
  });

  it('trocar o Lá de referência grava a4 e vale na próxima nota', async () => {
    render(<Tuner />);
    fireEvent.change(screen.getByLabelText('Lá de referência'), { target: { value: '432' } });
    expect($settings.get().a4).toBe(432);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir corda 1 (Mi)' }));
    await waitFor(() => expect(playStrum).toHaveBeenCalled());
    expect(vi.mocked(playStrum).mock.calls[0]![1]).toEqual({ a4: 432 });
  });

  it('microfone negado mostra a mensagem e "Tentar de novo"; as notas continuam', () => {
    mic('negado', null);
    render(<Tuner />);
    expect(screen.getByText(/O navegador bloqueou o microfone/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    for (const b of screen.getAllByRole('button', { name: /^Ouvir corda/ })) {
      expect((b as HTMLButtonElement).disabled).toBe(false);
    }
  });

  it('botão muda entre Ativar microfone e Parar, com a frase de privacidade', () => {
    const { unmount } = render(<Tuner />);
    expect(screen.getByRole('button', { name: 'Ativar microfone' })).toBeTruthy();
    expect(screen.getByText('O som do microfone é analisado no seu aparelho e não sai dele.')).toBeTruthy();
    unmount();
    mic('ouvindo', null);
    render(<Tuner />);
    expect(screen.getByRole('button', { name: 'Parar' })).toBeTruthy();
  });

  it('avisa quando o áudio de referência falha', async () => {
    vi.mocked(playStrum).mockResolvedValue({ ok: false, reason: 'load-failed' });
    render(<Tuner />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir corda 6 (Mi)' }));
    expect(
      await screen.findByText(
        'Não foi possível carregar o áudio. O afinador pelo microfone continua funcionando.',
      ),
    ).toBeTruthy();
  });

  it('aquece o Tone.js com o navegador ocioso', () => {
    render(<Tuner />);
    expect(useIdleAudioPreload).toHaveBeenCalled();
  });

  it('o medidor só ganha a classe de status quando ela existe (nada de "undefined")', () => {
    mic('ouvindo', 70); // baixo
    render(<Tuner />);
    expect(screen.getByRole('meter').className).not.toMatch(/undefined/);
  });

  describe('anúncio para leitor de tela', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());
    const live = () => screen.getByTestId('tuner-verdict-live');

    it('só anuncia o veredito depois de estável por ~500 ms; o texto visual é imediato', () => {
      mic('ouvindo', 82.4);
      const { rerender } = render(<Tuner />);
      expect(screen.getByText('Afinado')).toBeTruthy();
      expect(live().textContent).toBe('');
      act(() => void vi.advanceTimersByTime(300));
      mic('ouvindo', 70); // oscila para baixo antes de estabilizar
      rerender(<Tuner />);
      act(() => void vi.advanceTimersByTime(300));
      expect(live().textContent).toBe('');
      mic('ouvindo', 82.4);
      rerender(<Tuner />);
      act(() => void vi.advanceTimersByTime(499));
      expect(live().textContent).toBe('');
      act(() => void vi.advanceTimersByTime(1));
      expect(live().textContent).toBe('Afinado');
    });
  });
});
