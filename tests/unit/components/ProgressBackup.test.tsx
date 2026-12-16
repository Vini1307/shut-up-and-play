import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsSheet } from '../../../src/components/settings/SettingsSheet';
import { ProgressBackup } from '../../../src/components/trail/ProgressBackup';
import { backupFileName, createBackup, type Backup } from '../../../src/lib/backup';
import { newSession } from '../../../src/lib/training';
import { url } from '../../../src/lib/url';
import { currentBackup } from '../../../src/stores/backup';
import { $diary } from '../../../src/stores/diary';
import { $progress, type Progress } from '../../../src/stores/progress';
import { $settings, $theme, DEFAULT_SETTINGS } from '../../../src/stores/settings';
import { $training, type Training } from '../../../src/stores/training';
import { watchStorage } from '../fixtures/storage';

const mine: Progress = { criteria: { 'n0-riffs-solo': ['2026-12-01'] }, quizzes: { 'n0-teoria': [1] } };
const myTraining: Training = {
  session: null,
  history: [{ date: '2026-12-01', minutes: 15, blocks: ['ouvido'] }],
  bpm: {},
};
const backup: Backup = createBackup(
  {
    theme: 'seafoam',
    settings: { ...DEFAULT_SETTINGS, leftHanded: true, fontScale: 1.25 },
    progress: {
      criteria: { 'n0-acordes-ritmo': ['2026-12-02', '2026-12-03'], 'n0-riffs-solo': ['2026-12-03'] },
      quizzes: { 'n0-teoria': [1, 0.9, 1] },
    },
    training: { session: null, history: [], bpm: { cromatico: 80 } },
  },
  new Date(2026, 11, 10, 12),
);

const html = document.documentElement;
const asFile = (text: string) => new File([text], 'progresso.json', { type: 'application/json' });
const button = (name: string) => screen.getByRole('button', { name });

let before: string;
/** Tudo o que pode mudar: stores, armazenamento e os atributos da página. */
const everything = () =>
  JSON.stringify([
    currentBackup(new Date(0)),
    $training.get().session,
    Object.keys(localStorage)
      .sort()
      .map((k) => [k, localStorage.getItem(k)]),
    [...html.attributes].map((a) => [a.name, a.value]),
  ]);

function choose(file: File) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [file] } });
}

async function preview(text = JSON.stringify(backup)) {
  choose(asFile(text));
  return screen.findByRole('group', { name: 'Substituir o seu progresso?' });
}

beforeEach(() => {
  $theme.set('sunburst');
  html.setAttribute('data-theme', 'sunburst');
  html.removeAttribute('data-lefty');
  $settings.set({ ...DEFAULT_SETTINGS });
  $training.set(myTraining);
  $progress.set(mine);
  $diary.set({ bpm: [], notes: {} });
  render(<ProgressBackup />);
  before = everything();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('salvar', () => {
  it('baixa um JSON que volta igual e depois solta a URL', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 12) });
    let blob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob;
      return 'blob:teste';
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clicked: string[][] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push([this.href, this.download]);
    });

    fireEvent.click(button('Salvar num arquivo'));
    expect(clicked).toEqual([['blob:teste', 'shut-up-and-play-2026-12-16.json']]);
    expect(backupFileName(new Date())).toBe(clicked[0]![1]);
    // o Safari ainda está lendo a URL logo depois do clique
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:teste');
    vi.useRealTimers();
    expect(JSON.parse(await blob!.text())).toMatchObject({ app: 'shut-up-and-play', progress: mine, theme: 'sunburst' });
    expect(everything()).toBe(before);
  });
});

