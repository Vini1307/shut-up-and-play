// O que a tela escreve sobre um bloco. Os textos dos exercícios vêm do conteúdo.
import { blockDrill, blockSong, type Block, type BlockKind, type TrainingLevel } from '../../lib/training';
import { TRACK_LABELS, type Criterion } from '../../lib/trailProgress';

export const BLOCK_LABELS: Record<BlockKind, string> = {
  aquecimento: 'Aquecimento',
  acordes: TRACK_LABELS['acordes-ritmo'],
  tecnica: 'Técnica',
  musica: 'Música',
  ouvido: TRACK_LABELS.ouvido,
  fechamento: 'Fechamento',
};

/** `Bloco 2 de 4: Acordes & Ritmo`. */
export const blockTitle = (blocks: readonly Block[], index: number): string =>
  `Bloco ${index + 1} de ${blocks.length}: ${BLOCK_LABELS[blocks[index]!.kind]}`;

export const blockLabel = (block: Block): string => BLOCK_LABELS[block.kind];

/** Critério do quiz do bloco; `undefined` se ele não tem quiz. */
export function blockQuiz(
  levels: readonly TrainingLevel[],
  block: Block,
): Extract<Criterion, { kind: 'quiz' }> | undefined {
  return levels
    .flatMap((l) => Object.values(l.criteria))
    .find((c) => c.kind === 'quiz' && c.id === block.quizId) as Extract<Criterion, { kind: 'quiz' }> | undefined;
}

/** Uma frase curta: aparece em letra enorme. */
export function blockGoal(levels: readonly TrainingLevel[], block: Block): string {
  if (block.kind === 'fechamento') return 'Marque o que saiu hoje';
  if (block.kind === 'ouvido') {
    const quiz = blockQuiz(levels, block);
    return quiz ? `Acertar ${Math.ceil(quiz.minScore * quiz.questions)} de ${quiz.questions} no quiz` : 'Quiz de ouvido';
  }
  return blockSong(levels, block)?.title ?? blockDrill(levels, block)?.goal ?? BLOCK_LABELS[block.kind];
}

/** `4:05`. Arredonda para cima: 0:00 só quando o tempo acabou mesmo. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
