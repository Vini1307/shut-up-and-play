import { url } from './url';

export type TechniqueHand = 'direita' | 'esquerda';

/** As 12 técnicas, na ordem da página. `hand`: "Mão da palheta" (direita) ou "Mão do braço" (esquerda). */
export const TECHNIQUES = [
  { id: 'palm-mute', title: 'Palm mute', hand: 'direita' },
  { id: 'downpicking', title: 'Downpicking', hand: 'direita' },
  { id: 'palhetada-alternada', title: 'Palhetada alternada', hand: 'direita' },
  { id: 'tremolo-picking', title: 'Tremolo picking', hand: 'direita' },
  { id: 'pinch-harmonic', title: 'Pinch harmonic', hand: 'direita' },
  { id: 'dedilhado', title: 'Dedilhado', hand: 'direita' },
  { id: 'batida-funk', title: 'Batida funk em semicolcheias', hand: 'direita' },
  { id: 'hammer-on-pull-off', title: 'Hammer-on e pull-off', hand: 'esquerda' },
  { id: 'slide', title: 'Slide', hand: 'esquerda' },
  { id: 'bend', title: 'Bend', hand: 'esquerda' },
  { id: 'vibrato', title: 'Vibrato', hand: 'esquerda' },
  { id: 'slide-bottleneck', title: 'Slide com bottleneck', hand: 'esquerda' },
] as const satisfies readonly { id: string; title: string; hand: TechniqueHand }[];

/** Rótulo da mão na tela: vale também para canhoto. */
export const HAND_LABELS: Record<TechniqueHand, string> = {
  direita: 'Mão da palheta',
  esquerda: 'Mão do braço',
};

export type TechniqueId = (typeof TECHNIQUES)[number]['id'];

export const TECHNIQUE_IDS: readonly TechniqueId[] = TECHNIQUES.map((t) => t.id);

export function getTechnique(id: TechniqueId): (typeof TECHNIQUES)[number] {
  return TECHNIQUES.find((t) => t.id === id)!;
}

/** Caminho da página de uma técnica. */
export function techniquePath(id: TechniqueId): string {
  return url(`/tecnicas/${id}/`);
}

/** Caminho do índice das técnicas. */
export function techniquesIndexPath(): string {
  return url('/tecnicas/');
}

export function techniqueStaticPaths(): { params: { tecnica: string }; props: { id: TechniqueId } }[] {
  return TECHNIQUE_IDS.map((id) => ({ params: { tecnica: id }, props: { id } }));
}
