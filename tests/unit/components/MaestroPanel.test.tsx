import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  maestroSilence,
  maestroStrum,
  maestroVolume,
  startLoop,
  stopLoop,
  unlockAudio,
} from '../../../src/audio/engine';
import { strumSchedule, voicingMidis } from '../../../src/audio/schedule';
import { GESTURE_FINGERS } from '../../../src/components/harmony/GestureHand';
import { HarmonyTool } from '../../../src/components/harmony/HarmonyTool';
import { firstVoicing } from '../../../src/components/harmony/ProgressionBuilder';
import type { CameraState, StopReason } from '../../../src/components/harmony/useHandCamera';
import { degreeOf, type DetectedHand, type Finger } from '../../../src/maestro/gestures';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { getTuning, parseChordSymbol } from '../../../src/theory';
import { openHandWith, photo, rotate } from '../maestro/helpers';

vi.mock('../../../src/audio/engine', () => ({
  startLoop: vi.fn(async () => ({ ok: true })),
  stopLoop: vi.fn(),
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
  unlockAudio: vi.fn(),
  maestroStrum: vi.fn(async () => ({ ok: true })),
  maestroVolume: vi.fn(),
  maestroSilence: vi.fn(),
}));

interface Cam {
  state: CameraState;
  reason: StopReason | null;
  progress: number;
}
const cam = vi.hoisted(() => ({
  set: (_: object) => {},
  onHands: (_h: unknown[], _now: number) => {},
  start: vi.fn(),
  stop: vi.fn(),
}));
// A câmera é simulada: o teste manda o estado e as mãos.
vi.mock('../../../src/components/harmony/useHandCamera', async () => {
  const { useState } = await import('react');
  return {
    useHandCamera: ({ onHands }: { onHands: typeof cam.onHands }) => {
      const [s, set] = useState<Cam>({ state: 'idle', reason: null, progress: 0 });
      cam.set = (next) => set({ state: 'idle', reason: null, progress: 0, ...next });
      cam.onHands = onHands;
      return { ...s, start: cam.start, stop: cam.stop };
    },
  };
});

const DUAS = photo('duas').hands; // esquerda com 2 dedos, direita aberta
const PRESETS = [{ id: 'pop-i-v-vi-iv', name: 'Pop', mode: 'maior' as const, bars: ['I', 'V', 'vi', 'IV'], defaultTonic: 'do' }];

/** Mão esquerda com os dedos dados; `tilt` gira a mão. */
function left(keep: Finger[], tilt = 0): DetectedHand {
  const { points, aspect } = openHandWith(keep);
  // os pontos da foto são corrigidos para o aspecto 4/3 do vídeo simulado
  const fixed = points.map((p) => ({ x: (p.x * aspect) / (4 / 3), y: p.y }));
  return { hand: 'Left', score: 0.9, points: tilt ? rotate(fixed, 4 / 3, tilt) : fixed };
}

let now = 0;
/** Mantém as mãos na frente da câmera por `ms`, a 30 leituras por segundo. */
function show(hands: DetectedHand[], ms = 250) {
  act(() => {
    for (const end = now + ms; now < end; now += 33) cam.onHands(hands, now);
  });
}

function open(search = '?tom=do&modo=maior&p=ii7-V7-I&bpm=80') {
  history.replaceState(null, '', `/shut-up-and-play/campo-harmonico/${search}`);
  const view = render(<HarmonyTool presets={PRESETS} />);
  return view;
}
const panel = () => within(screen.getByTestId('maestro'));
function activate() {
  fireEvent.click(panel().getByRole('button', { name: 'Ativar câmera' }));
}
const chord = () => panel().getByTestId('maestro-acorde').textContent;
const guide = () => panel().getByTestId('maestro-guia').textContent;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(maestroStrum).mockResolvedValue({ ok: true });
  cam.start.mockImplementation(() => cam.set({ state: 'ativa' }));
  cam.stop.mockImplementation(() => cam.set({ state: 'idle' }));
  now = 1000;
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
});
afterEach(cleanup);

describe('GestureHand', () => {
  it('cada desenho tem os dedos que a leitura entende como aquele grau', () => {
    for (const [degree, fingers] of Object.entries(GESTURE_FINGERS)) {
      expect(degreeOf(new Set(fingers))).toBe(Number(degree));
    }
  });
});

