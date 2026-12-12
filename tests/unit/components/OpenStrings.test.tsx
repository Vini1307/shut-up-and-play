import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OpenStrings } from '../../../src/components/tuning/OpenStrings';
import { playStrum, preloadAudio } from '../../../src/audio/engine';
import { OPEN_STRINGS_AUDIO_FAILED_MESSAGE } from '../../../src/audio/messages';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

vi.mock('../../../src/audio/engine', () => ({
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(playStrum).mockReset();
  vi.mocked(playStrum).mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('OpenStrings', () => {
  it('Drop D: 6 cordas, da 1 (Mi) até a 6 (Ré)', () => {
    render(<OpenStrings tuningId="drop-d" />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[0]!.textContent).toContain('Corda 1');
    expect(items[0]!.textContent).toContain('Mi');
    expect(items[5]!.textContent).toContain('Corda 6');
    expect(items[5]!.textContent).toContain('Ré');
    expect(within(items[5]!).getByRole('button', { name: 'Ouvir corda 6' })).toBeTruthy();
  });

  it('"Ouvir corda 6" no Drop D toca uma nota só, midi 38', async () => {
    render(<OpenStrings tuningId="drop-d" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ouvir corda 6' }));
    });
    expect(playStrum).toHaveBeenCalledTimes(1);
    const events = vi.mocked(playStrum).mock.calls[0]![0];
    expect(events).toHaveLength(1);
    expect(events[0]!.midi).toBe(38);
  });

  it('áudio falhou: mostra o aviso e os botões continuam habilitados', async () => {
    vi.mocked(playStrum).mockResolvedValue({ ok: false, reason: 'load-failed' });
    const errors = vi.spyOn(console, 'error');
    render(<OpenStrings tuningId="drop-d" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ouvir corda 1' }));
    });
    expect(screen.getByRole('status').textContent).toBe(OPEN_STRINGS_AUDIO_FAILED_MESSAGE);
    expect(OPEN_STRINGS_AUDIO_FAILED_MESSAGE).toBe(
      'Não foi possível carregar o áudio. As notas das cordas continuam aqui.',
    );
    for (const b of screen.getAllByRole('button', { name: /^Ouvir corda/ })) {
      expect((b as HTMLButtonElement).disabled).toBe(false);
    }
    expect(errors).not.toHaveBeenCalled();
  });

  it('canhoto: a lista ganha data-lefty, mas a ordem no DOM continua da corda 1', () => {
    $settings.set({ ...DEFAULT_SETTINGS, leftHanded: true });
    render(<OpenStrings tuningId="drop-d" />);
    expect(screen.getByRole('list').getAttribute('data-lefty')).toBe('true');
    expect(screen.getAllByRole('listitem')[0]!.textContent).toContain('Corda 1');
  });

  it('baixa o Tone.js com o navegador ocioso (o 1º toque começa o áudio dentro do gesto)', () => {
    vi.mocked(preloadAudio).mockClear();
    const idle = vi.fn((cb: IdleRequestCallback) => {
      cb({ didTimeout: false, timeRemaining: () => 50 } as IdleDeadline);
      return 1;
    });
    vi.stubGlobal('requestIdleCallback', idle);
    vi.stubGlobal('cancelIdleCallback', vi.fn());
    try {
      render(<OpenStrings tuningId="drop-d" />);
      expect(idle).toHaveBeenCalledTimes(1);
      expect(preloadAudio).toHaveBeenCalledTimes(1);
    } finally {
      cleanup(); // desmonta (cancelIdleCallback) antes de tirar os stubs
      vi.unstubAllGlobals();
    }
  });

  it('7 cordas em Lá: 7 itens', () => {
    render(<OpenStrings tuningId="7-cordas-la" />);
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
  });
});
