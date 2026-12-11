import type { Bar } from "../lib/progressionState";

export interface LoopBeat {
  timeSec: number;
  barIndex: number;
  chordIndex: 0 | 1;
  beat: number;
  accent: boolean;
}

/** Um evento por tempo da progressão; compasso dividido: 1ª metade dos tempos no 1º acorde, 2ª no 2º. */
export function progressionSchedule(
  bars: Bar[],
  opts: { bpm: number; beatsPerBar?: number },
): { beats: LoopBeat[]; durationSec: number } {
  const beatsPerBar = opts.beatsPerBar ?? 4;
  const beatSec = 60 / opts.bpm;
  const beats: LoopBeat[] = [];
  bars.forEach((bar, barIndex) => {
    for (let beat = 0; beat < beatsPerBar; beat++) {
      const second = bar.length === 2 && beat >= beatsPerBar / 2;
      beats.push({
        timeSec: (barIndex * beatsPerBar + beat) * beatSec,
        barIndex,
        chordIndex: second ? 1 : 0,
        beat,
        accent: beat === 0,
      });
    }
  });
  return { beats, durationSec: bars.length * beatsPerBar * beatSec };
}
