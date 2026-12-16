import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  continueTarget,
  DAY_CHORDS,
  dayNumber,
  nextTrailStep,
  pickOfDay,
  songOfDay,
  type PanelLevel,
} from '../../../src/lib/homePanel';
import { PUBLISHED_LEVELS, TRACK_IDS, type Criterion } from '../../../src/lib/trailProgress';
import type { Progress } from '../../../src/stores/progress';

const empty: Progress = { criteria: {}, quizzes: {} };
const crit = (id: string): Criterion => ({ id, text: `texto ${id}`, kind: 'execucao' });
const levels: PanelLevel[] = [0, 1, 2].map((level) => ({
  level,
  name: `Nível ${level}`,
  tracks: TRACK_IDS.map((track) => ({ track, criterion: crit(`n${level}-${track}`) })),
}));
const doneIds = (ids: string[]): Progress => ({
  criteria: Object.fromEntries(ids.map((id) => [id, ['2026-01-01', '2026-01-02']])),
  quizzes: {},
});
const allOf = (lv: number) => TRACK_IDS.map((t) => `n${lv}-${t}`);

describe('dayNumber / pickOfDay', () => {
  it('vira o dia à meia-noite local', () => {
    expect(dayNumber(new Date(2026, 11, 14, 23, 59)) + 1).toBe(dayNumber(new Date(2026, 11, 15, 0, 1)));
  });
  it('mesmo dia, mesmo número', () => {
    expect(dayNumber(new Date(2026, 5, 3, 1))).toBe(dayNumber(new Date(2026, 5, 3, 22)));
  });
  it('lista vazia dá undefined', () => {
    expect(pickOfDay([], new Date())).toBeUndefined();
  });
  it('percorre os 8 acordes em 8 dias seguidos', () => {
    const syms = Array.from({ length: 8 }, (_, i) => pickOfDay(DAY_CHORDS, new Date(2026, 11, 14 + i, 12))!.symbol);
    expect(new Set(syms).size).toBe(8);
    expect([...syms].sort()).toEqual(DAY_CHORDS.map((c) => c.symbol).sort());
  });
});

describe('nextTrailStep', () => {
  it('progresso vazio: nível 0, primeira trilha', () => {
    expect(nextTrailStep(levels, empty)).toMatchObject({
      kind: 'next',
      level: 0,
      track: 'acordes-ritmo',
      done: 0,
      total: 4,
      path: '/trilha/0/',
    });
  });
  it('nível 0 inteiro: vai ao nível 1', () => {
    expect(nextTrailStep(levels, doneIds(allOf(0)))).toMatchObject({ kind: 'next', level: 1, done: 0 });
  });
  it('só acordes-ritmo do nível 0', () => {
    expect(nextTrailStep(levels, doneIds(['n0-acordes-ritmo']))).toMatchObject({
      level: 0,
      track: 'riffs-solo',
      done: 1,
    });
  });
  it('tudo cumprido', () => {
    expect(nextTrailStep(levels, doneIds([0, 1, 2].flatMap(allOf)))).toEqual({ kind: 'done' });
  });
});

