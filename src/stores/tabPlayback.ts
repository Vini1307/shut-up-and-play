import { atom } from 'nanostores';

/** Id da `<Tab>` que está tocando (ou null). Quando outra tab começa, a anterior apaga o destaque. */
export const $tabPlaying = atom<string | null>(null);
