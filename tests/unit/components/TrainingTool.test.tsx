import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes, preloadAudio } from '../../../src/audio/engine';
import { TrainingTool } from '../../../src/components/training/TrainingTool';
import { keepScreenOn } from '../../../src/lib/wakeLock';
import { $progress, type Progress } from '../../../src/stores/progress';
import { $diary } from '../../../src/stores/diary';
import { $training, DEFAULT_TRAINING } from '../../../src/stores/training';
import { watchStorage } from '../fixtures/storage';
import { progressUpTo, trainingLevels } from '../fixtures/trainingLevels';

const engine = vi.hoisted(() => ({
  start: vi.fn(async (_p: unknown) => ({ ok: true })),
  update: vi.fn(),
  stop: vi.fn(),
  onBeat: vi.fn(() => () => {}),
}));
/** Tone.js carregado ou não, e quantas vezes o áudio foi liberado. */
const tone = vi.hoisted(() => ({ loaded: true, start: vi.fn(async () => {}) }));
vi.mock('../../../src/audio/metronome/engine', () => ({ createMetronomeEngine: () => engine }));
vi.mock('../../../src/audio/useIdleAudioPreload', () => ({ useIdleAudioPreload: vi.fn() }));
vi.mock('../../../src/audio/engine', () => ({
  getLoadedTone: () => (tone.loaded ? tone : null),
  playNotes: vi.fn(async () => ({ ok: true })),
  playChords: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));
vi.mock('../../../src/lib/wakeLock', () => ({ keepScreenOn: vi.fn() }));

const KEY = 'sup:training:v1';
const EMPTY: Progress = { criteria: {}, quizzes: {} };
const release = vi.fn();
const MIN = 60;

beforeEach(() => {
  // nível 0: aquecimento 3 min, acordes 5, técnica 5 e ouvido 2
  vi.useFakeTimers({ now: new Date(2026, 11, 16, 12) });
  $progress.set(EMPTY);
  $training.set(DEFAULT_TRAINING);
  $diary.set({ bpm: [], notes: {} });
  localStorage.clear();
  engine.start.mockReset().mockResolvedValue({ ok: true });
  engine.update.mockClear();
  tone.loaded = true;
  tone.start.mockClear();
  vi.mocked(preloadAudio).mockReset().mockResolvedValue();
  engine.stop.mockClear();
  release.mockClear();
  vi.mocked(playNotes).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(keepScreenOn).mockReset().mockReturnValue({ release });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = () => render(<TrainingTool levels={trainingLevels} />);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => act(async () => void fireEvent.click(button(name)));
const wait = (seconds: number) => act(async () => void (await vi.advanceTimersByTimeAsync(seconds * 1000)));
const start = async (minutes = '15 min') => {
  await click(minutes);
  await click('Começar o treino');
};
const time = () => screen.getByRole('timer').textContent;
const bpm = () => screen.getByTestId('bpm').textContent;
const status = () => screen.getByTestId('anuncio').textContent;
const overNotice = () => screen.getByTestId('fim-do-tempo').textContent;
const saved = () => JSON.parse(localStorage.getItem(KEY)!);
/** Relê o armazenamento, como outra aba gravando ou a página abrindo de novo. */
const reread = () => act(async () => void window.dispatchEvent(new StorageEvent('storage', { key: KEY })));
const fromOtherTab = (training: unknown) => {
  localStorage.setItem(KEY, JSON.stringify(training));
  return reread();
};

describe('escolha', () => {
  it('nível 0 ou 1: 15 min marcado, com os blocos, o tempo e o objetivo de cada um', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeTruthy();
    expect(button('15 min').getAttribute('aria-pressed')).toBe('true');
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toHaveLength(4);
    expect(items[0]).toContain('3 min');
    expect(items[0]).toContain('Cromático 1-2-3-4, só para baixo');
    expect(items[3]).toContain('Ouvido');
  });

  it('nível 2 em diante: 30 min marcado; trocar o tempo refaz a lista', async () => {
    $progress.set(progressUpTo({ 'acordes-ritmo': 1 }));
    mount();
    expect(button('30 min').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    await click('60 min');
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
  });

  it('o timer só anda depois de começar, e a tela só fica acesa com ele', async () => {
    mount();
    await wait(30);
    expect($training.get().session).toBeNull();
    expect(keepScreenOn).not.toHaveBeenCalled();
    await start();
    expect(time()).toBe('3:00');
    await wait(10);
    expect(time()).toBe('2:50');
    expect(keepScreenOn).toHaveBeenCalledTimes(1);
  });
});

describe('treino', () => {
  it('no fim do bloco passa sozinho: desliga o metrônomo, toca o aviso e anuncia uma vez', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    engine.stop.mockClear();
    await wait(3 * MIN);
    expect(screen.getByText('Bloco 2 de 4: Acordes & Ritmo')).toBeTruthy();
    expect(button('Ligar metrônomo')).toBeTruthy();
    expect(playNotes).toHaveBeenCalledTimes(1);
    expect(vi.mocked(playNotes).mock.calls[0]![0]).toHaveLength(2);
    expect(engine.stop.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(playNotes).mock.invocationCallOrder[0]!);
    const said = status();
    expect(said).toContain('Bloco 2 de 4: Acordes & Ritmo');
    await wait(5);
    expect(status()).toBe(said);
    expect(time()).toBe('4:55');
  });

  it('ouvido é o último: no fim do tempo espera e avisa sem som por cima do quiz; encerra sem perguntar', async () => {
    mount();
    await start();
    for (let i = 0; i < 3; i++) await click('Próximo bloco');
    expect(screen.getByText('Bloco 4 de 4: Ouvido')).toBeTruthy();
    expect(screen.queryByTestId('bpm')).toBeNull();
    expect(button('Começar rodada')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Próximo bloco' })).toBeNull();
    vi.mocked(playNotes).mockClear();
    await wait(2 * MIN + 30);
    expect(time()).toBe('0:00');
    expect(overNotice()).toContain('O tempo do treino acabou');
    expect(playNotes).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
    expect(button('Começar rodada')).toBeTruthy();
    await click('Encerrar treino');
    expect(screen.getByRole('heading', { name: 'Treino feito' })).toBeTruthy();
  });

  it('bloco com quiz de teoria espera; "Próximo bloco" segue com o tempo andando', async () => {
    mount();
    await start('30 min');
    await click('Próximo bloco');
    expect(button('Começar rodada')).toBeTruthy();
    await wait(9 * MIN);
    expect(screen.getByText('Bloco 2 de 5: Acordes & Ritmo')).toBeTruthy();
    expect(overNotice()).toContain('O tempo deste bloco acabou');
    expect(playNotes).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    await click('Próximo bloco');
    expect(screen.getByText('Bloco 3 de 5: Técnica')).toBeTruthy();
    await wait(10);
    expect(time()).toBe('6:50');
  });

  it('pausar para o relógio e o metrônomo; continuar religa o que estava ligado', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(10);
    await click('Pausar');
    expect(release).toHaveBeenCalledTimes(1);
    expect(button('Ligar metrônomo')).toBeTruthy();
    await wait(60);
    expect(time()).toBe('2:50');
    engine.start.mockClear();
    await click('Continuar');
    expect(engine.start).toHaveBeenCalledTimes(1);
    expect(button('Desligar metrônomo')).toBeTruthy();
    await click('Desligar metrônomo');
    await click('Pausar');
    await click('Continuar');
    expect(engine.start).toHaveBeenCalledTimes(1);
  });

  it('mexer no metrônomo durante a pausa vale mais que o "estava ligado"', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await click('Pausar');
    await click('Ligar metrônomo');
    await click('Desligar metrônomo');
    engine.start.mockClear();
    await click('Continuar');
    expect(engine.start).not.toHaveBeenCalled();
  });

  it('o foco não se perde no fim do tempo: fica no botão principal, que muda de texto', async () => {
    mount();
    await start('30 min');
    await click('Próximo bloco');
    const main = button('Pausar');
    main.focus();
    await wait(8 * MIN);
    expect(document.activeElement).toBe(main);
    expect(main.textContent).toBe('Próximo bloco');
    // o mesmo para quem estava num botão que some
    await click('Próximo bloco');
    await wait(7 * MIN);
    button('Próximo bloco').focus();
    for (let i = 0; i < 6; i++) await wait(MIN);
    button('Próximo bloco').focus();
    await wait(MIN);
    expect(screen.getByText('Bloco 5 de 5: Ouvido')).toBeTruthy();
    expect(document.activeElement).toBe(button('Pausar'));
  });

  it('troca manual: o foco no objetivo já o lê, então o status fica calado', async () => {
    mount();
    await start();
    await wait(3 * MIN);
    expect(status()).not.toBe('');
    await click('Próximo bloco');
    expect(status()).toBe('');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3 }));
  });

  it('anuncia o BPM novo', async () => {
    mount();
    await start();
    await click('3 limpas: +4');
    expect(status()).toBe('58 BPM');
    await click('Errei 2 seguidas: −10%');
    expect(status()).toBe('52 BPM');
  });

  it('BPM: 3 limpas sobem 4, 2 erros descem 10%, e fica salvo por exercício', async () => {
    mount();
    await start();
    expect(bpm()).toBe('54'); // 60 do conteúdo, −10% no aquecimento
    await click('Ligar metrônomo');
    await click('3 limpas: +4');
    expect(bpm()).toBe('58');
    expect(engine.update).toHaveBeenLastCalledWith(expect.objectContaining({ bpm: 58 }));
    await click('Próximo bloco');
    expect(bpm()).toBe('60');
    await click('Errei 2 seguidas: −10%');
    expect(bpm()).toBe('54');
    await click('Bloco anterior');
    expect(bpm()).toBe('58');
    expect($training.get().bpm['n0-aquecimento-cromatico']).toBe(58);
  });

  it('mudar o BPM andando grava também o tempo até ali', async () => {
    mount();
    await start();
    await wait(4);
    await click('3 limpas: +4');
    expect(saved().session.elapsedMs).toBe(4000);
  });

  it('o metrônomo usa a subdivisão do exercício e não mexe na URL', async () => {
    const before = location.href;
    mount();
    await start();
    await click('Próximo bloco');
    const drill = trainingLevels[0]!.chords.find((d) => d.id === $training.get().session!.blocks[1]!.drillId)!;
    await click('Ligar metrônomo');
    expect(engine.start).toHaveBeenLastCalledWith(
      expect.objectContaining({ bpm: 60, subdivision: drill.metronome!.includes('sub=2') ? 2 : 1 }),
    );
    expect(location.href).toBe(before);
  });

  it('60 min: só os 2 últimos minutos do aquecimento pedem para não olhar a mão', async () => {
    mount();
    await start('60 min');
    await wait(7 * MIN + 55);
    expect(screen.queryByText('Agora sem olhar para a mão')).toBeNull();
    await wait(6);
    expect(screen.getAllByText('Agora sem olhar para a mão')).toHaveLength(2); // na tela e no status
    expect(status()).toBe('Agora sem olhar para a mão');
    await click('Próximo bloco');
    expect(screen.queryByText('Agora sem olhar para a mão')).toBeNull();
  });

  it('música: título, artista, trecho e link em outra aba', async () => {
    $progress.set(progressUpTo({ 'acordes-ritmo': 0 }));
    mount();
    await start('30 min');
    for (let i = 0; i < 3; i++) await click('Próximo bloco');
    const block = $training.get().session!.blocks[3]!;
    const song = trainingLevels[1]!.songs.find((s) => s.id === block.songId)!;
    expect(screen.getByRole('heading', { name: song.title })).toBeTruthy();
    expect(screen.getByText(song.artist)).toBeTruthy();
    expect(screen.getByText(song.section)).toBeTruthy();
    expect(screen.getByText('Trabalhe o trecho que ainda não sai, não a música inteira.')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Abrir a página da música.*abre em outra aba/ });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('href')).toBe(`/shut-up-and-play${song.path}`);
  });
});