describe('MaestroPanel antes de ativar', () => {
  it('fica fechado, sem câmera nem som', () => {
    open();
    expect((screen.getByTestId('maestro') as HTMLDetailsElement).open).toBe(false);
    expect(cam.start).not.toHaveBeenCalled();
    expect(unlockAudio).not.toHaveBeenCalled();
  });

  it('diz o que faz, onde funciona melhor, quanto baixa e que a imagem não sai do aparelho', () => {
    open();
    expect(panel().getByText('A imagem da câmera é analisada no seu aparelho e não sai dele.')).toBeTruthy();
    expect(panel().getByText(/cerca de 11 MB/)).toBeTruthy();
    expect(panel().getByText(/melhor no computador/)).toBeTruthy();
  });

  it('a lista de gestos mostra o acorde de cada um no tom atual, em texto', () => {
    open('?tom=la&modo=menor&p=i');
    const items = within(panel().getByRole('list', { name: /Mão esquerda/ })).getAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      '1 dedoAm',
      '2 dedosBdim',
      '3 dedosC',
      '4 dedosDm',
      'Mão abertaEm',
      'Indicador e mínimoF',
      'Polegar e mínimoG',
      'Mão fechadasilêncio',
      'Mão inclinadaAm vira A',
    ]);
  });
});

describe('MaestroPanel ativo', () => {
  it('ativar destrava o áudio no clique, liga a câmera com o vídeo e para o loop do montador', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    expect(startLoop).toHaveBeenCalled();
    vi.mocked(stopLoop).mockClear();
    activate();
    expect(unlockAudio).toHaveBeenCalledTimes(1);
    expect(cam.start).toHaveBeenCalledWith(expect.any(HTMLVideoElement));
    expect(stopLoop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tocar' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('tocar o loop para o Maestro', () => {
    open();
    activate();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    expect(cam.stop).toHaveBeenCalled();
    expect(startLoop).toHaveBeenCalled();
    expect(panel().getByRole('button', { name: 'Ativar câmera' })).toBeTruthy();
  });

  it('a foto com as duas mãos toca Dm7 uma vez, com a digitação do montador, e mostra tudo em texto', () => {
    open();
    activate();
    show(DUAS, 600);
    const c = parseChordSymbol('Dm7')!;
    const tuning = getTuning('padrao')!;
    const voicing = firstVoicing({ symbol: 'Dm7', ...c }, tuning)!;
    expect(maestroStrum).toHaveBeenCalledTimes(1);
    expect(vi.mocked(maestroStrum).mock.calls[0]![0]).toEqual(strumSchedule(voicingMidis(voicing, tuning), 'down'));
    expect(chord()).toBe('Dm7');
    expect(panel().getByText('ii7')).toBeTruthy();
    expect(panel().getByText('tétrade (4 notas)')).toBeTruthy();
    expect(panel().getByText(/^\d+%$/)).toBeTruthy();
    expect(panel().getByRole('img', { name: /^Diagrama de Dm7/ })).toBeTruthy();
  });

  it('trocar de acorde não anuncia nada: só o estado da câmera é role="status"', () => {
    open();
    activate();
    const before = panel().getAllByRole('status').map((s) => s.textContent);
    show(DUAS, 600);
    expect(before).toHaveLength(1);
    expect(panel().getAllByRole('status').map((s) => s.textContent)).toEqual(before);
    expect(panel().getByTestId('maestro-acorde').closest('[aria-live]')).toBeNull();
  });

  it('sem a direita usa o tipo da página; inclinar troca a terça; punho silencia; a mão que some não corta', () => {
    open();
    activate();
    show([left(['indicador'])]);
    expect(chord()).toBe('C');
    show([left(['indicador'], 45)]);
    expect(chord()).toBe('Cm');
    show([], 600);
    expect(maestroSilence).not.toHaveBeenCalled();
    expect(chord()).toBe('Cm');
    show([left([])]);
    expect(maestroSilence).toHaveBeenCalledTimes(1);
    expect(chord()).not.toBe('Cm');
    expect(maestroStrum).toHaveBeenCalledTimes(2);
  });

  it('subir a mão direita só muda o volume', () => {
    open();
    activate();
    show(DUAS);
    const up = DUAS.map((h) => (h.hand === 'Right' ? { ...h, points: h.points.map((p) => ({ x: p.x, y: p.y - 0.15 })) } : h));
    show(up);
    expect(maestroStrum).toHaveBeenCalledTimes(1);
    const last = vi.mocked(maestroVolume).mock.lastCall![0];
    expect(last).toBeGreaterThan(vi.mocked(maestroStrum).mock.calls[0]![1]);
  });

  it('a guia começa no 1º acorde, avança quando ele soa e volta ao começo', () => {
    open();
    activate();
    expect(guide()).toContain('Dm7');
    show([left(['indicador'])]); // C não é o próximo
    expect(guide()).toContain('Dm7');
    show(DUAS);
    expect(guide()).toContain('G7');
    expect(guide()).toContain('mão aberta');
  });

  it('acorde repetido na progressão: a guia manda fechar a mão', () => {
    open('?tom=do&modo=maior&p=ii7-ii7');
    activate();
    expect(guide()).not.toContain('Feche');
    show(DUAS);
    expect(guide()).toContain('Feche a mão e abra de novo');
  });

  it('acorde sem gesto é pulado, com aviso; sem nenhum gesto, a guia diz', () => {
    open('?tom=do&modo=maior&p=bVII-I');
    activate();
    expect(guide()).toContain('Próximo: C');
    expect(panel().getByText(/B♭ não tem gesto/)).toBeTruthy();
    cleanup();
    open('?tom=do&modo=maior&p=I7-IV7');
    activate();
    expect(guide()).toContain('Nenhum acorde');
  });

  it('mudar o tom com a mão parada cala o acorde antigo e toca o do tom novo', () => {
    open();
    activate();
    show([left(['indicador'])]);
    fireEvent.click(screen.getByRole('button', { name: '+½ tom' }));
    expect(maestroSilence).toHaveBeenCalled();
    show([left(['indicador'])]);
    expect(chord()).toBe('D♭');
  });

  it('canhoto: a mão direita escolhe o acorde', () => {
    $settings.set({ ...DEFAULT_SETTINGS, leftHanded: true });
    open();
    expect(panel().getByRole('list', { name: /Mão direita: escolhe o acorde/ })).toBeTruthy();
    activate();
    show(DUAS); // direita aberta = grau 5; esquerda com 2 dedos = tríade
    expect(chord()).toBe('G');
  });

  it('parar e fechar a seção desligam a câmera e calam o som', () => {
    open();
    activate();
    show(DUAS);
    fireEvent.click(panel().getByRole('button', { name: 'Parar câmera' }));
    expect(cam.stop).toHaveBeenCalledTimes(1);
    expect(maestroSilence).toHaveBeenCalled();
    activate();
    const details = screen.getByTestId('maestro') as HTMLDetailsElement;
    details.open = false;
    fireEvent(details, new Event('toggle'));
    expect(cam.stop).toHaveBeenCalledTimes(2);
  });

  it('desmontar cala o som', () => {
    const { unmount } = open();
    activate();
    show(DUAS);
    unmount();
    expect(maestroSilence).toHaveBeenCalled();
  });

  it('áudio que falha mostra o aviso, e some quando um acorde volta a soar', async () => {
    vi.mocked(maestroStrum).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    open();
    activate();
    await act(async () => show(DUAS));
    expect(panel().getByRole('alert').textContent).toContain('Não foi possível carregar o áudio');
    await act(async () => show([left(['indicador'])], 400));
    expect(panel().queryByRole('alert')).toBeNull();
  });
});

