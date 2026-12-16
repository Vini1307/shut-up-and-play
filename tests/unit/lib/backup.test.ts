import { describe, expect, it } from 'vitest';
import { backupFileName, backupSummary, createBackup, readBackup, type Backup } from '../../../src/lib/backup';
import type { Diary } from '../../../src/lib/diary';
import { continueTarget } from '../../../src/lib/homePanel';
import { LEVEL_NAMES } from '../../../src/lib/trail';
import { TRACK_IDS } from '../../../src/lib/trailProgress';
import { currentLevel } from '../../../src/lib/training';
import type { Progress } from '../../../src/stores/progress';
import { DEFAULT_SETTINGS, type Settings, type ThemeId } from '../../../src/stores/settings';
import type { Training } from '../../../src/stores/training';
import { trainingLevels } from '../fixtures/trainingLevels';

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

const diary: Diary = {
  bpm: [
    { date: '2026-12-14', drillId: 'cromatico', bpm: 60 },
    { date: '2026-12-15', drillId: 'cromatico', bpm: 64 },
    { date: '2026-12-15', drillId: 'outro', bpm: 80 },
  ],
  notes: { '2026-12-15': 'Pestana ainda chia' },
};

describe('diário no arquivo', () => {
  it('sem diário, o arquivo não tem a chave (versão segue 1)', () => {
    const made = createBackup(state, NOW);
    expect('diary' in made).toBe(false);
    expect(made.version).toBe(1);
    expect('diary' in opened(file())).toBe(false);
  });

  it('com diário, ida e volta idêntica', () => {
    const made = createBackup({ ...state, diary }, NOW);
    expect(made.diary).toEqual(diary);
    expect(opened(JSON.stringify(made))).toEqual(made);
  });

  it('diário vazio de verdade volta como vazio, não como ausente', () => {
    const made = createBackup({ ...state, diary: { bpm: [], notes: {} } }, NOW);
    expect(opened(JSON.stringify(made)).diary).toEqual({ bpm: [], notes: {} });
  });

  it.each([3, 'x', [], null, true])('diary de tipo errado (%j) cai fora, o resto abre', (bad) => {
    const back = opened(file({ diary: bad }));
    expect('diary' in back).toBe(false);
    expect(back.progress).toEqual(progress);
  });

  it('campo ruim dentro do diário cai fora, o resto fica; limites valem', () => {
    const back = opened(
      file({
        diary: {
          bpm: [...diary.bpm, { date: 'x', drillId: 'a', bpm: 60 }, { date: '2026-12-16', drillId: 'a', bpm: 5000 }],
          notes: { '2026-12-15': 'x'.repeat(900), ontem: 'y' },
        },
      }),
    );
    expect(back.diary!.bpm).toEqual(diary.bpm);
    expect(back.diary!.notes).toEqual({ '2026-12-15': 'x'.repeat(500) });
  });

  it('__proto__ no arquivo não faz dano', () => {
    const back = opened(
      `{"app":"shut-up-and-play","version":1,"settings":{},"progress":{"criteria":{},"quizzes":{}},"training":{"history":[],"bpm":{}},"diary":{"__proto__":{"x":1},"bpm":[],"notes":{"__proto__":"y"}}}`,
    );
    expect(back.diary).toEqual({ bpm: [], notes: {} });
    expect(({} as Record<string, unknown>)['x']).toBeUndefined();
  });

  it('arquivo mais novo continua recusado, com diário ou sem', () => {
    expect(readBackup(file({ version: 2, diary }))).toEqual({ ok: false, reason: 'newer' });
  });

  it('o resumo conta os dias com BPM e as notas, só quando há diário', () => {
    expect(backupSummary({ progress, training, diary })).toEqual({
      criteria: 2,
      quizRounds: 3,
      trainingDays: 2,
      diary: { bpmDays: 2, notes: 1 },
    });
    expect('diary' in backupSummary({ progress, training })).toBe(false);
  });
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

describe('arquivo salvo quando a trilha ia até o nível 4', () => {
  // escrito à mão, como saiu do site: ids e formato não podem mudar
  const OLD = `{
    "app": "shut-up-and-play", "version": 1, "exportedAt": "2026-12-10T12:00:00.000Z", "theme": "sunburst",
    "settings": { "leftHanded": false, "reducedMotion": "system", "fontScale": 1, "accidentals": "auto", "labelMode": "dedos", "tuning": "padrao" },
    "progress": {
      "criteria": {
        "n0-acordes-ritmo": ["2026-10-01", "2026-10-02"], "n0-riffs-solo": ["2026-10-01", "2026-10-02"],
        "n1-acordes-ritmo": ["2026-10-11", "2026-10-12"], "n1-riffs-solo": ["2026-10-11", "2026-10-12"],
        "n2-acordes-ritmo": ["2026-10-21", "2026-10-22"], "n2-riffs-solo": ["2026-10-21", "2026-10-22"],
        "n3-acordes-ritmo": ["2026-11-01", "2026-11-02"], "n3-riffs-solo": ["2026-11-01", "2026-11-02"],
        "n4-acordes-ritmo": ["2026-12-01", "2026-12-02"], "n4-riffs-solo": ["2026-12-01", "2026-12-02"]
      },
      "quizzes": {
        "n0-teoria": [1, 0.9], "n0-ouvido": [0.9, 1], "n1-teoria": [1, 1], "n1-ouvido": [0.5, 0.9, 0.9],
        "n2-teoria": [0.8, 0.8], "n2-ouvido": [0.8, 0.8], "n3-teoria": [0.8, 0.9], "n3-ouvido": [0.8, 0.8],
        "n4-teoria": [0.8, 0.8], "n4-ouvido": [0.8, 1]
      },
      "lastVisited": { "path": "/trilha/4/", "title": "Nível 4: Pestana e campo harmônico", "at": "2026-12-02T12:00:00.000Z" }
    },
    "training": { "history": [{ "date": "2026-12-02", "minutes": 30, "blocks": ["aquecimento", "acordes"] }], "bpm": { "n4-tecnica-pentatonica-tres-tons": 84 } }
  }`;

  it('abre sem perder nada, e o treino e "Onde parei" seguem no nível 5', () => {
    const { progress: p, training: t, theme } = opened(OLD);
    const raw = JSON.parse(OLD);
    expect(p).toEqual(raw.progress);
    expect(t).toEqual({ ...raw.training, session: null });
    expect(theme).toBe('sunburst');
    for (const track of TRACK_IDS) expect(currentLevel(trainingLevels, track, p), track).toBe(5);
    const panel = trainingLevels.map((l) => ({
      level: l.level,
      name: LEVEL_NAMES[l.level]!,
      tracks: TRACK_IDS.map((track) => ({ track, criterion: l.criteria[track] })),
    }));
    expect(continueTarget(p, panel)).toEqual({ path: '/trilha/5/', title: 'Nível 5: Tétrades e cor' });
  });
});
