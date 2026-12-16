import { describe, expect, it } from 'vitest';
import {
  blockDrill,
  blockElapsed,
  blockSong,
  bpmDown,
  bpmUp,
  buildBlocks,
  currentLevel,
  goTo,
  newSession,
  pause,
  play,
  startBpm,
  streak,
  tick,
  type Block,
  type Drill,
  type HistoryEntry,
  type Minutes,
} from '../../../src/lib/training';
import { localDay } from '../../../src/lib/trailProgress';
import type { Progress } from '../../../src/stores/progress';
import { progressUpTo, trainingLevels as levels } from '../fixtures/trainingLevels';

const empty: Progress = { criteria: {}, quizzes: {} };
const upTo = (n: number) => progressUpTo({ 'acordes-ritmo': n, 'riffs-solo': n, teoria: n, ouvido: n });
const all = upTo(7);
const SIZES: Minutes[] = [15, 30, 60];
const odd = new Date(2026, 11, 15, 12);
const even = new Date(2026, 11, 16, 12);
const total = (blocks: Block[]) => blocks.reduce((sum, b) => sum + b.seconds, 0);
const shape = (blocks: Block[]) => blocks.map((b) => [b.kind, b.seconds / 60]);
const day = (date: string, ...blocks: HistoryEntry['blocks']): HistoryEntry => ({ date, minutes: 15, blocks });

describe('currentLevel', () => {
  it('é o primeiro nível com o critério da trilha em aberto, em qualquer ordem de lista', () => {
    expect(currentLevel(levels, 'riffs-solo', empty)).toBe(0);
    expect(currentLevel([...levels].reverse(), 'riffs-solo', progressUpTo({ 'riffs-solo': 1 }))).toBe(2);
  });
  it('tudo cumprido: o último nível', () => {
    expect(currentLevel(levels, 'ouvido', all)).toBe(7);
  });
});