describe('música que pede outra afinação', () => {
  /** Abre um treino salvo só com o bloco da música. */
  const openSong = async (level: number, songId: string) => {
    const at = new Date().toISOString();
    const blocks = [{ kind: 'musica', seconds: 300, level, songId }, { kind: 'ouvido', seconds: 120, level, quizId: `n${level}-ouvido` }];
    await fromOtherTab({ session: { minutes: 15, blocks, index: 0, elapsedMs: 0, trainedMs: 0, done: [], startedAt: at } });
    mount();
    await click('Continuar o treino');
  };

  it('diz qual é, com link para a página dela em outra aba, e mostra só o trecho a tocar', async () => {
    await openSong(1, 'nirvana--come-as-you-are');
    expect(screen.getByText('riff da intro')).toBeTruthy();
    expect(screen.getByText('Afinação: Um tom abaixo (D padrão)')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Ver como é a afinação (abre em outra aba)' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('href')).toBe('/shut-up-and-play/afinacoes/d-padrao/');
  });

  it('na padrão, não fala de afinação', async () => {
    await openSong(2, 'ac-dc--back-in-black');
    expect(screen.getByText('riff principal (E5–D5–A5)')).toBeTruthy();
    expect(screen.queryByText(/afinação/i)).toBeNull();
  });
});

describe('links que abrem outra aba', () => {
  it('desligam o metrônomo do treino, e o timer segue', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    engine.stop.mockClear();
    // o happy-dom abriria a página de verdade
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    await act(async () => void fireEvent.click(screen.getByRole('link', { name: /Entender o exercício/ })));
    expect(engine.stop).toHaveBeenCalled();
    expect(button('Ligar metrônomo')).toBeTruthy();
    expect(button('Pausar')).toBeTruthy();
    await wait(10);
    expect(time()).toBe('2:50');
  });
});