describe('nextTrailStep com os níveis publicados', () => {
  const published: PanelLevel[] = PUBLISHED_LEVELS.map((level) => {
    const data = parse(readFileSync(join(process.cwd(), `src/content/levels/${level}.yaml`), 'utf8'));
    return { level, name: data.name, tracks: TRACK_IDS.map((track) => ({ track, criterion: data.tracks[track].criterion })) };
  });

  // ids escritos à mão: são os que estão salvos no navegador de quem já estudou
  const savedFor = (done: number[]): Progress => ({
    criteria: Object.fromEntries(
      done.flatMap((n) => [`n${n}-acordes-ritmo`, `n${n}-riffs-solo`]).map((id) => [id, ['2026-01-01', '2026-01-02']]),
    ),
    quizzes: Object.fromEntries(done.flatMap((n) => [`n${n}-teoria`, `n${n}-ouvido`]).map((id) => [id, [0.9, 0.9]])),
  });

  it('quem já cumpriu os 12 critérios dos níveis 0–2 segue no nível 3, em Acordes & Ritmo', () => {
    expect(nextTrailStep(published, savedFor([0, 1, 2]))).toMatchObject({
      kind: 'next',
      level: 3,
      levelName: 'Pentatônica, blues e primeiro solo',
      track: 'acordes-ritmo',
      trackLabel: 'Acordes & Ritmo',
      done: 0,
      total: 4,
      path: '/trilha/3/',
    });
  });

  it('quem já cumpriu os níveis 0–3 segue no nível 4, em Acordes & Ritmo', () => {
    expect(nextTrailStep(published, savedFor([0, 1, 2, 3]))).toMatchObject({
      kind: 'next',
      level: 4,
      levelName: 'Pestana e campo harmônico',
      track: 'acordes-ritmo',
      done: 0,
      total: 4,
      path: '/trilha/4/',
    });
  });

  it('quem tinha concluído a trilha até o 4 segue no nível 5, em Acordes & Ritmo', () => {
    expect(nextTrailStep(published, savedFor([0, 1, 2, 3, 4]))).toMatchObject({
      kind: 'next',
      level: 5,
      levelName: 'Tétrades e cor',
      track: 'acordes-ritmo',
      done: 0,
      total: 4,
      path: '/trilha/5/',
    });
  });

  it('vazio começa no 0; no meio do 3, segue no 3 com o que já está feito', () => {
    expect(nextTrailStep(published, savedFor([]))).toMatchObject({ level: 0, done: 0 });
    const half = savedFor([0, 1, 2]);
    half.criteria['n3-acordes-ritmo'] = ['2026-01-01', '2026-01-02'];
    half.quizzes['n3-teoria'] = [0.8, 0.8];
    expect(nextTrailStep(published, half)).toMatchObject({ level: 3, track: 'riffs-solo', done: 2 });
  });

  it('com os 8 níveis cumpridos, não há próximo passo', () => {
    expect(nextTrailStep(published, savedFor([0, 1, 2, 3, 4, 5, 6, 7]))).toEqual({ kind: 'done' });
  });

  describe('continuar de onde parei', () => {
    const at = (p: Progress, path: string, title = 'T'): Progress => ({
      ...p,
      lastVisited: { path, title, at: '2026-01-01T00:00:00Z' },
    });
    const level5 = { path: '/trilha/5/', title: 'Nível 5: Tétrades e cor' };
    const upTo4 = savedFor([0, 1, 2, 3, 4]);

    it('a última página é um nível já cumprido: leva ao próximo', () => {
      expect(continueTarget(at(upTo4, '/trilha/4/'), published)).toEqual(level5);
      expect(continueTarget(at(savedFor([0]), '/trilha/0/'), published)).toMatchObject({ path: '/trilha/1/' });
    });
    it('nível em aberto ou outra página: fica onde parou', () => {
      for (const path of ['/trilha/5/', '/trilha/6/', '/musicas/lisa--gurenge/', '/conceitos/power-chord/']) {
        expect(continueTarget(at(upTo4, path), published)).toEqual({ path, title: 'T' });
      }
    });
    it('sem página salva: o próximo nível, se algum já foi cumprido', () => {
      expect(continueTarget(upTo4, published)).toEqual(level5);
      expect(continueTarget(savedFor([]), published)).toBeNull();
    });
    it('quem pulou um nível segue para a frente, sem voltar a ele', () => {
      const skipped = savedFor([0, 1, 2, 3, 4, 5]);
      delete skipped.quizzes['n1-ouvido'];
      expect(continueTarget(at(skipped, '/trilha/5/'), published)).toEqual({
        path: '/trilha/6/',
        title: 'Nível 6: Peso e escalas exóticas',
      });
      // no último nível não há para onde ir: fica nele
      const end = savedFor([0, 2, 3, 4, 5, 6, 7]);
      expect(continueTarget(at(end, '/trilha/7/'), published)).toEqual({ path: '/trilha/7/', title: 'T' });
    });
    it('trilha completa: a última página continua valendo', () => {
      const all = savedFor([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(continueTarget(at(all, '/trilha/7/'), published)).toEqual({ path: '/trilha/7/', title: 'T' });
      expect(continueTarget(all, published)).toBeNull();
    });
  });
});

describe('continueTarget', () => {
  const at = (path: string): Progress => ({ ...empty, lastVisited: { path, title: 'T', at: '2026-01-01T00:00:00Z' } });
  it('null sem lastVisited', () => expect(continueTarget(empty)).toBeNull());
  it.each(['/trilha/1/', '/musicas/lisa--gurenge/', '/conceitos/power-chord/'])('aceita %s', (path) => {
    expect(continueTarget(at(path))).toEqual({ path, title: 'T' });
  });
  it.each(['https://x.com/', '//x.com/', 'trilha/1/', '/trilha/1', '/trilha/1/?a=1', '/a//b/'])('rejeita %s', (path) => {
    expect(continueTarget(at(path))).toBeNull();
  });
});

describe('songOfDay', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }));
  const day = new Date(2026, 11, 14, 12);
  it('undefined sem músicas', () => expect(songOfDay([], day)).toBeUndefined());
  it('mesmo dia, mesma música, em qualquer ordem', () => {
    expect(songOfDay(ids, day)).toBe(songOfDay([...ids].reverse(), day));
    expect(songOfDay(ids, new Date(2026, 11, 14, 23))).toBe(songOfDay(ids, day));
  });
  it('incluir outra música só muda a escolha se ela vencer', () => {
    for (let i = 0; i < 40; i++) {
      const d = new Date(2026, 0, 1 + i, 12);
      const before = songOfDay(ids, d)!;
      const after = songOfDay([...ids, { id: 'novo' }], d)!;
      expect(after.id === before.id || after.id === 'novo').toBe(true);
    }
  });
  it('espalha bem ao longo de 60 dias', () => {
    const picks = Array.from({ length: 60 }, (_, i) => songOfDay(ids, new Date(2026, 0, 1 + i, 12))!.id);
    const repeats = picks.filter((id, i) => i > 0 && id === picks[i - 1]).length;
    expect(repeats).toBeLessThan(20);
    expect(new Set(picks).size).toBe(ids.length);
  });
});