describe('buildBlocks', () => {
  const at2 = progressUpTo({ 'acordes-ritmo': 1, 'riffs-solo': 1, teoria: 1, ouvido: 1 });

  it('tem os blocos e os minutos de cada tamanho', () => {
    expect(shape(buildBlocks(15, levels, at2, [], odd))).toEqual([
      ['aquecimento', 3], ['acordes', 5], ['tecnica', 5], ['ouvido', 2],
    ]);
    expect(shape(buildBlocks(30, levels, at2, [], odd))).toEqual([
      ['aquecimento', 5], ['acordes', 8], ['tecnica', 7], ['musica', 7], ['ouvido', 3],
    ]);
    expect(shape(buildBlocks(60, levels, at2, [], odd))).toEqual([
      ['aquecimento', 10], ['acordes', 10], ['tecnica', 10], ['musica', 15], ['ouvido', 10], ['fechamento', 5],
    ]);
  });

  it.each(SIZES)('%i min: progresso vazio fica todo no nível 0; tudo cumprido, no 7', (minutes) => {
    for (const now of [odd, even]) {
      const first = buildBlocks(minutes, levels, empty, [], now);
      const last = buildBlocks(minutes, levels, all, [], now);
      expect(first.map((b) => b.level)).toEqual(first.map(() => 0));
      expect(last.map((b) => b.level)).toEqual(last.map(() => 7));
      expect(total(first)).toBe(minutes * 60);
      expect(total(last)).toBe(minutes * 60);
      expect(first.at(minutes === 60 ? -2 : -1)?.quizId).toBe('n0-ouvido');
    }
  });

  it.each([5, 6, 7])('nível %i: exercício, quiz e música são do próprio nível, e os minutos são os de sempre', (level) => {
    const progress = upTo(level - 1);
    expect(shape(buildBlocks(15, levels, progress, [], odd))).toEqual([
      ['aquecimento', 3], ['acordes', 5], ['tecnica', 5], ['ouvido', 2],
    ]);
    const blocks = buildBlocks(60, levels, progress, [], odd);
    expect(shape(blocks)).toEqual([
      ['aquecimento', 10], ['acordes', 10], ['tecnica', 10], ['musica', 15], ['ouvido', 10], ['fechamento', 5],
    ]);
    expect(blocks.map((b) => b.level)).toEqual(blocks.map(() => level));
    const [warmup, chords, technique, song, ear] = blocks;
    expect(warmup!.drillId).toMatch(new RegExp(`^n${level}-aquecimento-`));
    expect(chords!.drillId).toMatch(new RegExp(`^n${level}-acordes-`));
    expect(chords!.quizId).toBe(`n${level}-teoria`);
    expect(technique!.drillId).toMatch(new RegExp(`^n${level}-tecnica-`));
    expect(blockSong(levels, song!)?.section).toBeTruthy();
    expect(ear!.quizId).toBe(`n${level}-ouvido`);
  });

  it('sem música no nível nem antes dele, o tempo dela vai para outro exercício de acordes', () => {
    expect(shape(buildBlocks(15, levels, empty, [], even))).toEqual([
      ['aquecimento', 3], ['acordes', 5], ['tecnica', 5], ['ouvido', 2],
    ]);
    const blocks = buildBlocks(30, levels, empty, [], even);
    expect(shape(blocks)).toEqual([['aquecimento', 5], ['acordes', 8], ['tecnica', 7], ['acordes', 7], ['ouvido', 3]]);
    expect(blocks[3]!.drillId).not.toBe(blocks[1]!.drillId);
    expect(blocks[3]!.quizId).toBeUndefined();
  });

  it('cada bloco sai do nível da sua trilha', () => {
    const mixed = progressUpTo({ 'acordes-ritmo': 0, 'riffs-solo': 2, teoria: 3, ouvido: 1 });
    const [warmup, chords, technique, song, ear] = buildBlocks(60, levels, mixed, [], odd);
    expect(warmup).toMatchObject({ level: 3, drillId: 'n3-aquecimento-pentatonica' });
    expect(chords).toMatchObject({ level: 1, quizId: 'n4-teoria' });
    expect(chords!.drillId).toMatch(/^n1-acordes-/);
    expect(technique).toMatchObject({ level: 3 });
    expect(technique!.drillId).toMatch(/^n3-tecnica-/);
    expect(song).toMatchObject({ kind: 'musica', level: 1 });
    expect(ear).toMatchObject({ level: 2, quizId: 'n2-ouvido' });
  });

  it('no de 15 minutos, o bloco de acordes não leva o quiz de teoria', () => {
    expect(buildBlocks(15, levels, at2, [], odd)[1]!.quizId).toBeUndefined();
  });

  it('técnica ou música: a que está há mais dias sem aparecer; empate decide pelo dia', () => {
    const third = (history: HistoryEntry[], now: Date) => buildBlocks(15, levels, at2, history, now)[2]!.kind;
    expect(third([], odd)).toBe('tecnica');
    expect(third([], even)).toBe('musica');
    expect(third([day('2026-12-14', 'tecnica')], odd)).toBe('musica');
    expect(third([day('2026-12-14', 'musica')], even)).toBe('tecnica');
    const both = [day('2026-12-10', 'musica'), day('2026-12-12', 'tecnica')];
    expect(third(both, odd)).toBe('musica');
    // fora de ordem dá no mesmo, e no mesmo dia volta a ser empate
    expect(third([...both].reverse(), odd)).toBe('musica');
    expect(third([day('2026-12-14', 'musica', 'tecnica')], odd)).toBe('tecnica');
  });

  it('nível sem música usa o anterior mais próximo que tenha, e o bloco leva esse nível', () => {
    const noSongs = levels.map((l) => (l.level >= 3 ? { ...l, songs: [] } : l));
    const song = buildBlocks(30, noSongs, all, [], odd).find((b) => b.kind === 'musica')!;
    expect(song.level).toBe(2);
    expect(noSongs[2]!.songs.map((s) => s.id)).toContain(song.songId);
  });

  it.each(SIZES)('%i min, treinando dia sim, dia não: cada tipo de exercício roda, e o plano do dia não muda', (minutes) => {
    const at3 = progressUpTo({ 'acordes-ritmo': 2, 'riffs-solo': 2, teoria: 2, ouvido: 2 });
    const history: HistoryEntry[] = [];
    const seen: Record<string, string[]> = { acordes: [], tecnica: [] };
    for (let i = 0; i < 8; i++) {
      const at = (hour: number) => new Date(2026, 11, 1 + 2 * i, hour);
      const blocks = buildBlocks(minutes, levels, at3, history, at(8));
      expect(buildBlocks(minutes, levels, at3, history, at(22))).toEqual(blocks);
      for (const b of blocks) if (b.drillId) seen[b.kind]?.push(b.drillId);
      history.push({ date: localDay(at(8)), minutes, blocks: blocks.map((b) => b.kind) });
    }
    for (const ids of Object.values(seen)) {
      expect(ids.length).toBeGreaterThan(2);
      ids.slice(1).forEach((id, i) => expect(id).not.toBe(ids[i]));
    }
  });

  it('o rodízio conta os dias com o tipo de bloco, não todos os dias', () => {
    const chord = (history: HistoryEntry[]) => buildBlocks(30, levels, all, history, odd)[1]!.drillId;
    expect(chord([day('2026-12-14', 'tecnica')])).toBe(chord([]));
    expect(chord([day('2026-12-14', 'acordes')])).not.toBe(chord([]));
  });

  it('60 dias seguidos, em todo nível: treinos completos, sem repetir exercício, e o rodízio passa por todos', () => {
    for (let lv = -1; lv <= 7; lv++) {
      const progress = upTo(lv);
      const expected = Math.min(lv + 1, 7);
      for (const minutes of SIZES) {
        const seen = new Set<string>();
        const history: HistoryEntry[] = [];
        for (let i = 0; i < 60; i++) {
          const now = new Date(2026, 11, 1 + i, 12);
          const blocks = buildBlocks(minutes, levels, progress, history, now);
          expect(total(blocks)).toBe(minutes * 60);
          const drills = blocks.flatMap((b) => (b.drillId ? [b.drillId] : []));
          expect(new Set(drills).size).toBe(drills.length);
          drills.forEach((id) => seen.add(id));
          for (const b of blocks) {
            expect(b.level).toBe(expected);
            if (b.drillId) expect(blockDrill(levels, b)?.id).toBe(b.drillId);
            if (b.kind === 'musica') expect(blockSong(levels, b)?.id).toBe(b.songId);
          }
          history.push({ date: localDay(now), minutes, blocks: blocks.map((b) => b.kind) });
        }
        const level = levels[expected]!;
        expect([...seen].sort()).toEqual([...level.warmup, ...level.chords, ...level.technique].map((d) => d.id).sort());
      }
    }
  });
});

