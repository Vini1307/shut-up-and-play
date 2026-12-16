import { describe, expect, it } from 'vitest';
import type { Diary } from '../../../src/lib/diary';
import {
  bpmScale,
  bpmSeries,
  bpmSummary,
  dateTicks,
  dayNumberOf,
  diaryDays,
  diaryDrills,
  formatDay,
  nearestIndex,
  splitAtGaps,
} from '../../../src/lib/diaryView';
import { trainingLevels } from '../fixtures/trainingLevels';

const drills = diaryDrills(trainingLevels);
const p = (date: string, bpm: number) => ({ date, bpm });

describe('formatDay', () => {
  it('lê a data no fuso local, sem cair no dia anterior', () => {
    expect(formatDay('2026-12-16', '2026-12-16')).toBe('16 de dez.');
    expect(formatDay('2026-01-01', '2026-12-16')).toBe('1 de jan.');
  });
  it('de outro ano, diz o ano', () => {
    expect(formatDay('2025-12-31', '2026-01-01')).toBe('31 de dez. de 2025');
  });
  it('conta os dias entre datas, até no horário de verão', () => {
    expect(dayNumberOf('2026-03-01') - dayNumberOf('2026-02-28')).toBe(1);
    expect(dayNumberOf('2018-11-05') - dayNumberOf('2018-11-03')).toBe(2);
  });
});

describe('diaryDrills', () => {
  it('leva id, nome, nível e meta, e só isso', () => {
    expect(drills.find((d) => d.id === 'n2-tecnica-palm-mute')).toEqual({
      id: 'n2-tecnica-palm-mute',
      goal: 'Palm mute na corda 6, só para baixo',
      level: 2,
      target: 100,
    });
    expect(drills.find((d) => d.id === 'n2-tecnica-ligados')).not.toHaveProperty('target');
  });
});

describe('bpmSeries', () => {
  const diary: Diary = {
    bpm: [
      { date: '2026-12-01', drillId: 'n0-acordes-colcheias', bpm: 50 },
      { date: '2026-12-02', drillId: 'sumiu', bpm: 70 },
      { date: '2026-12-03', drillId: 'n2-tecnica-palm-mute', bpm: 60 },
      { date: '2026-12-03', drillId: 'n2-acordes-shuffle', bpm: 80 },
      { date: '2026-12-04', drillId: 'n0-acordes-colcheias', bpm: 55 },
    ],
    notes: {},
  };
  it('um por exercício com pontos, do treinado mais recentemente ao mais antigo', () => {
    const series = bpmSeries(diary, drills);
    expect(series.map((s) => s.id)).toEqual([
      'n0-acordes-colcheias',
      'n2-acordes-shuffle',
      'n2-tecnica-palm-mute',
      'sumiu',
    ]);
    expect(series[0]).toMatchObject({ level: 0, target: 60, points: [p('2026-12-01', 50), p('2026-12-04', 55)] });
  });
  it('exercício fora do conteúdo: "Exercício antigo", numerado só se houver mais de um', () => {
    expect(bpmSeries(diary, drills).at(-1)).toEqual({ id: 'sumiu', name: 'Exercício antigo', points: [p('2026-12-02', 70)] });
    const two = { ...diary, bpm: [...diary.bpm, { date: '2026-12-05', drillId: '__proto__', bpm: 90 }] };
    expect(bpmSeries(two, drills).filter((s) => s.level === undefined).map((s) => [s.id, s.name])).toEqual([
      ['__proto__', 'Exercício antigo 2'],
      ['sumiu', 'Exercício antigo 1'],
    ]);
  });
});

