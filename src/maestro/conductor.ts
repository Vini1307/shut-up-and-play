import type { GestureCue } from './chords';
import type { HandsReading } from './gestures';

/** Quanto tempo o mesmo gesto precisa durar para tocar. */
export const STABLE_MS = 150;

/** Quanto a mão direita precisa estar ausente para um acorde novo voltar ao tipo da página e ao volume 0,8. */
export const SIDE_GONE_MS = 1000;

/** Volume quando a mão do volume nunca apareceu, ou sumiu por `SIDE_GONE_MS` antes de um acorde novo. */
const DEFAULT_VOLUME = 0.8;

/** Um quadro fora do gesto só é tremor se durar isto ou menos; a 66 ms por quadro já é troca. */
const GLITCH_MAX_MS = 40;

export interface ConductorOutput {
  /** O acorde a tocar agora (uma vez por gesto); `null` na maioria dos quadros. */
  play: GestureCue | null;
  /** O acorde que soa; `null` depois de um punho firme (silêncio) e antes do primeiro. */
  current: GestureCue | null;
  volume: number;
}

type Kind = GestureCue['kind'];
/** `kind` nulo = a mão do tipo não está no quadro. */
type Frame = 'none' | 'fist' | { degree: GestureCue['degree']; tilted: boolean; kind: Kind | null };

const defaultKey = (c: GestureCue): string => `${c.degree}${c.tilted ? 'i' : 'r'}${c.kind}`;

const frameKey = (f: Frame): string => (typeof f === 'string' ? f : defaultKey({ ...f, kind: f.kind ?? ('x' as Kind) }));

/**
 * Máquina de estados que decide quando um gesto vira um acorde. O relógio vem de fora (`now`, ms).
 *
 * - Só toca depois de `STABLE_MS` do mesmo gesto. Um quadro diferente isolado e curto não zera a
 *   contagem; mais longo, ou vários em seguida (tremor), zera. O gesto novo só assume depois de
 *   também durar `STABLE_MS`.
 * - O mesmo acorde mantido não repete. Para repetir, feche a mão (punho firme) e abra de novo.
 *   `opts.chordKey` diz quando dois gestos dão o mesmo acorde (inclinar o vii não o muda).
 * - Mão do grau fora do quadro nunca toca, não corta o acorde que soa e não rearma.
 * - Mão direita fora do quadro não muda o acorde que soa nem o volume. Um acorde novo usa o último
 *   tipo e volume; com a direita ausente há `SIDE_GONE_MS` ou mais, usa o tipo da página e 0,8.
 */
export function createConductor(
  defaultKind: Kind,
  opts: { chordKey?: (cue: GestureCue) => string } = {},
) {
  const chordKey = opts.chordKey ?? defaultKey;
  let lastKind = defaultKind;
  let volume = DEFAULT_VOLUME;
  let current: GestureCue | null = null;
  let played: GestureCue | null = null;
  let pending: { frame: Frame; since: number } | null = null;
  let challenger: { frame: Frame; since: number } | null = null;
  /** Quando foi o último quadro fora do gesto firme; dois em menos de `STABLE_MS` já é tremor. */
  let glitchAt = -Infinity;
  /** Desde quando a direita não aparece; `null` enquanto ela está lá. */
  let sideGoneSince: number | null = null;

  function frameOf(r: HandsReading | null): Frame {
    if (!r) return 'none';
    if (r.degree === 0) return 'fist';
    // punho da direita (volume sem tipo) mantém o último tipo; sem a direita, o tipo fica em aberto
    const kind = r.kind ?? (r.volume === null ? null : lastKind);
    return { degree: r.degree, tilted: r.tilted, kind };
  }

  return {
    push(r: HandsReading | null, now: number): ConductorOutput {
      if (r) {
        if (r.volume !== null) {
          volume = r.volume;
          sideGoneSince = null;
        } else sideGoneSince ??= now;
      }
      const frame = frameOf(r);
      const key = frameKey(frame);
      let play: GestureCue | null = null;

      if (!pending) {
        pending = { frame, since: now };
      } else if (key === frameKey(pending.frame)) {
        // voltou ao gesto: um quadro errado longo (66 ms por quadro) já conta como troca
        if (challenger && now - challenger.since > GLITCH_MAX_MS) pending.since = now;
        challenger = null;
      } else if (challenger && key === frameKey(challenger.frame)) {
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
      if (key === frameKey(pending.frame) && now - pending.since >= STABLE_MS) {
        const f = pending.frame;
        if (f === 'fist') {
          current = null;
          played = null;
        } else if (f !== 'none') {
          // sem a direita, o tipo é o do acorde que soa para comparar, e só um acorde novo escolhe o tipo
          const same = played
            ? chordKey(f.kind === null ? { ...f, kind: played.kind } : { ...f, kind: f.kind }) === chordKey(played)
            : false;
          if (!same) {
            const gone = sideGoneSince !== null && now - sideGoneSince >= SIDE_GONE_MS;
            const kind = f.kind ?? (gone ? defaultKind : lastKind);
            if (f.kind === null && gone) volume = DEFAULT_VOLUME;
            const cue: GestureCue = { degree: f.degree, tilted: f.tilted, kind };
            lastKind = kind;
            played = cue;
            current = cue;
            play = cue;
          }
        }
      }
      return { play, current, volume };
    },
    reset() {
      lastKind = defaultKind;
      volume = DEFAULT_VOLUME;
      current = null;
      played = null;
      pending = null;
      challenger = null;
      glitchAt = -Infinity;
      sideGoneSince = null;
    },
  };
}
