import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Metronome } from '../../../src/components/metronome/Metronome';
import { preloadAudio } from '../../../src/audio/engine';
import { useIdleAudioPreload } from '../../../src/audio/useIdleAudioPreload';
import { keepScreenOn } from '../../../src/lib/wakeLock';

const engine = vi.hoisted(() => ({
  start: vi.fn(async () => ({ ok: true })),
  update: vi.fn(),
  stop: vi.fn(),
  onBeat: vi.fn((_cb: (beat: number) => void) => () => {}),
}));
vi.mock('../../../src/audio/metronome/engine', () => ({ createMetronomeEngine: () => engine }));
vi.mock('../../../src/audio/useIdleAudioPreload', () => ({ useIdleAudioPreload: vi.fn() }));
vi.mock('../../../src/audio/engine', () => ({ preloadAudio: vi.fn(async () => {}) }));
vi.mock('../../../src/lib/wakeLock', () => ({ keepScreenOn: vi.fn() }));

const release = vi.fn();

function mount(search = '') {
  history.replaceState(null, '', `/metronomo${search}`);
  return render(<Metronome />);
}

beforeEach(() => {
  engine.start.mockReset().mockResolvedValue({ ok: true });
  engine.update.mockClear();
  engine.stop.mockClear();
  engine.onBeat.mockClear();
  release.mockClear();
  vi.mocked(keepScreenOn).mockReset().mockReturnValue({ release });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const press = (init: KeyboardEventInit, target: Element = document.body) =>
  fireEvent.keyDown(target, init);

describe('Metronome', () => {
  it('URL inválida: mostra o valor corrigido e reescreve a URL canônica', () => {
    mount('?bpm=9999');
    expect(screen.getByTestId('bpm').textContent).toBe('250');
    expect(location.search).toBe('?bpm=250');
  });

  it('+1 muda o BPM e grava na URL', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: '+1' }));
    expect(screen.getByTestId('bpm').textContent).toBe('81');
    expect(location.search).toBe('?bpm=81');
  });

  it('compasso 12/8: 4 tempos, subdivisão desabilitada e explicação visível', () => {
    mount();
    fireEvent.change(screen.getByLabelText('Compasso'), { target: { value: '12/8' } });
    expect(screen.getAllByRole('button', { name: /^Tempo \d/ })).toHaveLength(4);
    for (const name of ['Semínimas', 'Colcheias', 'Tercinas', 'Semicolcheias']) {
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true);
    }
    expect(screen.getByText('Nos compassos em 8 a colcheia já é a subdivisão')).toBeTruthy();
    expect((screen.getByRole('slider', { name: /Swing/ }) as HTMLInputElement).disabled).toBe(true);
  });

  it('swing com semínimas explica que precisa de colcheias', () => {
    mount();
    expect(screen.getByText('O swing mexe nas colcheias: escolha colcheias ou semicolcheias')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Colcheias' }));
    expect((screen.getByRole('slider', { name: /Swing/ }) as HTMLInputElement).disabled).toBe(false);
    expect(location.search).toBe('?sub=2');
  });

  it('clicar no tempo 2 cicla acento do tempo: normal -> mudo', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Tempo 2: normal' }));
    expect(screen.getByRole('button', { name: 'Tempo 2: mudo' })).toBeTruthy();
    expect(location.search).toBe('?acentos=amnn');
    fireEvent.click(screen.getByRole('button', { name: 'Tempo 2: mudo' }));
    expect(screen.getByRole('button', { name: 'Tempo 2: acento' })).toBeTruthy();
  });

  it('Tap em 0, 500, 1000 e 1500 ms dá 120 BPM', () => {
    mount();
    const now = vi.spyOn(performance, 'now');
    for (const t of [0, 500, 1000, 1500]) {
      now.mockReturnValue(t);
      fireEvent.click(screen.getByRole('button', { name: 'Tap' }));
    }
    expect(screen.getByTestId('bpm').textContent).toBe('120');
  });

  it('Espaço toca e para; guarda a tela acesa só enquanto toca', async () => {
    mount();
    await act(async () => press({ key: ' ' }));
    expect(engine.start).toHaveBeenCalledTimes(1);
    expect(keepScreenOn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Parar' })).toBeTruthy();
    await act(async () => press({ key: ' ' }));
    expect(engine.stop).toHaveBeenCalled();
    expect(release).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeTruthy();
  });

  it('setas mudam o BPM (Shift = 10) mas não com o foco num select', () => {
    mount();
    press({ key: 'ArrowUp' });
    expect(screen.getByTestId('bpm').textContent).toBe('81');
    press({ key: 'ArrowDown', shiftKey: true });
    expect(screen.getByTestId('bpm').textContent).toBe('71');
    const select = screen.getByLabelText('Compasso');
    press({ key: 'ArrowUp' }, select);
    expect(screen.getByTestId('bpm').textContent).toBe('71');
  });

  it('mudar BPM e acento tocando chama update do motor', async () => {
    mount();
    await act(async () => press({ key: ' ' }));
    fireEvent.click(screen.getByRole('button', { name: '+10' }));
    expect(engine.update).toHaveBeenLastCalledWith(expect.objectContaining({ bpm: 90 }));
    fireEvent.click(screen.getByRole('button', { name: 'Tempo 3: normal' }));
    expect(engine.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ accents: ['a', 'n', 'm', 'n'] }),
    );
  });

  it('áudio que falha mostra o aviso e volta para "Tocar"', async () => {
    engine.start.mockResolvedValue({ ok: false });
    mount();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tocar' })));
    expect(screen.getByText('Não foi possível iniciar o som do metrônomo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeTruthy();
  });

  it('desmontar tocando para o motor e solta o wake lock', async () => {
    const { unmount } = mount();
    await act(async () => press({ key: ' ' }));
    engine.stop.mockClear();
    unmount();
    expect(engine.stop).toHaveBeenCalled();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('Espaço com o foco num botão de tempo não aciona o atalho global', async () => {
    mount();
    const beat = screen.getByRole('button', { name: 'Tempo 2: normal' });
    await act(async () => press({ key: ' ' }, beat));
    expect(engine.start).not.toHaveBeenCalled();
  });

  it('aquece o Tone.js com o navegador ocioso e ao apontar para "Tocar"', () => {
    mount();
    expect(useIdleAudioPreload).toHaveBeenCalled();
    vi.mocked(preloadAudio).mockClear();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Tocar' }));
    expect(preloadAudio).toHaveBeenCalledTimes(1);
  });

  it('T marca o tempo mesmo com o foco num botão (depois de clicar em Tap)', () => {
    mount();
    const tapButton = screen.getByRole('button', { name: 'Tap' });
    tapButton.focus();
    const now = vi.spyOn(performance, 'now');
    for (const t of [0, 500]) {
      now.mockReturnValue(t);
      press({ key: 't' }, tapButton);
    }
    expect(screen.getByTestId('bpm').textContent).toBe('120');
  });
});
