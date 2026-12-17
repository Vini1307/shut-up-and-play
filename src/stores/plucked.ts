import { atom } from 'nanostores';

/** Última corda tocada num acorde (0 = mais grave). Objeto novo a cada toque: a mesma corda avisa de novo. */
export const $plucked = atom<{ string: number } | null>(null);
