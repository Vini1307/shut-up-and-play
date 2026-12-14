import { useEffect } from 'react';
import { visit } from '../../stores/progress';

export interface VisitTrackerProps {
  /** Caminho sem base. */
  path: string;
  title: string;
}

/** Grava a página como "última visita" ao montar. Não renderiza nada. */
export function VisitTracker({ path, title }: VisitTrackerProps) {
  useEffect(() => {
    visit(path, title);
  }, [path, title]);
  return null;
}
