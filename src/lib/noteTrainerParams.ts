import type { NoteSet } from '../quiz/noteTrainer';

/** Tempos por nota, em segundos; 0 = sem tempo. */
export const NOTE_SECONDS = [0, 10, 6, 4] as const;

export interface NoteTrainerOptions {
  set: NoteSet;
  seconds: (typeof NOTE_SECONDS)[number];
}

export const DEFAULT_NOTE_TRAINER: NoteTrainerOptions = { set: 'naturais', seconds: 0 };

const MANAGED = ['notas', 'tempo'];

/** Lê `notas` e `tempo`. Inválido: cai no padrão. `canonicalSearch` é `null` se a URL já está canônica. */
export function readNoteTrainerParams(search: string): {
  options: NoteTrainerOptions;
  canonicalSearch: string | null;
} {
  const params = new URLSearchParams(search);
  const rawSeconds = params.get('tempo');
  const options: NoteTrainerOptions = {
    set: params.get('notas') === 'todas' ? 'todas' : 'naturais',
    seconds: NOTE_SECONDS.find((s) => String(s) === rawSeconds) ?? DEFAULT_NOTE_TRAINER.seconds,
  };

  const own = new URLSearchParams();
  const foreign = new URLSearchParams();
  params.forEach((value, key) => (MANAGED.includes(key) ? own : foreign).append(key, value));
  const canonicalOwn = noteTrainerSearch(options).replace(/^\?/, '');
  if (own.toString() === canonicalOwn) return { options, canonicalSearch: null };
  const joined = [canonicalOwn, foreign.toString()].filter(Boolean).join('&');
  return { options, canonicalSearch: joined ? `?${joined}` : '' };
}

/** Query do estado, sem os padrões, na ordem `notas`, `tempo`; `''` ou `?...`. */
export function noteTrainerSearch(o: NoteTrainerOptions): string {
  const q = new URLSearchParams();
  if (o.set !== DEFAULT_NOTE_TRAINER.set) q.set('notas', o.set);
  if (o.seconds !== DEFAULT_NOTE_TRAINER.seconds) q.set('tempo', String(o.seconds));
  const s = q.toString();
  return s ? `?${s}` : '';
}
