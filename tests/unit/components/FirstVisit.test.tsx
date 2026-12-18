import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playSteps, playStrum } from '../../../src/audio/engine';
import { FirstVisit } from '../../../src/components/home/FirstVisit';
import { riffOfDay, type PanelLevel, type PanelSong } from '../../../src/lib/homePanel';
import { localDay, type Criterion } from '../../../src/lib/trailProgress';
import { riffSearch } from '../../../src/riff/params';
import { $progress, type Progress } from '../../../src/stores/progress';
import { $settings, DEFAULT_SETTINGS } from '../../../src/stores/settings';
import { $tabPlaying } from '../../../src/stores/tabPlayback';

vi.mock('../../../src/audio/engine', () => ({
  playStrum: vi.fn(async () => ({ ok: true })),
  playNotes: vi.fn(async () => ({ ok: true })),
  playSteps: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const exec = (id: string, text: string): Criterion => ({
  id,
  text,
  kind: 'execucao',
  bpm: 60,
});

function level(n: number, name: string): PanelLevel {
  return {
    level: n,
    name,
    tracks: [
      {
        track: 'acordes-ritmo',
        criterion: exec(`n${n}-acordes-ritmo`, `Batida do nível ${n}`),
      },
      {
        track: 'riffs-solo',
        criterion: exec(`n${n}-riffs-solo`, `Riff do nível ${n}`),
      },
      {
        track: 'teoria',
        criterion: exec(`n${n}-teoria`, `Teoria do nível ${n}`),
      },
      {
        track: 'ouvido',
        criterion: exec(`n${n}-ouvido`, `Ouvido do nível ${n}`),
      },
    ],
  };
}

const LEVELS = [level(0, 'Primeiros passos'), level(1, 'Primeiros acordes'), level(2, 'Trocas e riffs')];
// num tom que nenhum acorde do dia tem: a home cai na "Música do dia"
const OTHER_KEY = { key: 'F#m', tuning: 'padrao', capo: 0, fromPlaylist: true } as const;
const SONGS: PanelSong[] = [
  { id: 'a', title: 'Canção A', artist: 'Banda A', path: '/musicas/a/', ...OTHER_KEY },
  { id: 'b', title: 'Canção B', artist: 'Banda B', path: '/musicas/b/', ...OTHER_KEY },
];

/** Semeia o progresso no armazenamento e no store: a home passa a ser "visita seguinte". */
function seed(p: Progress) {
  localStorage.setItem('sup:progress:v1', JSON.stringify(p));
  $progress.set(p);
}

const panel = (name: string) => screen.getByRole('region', { name });

beforeEach(() => {
  // o store grava ao mudar: zera primeiro, limpa depois, para a home ver "primeira visita"
  $progress.set({ criteria: {}, quizzes: {} });
  $settings.set(DEFAULT_SETTINGS);
  $tabPlaying.set(null);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('FirstVisit', () => {
  it('primeira visita: apresentação e o acorde do dia, sem o painel ("Comece aqui" fica no topo da página)', () => {
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    expect(screen.getByRole('heading', { name: 'O que é o Shut Up & Play' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Comece aqui' })).toBeNull();
    expect(panel('Acorde do dia')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Continuar de onde parei' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Próximo passo da trilha' })).toBeNull();
  });

  it('visita seguinte: continuar, próximo passo, acorde e música do dia', () => {
    seed({
      criteria: {},
      quizzes: {},
      lastVisited: {
        path: '/trilha/1/',
        title: 'Nível 1',
        at: new Date().toISOString(),
      },
    });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    expect(screen.queryByRole('link', { name: 'Comece aqui' })).toBeNull();

    const cont = within(panel('Continuar de onde parei')).getByRole('link', {
      name: /Nível 1/,
    });
    expect(cont.getAttribute('href')).toMatch(/\/trilha\/1\/$/);

    const next = panel('Próximo passo da trilha');
    expect(within(next).getByText('Nível 0: Primeiros passos')).toBeTruthy();
    expect(within(next).getByText(/0 de 4/)).toBeTruthy();
    expect(within(next).getByText(/Acordes & Ritmo: Batida do nível 0/)).toBeTruthy();
    const open = within(next).getByRole('link', { name: 'Abrir o nível 0' });
    expect(open.getAttribute('href')).toMatch(/\/trilha\/0\/$/);

    const day = panel('Acorde do dia');
    expect(within(day).getByRole('img', { name: /^Diagrama de / })).toBeTruthy();
    expect(within(day).getByText('Música do dia')).toBeTruthy();
    const song = within(day).getByRole('link', { name: /Canção [AB]/ });
    expect(song.getAttribute('href')).toMatch(/\/musicas\/[ab]\/$/);

    expect(panel('Ferramentas')).toBeTruthy();
    expect(panel('Do seu jeito')).toBeTruthy();
  });

  it('visita seguinte: o atalho do ciclo das quintas, com a nota', () => {
    seed({ criteria: {}, quizzes: {} });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const link = within(panel('Ferramentas')).getByRole('link', { name: /^Ciclo das quintas/ });
    expect(link.getAttribute('href')).toMatch(/\/ciclo-das-quintas\/$/);
    expect(within(link).getByText('Armaduras, relativas e acordes vizinhos de cada tom.')).toBeTruthy();
  });

  it('visita seguinte: "Treino de hoje" no cartão da trilha e em primeiro nas ferramentas', () => {
    seed({ criteria: {}, quizzes: {} });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const button = within(panel('Próximo passo da trilha')).getByRole('link', { name: 'Treino de hoje' });
    expect(button.getAttribute('href')).toMatch(/\/treino\/$/);
    const [first] = within(panel('Ferramentas')).getAllByRole('link');
    expect(first!.textContent).toContain('Treino de hoje');
    expect(first!.getAttribute('href')).toMatch(/\/treino\/$/);
  });

  it('visita seguinte: link para o diário ao lado do treino', () => {
    seed({ criteria: {}, quizzes: {} });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const link = within(panel('Próximo passo da trilha')).getByRole('link', { name: 'Diário de treino' });
    expect(link.getAttribute('href')).toMatch(/\/diario\/$/);
  });

  it('sem músicas, a linha da música do dia some', () => {
    seed({ criteria: {}, quizzes: {} });
    render(<FirstVisit levels={LEVELS} songs={[]} />);
    expect(within(panel('Acorde do dia')).queryByText('Música do dia')).toBeNull();
  });

  it('lastVisited externo: fallback "Comece pela trilha"', () => {
    seed({
      criteria: {},
      quizzes: {},
      lastVisited: {
        path: 'https://x.com/',
        title: 'Fora',
        at: new Date().toISOString(),
      },
    });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const cont = panel('Continuar de onde parei');
    const link = within(cont).getByRole('link', { name: /Comece pela trilha/ });
    expect(link.getAttribute('href')).toMatch(/\/trilha\/0\/$/);
    expect(within(cont).queryByText('Fora')).toBeNull();
  });

  it('todos os critérios cumpridos: parabéns, com o treino e as músicas, sem "em breve"', () => {
    const days = ['2026-01-01', '2026-01-02'];
    const criteria: Record<string, string[]> = {};
    for (const lv of LEVELS) for (const t of lv.tracks) criteria[t.criterion.id] = days;
    seed({ criteria, quizzes: {} });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const done = panel('Trilha completa');
    expect(done.textContent).toContain('Parabéns! Você concluiu os 3 níveis da trilha.');
    expect(within(done).getByRole('link', { name: 'Músicas' }).getAttribute('href')).toMatch(/\/musicas\/$/);
    expect(within(done).getByRole('link', { name: 'Treino de hoje' }).getAttribute('href')).toMatch(/\/treino\/$/);
    expect(document.body.textContent).not.toMatch(/em breve/i);
  });

  it('tudo cumprido e sem página salva: "Rever a trilha", e não "Comece pela trilha"', () => {
    const days = ['2026-01-01', '2026-01-02'];
    seed({
      criteria: Object.fromEntries(LEVELS.flatMap((l) => l.tracks.map((t) => [t.criterion.id, days]))),
      quizzes: {},
    });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const link = within(panel('Continuar de onde parei')).getByRole('link', { name: 'Rever a trilha' });
    expect(link.getAttribute('href')).toMatch(/\/trilha\/$/);
  });

  it('a última página era um nível já cumprido: "Continuar" leva ao próximo', () => {
    const days = ['2026-01-01', '2026-01-02'];
    seed({
      criteria: Object.fromEntries(LEVELS[0]!.tracks.map((t) => [t.criterion.id, days])),
      quizzes: {},
      lastVisited: { path: '/trilha/0/', title: 'Nível 0', at: '2026-01-02T10:00:00Z' },
    });
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const link = within(panel('Continuar de onde parei')).getByRole('link', { name: 'Nível 1: Primeiros acordes' });
    expect(link.getAttribute('href')).toMatch(/\/trilha\/1\/$/);
  });

  it('o acorde do dia muda de um dia para o outro', () => {
    seed({ criteria: {}, quizzes: {} });
    const chordName = () =>
      within(panel('Acorde do dia'))
        .getByRole('img', { name: /^Diagrama de / })
        .getAttribute('aria-label');

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13, 12));
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    const first = chordName();
    cleanup();

    vi.setSystemTime(new Date(2026, 11, 14, 12));
    expect(localDay(new Date())).toBe('2026-12-14');
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    expect(chordName()).not.toBe(first);
  });

  it('primeira visita: sem riff do dia e sem música', () => {
    render(<FirstVisit levels={LEVELS} songs={SONGS} />);
    expect(screen.queryByText('Riff do dia')).toBeNull();
    expect(screen.queryByText('Música do dia')).toBeNull();
    expect(screen.queryByText('Para tocar depois')).toBeNull();
  });

  describe('num dia de Em (13/12/2026)', () => {
    const EM_DAY = new Date(2026, 11, 13, 12);
    beforeEach(() => {
      seed({ criteria: {}, quizzes: {} });
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(EM_DAY);
    });
    const riff = () => panel('Riff do dia');
    const play = () => within(riff()).getByRole('button', { name: /^(Repetir|Parar): Riff em/ });

    it('música no tom do acorde: "Para tocar depois", e diz o tom', () => {
      const inKey: PanelSong = { ...SONGS[0]!, id: 'c', title: 'Canção C', path: '/musicas/c/', key: 'Em' };
      render(<FirstVisit levels={LEVELS} songs={[...SONGS, inKey]} />);
      const day = panel('Acorde do dia');
      expect(within(day).getByRole('heading', { name: 'Para tocar depois' })).toBeTruthy();
      expect(within(day).getByText('No tom de Mi menor, o acorde de hoje.')).toBeTruthy();
      expect(within(day).getByRole('link', { name: /Canção C/ }).getAttribute('href')).toMatch(/\/musicas\/c\/$/);
      expect(within(day).queryByText('Música do dia')).toBeNull();
    });

    it('acorde maior: diz a tônica, sem dizer que a música é no tom maior', () => {
      vi.setSystemTime(new Date(2026, 11, 15, 12)); // Mi maior
      const inKey: PanelSong = { ...SONGS[0]!, id: 'm', title: 'Misirlou', path: '/musicas/m/', key: 'E' };
      render(<FirstVisit levels={LEVELS} songs={[inKey]} />);
      const song = within(panel('Acorde do dia')).getByRole('heading', { name: 'Para tocar depois' }).parentElement!;
      expect(within(song).getByText('No tom de Mi, a nota principal do acorde de hoje.')).toBeTruthy();
      expect(song.textContent).not.toContain('maior');
    });

    it('o riff toca no andamento e com as pausas do gerador', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      fireEvent.click(play());
      const { stepMs, loop, muteRests } = vi.mocked(playSteps).mock.lastCall![1];
      // colcheias a 90 BPM
      expect({ stepMs: Math.round(stepMs), loop, muteRests }).toEqual({ stepMs: 333, loop: true, muteRests: true });
      expect(riff().textContent).toContain('90 BPM');
    });

    it('a tab em texto usa outra grafia: avisa; se não usa, não fala disso', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      expect(riff().textContent).not.toContain('A tab em texto escreve');
      cleanup();
      vi.setSystemTime(new Date(2026, 11, 18, 12)); // Ré blues
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      expect(riff().textContent).toContain('A tab em texto escreve Lá♭ como Sol♯: é o mesmo som.');
    });

    it('passou da meia-noite com a página aberta: acorde, música e riff ficam', () => {
      const inKey: PanelSong = { ...SONGS[0]!, id: 'c', title: 'Canção C', path: '/musicas/c/', key: 'Em' };
      render(<FirstVisit levels={LEVELS} songs={[...SONGS, inKey]} />);
      const shown = () => [panel('Acorde do dia').textContent, riff().textContent];
      const before = shown();
      vi.setSystemTime(new Date(2026, 11, 14, 0, 1));
      act(() => $progress.set({ criteria: {}, quizzes: {}, lastVisited: { path: '/trilha/1/', title: 'Nível 1', at: '' } }));
      expect(within(panel('Continuar de onde parei')).getByText('Nível 1')).toBeTruthy(); // renderizou de novo
      expect(shown()).toEqual(before);
    });

    it('sem música no tom: "Música do dia", sem falar do acorde', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      const day = panel('Acorde do dia');
      expect(within(day).getByRole('heading', { name: 'Música do dia' })).toBeTruthy();
      expect(day.textContent).not.toContain('No tom de');
    });

    it('riff do dia: título, tab e o link para o mesmo riff', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      const title = within(riff()).getByRole('heading', { level: 3 }).textContent!;
      expect(title).toMatch(/^Riff em /);
      expect(within(riff()).getByRole('region', { name: `Tab: ${title}` })).toBeTruthy();
      expect(play()).toBeTruthy();
      const link = within(riff()).getByRole('link', { name: 'Abrir no gerador' });
      expect(link.getAttribute('href')).toMatch(/\/gerador-de-riff\/\?/);
      expect(link.getAttribute('href')).toContain(riffSearch(riffOfDay(EM_DAY)));
      expect(riff().textContent).not.toContain('Ajustes');
    });

    it('outra afinação salva: o mesmo riff, com o aviso de que ele é na padrão', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      const tab = () => within(riff()).getByRole('region', { name: /^Tab:/ }).textContent;
      const before = tab();
      const href = within(riff()).getByRole('link', { name: 'Abrir no gerador' }).getAttribute('href');
      cleanup();
      $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-c' });
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      expect(tab()).toBe(before);
      expect(within(riff()).getByRole('link', { name: 'Abrir no gerador' }).getAttribute('href')).toBe(href);
      expect(within(riff()).getByText('Este riff usa a afinação Padrão. A dos seus Ajustes é Drop C.')).toBeTruthy();
    });

    it('no iPhone, o aviso do modo silencioso aparece uma vez só', () => {
      const ua = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      expect(screen.getAllByText(/desligue o modo silencioso/)).toHaveLength(1);
      ua.mockRestore();
    });

    it('tocar o riff cala o acorde, e o acorde seguinte toca de novo', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      const strum = () => fireEvent.click(screen.getByRole('button', { name: '▼ Tocar para baixo' }));
      const signal = () => vi.mocked(playStrum).mock.lastCall![1]!.signal!;
      strum();
      const first = signal();
      expect(first.aborted).toBe(false);
      fireEvent.click(play());
      expect(first.aborted).toBe(true);
      const riffSignal = vi.mocked(playSteps).mock.lastCall![1].signal!;
      expect(riffSignal.aborted).toBe(false);
      strum();
      expect(riffSignal.aborted).toBe(true);
      expect(signal().aborted).toBe(false);
    });

    it('tocar o acorde para o riff; trocar a digitação, não', () => {
      render(<FirstVisit levels={LEVELS} songs={SONGS} />);
      fireEvent.click(play());
      expect(play().textContent).toBe('Parar');
      const { signal } = vi.mocked(playSteps).mock.lastCall![1];
      fireEvent.click(screen.getByRole('button', { name: 'Próxima digitação' }));
      expect(signal!.aborted).toBe(false);
      for (const name of ['▼ Tocar para baixo', '▲ Tocar para cima']) {
        if (play().textContent === 'Repetir') fireEvent.click(play());
        const strums = vi.mocked(playStrum).mock.calls.length;
        fireEvent.click(screen.getByRole('button', { name }));
        expect(vi.mocked(playSteps).mock.lastCall![1].signal!.aborted).toBe(true);
        expect(play().textContent).toBe('Repetir');
        expect(vi.mocked(playStrum).mock.calls.length).toBe(strums + 1);
      }
    });
  });
});
