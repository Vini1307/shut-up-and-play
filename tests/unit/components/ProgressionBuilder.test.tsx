import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startLoop, stopLoop } from '../../../src/audio/engine';
import { HarmonyTool, type HarmonyPreset } from '../../../src/components/harmony/HarmonyTool';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

// O motor de áudio (que carrega o Tone) é trocado por espiões: nada toca no teste.
vi.mock('../../../src/audio/engine', () => ({
  startLoop: vi.fn(async () => ({ ok: true })),
  stopLoop: vi.fn(),
  playStrum: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const PRESETS: HarmonyPreset[] = [
  { id: 'pop-i-v-vi-iv', name: 'I – V – vi – IV (pop)', mode: 'maior', bars: ['I', 'V', 'vi', 'IV'], defaultTonic: 'do' },
  {
    id: 'blues-12',
    name: 'Blues de 12 compassos',
    mode: 'maior',
    bars: ['I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'],
    defaultTonic: 'mi',
  },
  { id: 'andaluza', name: 'Cadência andaluza', mode: 'menor', bars: ['i', 'VII', 'VI', 'V'], defaultTonic: 'la' },
];

function setUrl(search: string) {
  history.replaceState(null, '', `/shut-up-and-play/campo-harmonico/${search}`);
}

function renderTool(search = '') {
  setUrl(search);
  return render(<HarmonyTool presets={PRESETS} />);
}

function bars() {
  return within(screen.getByRole('list', { name: 'Compassos' })).getAllByRole('listitem');
}

function barLabels() {
  return bars().map((b) =>
    Array.from(b.querySelectorAll('[data-role="chord"]'))
      .map((c) => c.textContent)
      .join(' '),
  );
}

const param = (k: string) => new URLSearchParams(location.search).get(k);

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(startLoop).mockClear();
  vi.mocked(stopLoop).mockClear();
});
afterEach(cleanup);

describe('ProgressionBuilder (na HarmonyTool)', () => {
  it('lê a progressão da URL e mostra os acordes no tom', () => {
    renderTool('?tom=la&modo=menor&p=i-VI-III-VII&bpm=80');
    expect(barLabels()).toEqual(['Am', 'F', 'C', 'G']);
  });

  it('descarta graus inválidos e reescreve a URL', () => {
    renderTool('?p=I-xyz-V');
    expect(bars()).toHaveLength(2);
    expect(param('p')).toBe('I-V');
  });

  it('clicar um grau na paleta adiciona um compasso no fim', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar IV' }));
    expect(bars()).toHaveLength(5);
    expect(param('p')).toBe('I-V-vi-IV-IV');
  });

  it('com um compasso selecionado, a paleta troca o grau dele', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: /^Compasso 2:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Trocar por vi' }));
    expect(barLabels()).toEqual(['C', 'Am', 'Am', 'F']);
    expect(param('p')).toBe('I-vi-vi-IV');
  });

  it('Dividir e Juntar: o próximo clique troca a 2ª metade', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: /^Compasso 1:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Dividir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trocar por IV' }));
    expect(param('p')).toBe('I_IV-V-vi-IV');
    fireEvent.click(screen.getByRole('button', { name: 'Juntar' }));
    expect(param('p')).toBe('I-V-vi-IV');
  });

  it('o "Remover" do último compasso que sobrou fica desabilitado', () => {
    renderTool('?p=I');
    fireEvent.click(screen.getByRole('button', { name: /^Compasso 1:/ }));
    expect((screen.getByRole('button', { name: 'Remover' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('com 12 compassos, a paleta fica desabilitada', () => {
    renderTool('?p=I-I-I-I-I-I-I-I-I-I-I-I');
    const add = screen.getAllByRole('button', { name: /^Adicionar / });
    expect(add.length).toBeGreaterThan(7);
    for (const b of add) expect((b as HTMLButtonElement).disabled).toBe(true);
  });

  it('a linha "Fora do campo" muda com o modo', () => {
    renderTool();
    const outside = () => within(screen.getByRole('group', { name: 'Fora do campo' }));
    expect(outside().getByRole('button', { name: 'Adicionar ♭VII' })).toBeTruthy();
    cleanup();
    renderTool('?tom=la&modo=menor&p=i');
    expect(outside().getByRole('button', { name: 'Adicionar V7' })).toBeTruthy();
  });

  it('"+½ tom" em Dó maior vai para Ré♭ e mantém os graus', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: '+½ tom' }));
    expect(param('tom')).toBe('re-bemol');
    expect(param('p')).toBe('I-V-vi-IV');
    expect(barLabels()).toEqual(['D♭', 'A♭', 'B♭m', 'G♭']);
  });

  it('escolher o preset blues-12 carrega 12 compassos em Mi', () => {
    renderTool();
    fireEvent.change(screen.getByLabelText('Começar de uma progressão pronta'), {
      target: { value: 'blues-12' },
    });
    expect(bars()).toHaveLength(12);
    expect(param('tom')).toBe('mi');
  });

  it('mudar o BPM tocando substitui o loop; desmontar para o som', () => {
    const { unmount } = renderTool();
    const play = screen.getByRole('button', { name: 'Tocar' });
    fireEvent.click(play);
    expect(play.getAttribute('aria-pressed')).toBe('true');
    const slider = screen.getByRole('slider', { name: 'Andamento' });
    fireEvent.change(slider, { target: { value: '120' } });
    fireEvent.pointerUp(slider);
    expect(startLoop).toHaveBeenCalledTimes(2);
    expect(stopLoop).not.toHaveBeenCalled();
    expect(param('bpm')).toBe('120');
    unmount();
    expect(stopLoop).toHaveBeenCalled();
  });

  it('arrastar o andamento tocando só reinicia o loop ao soltar', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    expect(startLoop).toHaveBeenCalledTimes(1);
    const slider = screen.getByRole('slider', { name: 'Andamento' });
    for (const v of ['90', '100', '110', '120']) fireEvent.change(slider, { target: { value: v } });
    expect(startLoop).toHaveBeenCalledTimes(1);
    expect(param('bpm')).not.toBe('120');
    fireEvent.pointerUp(slider);
    expect(startLoop).toHaveBeenCalledTimes(2);
    expect(param('bpm')).toBe('120');
    expect(stopLoop).not.toHaveBeenCalled();
  });

  it('as setas do teclado no andamento confirmam ao soltar a tecla', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    const slider = screen.getByRole('slider', { name: 'Andamento' });
    fireEvent.change(slider, { target: { value: '101' } });
    fireEvent.keyUp(slider, { key: 'ArrowRight' });
    expect(startLoop).toHaveBeenCalledTimes(2);
    expect(param('bpm')).toBe('101');
  });

  it('"+½ tom" tocando troca o loop sem parar o som', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    fireEvent.click(screen.getByRole('button', { name: '+½ tom' }));
    expect(startLoop).toHaveBeenCalledTimes(2);
    expect(stopLoop).not.toHaveBeenCalled();
  });

  it('pagehide e astro:before-swap param o som', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(stopLoop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Tocar' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    act(() => {
      document.dispatchEvent(new Event('astro:before-swap'));
    });
    expect(stopLoop).toHaveBeenCalledTimes(2);
  });

  it('onBeat destaca o compasso atual', async () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    const onBeat = vi.mocked(startLoop).mock.calls[0]![2]!.onBeat!;
    act(() => onBeat({ timeSec: 0, barIndex: 2, chordIndex: 0, beat: 0, accent: true }));
    expect(bars()[2]!.getAttribute('data-current')).toBe('true');
    expect(bars()[0]!.getAttribute('data-current')).toBe('false');
  });

  it('andaluza em Lá menor mostra 4 diagramas: Am, G, F e E', () => {
    renderTool('?tom=la&modo=menor&p=i-VII-VI-V');
    const diagrams = screen.getAllByRole('img', { name: /^Diagrama de / });
    expect(diagrams.map((d) => d.getAttribute('aria-label')!.split(':')[0])).toEqual([
      'Diagrama de Am',
      'Diagrama de G',
      'Diagrama de F',
      'Diagrama de E',
    ]);
  });

  it('acordes repetidos aparecem uma vez só nos diagramas', () => {
    renderTool('?p=I-I-V-I');
    expect(screen.getAllByRole('img', { name: /^Diagrama de / })).toHaveLength(2);
  });
});