describe('restaurar', () => {
  it('a prévia compara o arquivo com o que há aqui, recebe o foco e não muda nada', async () => {
    const box = await preview();
    expect(box.textContent).toContain('10/12/2026');
    expect(within(box).getByText('O arquivo tem 2 critérios marcados, 3 rodadas de quiz e 0 dias de treino.')).toBeTruthy();
    expect(within(box).getByText('Aqui você tem 1 critério marcado, 1 rodada de quiz e 1 dia de treino.')).toBeTruthy();
    expect(within(box).queryByText(/treino em andamento/)).toBeNull();
    expect(document.activeElement).toBe(box);
    expect(everything()).toBe(before);
  });

  it('arquivo sem diário: avisa que o diário daqui fica, e a troca não o apaga', async () => {
    const mineDiary = { bpm: [{ date: '2026-12-01', drillId: 'a', bpm: 60 }], notes: { '2026-12-01': 'minha' } };
    act(() => $diary.set(mineDiary));
    const box = await preview();
    expect(within(box).getByText('Este arquivo não tem diário de treino. O daqui fica como está.')).toBeTruthy();
    expect(within(box).getByText('Aqui você tem 1 critério marcado, 1 rodada de quiz e 1 dia de treino.')).toBeTruthy();
    expect(box.textContent).toContain('No diário daqui: 1 dia com BPM e 1 nota.');
    expect(box.textContent).toContain('O resto do arquivo entra no lugar do que há aqui, junto com o tema e os ajustes.');
    fireEvent.click(button('Substituir pelo arquivo'));
    expect($diary.get()).toEqual(mineDiary);
  });

  it('arquivo com diário: o resumo cita dias com BPM e notas, e a troca leva o diário', async () => {
    const diary = {
      bpm: [
        { date: '2026-12-02', drillId: 'a', bpm: 60 },
        { date: '2026-12-02', drillId: 'b', bpm: 70 },
        { date: '2026-12-03', drillId: 'a', bpm: 64 },
      ],
      notes: { '2026-12-02': 'a', '2026-12-03': 'b' },
    };
    const box = await preview(JSON.stringify({ ...backup, diary }));
    expect(box.textContent).toContain('No diário do arquivo: 2 dias com BPM e 2 notas.');
    expect(box.textContent).not.toContain('não tem diário');
    fireEvent.click(button('Substituir pelo arquivo'));
    expect($diary.get()).toEqual(diary);
  });

  it('diário do arquivo sem BPM nem notas: diz que está vazio', async () => {
    const box = await preview(JSON.stringify({ ...backup, diary: { bpm: [], notes: {} } }));
    expect(box.textContent).toContain('No diário do arquivo: nenhum dia com BPM e nenhuma nota.');
  });

  it('"Cancelar" fecha, devolve o foco e não muda nada', async () => {
    await preview();
    fireEvent.click(button('Cancelar'));
    expect(screen.queryByRole('group')).toBeNull();
    expect(document.activeElement).toBe(button('Restaurar de um arquivo'));
    expect(everything()).toBe(before);
  });

  it('"Substituir pelo arquivo" troca tudo e aplica tema e ajustes na hora', async () => {
    await preview();
    fireEvent.click(button('Substituir pelo arquivo'));
    const done = screen.getByRole('status');
    expect(done.textContent).toContain('Progresso restaurado');
    expect(document.activeElement).toBe(done);
    expect(currentBackup(new Date(backup.exportedAt))).toEqual({ ...backup, diary: { bpm: [], notes: {} } });
    expect(JSON.parse(localStorage.getItem('sup:progress:v1')!)).toEqual(backup.progress);
    expect(html.getAttribute('data-theme')).toBe('seafoam');
    expect(html.getAttribute('data-lefty')).toBe('true');
    expect(html.style.getPropertyValue('--font-scale')).toBe('1.25');
  });

  it('com um treino em andamento, avisa, e a troca apaga o treino', async () => {
    const session = newSession(15, [{ kind: 'ouvido', seconds: 60, level: 0 }], Date.now());
    act(() => $training.set({ ...myTraining, session }));
    const box = await preview();
    expect(within(box).getByText(/treino em andamento/)).toBeTruthy();
    expect($training.get().session).toBe(session);
    fireEvent.click(button('Substituir pelo arquivo'));
    expect($training.get().session).toBeNull();
  });

  it.each<[string, File, RegExp]>([
    ['vazio', asFile(''), /vazio ou incompleto/],
    ['cortado', asFile(JSON.stringify(backup).slice(0, 80)), /vazio ou incompleto/],
    ['de outro app', asFile('{"a":1}'), /não é do Shut Up & Play/],
    ['sem progresso', asFile(JSON.stringify({ ...backup, progress: undefined })), /não é do Shut Up & Play/],
    ['de versão futura', asFile(JSON.stringify({ ...backup, version: 2 })), /versão mais nova/],
  ])('arquivo %s: diz o motivo e não muda nada', async (_name, file, message) => {
    choose(file);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(message);
    expect(alert.textContent).toContain('Nada mudou aqui.');
    expect(screen.queryByRole('button', { name: 'Substituir pelo arquivo' })).toBeNull();
    expect(everything()).toBe(before);
  });

  it('mais de 1 MB: recusado sem ler', async () => {
    const big = asFile('x'.repeat(1024 * 1024 + 1));
    const text = vi.spyOn(big, 'text');
    choose(big);
    expect((await screen.findByRole('alert')).textContent).toMatch(/mais de 1 MB/);
    expect(text).not.toHaveBeenCalled();
  });

  it('arquivo que não abre (apagado, sem permissão) tem aviso próprio', async () => {
    const gone = asFile('{}');
    vi.spyOn(gone, 'text').mockRejectedValue(new DOMException('sumiu', 'NotFoundError'));
    choose(gone);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Não deu para abrir/);
  });

  it('depois de um erro, outro arquivo abre a prévia e o aviso sai', async () => {
    choose(asFile('{'));
    await screen.findByRole('alert');
    await preview();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each<[string, () => File]>([
    ['de outro app', () => asFile('{"a":1}')],
    ['grande demais', () => asFile('x'.repeat(1024 * 1024 + 1))],
  ])('dois arquivos seguidos com o mesmo problema (%s): o aviso é novo, para ser lido outra vez', async (_name, bad) => {
    choose(bad());
    const first = await screen.findByRole('alert');
    choose(bad());
    await waitFor(() => {
      const second = screen.getByRole('alert');
      expect(second).not.toBe(first);
      expect(second.textContent).toBe(first.textContent);
    });
  });

  it('um arquivo ruim depois da prévia fecha a prévia', async () => {
    await preview();
    choose(asFile('{'));
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Substituir pelo arquivo' })).toBeNull();
  });

  it('navegador que não grava: avisa em vez de dizer que deu certo', async () => {
    await preview();
    watchStorage(() => true);
    fireEvent.click(button('Substituir pelo arquivo'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/não deixou gravar/));
    expect(screen.queryByText(/Progresso restaurado/)).toBeNull();
    vi.unstubAllGlobals();
    expect(everything()).toBe(before);
  });
});

it('Ajustes leva a /trilha/#progresso', () => {
  render(<SettingsSheet />);
  const link = document.querySelector('dialog a');
  expect(link?.getAttribute('href')).toBe(url('/trilha/#progresso'));
  expect(link?.textContent).toBe('Salvar ou restaurar o progresso');
});
