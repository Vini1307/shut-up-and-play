import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Diary } from '../../../src/components/diary/Diary';
import { diaryDrills } from '../../../src/lib/diaryView';
import { localDay } from '../../../src/lib/trailProgress';
import { $diary } from '../../../src/stores/diary';
import { $training, DEFAULT_TRAINING } from '../../../src/stores/training';
import { watchStorage } from '../fixtures/storage';
import { trainingLevels } from '../fixtures/trainingLevels';

const drills = diaryDrills(trainingLevels);
const SHUFFLE = 'n2-acordes-shuffle';
const LIGADOS = 'n2-tecnica-ligados';
const at = (date: string, bpm: number, drillId = SHUFFLE) => ({ date, drillId, bpm });
const mount = () => render(<Diary drills={drills} />);
const region = (name: string | RegExp) => screen.getByRole('region', { name });
const button = (name: string | RegExp, box: HTMLElement = document.body) => within(box).getByRole('button', { name });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 16, 12) });
  localStorage.clear();
  $training.set(DEFAULT_TRAINING);
  $diary.set({ bpm: [], notes: {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('vazio', () => {
  it('diz o que vai aparecer, como começar e onde os dados ficam', () => {
    mount();
    const box = region('Seu diário começa aqui');
    expect(box.textContent).toContain('30 segundos');
    expect(box.textContent).toContain('O histórico começa agora e fica só neste navegador.');
    expect(within(box).getByRole('link', { name: 'Abrir o Treino de hoje' }).getAttribute('href')).toBe('/shut-up-and-play/treino/');
    expect(within(box).getByRole('link', { name: 'Salvar o progresso num arquivo' }).getAttribute('href')).toBe(
      '/shut-up-and-play/trilha/#progresso',
    );
    expect(screen.queryByRole('slider')).toBeNull();
    expect(region(/^Nota de hoje/)).toBeTruthy();
  });

  it('quem já treinava, sem nenhum BPM: resumo, dias e como gravar o primeiro', () => {
    $training.set({ ...DEFAULT_TRAINING, history: [{ date: '2026-12-15', minutes: 15, blocks: ['ouvido'] }] });
    mount();
    expect(screen.queryByRole('region', { name: 'Seu diário começa aqui' })).toBeNull();
    const numbers = within(region('Resumo')).getAllByRole('listitem').map((li) => li.textContent);
    expect(numbers).toEqual(['1 dia de treino', '1 dia seguido', '15 minutos']);
    expect(region('BPM por exercício').textContent).toContain('O histórico de BPM começa agora');
    expect(region('Dias').textContent).toContain('15 de dez.');
    expect(region('Dias').textContent).toContain('Ouvido');
  });
});

describe('gráfico', () => {
  it('começa pelo exercício mais recente, e trocar muda resumo, tabela e meta', () => {
    $diary.set({
      bpm: [at('2026-12-01', 60), at('2026-12-02', 50, LIGADOS), at('2026-12-03', 54, LIGADOS), at('2026-12-10', 84)],
      notes: {},
    });
    mount();
    const box = region('BPM por exercício');
    const select = within(box).getByRole('combobox', { name: 'Exercício' }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Nível 2: Shuffle de 12 compassos em Lá',
      'Nível 2: Hammer-on, pull-off e slide',
    ]);
    expect(within(box).getByText('De 60 a 84 BPM em 2 dias.')).toBeTruthy();
    expect(within(box).getByText('Linha tracejada: a meta do nível 2, 80 BPM.')).toBeTruthy();
    expect(box.querySelector('[data-goal]')).toBeTruthy();
    const rows = [...box.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows).toEqual(['10 de dez.84', '1 de dez.60']);

    fireEvent.change(select, { target: { value: LIGADOS } });
    expect(within(box).getByText('De 50 a 54 BPM em 2 dias.')).toBeTruthy();
    expect(box.textContent).not.toContain('meta');
    expect(box.querySelector('[data-goal]')).toBeNull();
  });

  it('pelo teclado, anda de ponto em ponto e diz o dia e o BPM', () => {
    $diary.set({ bpm: [at('2026-12-01', 60), at('2026-12-03', 72), at('2026-12-10', 84)], notes: {} });
    mount();
    const slider = screen.getByRole('slider', { name: 'Dia no gráfico' });
    const value = () => slider.getAttribute('aria-valuetext');
    expect(value()).toBe('10 de dez.: 84 BPM');
    for (const [key, text] of [
      ['ArrowLeft', '3 de dez.: 72 BPM'],
      ['Home', '1 de dez.: 60 BPM'],
      ['ArrowLeft', '1 de dez.: 60 BPM'],
      ['ArrowRight', '3 de dez.: 72 BPM'],
      ['End', '10 de dez.: 84 BPM'],
    ] as const) {
      fireEvent.keyDown(slider, { key });
      expect(value()).toBe(text);
    }
  });

  it('a posição no eixo é proporcional ao tempo, e a linha para num buraco de semanas', () => {
    $diary.set({ bpm: [at('2026-10-01', 60), at('2026-10-02', 62), at('2026-11-30', 70), at('2026-12-01', 72)], notes: {} });
    mount();
    const xs = [...document.querySelectorAll('[data-point]')].map((c) => Number(c.getAttribute('cx')));
    expect(xs).toHaveLength(4);
    const [a, b, c, d] = xs as [number, number, number, number];
    expect(d - c).toBeCloseTo(b - a, 1);
    expect((c - b) / (b - a)).toBeCloseTo(59, 0);
    expect(document.querySelectorAll('[data-line]')).toHaveLength(2);
    expect(region('BPM por exercício').textContent).toContain('A linha para quando você passa mais de 2 semanas sem este exercício.');
  });

  it('um ponto: só o número, sem gráfico nem tendência', () => {
    $diary.set({ bpm: [at('2026-12-16', 72)], notes: {} });
    mount();
    const box = region('BPM por exercício');
    expect(box.textContent).toContain('72 BPM');
    expect(box.textContent).toContain('16 de dez.');
    expect(box.textContent).toContain('Meta do nível 2: 80 BPM.');
    expect(within(box).queryByRole('slider')).toBeNull();
    expect(box.textContent).not.toContain('De 72');
  });

  it('400 pontos: todos na tabela, sem uma bolinha por dia', () => {
    const bpm = Array.from({ length: 400 }, (_, i) => at(localDay(new Date(2025, 10, 12 + i, 12)), 60 + (i % 40)));
    $diary.set({ bpm, notes: {} });
    mount();
    expect(document.querySelectorAll('tbody tr')).toHaveLength(400);
    expect(document.querySelectorAll('[data-point]').length).toBeLessThan(5);
    expect(screen.getByRole('slider')).toBeTruthy();
  });

  it('exercício que saiu do conteúdo não quebra a página', () => {
    $diary.set({ bpm: [at('2026-12-15', 70, 'sumiu'), at('2026-12-16', 74, 'sumiu')], notes: {} });
    mount();
    expect(screen.getByRole('option', { name: 'Exercício antigo' })).toBeTruthy();
    expect(screen.getByText('De 70 a 74 BPM em 2 dias.')).toBeTruthy();
    expect(region('Dias').textContent).toContain('Exercício antigo');
  });
});

describe('dias', () => {
  it('mostra 7, do mais novo ao mais antigo, e o botão traz o resto com o foco no primeiro dia novo', () => {
    const notes = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-12-0${i + 1}`, `nota ${i + 1}`]));
    $diary.set({ bpm: [], notes });
    mount();
    const days = () => within(region('Dias')).getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    expect(days()).toHaveLength(7);
    expect(days()[0]).toBe('9 de dez.');
    fireEvent.click(button('Ver mais 2 dias'));
    expect(days()).toHaveLength(9);
    expect(document.activeElement?.textContent).toBe('2 de dez.');
    expect(screen.queryByRole('button', { name: /Ver mais/ })).toBeNull();
  });
});

describe('notas', () => {
  const today = () => region('Nota de hoje, 16 de dez.');
  const field = (box = today()) => within(box).getByRole('textbox') as HTMLTextAreaElement;
  const type = (value: string, box = today()) => fireEvent.change(field(box), { target: { value } });

  it('salva, edita e apaga a de hoje; apagar pergunta antes, na página', () => {
    mount();
    type('  <b>Fá</b> limpo 🎸  ');
    fireEvent.click(button('Salvar nota', today()));
    expect($diary.get().notes).toEqual({ '2026-12-16': '<b>Fá</b> limpo 🎸' });
    expect(today().textContent).toContain('<b>Fá</b> limpo 🎸');
    expect(today().querySelector('b')).toBeNull();
    expect(within(today()).getByRole('status').textContent).toBe('Nota salva.');
    expect(document.activeElement).toBe(button(/^Editar/, today()));

    fireEvent.click(button(/^Editar/, today()));
    expect(document.activeElement).toBe(field());
    type('outra');
    fireEvent.click(button('Cancelar', today()));
    expect($diary.get().notes['2026-12-16']).toContain('Fá');

    fireEvent.click(button(/^Apagar/, today()));
    expect($diary.get().notes['2026-12-16']).toContain('Fá');
    expect(today().textContent).toContain('Apagar esta nota?');
    fireEvent.click(button('Não apagar', today()));
    expect(document.activeElement).toBe(button(/^Apagar/, today()));
    fireEvent.click(button(/^Apagar/, today()));
    fireEvent.click(button('Sim, apagar', today()));
    expect($diary.get().notes).toEqual({});
    expect(field().value).toBe('');
  });

  it('vazia ou longa demais: não salva nem corta, e diz por quê', () => {
    mount();
    fireEvent.click(button('Salvar nota', today()));
    expect(within(today()).getByRole('alert').textContent).toBe('Escreva algo antes de salvar.');
    type('a'.repeat(512));
    expect(today().textContent).toContain('512 de 500');
    fireEvent.click(button('Salvar nota', today()));
    expect(within(today()).getByRole('alert').textContent).toBe('A nota passou do limite. Tire 12 caracteres para salvar.');
    expect(field().value).toHaveLength(512);
    expect($diary.get().notes).toEqual({});
  });

  it('o leitor de tela só ouve a conta perto do limite', () => {
    mount();
    const live = () => within(today()).getByTestId('limite').textContent;
    type('a'.repeat(400));
    expect(live()).toBe('');
    type('a'.repeat(463));
    expect(live()).toBe('Faltam menos de 40 caracteres.');
    type('a'.repeat(501));
    expect(live()).toBe('Passou do limite de 500 caracteres.');
  });

  it('nota antiga: edita e apaga na lista, e o foco não se perde quando o dia some', () => {
    $diary.set({ bpm: [], notes: { '2026-12-01': 'antiga', '2026-12-02': 'outra' } });
    mount();
    fireEvent.click(button('Editar nota de 1 de dez.'));
    const box = region('Dias');
    type('corrigida', box);
    fireEvent.click(button('Salvar nota', box));
    expect($diary.get().notes['2026-12-01']).toBe('corrigida');
    fireEvent.click(button('Apagar nota de 1 de dez.'));
    fireEvent.click(button('Sim, apagar'));
    expect($diary.get().notes).toEqual({ '2026-12-02': 'outra' });
    expect(document.activeElement?.textContent).toBe('Nota de 1 de dez. apagada.');
  });

  it('armazenamento cheio: avisa e mantém o texto no campo', () => {
    mount();
    watchStorage(() => true);
    type('não pode sumir');
    fireEvent.click(button('Salvar nota', today()));
    expect(within(today()).getByRole('alert').textContent).toContain('não deixou gravar');
    expect(field().value).toBe('não pode sumir');
    fireEvent.click(button('Cancelar', today()));
    // a nota só existe nesta tela: ela diz isso
    expect(today().textContent).toContain('não deixou gravar');
    expect(region('Dias').textContent).toContain('não pode sumir (não gravada)');
    vi.unstubAllGlobals();
    fireEvent.click(button(/^Editar/, today()));
    fireEvent.click(button('Salvar nota', today()));
    expect(today().textContent).not.toContain('não deixou gravar');
  });

  it('falha ao apagar: não diz que apagou', () => {
    $diary.set({ bpm: [], notes: { '2026-12-01': 'antiga' } });
    mount();
    watchStorage(() => true);
    fireEvent.click(button('Apagar nota de 1 de dez.'));
    fireEvent.click(button('Sim, apagar'));
    expect(document.activeElement?.textContent).toContain('não deixou apagar');
    expect(region('Dias').textContent).toContain('antiga');
    vi.unstubAllGlobals();
    // era a única nota: a lista some, e o foco não se perde
    fireEvent.click(button('Apagar nota de 1 de dez.'));
    fireEvent.click(button('Sim, apagar'));
    expect(screen.queryByRole('region', { name: 'Dias' })).toBeNull();
    expect(document.activeElement?.textContent).toBe('Nota de 1 de dez. apagada.');
  });

  it('sair da página com uma nota nova no campo: ela é guardada', () => {
    mount();
    type('esqueci de salvar');
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect($diary.get().notes).toEqual({ '2026-12-16': 'esqueci de salvar' });
  });

  it('outra aba grava a nota enquanto esta escreve: o texto daqui fica no campo', () => {
    mount();
    type('daqui');
    act(() => $diary.set({ bpm: [], notes: { '2026-12-16': 'da outra aba' } }));
    expect(field().value).toBe('daqui');
    fireEvent.click(button('Cancelar', today()));
    expect(today().textContent).toContain('da outra aba');
  });

  it('sair no meio da edição não troca a nota salva', () => {
    $diary.set({ bpm: [], notes: { '2026-12-16': 'boa' } });
    const { unmount } = mount();
    fireEvent.click(button(/^Editar/, today()));
    type('pela met');
    unmount();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'boa' });
  });
});

describe('nota guardada ao sair', () => {
  const field = () => screen.getAllByRole('textbox')[0] as HTMLTextAreaElement;
  const type = (value: string) => fireEvent.change(field(), { target: { value } });
  const hide = () => act(() => void window.dispatchEvent(new Event('pagehide')));
  const midnight = () =>
    act(() => {
      vi.setSystemTime(new Date(2026, 11, 17, 0, 5));
      document.dispatchEvent(new Event('visibilitychange'));
    });

  it('a meia-noite passou: o rascunho fica no dia em que foi escrito', () => {
    const { unmount } = mount();
    type('nota de ontem');
    midnight();
    unmount();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'nota de ontem' });
  });

  it('a meia-noite passou no meio de uma edição: a nota de ontem não vira a de hoje', () => {
    $diary.set({ bpm: [], notes: { '2026-12-16': 'original' } });
    const { unmount } = mount();
    fireEvent.click(button('Editar nota'));
    type('original mexida');
    midnight();
    unmount();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'original' });
  });

  it('outra aba apagou a nota que está em edição: sair não a traz de volta', () => {
    $diary.set({ bpm: [], notes: { '2026-12-16': 'original' } });
    const { unmount } = mount();
    fireEvent.click(button('Editar nota'));
    act(() => $diary.set({ bpm: [], notes: {} }));
    unmount();
    expect($diary.get().notes).toEqual({});
  });

  it('outra aba gravou sem o evento ter chegado: sair não troca a nota dela', () => {
    const { unmount } = mount();
    type('minha');
    const other = JSON.stringify({ bpm: [], notes: { '2026-12-16': 'da outra aba' } });
    localStorage.setItem('sup:diary:v1', other);
    unmount();
    expect(localStorage.getItem('sup:diary:v1')).toBe(other);
  });

  it('a nota guardada ao sair foi apagada em outra aba: sair de novo não a traz de volta', () => {
    mount();
    type('abc');
    hide();
    localStorage.setItem('sup:diary:v1', JSON.stringify({ bpm: [], notes: {} }));
    hide();
    expect(JSON.parse(localStorage.getItem('sup:diary:v1')!).notes).toEqual({});
  });

  it('página oculta, sem pagehide: o rascunho é guardado e continua no campo', () => {
    mount();
    type('no celular');
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    visibility.mockRestore();
    expect(JSON.parse(localStorage.getItem('sup:diary:v1')!).notes).toEqual({ '2026-12-16': 'no celular' });
    expect(field().value).toBe('no celular');
  });

  it('longa demais: avisa na tela antes de sair e corta sem partir o emoji', () => {
    mount();
    type('a'.repeat(499) + '🎸 fim');
    expect(document.body.textContent).toContain('Encurte antes de sair: só os primeiros 500 ficam.');
    hide();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'a'.repeat(499) });
  });

  it('voltou pelo botão Voltar e continuou escrevendo: o resto também fica', () => {
    mount();
    type('abc');
    hide();
    type('abc def');
    hide();
    expect($diary.get().notes).toEqual({ '2026-12-16': 'abc def' });
  });
});

describe('desenho do gráfico', () => {
  const y = (s: string, a: string) => [...document.querySelectorAll(s)].map((e) => Number(e.getAttribute(a)));

  it('mais BPM fica mais alto, na proporção, e a meta fica na altura dela', () => {
    $diary.set({ bpm: [at('2026-12-01', 60), at('2026-12-03', 80), at('2026-12-10', 90)], notes: {} });
    mount();
    const [low, mid, high] = y('[data-point]', 'cy') as [number, number, number];
    expect(low).toBeGreaterThan(mid);
    expect((low - mid) / (mid - high)).toBeCloseTo(2, 1);
    expect(y('[data-goal] line', 'y1')[0]).toBe(mid);
    const line = document.querySelector('[data-line]')!.getAttribute('points')!.split(' ').map((p) => Number(p.split(',')[1]));
    expect(line).toEqual([low, mid, high]);
  });

  it('o dia escolhido fica depois do toque e some quando o mouse sai', () => {
    $diary.set({ bpm: [at('2026-12-01', 60), at('2026-12-10', 90)], notes: {} });
    mount();
    const slider = screen.getByRole('slider');
    const value = () => slider.getAttribute('aria-valuetext');
    for (const [pointerType, after] of [
      ['touch', '1 de dez.: 60 BPM'],
      ['mouse', '10 de dez.: 90 BPM'],
    ]) {
      fireEvent.pointerDown(slider, { clientX: 0, pointerType });
      expect(value()).toBe('1 de dez.: 60 BPM');
      fireEvent.pointerLeave(slider, { pointerType });
      expect(value()).toBe(after);
    }
  });

  it('com muitos pontos, um dia sozinho entre dois buracos ainda aparece', () => {
    const run = Array.from({ length: 60 }, (_, i) => at(localDay(new Date(2026, 9, 1 + i, 12)), 60));
    $diary.set({ bpm: [at('2026-08-01', 50), ...run], notes: {} });
    mount();
    expect(document.querySelectorAll('[data-point]')).toHaveLength(1);
  });
});
