import { atom } from 'nanostores';

/**
 * Id da `<Tab>` que está tocando (ou null). Quando outra tab começa, a anterior para. Qualquer outro
 * texto faz o mesmo: na home, o acorde do dia para o riff.
 */
export const $tabPlaying = atom<string | null>(null);
