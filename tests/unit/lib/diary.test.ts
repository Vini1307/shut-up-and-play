import { describe, expect, it } from 'vitest';
import {
  DIARY_DAYS,
  EMPTY_DIARY,
  NOTE_MAX,
  parseDiary,
  recordBpm,
  seriesFor,
  setNote,
  type Diary,
} from '../../../src/lib/diary';

const day = (n: number) => new Date(Date.UTC(2025, 0, 1 + n)).toISOString().slice(0, 10);
const p = (date: string, bpm: number, drillId = 'a') => ({ date, drillId, bpm });

describe('recordBpm', () => {
  it('um ponto por exercício por dia: vale o último', () => {
    let d = recordBpm(EMPTY_DIARY, p('2026-12-16', 60));
    d = recordBpm(d, p('2026-12-16', 64));
    d = recordBpm(d, p('2026-12-16', 80, 'b'));
    expect(d.bpm).toEqual([p('2026-12-16', 64), p('2026-12-16', 80, 'b')]);
  });

  it('não muda o diário que recebeu', () => {
    const before = recordBpm(EMPTY_DIARY, p('2026-12-16', 60));
    const snap = JSON.stringify(before);
    recordBpm(before, p('2026-12-16', 70));
    expect(JSON.stringify(before)).toBe(snap);
    expect(EMPTY_DIARY).toEqual({ bpm: [], notes: {} });
  });

  it('fica em ordem de data, mesmo gravado fora de ordem', () => {
    const d = recordBpm(recordBpm(EMPTY_DIARY, p('2026-12-16', 60)), p('2026-12-10', 50));
    expect(d.bpm.map((x) => x.date)).toEqual(['2026-12-10', '2026-12-16']);
  });

  it('passando de 400 dias com pontos, saem os dias mais antigos', () => {
    let d: Diary = EMPTY_DIARY;
    for (let i = 0; i < DIARY_DAYS + 5; i++) d = recordBpm(d, p(day(i), 60));
    expect(d.bpm).toHaveLength(DIARY_DAYS);
    expect(d.bpm[0]!.date).toBe(day(5));
    expect(d.bpm.at(-1)!.date).toBe(day(DIARY_DAYS + 4));
  });

  it('o limite conta dias, não pontos: vários exercícios no mesmo dia cabem', () => {
    let d: Diary = EMPTY_DIARY;
    for (let i = 0; i < DIARY_DAYS; i++) d = recordBpm(recordBpm(d, p(day(i), 60, 'a')), p(day(i), 70, 'b'));
    expect(d.bpm).toHaveLength(DIARY_DAYS * 2);
  });
});

describe('setNote', () => {
  it('grava, troca e apaga com texto vazio', () => {
    let d = setNote(EMPTY_DIARY, '2026-12-16', 'Pestana ainda chia');
    expect(d.notes).toEqual({ '2026-12-16': 'Pestana ainda chia' });
    d = setNote(d, '2026-12-16', 'Melhorou');
    expect(d.notes).toEqual({ '2026-12-16': 'Melhorou' });
    d = setNote(d, '2026-12-16', '   \n ');
    expect(d.notes).toEqual({});
  });

  it('corta em 500 caracteres sem partir um emoji', () => {
    const long = setNote(EMPTY_DIARY, '2026-12-16', 'a'.repeat(900)).notes['2026-12-16']!;
    expect(long).toHaveLength(NOTE_MAX);
    const emoji = '🎸'.repeat(400);
    const cut = setNote(EMPTY_DIARY, '2026-12-16', `a${emoji}`).notes['2026-12-16']!;
    expect(cut.length).toBeLessThanOrEqual(NOTE_MAX);
    expect(cut.endsWith('🎸')).toBe(true);
    expect(cut.isWellFormed()).toBe(true);
    const family = '👨‍👩‍👧‍👦'.repeat(100);
    const cutFamily = setNote(EMPTY_DIARY, '2026-12-16', family).notes['2026-12-16']!;
    expect(cutFamily.length).toBeLessThanOrEqual(NOTE_MAX);
    expect(cutFamily.replaceAll('👨‍👩‍👧‍👦', '')).toBe('');
  });

  it('guarda HTML como texto, sem mexer', () => {
    expect(setNote(EMPTY_DIARY, '2026-12-16', '<b>oi</b> <script>x</script>').notes['2026-12-16']).toBe(
      '<b>oi</b> <script>x</script>',
    );
  });

  it('data que não existe é ignorada', () => {
    expect(setNote(EMPTY_DIARY, '2026-02-30', 'x')).toBe(EMPTY_DIARY);
    expect(setNote(EMPTY_DIARY, '__proto__', 'x')).toBe(EMPTY_DIARY);
  });

  it('passando de 400 notas, saem as dos dias mais antigos', () => {
    let d: Diary = EMPTY_DIARY;
    for (let i = 0; i < DIARY_DAYS + 3; i++) d = setNote(d, day(i), `n${i}`);
    const dates = Object.keys(d.notes).sort();
    expect(dates).toHaveLength(DIARY_DAYS);
    expect(dates[0]).toBe(day(3));
  });
});

