import { describe, expect, it } from 'vitest';
import type { Progress } from '../../../src/stores/progress';
import {
  type Criterion,
  EXEC_DAYS_REQUIRED,
  PUBLISHED_LEVELS,
  TRACK_IDS,
  TRACK_LABELS,
  distinctDays,
  isCriterionDone,
  isMarkedToday,
  isQuizPassed,
  levelDoneCount,
  localDay,
  markToday,
  recordQuizRound,
  unmarkToday,
  withLastVisited,
} from '../../../src/lib/trailProgress';

function deepFreeze<T>(o: T): T {
  if (typeof o === 'object' && o !== null) {
    Object.values(o).forEach(deepFreeze);
    Object.freeze(o);
  }
  return o;
}

const empty = (): Progress => deepFreeze({ criteria: {}, quizzes: {} });
const exec: Criterion = { id: 'e1', text: 'x', kind: 'execucao' };
const quiz: Criterion = { id: 'q1', text: 'y', kind: 'quiz', minScore: 0.9, rounds: 2, questions: 5 };
const d1 = new Date(2026, 11, 14, 23, 59);
const d2 = new Date(2026, 11, 15, 0, 1);

describe('constantes', () => {
  it('valores', () => {
    expect(EXEC_DAYS_REQUIRED).toBe(2);
    expect(PUBLISHED_LEVELS).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(TRACK_IDS).toEqual(['acordes-ritmo', 'riffs-solo', 'teoria', 'ouvido']);
    expect(TRACK_LABELS).toEqual({
      'acordes-ritmo': 'Acordes & Ritmo',
      'riffs-solo': 'Riffs & Solo',
      teoria: 'Teoria',
      ouvido: 'Ouvido',
    });
  });
});

describe('dias', () => {
  it('localDay usa o fuso local', () => {
    expect(localDay(d1)).toBe('2026-12-14');
    expect(localDay(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });
  it('distinctDays conta pelos 10 primeiros caracteres', () => {
    expect(distinctDays(['2026-12-14', '2026-12-14T10:00:00Z', '2026-12-15'])).toBe(2);
    expect(distinctDays([])).toBe(0);
  });
});

describe('markToday / unmarkToday', () => {
  it('não duplica o dia', () => {
    const p = markToday(markToday(empty(), 'e1', d1), 'e1', d1);
    expect(p.criteria['e1']).toHaveLength(1);
    expect(isMarkedToday(p, 'e1', d1)).toBe(true);
    expect(isMarkedToday(p, 'e1', d2)).toBe(false);
  });
  it('dois dias cumprem execução; um dia não', () => {
    const one = markToday(empty(), 'e1', d1);
    expect(isCriterionDone(exec, one)).toBe(false);
    const two = markToday(one, 'e1', d2);
    expect(distinctDays(two.criteria['e1']!)).toBe(2);
    expect(isCriterionDone(exec, two)).toBe(true);
  });
  it('unmark remove só hoje', () => {
    const p = markToday(markToday(empty(), 'e1', d1), 'e1', d2);
    const u = unmarkToday(p, 'e1', d2);
    expect(u.criteria['e1']).toEqual(['2026-12-14']);
    expect(unmarkToday(empty(), 'zz', d1).criteria['zz']).toBeUndefined();
    const only = markToday(empty(), 'e1', d1);
    expect('e1' in unmarkToday(only, 'e1', d1).criteria).toBe(false);
  });
  it('é imutável', () => {
    const base = markToday(empty(), 'e1', d1);
    deepFreeze(base);
    expect(() => markToday(base, 'e1', d2)).not.toThrow();
    expect(() => unmarkToday(base, 'e1', d1)).not.toThrow();
    expect(base.criteria['e1']).toEqual(['2026-12-14']);
  });
});

describe('quiz', () => {
  it('isQuizPassed', () => {
    expect(isQuizPassed([0.9, 0.9], 0.9, 2)).toBe(true);
    expect(isQuizPassed([0.9, 0.8, 0.9], 0.9, 2)).toBe(false);
    expect(isQuizPassed([1, 1, 0.5], 0.9, 2)).toBe(true);
    expect(isQuizPassed([], 0.9, 2)).toBe(false);
  });
  it('recordQuizRound valida e acrescenta', () => {
    const p = recordQuizRound(recordQuizRound(empty(), 'q1', 0.5), 'q1', 1);
    expect(p.quizzes['q1']).toEqual([0.5, 1]);
    expect(() => recordQuizRound(empty(), 'q1', 1.2)).toThrow(RangeError);
    expect(() => recordQuizRound(empty(), 'q1', -0.1)).toThrow(RangeError);
    expect(() => recordQuizRound(empty(), 'q1', NaN)).toThrow(RangeError);
    expect(() => recordQuizRound(empty(), 'q1', Infinity)).toThrow(RangeError);
  });
  it('levelDoneCount', () => {
    let p = markToday(markToday(empty(), 'e1', d1), 'e1', d2);
    p = recordQuizRound(recordQuizRound(p, 'q1', 1), 'q1', 0.95);
    const other: Criterion[] = [
      { id: 'e2', text: 'a', kind: 'execucao' },
      { id: 'q2', text: 'b', kind: 'quiz', minScore: 0.9, rounds: 2, questions: 5 },
    ];
    expect(levelDoneCount([exec, quiz, ...other], p)).toBe(2);
  });
});

describe('withLastVisited', () => {
  it('define e não muta', () => {
    const p = withLastVisited(empty(), '/a', 'A', d1);
    expect(p.lastVisited).toEqual({ path: '/a', title: 'A', at: d1.toISOString() });
  });
});