describe('BPM', () => {
  const drill: Drill = { id: 'd', goal: 'g', how: 'h', metronome: 'bpm=80&sub=2&swing=67', conceptId: 'c' };
  it('60 → 64 → 58, entre 30 e 250', () => {
    expect(bpmUp(60)).toBe(64);
    expect(bpmDown(64)).toBe(58);
    expect(bpmUp(248)).toBe(250);
    expect(bpmDown(32)).toBe(30);
  });
  it('começa no salvo, como está; sem ele, no do conteúdo, 10% abaixo no aquecimento; sem metrônomo, null', () => {
    expect(startBpm(drill, 'acordes', undefined)).toBe(80);
    expect(startBpm(drill, 'acordes', 92)).toBe(92);
    expect(startBpm(drill, 'aquecimento', undefined)).toBe(72);
    // o salvo já é de aquecimento: baixar de novo faria o BPM cair a cada treino
    expect(startBpm(drill, 'aquecimento', 76)).toBe(76);
    const { metronome: _m, ...silent } = drill;
    expect(startBpm(silent, 'acordes', 92)).toBeNull();
  });
});

describe('sessão', () => {
  const MIN = 60_000;
  const T0 = new Date(2026, 11, 16, 12).getTime();
  const blocks: Block[] = [
    { kind: 'aquecimento', seconds: 180, level: 1, drillId: 'a' },
    { kind: 'acordes', seconds: 300, level: 1, drillId: 'b' },
    { kind: 'tecnica', seconds: 300, level: 1, drillId: 'c' },
    { kind: 'ouvido', seconds: 120, level: 1, quizId: 'q' },
  ];
  const start = () => newSession(15, blocks, T0);

  it('começa andando no primeiro bloco', () => {
    expect(start()).toEqual({
      minutes: 15, blocks, index: 0, elapsedMs: 0, runningSince: T0, trainedMs: 0, playedMs: [0, 0, 0, 0], done: [],
      startedAt: new Date(T0).toISOString(),
    });
  });

  it('pausada não conta o tempo, e retomar continua de onde parou', () => {
    let s = pause(start(), T0 + MIN);
    expect(s).toMatchObject({ elapsedMs: MIN, trainedMs: MIN, runningSince: null });
    expect(pause(s, T0 + 5 * MIN)).toEqual(s);
    expect(blockElapsed(s, T0 + 10 * MIN)).toBe(MIN);
    s = play(s, T0 + 10 * MIN);
    expect(play(s, T0 + 10.5 * MIN)).toBe(s);
    expect(blockElapsed(s, T0 + 11 * MIN)).toBe(2 * MIN);
    expect(pause(s, T0 + 11 * MIN).trainedMs).toBe(2 * MIN);
  });

  it('relógio que anda para trás não tira tempo', () => {
    expect(blockElapsed(start(), T0 - MIN)).toBe(0);
  });

  it('tick no meio do bloco não muda nada', () => {
    const s = start();
    expect(tick(s, T0 + MIN)).toEqual({ session: s, event: null });
  });

  it('aba dormindo 40 minutos avança um bloco só, que começa do zero', () => {
    const now = T0 + 40 * MIN;
    const { session, event } = tick(start(), now);
    expect(event).toBe('advance');
    expect(session).toMatchObject({ index: 1, elapsedMs: 0, runningSince: now, trainedMs: 3 * MIN, done: ['aquecimento'] });
    expect(tick(session, now).event).toBeNull();
  });

  it.each([
    ['bloco com quiz no meio', [{ ...blocks[1]!, quizId: 't' }, blocks[2]!], 5 * MIN],
    ['último bloco', [blocks[2]!], 5 * MIN],
  ])('%s: time-up sai uma vez só e a sessão espera', (_name, list, ms) => {
    const end = tick(newSession(15, list, T0), T0 + ms + 10);
    expect(end.event).toBe('time-up');
    expect(end.session).toMatchObject({ index: 0, elapsedMs: ms, trainedMs: ms, runningSince: null });
    expect(tick(end.session, T0 + 2 * ms)).toEqual({ session: end.session, event: null });
    expect(play(end.session, T0 + 2 * ms)).toBe(end.session);
  });

  it('pausar depois do fim, antes do tick, não trava: retomar leva ao próximo bloco', () => {
    const s = play(pause(start(), T0 + 4 * MIN), T0 + 5 * MIN);
    expect(tick(s, T0 + 5 * MIN)).toMatchObject({ event: 'advance', session: { index: 1, trainedMs: 3 * MIN } });
  });

  it('goTo: zera o bloco, soma o tempo rodado e mantém andando ou pausada', () => {
    const ahead = goTo(start(), 1, T0 + MIN);
    expect(ahead).toMatchObject({ index: 1, elapsedMs: 0, runningSince: T0 + MIN, trainedMs: MIN, done: [] });
    const back = goTo(pause(ahead, T0 + 2 * MIN), 0, T0 + 9 * MIN);
    expect(back).toMatchObject({ index: 0, elapsedMs: 0, runningSince: null, trainedMs: 2 * MIN });
    expect(goTo(start(), -1, T0).index).toBe(0);
  });

  it('goTo depois do último bloco só pausa, sem recomeçar o último', () => {
    const s = goTo(start(), 3, T0);
    expect(goTo(s, 4, T0 + MIN)).toEqual(pause(s, T0 + MIN));
    expect(goTo(s, 4, T0 + MIN)).toMatchObject({ index: 3, elapsedMs: MIN, runningSince: null });
  });

  it('done soma as visitas ao mesmo bloco, e trainedMs conta tudo o que rodou', () => {
    const visit = 2.4 * MIN;
    const first = goTo(goTo(start(), 1, T0), 0, T0 + visit);
    expect(first.done).toEqual([]);
    const second = pause(goTo(first, 1, T0 + visit), T0 + 2 * visit);
    expect(second).toMatchObject({ done: ['acordes'], elapsedMs: visit, trainedMs: 2 * visit });
    expect(second.playedMs).toEqual([0, 2 * visit, 0, 0]);
    // dois blocos do mesmo tipo não somam um com o outro
    const twins = newSession(30, [blocks[1]!, blocks[1]!, blocks[3]!], T0);
    expect(goTo(goTo(twins, 1, T0 + visit), 2, T0 + 2 * visit).done).toEqual([]);
  });

  it('done: a metade da duração conta, menos não, e o tipo entra uma vez só', () => {
    expect(goTo(start(), 1, T0 + 1.5 * MIN - 1).done).toEqual([]);
    const once = goTo(start(), 0, T0 + 1.5 * MIN);
    expect(once.done).toEqual(['aquecimento']);
    expect(goTo(once, 1, T0 + 4 * MIN).done).toEqual(['aquecimento']);
  });
});

describe('streak', () => {
  it('conta dias seguidos que terminam hoje ou ontem', () => {
    const now = new Date(2026, 2, 2, 0, 5);
    const days = (...d: string[]) => d.map((x) => day(x, 'acordes'));
    expect(streak([], now)).toBe(0);
    expect(streak(days('2026-02-28', '2026-03-01', '2026-03-02'), now)).toBe(3);
    expect(streak(days('2026-03-01', '2026-02-28'), now)).toBe(2);
    expect(streak(days('2026-02-28', '2026-02-27'), now)).toBe(0);
    expect(streak(days('2026-03-02', '2026-02-28'), now)).toBe(1);
  });
});
