import type { GestureCue } from './chords';
import type { HandsReading } from './gestures';

/** Há quanto tempo um gesto precisa ter aparecido para tocar. */
export const STABLE_MS = 150;

/** Quadros mais velhos que isto não votam. */
const WINDOW_MS = 300;
/**
 * Mas os últimos 4 sempre votam: num aparelho lento (100 ms ou mais por quadro), a janela teria
 * só 2 ou 3, e uma falha bastaria para o gesto nunca vencer.
 */
const MIN_FRAMES = 4;

/** Quanto a mão direita precisa estar ausente para um acorde novo voltar ao tipo da página e ao volume 0,8. */
export const SIDE_GONE_MS = 1000;

/** Volume quando a mão do volume nunca apareceu, ou sumiu por `SIDE_GONE_MS` antes de um acorde novo. */
const DEFAULT_VOLUME = 0.8;

export interface ConductorOutput {
  /** O acorde a tocar agora (uma vez por gesto); `null` na maioria dos quadros. */
  play: GestureCue | null;
  /** O acorde que soa; `null` depois de um punho firme (silêncio) e antes do primeiro. */
  current: GestureCue | null;
  volume: number;
}

type Kind = GestureCue['kind'];

/**
 * Votação dos últimos quadros. `vote(x)` diz se `x`, o valor do quadro atual, venceu: apareceu há
 * `STABLE_MS` ou mais e, desde então, é mais de 2/3 dos quadros.
 *
 * O corte é 2/3, e não 60%, por causa do tremor 3,2,3,2: a 66 ms, os 5 quadros da janela dão 3/5
 * ao 3; a 100 ms, os 3 primeiros dão 2/3. Com 1 falha em cada 3 quadros, o gesto chega a 3/4.
 */
function createVote<T>() {
  let frames: { value: T; at: number }[] = [];
  return {
    vote(value: T, now: number): boolean {
      frames.push({ value, at: now });
      while (frames.length > MIN_FRAMES && now - frames[0]!.at > WINDOW_MS) frames.shift();
      // qualquer aparição serve de começo: uma leitura solta antes do gesto não o atrasa
      let hits = 0;
      for (let i = frames.length - 1, total = 1; i >= 0; i--, total++) {
        if (frames[i]!.value !== value) continue;
        hits++;
        if (now - frames[i]!.at >= STABLE_MS && hits * 3 > total * 2) return true;
      }
      return false;
    },
    clear() {
      frames = [];
    },
  };
}

/**
 * Decide quando um gesto vira um acorde. O relógio vem de fora (`now`, ms).
 *
 * - A mão do grau (grau e inclinação, punho ou sem mão) e o tipo da direita são votados à parte:
 *   uma mão que falha ou treme não atrasa a outra.
 * - O mesmo acorde mantido não repete. Para repetir, feche a mão (punho firme) e abra de novo.
 *   `opts.chordKey` diz quando dois gestos dão o mesmo acorde (inclinar o vii não o muda).
 * - Mão do grau fora do quadro nunca toca, não corta o acorde que soa e não rearma.
 * - Tipo novo e firme na direita toca de novo o acorde que soa. Direita fora do quadro não muda o
 *   acorde nem o volume. Um acorde novo usa o último tipo firme e o último volume; com a direita
 *   ausente há `SIDE_GONE_MS` ou mais, usa o tipo da página e 0,8.
 */
export function createConductor(
  defaultKind: Kind,
  opts: { chordKey?: (cue: GestureCue) => string } = {},
) {
  const chordKey = opts.chordKey ?? ((c: GestureCue) => `${c.degree}${c.tilted}${c.kind}`);
  const mainVote = createVote<string>();
  const sideVote = createVote<Kind>();
  /** O tipo firme da direita. */
  let kind = defaultKind;
  let volume = DEFAULT_VOLUME;
  let current: GestureCue | null = null;
  /** Desde quando a direita não aparece; `null` enquanto ela está lá. */
  let sideGoneSince: number | null = null;

  return {
    push(r: HandsReading | null, now: number): ConductorOutput {
      if (r) {
        if (r.volume !== null) {
          volume = r.volume;
          sideGoneSince = null;
        } else sideGoneSince ??= now;
      }
      const sideGone = sideGoneSince !== null && now - sideGoneSince >= SIDE_GONE_MS;
      // Só vota quem foi visto: direita ausente, ou em punho, não conta contra o tipo nem a favor.
      if (sideGone) sideVote.clear();
      else if (r?.kind && sideVote.vote(r.kind, now)) kind = r.kind;

      const won = mainVote.vote(r ? `${r.degree}${r.tilted && r.degree > 0}` : 'sem mão', now);
      let play: GestureCue | null = null;
      if (won && r) {
        if (r.degree === 0) current = null;
        else {
          const cue: GestureCue = { degree: r.degree, tilted: r.tilted, kind };
          // com a direita ausente, o acorde que soa fica no tipo dele
          const same =
            current && chordKey(sideGone ? { ...cue, kind: current.kind } : cue) === chordKey(current);
          if (!same) {
            if (sideGone) {
              cue.kind = kind = defaultKind;
              volume = DEFAULT_VOLUME;
            }
            play = current = cue;
          }
        }
      }
      return { play, current, volume };
    },
    reset() {
      mainVote.clear();
      sideVote.clear();
      kind = defaultKind;
      volume = DEFAULT_VOLUME;
      current = null;
      sideGoneSince = null;
    },
  };
}
