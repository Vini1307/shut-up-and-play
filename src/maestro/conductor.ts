import type { GestureCue } from './chords';
import type { HandsReading } from './gestures';

/** Quanto tempo o mesmo gesto precisa durar para tocar. */
export const STABLE_MS = 150;

/** Volume quando a mão do volume não está no quadro e nunca esteve. */
const DEFAULT_VOLUME = 0.8;

export interface ConductorOutput {
  /** O acorde a tocar agora (uma vez por gesto); `null` na maioria dos quadros. */
  play: GestureCue | null;
  /** O acorde que soa; `null` depois de um punho firme (silêncio) e antes do primeiro. */
  current: GestureCue | null;
  volume: number;
}

type Frame = 'none' | 'fist' | GestureCue;

const keyOf = (f: Frame): string =>
  typeof f === 'string' ? f : `${f.degree}${f.tilted ? 'i' : 'r'}${f.kind}`;

/**
 * Máquina de estados que decide quando um gesto vira um acorde. O relógio vem de fora (`now`, ms).
 *
 * - Só toca depois de `STABLE_MS` do mesmo gesto; um quadro diferente isolado não zera a contagem
 *   (vários em seguida, sim), e o gesto novo só assume depois de também durar `STABLE_MS`.
 * - O mesmo gesto mantido não repete. Para repetir, feche a mão (punho firme) e abra de novo.
 * - Mão fora do quadro nunca toca, não corta o acorde que soa e não rearma: voltar com o mesmo
 *   gesto não repete.
 */
export function createConductor(defaultKind: 'triades' | 'tetrades') {
  let kind = defaultKind;
  let volume = DEFAULT_VOLUME;
  let current: GestureCue | null = null;
  let played: string | null = null;
  let pending: { frame: Frame; since: number } | null = null;
  let challenger: { frame: Frame; since: number } | null = null;
  /** Quando foi o último quadro fora do gesto firme; dois em menos de `STABLE_MS` já é tremor. */
  let glitchAt = -Infinity;

  function frameOf(r: HandsReading | null): Frame {
    if (!r) return 'none';
    if (r.degree === 0) return 'fist';
    if (r.volume === null) kind = defaultKind; // sem a outra mão: o tipo escolhido na página
    else if (r.kind) kind = r.kind; // punho da outra mão mantém o último
    return { degree: r.degree, tilted: r.tilted, kind };
  }

  return {
    push(r: HandsReading | null, now: number): ConductorOutput {
      if (r?.volume != null) volume = r.volume;
      else if (r) volume = DEFAULT_VOLUME;
      const frame = frameOf(r);
      const key = keyOf(frame);
      let play: GestureCue | null = null;

      if (!pending) {
        pending = { frame, since: now };
      } else if (key === keyOf(pending.frame)) {
        challenger = null;
      } else if (challenger && key === keyOf(challenger.frame)) {
        if (now - challenger.since >= STABLE_MS) {
          pending = challenger;
          challenger = null;
          glitchAt = -Infinity;
        }
      } else {
        // um quadro solto não zera a contagem; vários seguidos (tremor) zeram
        if (now - glitchAt < STABLE_MS) pending.since = now;
        glitchAt = now;
        challenger = { frame, since: now };
      }

      // decide pelo gesto firme e só em quadros que o confirmam
      if (key === keyOf(pending.frame) && now - pending.since >= STABLE_MS) {
        const f = pending.frame;
        if (f === 'fist') {
          current = null;
          played = null;
        } else if (f !== 'none' && keyOf(f) !== played) {
          played = keyOf(f);
          current = f;
          play = f;
        }
      }
      return { play, current, volume };
    },
    reset() {
      kind = defaultKind;
      volume = DEFAULT_VOLUME;
      current = null;
      played = null;
      pending = null;
      challenger = null;
      glitchAt = -Infinity;
    },
  };
}
