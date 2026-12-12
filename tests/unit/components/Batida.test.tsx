import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startBatida, stopBatida } from '../../../src/audio/engine';
import { BATIDA_AUDIO_FAILED_MESSAGE } from '../../../src/audio/messages';
import { Batida } from '../../../src/components/song/Batida';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

// O motor de áudio (que carrega o Tone) é trocado por espiões: nada toca no teste.
vi.mock('../../../src/audio/engine', () => ({
  startBatida: vi.fn(async () => ({ ok: true })),
  stopBatida: vi.fn(),
  preloadSamples: vi.fn(async () => {}),
}));

beforeEach(() => {
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(startBatida).mockClear();
  vi.mocked(stopBatida).mockClear();
});
afterEach(cleanup);

const playButton = () => screen.getByRole('button', { name: /Tocar com o metrônomo/ });

describe('Batida', () => {
  it('mostra uma seta por símbolo, com rótulo, e a contagem embaixo', () => {
    const { container } = render(<Batida pattern="D.DU.UDU" />);
    const arrows = screen.getAllByRole('img');
    expect(arrows.map((a) => a.getAttribute('aria-label'))).toEqual([
      'para baixo', 'pausa', 'para baixo', 'para cima', 'pausa', 'para cima', 'para baixo', 'para cima',
    ]);
    expect(arrows.map((a) => a.textContent).join('')).toBe('↓·↓↑·↑↓↑');
    const count = [...container.querySelectorAll('[data-role="count"]')].map((c) => c.textContent);
    expect(count).toEqual(['1', 'e', '2', 'e', '3', 'e', '4', 'e']);
  });

  it('x vira × abafado', () => {
    render(<Batida pattern="DxUx" />);
    expect(screen.getAllByRole('img', { name: 'abafado' })).toHaveLength(2);
    expect(screen.getAllByRole('img')[1]!.textContent).toBe('×');
  });

  it('padrão inválido não renderiza nada', () => {
    const { container } = render(<Batida pattern="DQ" />);
    expect(container.innerHTML).toBe('');
  });

  it('tocar chama startBatida com o acorde, a afinação e o andamento, e marca aria-pressed', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    render(<Batida pattern="D D U U D U" chord="Am" bpm={90} />);
    expect(playButton().getAttribute('aria-pressed')).toBe('false');
    await act(async () => fireEvent.click(playButton()));
    expect(playButton().getAttribute('aria-pressed')).toBe('true');
    expect(startBatida).toHaveBeenCalledOnce();
    const [cycle, opts] = vi.mocked(startBatida).mock.calls[0]!;
    expect(cycle.slots).toHaveLength(6);
    expect(cycle.slots[1]!.timeSec).toBeCloseTo(60 / 90 / 2);
    expect(opts).toMatchObject({ chord: 'Am', tuningId: 'drop-d' });
  });

  it('a afinação da música (prop) vence a das configurações', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    render(<Batida pattern="DUDU" chord="E♭m7" tuningId="meio-tom-abaixo" />);
    await act(async () => fireEvent.click(playButton()));
    const [, opts] = vi.mocked(startBatida).mock.calls[0]!;
    expect(opts).toMatchObject({ chord: 'E♭m7', tuningId: 'meio-tom-abaixo' });
  });

  it('sem props usa Em a 70 BPM', async () => {
    render(<Batida pattern="DUDU" />);
    expect((screen.getByRole('spinbutton', { name: 'BPM' }) as HTMLInputElement).value).toBe('70');
    await act(async () => fireEvent.click(playButton()));
    const [cycle, opts] = vi.mocked(startBatida).mock.calls[0]!;
    expect(cycle.durationSec).toBeCloseTo((60 / 70) * 2);
    expect(opts.chord).toBe('Em');
  });

  it('destaca o símbolo atual via onSlot', async () => {
    render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    const { onSlot } = vi.mocked(startBatida).mock.calls[0]![1];
    act(() => onSlot!(2));
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.getAttribute('data-current'))).toEqual(['false', 'false', 'true', 'false']);
  });

  it('mudar o BPM tocando chama startBatida de novo, sem parar', async () => {
    render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    await act(async () => fireEvent.change(screen.getByRole('spinbutton', { name: 'BPM' }), { target: { value: '120' } }));
    expect(startBatida).toHaveBeenCalledTimes(2);
    expect(vi.mocked(startBatida).mock.calls[1]![0].durationSec).toBeCloseTo(1);
    expect(stopBatida).not.toHaveBeenCalled();
  });

  it('BPM fora de 40–240 não muda o andamento; sair do campo volta ao valor em uso', async () => {
    render(<Batida pattern="DUDU" />);
    const input = screen.getByRole('spinbutton', { name: 'BPM' }) as HTMLInputElement;
    expect(input.getAttribute('min')).toBe('40');
    expect(input.getAttribute('max')).toBe('240');
    await act(async () => fireEvent.click(playButton()));
    await act(async () => fireEvent.change(input, { target: { value: '300' } }));
    expect(startBatida).toHaveBeenCalledOnce();
    fireEvent.blur(input);
    expect(input.value).toBe('70');
  });

  it('clicar de novo para', async () => {
    render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    fireEvent.click(playButton());
    expect(stopBatida).toHaveBeenCalledOnce();
    expect(playButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('pagehide para o som', async () => {
    render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(stopBatida).toHaveBeenCalled();
    expect(playButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('desmontar chama stopBatida', async () => {
    const { unmount } = render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    unmount();
    expect(stopBatida).toHaveBeenCalled();
  });

  it('falha do áudio para e avisa', async () => {
    vi.mocked(startBatida).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(<Batida pattern="DUDU" />);
    await act(async () => fireEvent.click(playButton()));
    expect(playButton().getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('status').textContent).toBe(BATIDA_AUDIO_FAILED_MESSAGE);
  });
});