describe('MaestroPanel: estados da câmera', () => {
  it.each<[Partial<Cam>, RegExp, string]>([
    [{ state: 'negado' }, /bloqueou a câmera/, 'Tentar de novo'],
    [{ state: 'sem-camera' }, /Não encontramos uma câmera/, 'Tentar de novo'],
    [{ state: 'em-uso' }, /outro programa/, 'Tentar de novo'],
    [{ state: 'inseguro' }, /https/, 'Tentar de novo'],
    [{ state: 'sem-suporte' }, /navegador/, 'Tentar de novo'],
    [{ state: 'erro' }, /Não foi possível/, 'Tentar de novo'],
    [{ state: 'erro', reason: 'download' }, /download/, 'Tentar de novo'],
    [{ state: 'erro', reason: 'desconectada' }, /câmera foi desligada/, 'Tentar de novo'],
    [{ state: 'idle', reason: 'aba' }, /saiu desta aba/, 'Ativar câmera'],
    [{ state: 'pedindo' }, /Permita/, 'Cancelar'],
    [{ state: 'carregando', progress: 42 }, /Baixando/, 'Cancelar'],
  ])('%o', (state, text, button) => {
    open();
    act(() => cam.set(state));
    expect(panel().getByRole('status').textContent).toMatch(text);
    expect(panel().getByRole('button', { name: button })).toBeTruthy();
  });

  it('o download mostra a porcentagem fora do role="status" e o Cancelar chama stop', () => {
    open();
    cam.start.mockImplementation(() => cam.set({ state: 'carregando', progress: 42 }));
    activate();
    expect(panel().getByRole('progressbar').getAttribute('value')).toBe('42');
    expect(panel().getByRole('status').textContent).not.toContain('42');
    fireEvent.click(panel().getByRole('button', { name: 'Cancelar' }));
    expect(cam.stop).toHaveBeenCalled();
  });
});