describe('seriesFor', () => {
  it('um exercício, em ordem de data, sem os outros', () => {
    const d: Diary = { bpm: [p('2026-12-10', 60), p('2026-12-11', 50, 'b'), p('2026-12-12', 55)], notes: {} };
    expect(seriesFor(d, 'a')).toEqual([
      { date: '2026-12-10', bpm: 60 },
      { date: '2026-12-12', bpm: 55 },
    ]);
    expect(seriesFor(d, 'sumiu')).toEqual([]);
    expect(seriesFor(EMPTY_DIARY, 'a')).toEqual([]);
  });
});

describe('parseDiary', () => {
  it.each([undefined, null, 3, 'x', [], true])('%j vira diário vazio', (raw) => {
    expect(parseDiary(raw)).toEqual({ bpm: [], notes: {} });
  });

  it('campo ruim cai fora, o resto fica', () => {
    const d = parseDiary({
      bpm: [
        p('2026-12-10', 60),
        p('2026-12-11', 9999),
        p('2026-12-12', 10),
        p('ontem', 60),
        p('2026-02-30', 60),
        { date: '2026-12-13', drillId: 7, bpm: 60 },
        { date: '2026-12-13', drillId: '', bpm: 60 },
        { date: '2026-12-13', drillId: 'a', bpm: '60' },
        null,
        'x',
        p('2026-12-14', 72.4),
      ],
      notes: { '2026-12-10': 'ok', '2026-12-11': 5, ontem: 'x', '2026-12-12': '   ' },
    });
    expect(d).toEqual({ bpm: [p('2026-12-10', 60), p('2026-12-14', 72)], notes: { '2026-12-10': 'ok' } });
  });

  it('parte ruim de um lado não derruba o outro', () => {
    expect(parseDiary({ bpm: 'x', notes: { '2026-12-10': 'ok' } })).toEqual({
      bpm: [],
      notes: { '2026-12-10': 'ok' },
    });
    expect(parseDiary({ bpm: [p('2026-12-10', 60)], notes: [] })).toEqual({ bpm: [p('2026-12-10', 60)], notes: {} });
  });

  it('dois pontos do mesmo dia e exercício: fica o último; fora de ordem, ordena', () => {
    expect(parseDiary({ bpm: [p('2026-12-12', 60), p('2026-12-10', 50), p('2026-12-12', 66)], notes: {} }).bpm).toEqual([
      p('2026-12-10', 50),
      p('2026-12-12', 66),
    ]);
  });

  it('aplica os limites ao ler', () => {
    const bpm = Array.from({ length: DIARY_DAYS + 20 }, (_, i) => p(day(i), 60));
    const notes = Object.fromEntries(Array.from({ length: DIARY_DAYS + 20 }, (_, i) => [day(i), 'x'.repeat(900)]));
    const d = parseDiary({ bpm, notes });
    expect(d.bpm).toHaveLength(DIARY_DAYS);
    expect(d.bpm[0]!.date).toBe(day(20));
    expect(Object.keys(d.notes)).toHaveLength(DIARY_DAYS);
    expect(Object.values(d.notes).every((n) => n.length === NOTE_MAX)).toBe(true);
  });

  it('__proto__ no JSON não faz dano', () => {
    const d = parseDiary(
      JSON.parse(
        '{"__proto__":{"polluted":1},"bpm":[{"date":"2026-12-10","drillId":"__proto__","bpm":60,"__proto__":{"x":1}}],"notes":{"__proto__":"x","constructor":"y","2026-12-10":"ok"}}',
      ),
    );
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    expect(Object.getPrototypeOf(d.notes)).toBe(Object.prototype);
    expect(d.notes).toEqual({ '2026-12-10': 'ok' });
    expect(d.bpm).toEqual([p('2026-12-10', 60, '__proto__')]);
    expect(seriesFor(d, '__proto__')).toEqual([{ date: '2026-12-10', bpm: 60 }]);
  });
});