describe('treino pausado de um dia para o outro', () => {
  const NOTICE = /era de outro dia e foi encerrado/;
  const hour = (day: number, h: number) => new Date(2026, 11, day, h);
  const yesterday = [{ date: '2026-12-16', minutes: 3, blocks: ['aquecimento'] }];
  const isClosed = () => {
    expect(screen.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3 }));
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect($training.get()).toMatchObject({ session: null, history: yesterday });
    expect(saved().history).toEqual(yesterday);
  };

  it('"Continuar" no treino fecha no dia dele e volta à escolha, com o recado até começar outro', async () => {
    vi.setSystemTime(hour(16, 22));
    mount();
    await start();
    await wait(3 * MIN);
    await click('Ligar metrônomo');
    await click('Pausar');
    vi.setSystemTime(hour(17, 8));
    engine.start.mockClear();
    await click('Continuar');
    isClosed();
    expect(screen.getByText(NOTICE).textContent).toContain('O que você fez conta naquele dia.');
    expect(engine.start).not.toHaveBeenCalled();
    await start();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(time()).toBe('3:00');
  });

  it('"Próximo bloco" com o tempo esgotado também confere o dia', async () => {
    vi.setSystemTime(hour(16, 22));
    mount();
    await start('30 min');
    await click('Próximo bloco');
    await wait(8 * MIN);
    vi.setSystemTime(hour(17, 8));
    await click('Próximo bloco');
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect($training.get()).toMatchObject({
      session: null,
      history: [{ date: '2026-12-16', minutes: 8, blocks: ['acordes'] }],
    });
  });

  it('"Continuar o treino" na tela de escolha aberta desde ontem', async () => {
    vi.setSystemTime(hour(16, 22));
    const first = mount();
    await start();
    await wait(3 * MIN);
    await click('Pausar');
    first.unmount();
    mount();
    vi.setSystemTime(hour(17, 8));
    await click('Continuar o treino');
    isClosed();
  });

  it('o recado some ao continuar um treino começado em outra aba', async () => {
    vi.setSystemTime(hour(16, 22));
    mount();
    await start();
    const open = saved();
    await click('Pausar');
    vi.setSystemTime(hour(17, 8));
    await click('Continuar');
    await fromOtherTab({ ...open, session: { ...open.session, startedAt: new Date().toISOString() } });
    await click('Continuar o treino');
    expect(button('Pausar')).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('sem nenhum bloco feito, o recado não diz que conta', async () => {
    vi.setSystemTime(hour(16, 22));
    mount();
    await start();
    await click('Pausar');
    vi.setSystemTime(hour(17, 8));
    await click('Continuar');
    expect(screen.getByText(NOTICE).textContent).not.toContain('conta');
    expect($training.get().history).toEqual([]);
  });

  it('andando, passa da meia-noite como está, até trocando de bloco', async () => {
    vi.setSystemTime(new Date(2026, 11, 16, 23, 59));
    mount();
    await start();
    await wait(3 * MIN + 10);
    expect(screen.getByText('Bloco 2 de 4: Acordes & Ritmo')).toBeTruthy();
    await click('Próximo bloco');
    expect(screen.getByText('Bloco 3 de 4: Técnica')).toBeTruthy();
    expect(button('Pausar')).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});

describe('som que falha', () => {
  it('aviso de fim de bloco: o treino segue e a tela diz; o próximo que toca apaga o recado', async () => {
    vi.mocked(playNotes).mockResolvedValue({ ok: false, reason: 'load-failed' });
    mount();
    await start();
    await wait(3 * MIN + 10);
    expect(screen.getByRole('alert').textContent).toContain('O treino segue');
    expect(time()).toBe('4:50');
    vi.mocked(playNotes).mockResolvedValue({ ok: true });
    await wait(5 * MIN);
    expect(playNotes).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('metrônomo: volta para "Ligar", avisa, e o tempo continua', async () => {
    engine.start.mockResolvedValue({ ok: false });
    mount();
    await start();
    await click('Ligar metrônomo');
    expect(button('Ligar metrônomo')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('metrônomo');
    await wait(10);
    expect(time()).toBe('2:50');
  });
});

describe('liberar o áudio no gesto', () => {
  it('com o Tone carregado, começa no próprio toque', async () => {
    mount();
    await start();
    expect(tone.start).toHaveBeenCalledTimes(1);
  });

  it('sem o Tone carregado: libera quando ele chega e de novo no próximo toque no treino', async () => {
    tone.loaded = false;
    let arrive = () => {};
    vi.mocked(preloadAudio).mockReturnValue(new Promise<void>((resolve) => (arrive = resolve)));
    mount();
    await start();
    expect(tone.start).not.toHaveBeenCalled();
    tone.loaded = true;
    await act(async () => arrive());
    expect(tone.start).toHaveBeenCalledTimes(1);
    await click('3 limpas: +4');
    expect(tone.start).toHaveBeenCalledTimes(2);
  });
});

describe('sair e voltar', () => {
  it('a página some: o metrônomo para, mesmo com o timer pausado', async () => {
    mount();
    await start();
    await click('Pausar');
    await click('Ligar metrônomo');
    engine.stop.mockClear();
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(engine.stop).toHaveBeenCalled();
    expect(button('Ligar metrônomo')).toBeTruthy();
  });

  it('grava a cada 5 s e quando a página some', async () => {
    mount();
    await start();
    await wait(5);
    expect(saved().session.elapsedMs).toBe(5000);
    await wait(3);
    expect(saved().session.elapsedMs).toBe(5000);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(saved().session.elapsedMs).toBe(8000);
  });

  it('recarregar: volta pausada no mesmo bloco e tempo, e "Continuar o treino" segue dali', async () => {
    const first = mount();
    await start();
    await click('Próximo bloco');
    await wait(35);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    first.unmount();
    await reread();
    await wait(600);
    mount();
    expect(screen.getByText(/bloco 2 de 4: Acordes & Ritmo/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar o treino' })).toBeNull();
    await click('Continuar o treino');
    expect(time()).toBe('4:25');
    await wait(5);
    expect(time()).toBe('4:20');
  });

  it('"Começar outro" só encerra o treino aberto quando o novo começa, e conta o que foi feito', async () => {
    const first = mount();
    await start();
    await wait(2 * MIN);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    first.unmount();
    await reread();
    mount();
    await click('Começar outro');
    expect($training.get().session).not.toBeNull();
    expect($training.get().history).toEqual([]);
    await start('30 min');
    expect($training.get().history).toEqual([{ date: '2026-12-16', minutes: 2, blocks: ['aquecimento'] }]);
    expect($training.get().session!.blocks).toHaveLength(5);
  });

  it('encerrado em outra aba: a sessão não volta e os minutos não contam duas vezes', async () => {
    mount();
    await start();
    await wait(2 * MIN);
    const history = [{ date: '2026-12-16', minutes: 2, blocks: ['aquecimento'] }];
    await fromOtherTab({ session: null, history, bpm: {} });
    expect(screen.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeTruthy();
    expect(release).toHaveBeenCalled();
    await wait(30);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(saved()).toEqual({ session: null, history, bpm: {} });
  });

  it('outra aba assume o treino no mesmo bloco: esta pausa e cala o metrônomo', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(5);
    engine.stop.mockClear();
    await fromOtherTab(saved());
    expect(button('Continuar')).toBeTruthy();
    expect(button('Ligar metrônomo')).toBeTruthy();
    expect(engine.stop).toHaveBeenCalled();
  });

  it('trocado por outra aba: mostra o de lá, pausado, para o metrônomo e não grava por cima', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(5);
    const other = { ...saved(), session: { ...saved().session, index: 2, elapsedMs: 60_000 } };
    engine.stop.mockClear();
    await fromOtherTab(other);
    expect(screen.getByText('Bloco 3 de 4: Técnica')).toBeTruthy();
    expect(button('Continuar')).toBeTruthy();
    expect(engine.stop).toHaveBeenCalled();
    await wait(30);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(saved()).toEqual(other);
  });
});

describe('encerrar', () => {
  it('antes do fim pergunta na própria tela; dá para voltar', async () => {
    mount();
    await start();
    await wait(2 * MIN);
    await click('Encerrar treino');
    const ask = screen.getByRole('group', { name: /Encerrar o treino agora\?/ });
    await act(async () => void fireEvent.click(within(ask).getByRole('button', { name: 'Voltar ao treino' })));
    expect(screen.queryByRole('group', { name: /Encerrar o treino agora\?/ })).toBeNull();
    expect($training.get().session).not.toBeNull();
    await click('Encerrar treino');
    await click('Encerrar agora');
    expect(screen.getByRole('heading', { name: 'Treino feito' })).toBeTruthy();
    expect(screen.getByText('2 minutos')).toBeTruthy();
    expect(screen.getByText('1 dia de treino')).toBeTruthy();
    expect($training.get().history).toEqual([{ date: '2026-12-16', minutes: 2, blocks: ['aquecimento'] }]);
  });

  it('bloco do meio com o tempo esgotado também pergunta', async () => {
    mount();
    await start('30 min');
    await click('Próximo bloco');
    await wait(8 * MIN);
    await click('Encerrar treino');
    expect(screen.getByRole('group', { name: /Encerrar o treino agora\?/ })).toBeTruthy();
    expect($training.get().session).not.toBeNull();
  });

  it('sem nenhum bloco na metade, avisa que não conta e volta para a escolha', async () => {
    mount();
    await start();
    await wait(20);
    await click('Encerrar treino');
    expect(screen.getByText(/este treino não vai contar/)).toBeTruthy();
    await click('Encerrar agora');
    expect(screen.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeTruthy();
    expect($training.get()).toMatchObject({ session: null, history: [] });
  });

  it('fim: dias seguidos e os dois critérios do treino, que não trocam de nível ao cumprir', async () => {
    const entry = (date: string) => ({ date, minutes: 15, blocks: ['acordes' as const] });
    $training.set({ ...DEFAULT_TRAINING, history: [entry('2026-12-14'), entry('2026-12-15')] });
    $progress.set({ criteria: { 'n0-acordes-ritmo': ['2026-12-15'] }, quizzes: {} });
    mount();
    await start();
    await wait(2 * MIN);
    await click('Encerrar treino');
    await click('Encerrar agora');
    expect(screen.getByText('3 dias seguidos')).toBeTruthy();
    const text = trainingLevels[0]!.criteria['acordes-ritmo'].text;
    expect(screen.getByText(text)).toBeTruthy();
    const checks = screen.getAllByRole('button', { name: 'Consegui hoje' });
    expect(checks).toHaveLength(2);
    await act(async () => void fireEvent.click(checks[0]!));
    expect($progress.get().criteria['n0-acordes-ritmo']).toEqual(['2026-12-15', '2026-12-16']);
    expect(screen.getByText(text)).toBeTruthy();
    await click('Montar outro treino');
    expect(screen.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeTruthy();
  });

  it('60 min: o fechamento já traz os critérios e encerra sem perguntar', async () => {
    mount();
    await start('60 min');
    for (let i = 0; i < 5; i++) await click('Próximo bloco');
    expect(screen.getByText('Bloco 6 de 6: Fechamento')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Consegui hoje' })).toHaveLength(2);
    await wait(5 * MIN);
    await click('Encerrar treino');
    expect(screen.getByRole('heading', { name: 'Treino feito' })).toBeTruthy();
    expect($training.get().history[0]).toMatchObject({ minutes: 5, blocks: ['fechamento'] });
  });
});

describe('diário: BPM tocado', () => {
  const DRILL = 'n0-aquecimento-cromatico';
  const points = () => $diary.get().bpm;
  const diaryWrites = (set: ReturnType<typeof watchStorage>) => set.mock.calls.filter(([k]) => k === 'sup:diary:v1');

  it('30 s com o metrônomo tocando registram o BPM do dia; 29 s não', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(29);
    expect(points()).toEqual([]);
    await wait(1);
    expect(points()).toEqual([{ date: '2026-12-16', drillId: DRILL, bpm: 54 }]);
    expect(JSON.parse(localStorage.getItem('sup:diary:v1')!).bpm).toEqual(points());
  });

  it('sem metrônomo, ou com ele desligado, nada é registrado', async () => {
    mount();
    await start();
    await wait(90);
    await click('Ligar metrônomo');
    await wait(20);
    await click('Desligar metrônomo');
    await wait(60);
    expect(points()).toEqual([]);
  });

  it('metrônomo que não ligou não conta', async () => {
    engine.start.mockResolvedValue({ ok: false });
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(60);
    expect(points()).toEqual([]);
  });

  it('mudar o BPM zera a conta, e o ponto é o BPM novo', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(25);
    await click('3 limpas: +4');
    await wait(25);
    expect(points()).toEqual([]);
    await wait(5);
    expect(points()).toEqual([{ date: '2026-12-16', drillId: DRILL, bpm: 58 }]);
  });

  it('pausar zera a conta; continuar religa o metrônomo e conta de novo', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(25);
    await click('Pausar');
    await wait(120);
    await click('Continuar');
    await wait(25);
    expect(points()).toEqual([]);
    await wait(5);
    expect(points()).toHaveLength(1);
  });

  it('desligar e ligar o metrônomo zera a conta', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(25);
    await click('Desligar metrônomo');
    await click('Ligar metrônomo');
    await wait(25);
    expect(points()).toEqual([]);
  });

  it('trocar de bloco zera a conta', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(25);
    await click('Próximo bloco');
    await click('Ligar metrônomo');
    await wait(25);
    expect(points()).toEqual([]);
    await wait(5);
    expect(points().map((p) => p.drillId)).not.toContain(DRILL);
    expect(points()).toHaveLength(1);
  });

  it('o relógio manda, não a contagem de ticks: aba em segundo plano atrasa o intervalo', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    // um único salto de 40 s: o setInterval "perdeu" dezenas de ticks
    await act(async () => {
      vi.setSystemTime(Date.now() + 40_000);
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(points()).toHaveLength(1);
  });

  it('depois dos 30 s não regrava a cada tick, e um BPM novo troca o ponto do dia', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(31);
    const set = watchStorage();
    await wait(60);
    expect(diaryWrites(set)).toHaveLength(0);
    expect(points()).toHaveLength(1);
    await click('3 limpas: +4');
    await wait(31);
    expect(points()).toEqual([{ date: '2026-12-16', drillId: DRILL, bpm: 58 }]);
    expect(diaryWrites(set)).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it('treino que passa da meia-noite: um ponto só, no dia em que ele começou, como os minutos e a nota', async () => {
    vi.setSystemTime(new Date(2026, 11, 16, 23, 58));
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(150);
    expect(points()).toEqual([{ date: '2026-12-16', drillId: DRILL, bpm: 54 }]);
  });

  it('BPM mudado enquanto o áudio carrega: vale o que está tocando', async () => {
    let ready!: (v: { ok: boolean }) => void;
    engine.start.mockReturnValue(new Promise((r) => (ready = r)));
    mount();
    await start();
    await click('Ligar metrônomo');
    await click('3 limpas: +4');
    await act(async () => ready({ ok: true }));
    await wait(31);
    expect(points()).toEqual([{ date: '2026-12-16', drillId: DRILL, bpm: 58 }]);
  });

  it('desligado enquanto o áudio carrega: nada conta', async () => {
    let ready!: (v: { ok: boolean }) => void;
    engine.start.mockReturnValue(new Promise((r) => (ready = r)));
    mount();
    await start();
    await click('Ligar metrônomo');
    await click('Desligar metrônomo');
    await act(async () => ready({ ok: true }));
    await wait(60);
    expect(points()).toEqual([]);
  });

  it('o relógio do aparelho volta 1 h: a conta recomeça dali', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    await wait(10);
    vi.setSystemTime(Date.now() - 3_600_000);
    await wait(29);
    expect(points()).toEqual([]);
    await wait(2);
    expect(points()).toHaveLength(1);
  });

  it('metrônomo ligado com o treino pausado: a conta só começa quando o timer anda', async () => {
    mount();
    await start();
    await click('Pausar');
    await click('Ligar metrônomo');
    await wait(60);
    await click('Continuar');
    await wait(25);
    expect(points()).toEqual([]);
    await wait(5);
    expect(points()).toHaveLength(1);
  });

  it('armazenamento cheio: o treino segue e o diário fica na memória', async () => {
    mount();
    await start();
    await click('Ligar metrônomo');
    watchStorage((n) => n > 0);
    await wait(40);
    expect(points()).toHaveLength(1);
    expect(time()).toBe('2:20');
    expect(button('Desligar metrônomo')).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe('nota do dia no fim do treino', () => {
  it('escreve no fechamento de 60 min, encerra sem salvar, e a nota está no resumo e no diário', async () => {
    mount();
    await start('60 min');
    for (let i = 0; i < 5; i++) await click('Próximo bloco');
    fireEvent.change(screen.getByRole('textbox', { name: 'O que saiu e o que travou?' }), { target: { value: 'Pestana melhor' } });
    await wait(5 * MIN + 1);
    await click('Encerrar treino');
    expect(screen.getByRole('heading', { name: 'Treino feito' })).toBeTruthy();
    expect(screen.getByText('Pestana melhor')).toBeTruthy();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'Pestana melhor' });
    expect(screen.getByRole('link', { name: 'Ver o diário de treino' }).getAttribute('href')).toBe('/shut-up-and-play/diario/');
  });

  it('encerrado depois da meia-noite: a nota é do dia em que o treino começou', async () => {
    vi.setSystemTime(new Date(2026, 11, 16, 23, 58));
    mount();
    await start();
    await wait(3 * MIN);
    await click('Encerrar treino');
    await click('Encerrar agora');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'tarde' } });
    await click('Salvar nota');
    expect($diary.get().notes).toEqual({ '2026-12-16': 'tarde' });
  });

  it('é opcional: fechar sem escrever não grava nada', async () => {
    mount();
    await start();
    await wait(2 * MIN);
    await click('Encerrar treino');
    await click('Encerrar agora');
    expect(screen.getByRole('textbox', { name: 'O que saiu e o que travou?' })).toBeTruthy();
    await click('Montar outro treino');
    expect($diary.get().notes).toEqual({});
  });
});