describe('bpmSummary', () => {
  it('sobe, cai, fica igual', () => {
    expect(bpmSummary([p('2026-12-01', 60), p('2026-12-02', 70), p('2026-12-03', 84)])).toBe('De 60 a 84 BPM em 3 dias.');
    expect(bpmSummary([p('2026-12-01', 84), p('2026-12-02', 60)])).toBe('De 84 a 60 BPM em 2 dias.');
    expect(bpmSummary([p('2026-12-01', 60), p('2026-12-02', 60)])).toBe('60 BPM nos 2 dias.');
  });
  it('diz o maior quando ele não é o primeiro nem o último', () => {
    expect(bpmSummary([p('2026-12-01', 60), p('2026-12-02', 90), p('2026-12-03', 70)])).toBe(
      'De 60 a 70 BPM em 3 dias. O maior foi 90 BPM.',
    );
    expect(bpmSummary([p('2026-12-01', 60), p('2026-12-02', 90), p('2026-12-03', 60)])).toBe(
      'Começou e está em 60 BPM, em 3 dias. O maior foi 90 BPM.',
    );
    expect(bpmSummary([p('2026-12-01', 60), p('2026-12-02', 50), p('2026-12-03', 60)])).toBe(
      'Começou e está em 60 BPM, em 3 dias.',
    );
  });
  it('um ponto: sem tendência', () => {
    expect(bpmSummary([p('2026-12-01', 72)])).toBe('72 BPM em 1 dia.');
  });
});

describe('bpmScale', () => {
  it('poucos números redondos, com todos os valores dentro', () => {
    for (const [values, ticks] of [
      [[60, 84], [60, 70, 80, 90]],
      [[60, 100], [60, 70, 80, 90, 100]],
      [[30, 250], [0, 50, 100, 150, 200, 250]],
      [[54, 120], [40, 60, 80, 100, 120]],
    ] as const) {
      expect(bpmScale([...values])).toEqual(ticks);
    }
  });
  it('2 BPM de diferença não viram um salto: a escala tem pelo menos 20 BPM', () => {
    for (const values of [[60, 62], [60], [59, 61], [250], [30]]) {
      const ticks = bpmScale(values);
      expect(ticks.at(-1)! - ticks[0]!).toBeGreaterThanOrEqual(20);
      expect(ticks[0]!).toBeLessThanOrEqual(Math.min(...values));
      expect(ticks.at(-1)!).toBeGreaterThanOrEqual(Math.max(...values));
    }
  });
});

describe('dateTicks', () => {
  it('a primeira e a última data, e o resto espaçado por igual no tempo', () => {
    expect(dateTicks(dayNumberOf('2026-12-01'), dayNumberOf('2026-12-11'), 3)).toEqual(['2026-12-01', '2026-12-06', '2026-12-11']);
  });
  it('nunca repete uma data', () => {
    expect(dateTicks(dayNumberOf('2026-12-30'), dayNumberOf('2027-01-01'), 6)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(dateTicks(dayNumberOf('2026-12-30'), dayNumberOf('2026-12-31'), 4)).toEqual(['2026-12-30', '2026-12-31']);
  });
});

describe('splitAtGaps e nearestIndex', () => {
  it('a linha para num buraco de mais de 2 semanas, não num de 2 semanas', () => {
    const points = [p('2026-11-01', 60), p('2026-11-15', 64), p('2026-11-30', 68), p('2026-12-01', 70)];
    expect(splitAtGaps(points).map((s) => s.length)).toEqual([2, 2]);
  });
  it('acha o ponto mais perto no tempo', () => {
    const days = [0, 10, 11];
    expect(nearestIndex(days, 4)).toBe(0);
    expect(nearestIndex(days, 6)).toBe(1);
    expect(nearestIndex(days, 99)).toBe(2);
  });
});

describe('diaryDays', () => {
  it('junta treino, BPM e nota do mesmo dia, do mais novo ao mais antigo', () => {
    const diary: Diary = {
      bpm: [
        { date: '2026-12-02', drillId: 'sumiu', bpm: 70 },
        { date: '2026-12-03', drillId: 'n2-acordes-shuffle', bpm: 80 },
      ],
      notes: { '2026-12-01': 'só nota', '2026-12-03': 'oi' },
    };
    const days = diaryDays([{ date: '2026-12-03', minutes: 15, blocks: ['acordes'] }], diary, drills);
    expect(days).toEqual([
      {
        date: '2026-12-03',
        minutes: 15,
        blocks: ['acordes'],
        bpm: [{ id: 'n2-acordes-shuffle', name: 'Shuffle de 12 compassos em Lá', level: 2, bpm: 80 }],
        note: 'oi',
      },
      { date: '2026-12-02', minutes: 0, blocks: [], bpm: [{ id: 'sumiu', name: 'Exercício antigo', bpm: 70 }] },
      { date: '2026-12-01', minutes: 0, blocks: [], bpm: [], note: 'só nota' },
    ]);
  });
});
