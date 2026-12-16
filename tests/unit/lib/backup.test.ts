import { describe, expect, it } from 'vitest';
import { backupFileName, backupSummary, createBackup, readBackup, type Backup } from '../../../src/lib/backup';
import { continueTarget } from '../../../src/lib/homePanel';
import type { Progress } from '../../../src/stores/progress';
import { DEFAULT_SETTINGS, type Settings, type ThemeId } from '../../../src/stores/settings';
import type { Training } from '../../../src/stores/training';

const NOW = new Date(2026, 11, 16, 21, 30);
const settings: Settings = { ...DEFAULT_SETTINGS, leftHanded: true, fontScale: 1.25, tuning: 'drop-d', a4: 442 };
const progress: Progress = {
  criteria: { 'n0-acordes-ritmo': ['2026-12-10', '2026-12-11'], 'n0-riffs-solo': ['2026-12-11'] },
  quizzes: { 'n0-teoria': [1, 0.9], 'n0-ouvido': [0.4] },
  lastVisited: { path: '/trilha/1/', title: 'Nível 1: Primeiros acordes', at: '2026-12-15T10:00:00.000Z' },
};
const training: Training = {
  session: {
    minutes: 15,
    blocks: [{ kind: 'aquecimento', seconds: 180, level: 0, drillId: 'cromatico' }],
    index: 0,
    elapsedMs: 1000,
    runningSince: null,
    trainedMs: 1000,
    playedMs: [1000],
    done: [],
    startedAt: '2026-12-16T10:00:00.000Z',
  },
  history: [
    { date: '2026-12-14', minutes: 15, blocks: ['aquecimento'] },
    { date: '2026-12-15', minutes: 30, blocks: ['aquecimento', 'ouvido'] },
  ],
  bpm: { cromatico: 72 },
};
const state = { theme: 'seafoam' as ThemeId, settings, progress, training };

/** O arquivo salvo, com partes trocadas. */
const file = (patch: Record<string, unknown> = {}) => JSON.stringify({ ...createBackup(state, NOW), ...patch });

function opened(text: string): Backup {
  const result = readBackup(text);
  if (!result.ok) throw new Error(result.reason);
  return result.backup;
}

describe('salvar', () => {
  it('leva tudo, menos a sessão em andamento', () => {
    expect(createBackup(state, NOW)).toEqual({
      app: 'shut-up-and-play',
      version: 1,
      exportedAt: NOW.toISOString(),
      theme: 'seafoam',
      settings,
      progress,
      training: { ...training, session: null },
    });
    expect(training.session).not.toBeNull();
  });

  it('o nome do arquivo usa o dia local', () => {
    expect(backupFileName(new Date(2026, 11, 16, 23, 59))).toBe('shut-up-and-play-2026-12-16.json');
    expect(backupFileName(new Date(2026, 0, 2, 0, 1))).toBe('shut-up-and-play-2026-01-02.json');
  });
});

describe('abrir', () => {
  it('ida e volta idêntica', () => {
    expect(opened(file())).toEqual(createBackup(state, NOW));
  });

  it('ida e volta de quem ainda não tem nada', () => {
    const empty = createBackup(
      {
        theme: 'sg-cherry',
        settings: DEFAULT_SETTINGS,
        progress: { criteria: {}, quizzes: {} },
        training: { session: null, history: [], bpm: {} },
      },
      NOW,
    );
    expect(opened(JSON.stringify(empty))).toEqual(empty);
  });

  it.each(['', '  ', 'oi', file().slice(0, -20), '<html></html>'])('não é JSON: %j', (text) => {
    expect(readBackup(text)).toEqual({ ok: false, reason: 'not-json' });
  });

  it.each(['null', '[]', '3', '"x"', '{}', '{"app":"outro","version":1}', JSON.stringify(progress)])(
    'JSON de outro app: %s',
    (text) => {
      expect(readBackup(text)).toEqual({ ok: false, reason: 'not-ours' });
    },
  );

  it.each([undefined, 0, -1, 1.5, '1', '2', null])('versão sem sentido (%j) não é nossa', (version) => {
    expect(readBackup(file({ version }))).toEqual({ ok: false, reason: 'not-ours' });
  });

  it('versão futura, mesmo com formato diferente', () => {
    expect(readBackup(file({ version: 2 }))).toEqual({ ok: false, reason: 'newer' });
    expect(readBackup('{"app":"shut-up-and-play","version":3}')).toEqual({ ok: false, reason: 'newer' });
  });

  it.each<[string, Record<string, unknown>]>([
    ['sem progress', { progress: undefined }],
    ['progress em lista', { progress: [] }],
    ['progress vazio', { progress: {} }],
    ['sem criteria', { progress: { quizzes: {} } }],
    ['quizzes em texto', { progress: { criteria: {}, quizzes: 'x' } }],
    ['sem settings', { settings: undefined }],
    ['sem training', { training: undefined }],
    ['training sem histórico', { training: { bpm: {} } }],
    ['bpm em lista', { training: { history: [], bpm: [] } }],
  ])('estrutura quebrada é recusada, não vira progresso vazio: %s', (_name, patch) => {
    expect(readBackup(file(patch))).toEqual({ ok: false, reason: 'not-ours' });
  });

  it('campos inválidos caem no padrão; o resto fica', () => {
    const backup = opened(
      file({
        theme: 'roxo',
        exportedAt: 7,
        settings: { ...settings, fontScale: 9, a4: 'x' },
        progress: { ...progress, quizzes: { 'n0-teoria': ['dez'] }, lastVisited: 3 },
        training: { ...training, history: [...training.history, { date: 'ontem' }], bpm: { a: 80, b: 9999 } },
      }),
    );
    expect(backup).toEqual({
      ...createBackup(state, NOW),
      theme: 'sg-cherry',
      exportedAt: '',
      settings: { ...settings, fontScale: 1, a4: 440 },
      progress: { criteria: progress.criteria, quizzes: {} },
      training: { session: null, history: training.history, bpm: { a: 80 } },
    });
  });

  it('sessão dentro do arquivo é ignorada', () => {
    expect(opened(file({ training })).training.session).toBeNull();
  });

  it.each(['https://mau.example/', '//mau.example/', 'javascript:alert(1)', '/a//mau.example/'])(
    'caminho suspeito em lastVisited não vira link: %s',
    (path) => {
      const { progress: p } = opened(file({ progress: { ...progress, lastVisited: { ...progress.lastVisited, path } } }));
      expect(continueTarget(p)).toBeNull();
    },
  );
});

describe('resumo', () => {
  it('conta critérios marcados, rodadas de quiz e dias de treino', () => {
    expect(backupSummary({ progress, training })).toEqual({ criteria: 2, quizRounds: 3, trainingDays: 2 });
  });

  it('lista vazia não conta como critério e o mesmo dia conta uma vez', () => {
    const day = training.history[0]!;
    expect(
      backupSummary({
        progress: { criteria: { a: [] }, quizzes: { b: [] } },
        training: { session: null, history: [day, day], bpm: {} },
      }),
    ).toEqual({ criteria: 0, quizRounds: 0, trainingDays: 1 });
  });
});
