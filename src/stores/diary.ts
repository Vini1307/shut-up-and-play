import { atom } from 'nanostores';
import { DIARY_KEY, EMPTY_DIARY, hasBpmPoint, parseDiary, recordBpm, setNote, type BpmPoint, type Diary } from '../lib/diary';
import { readJSON, syncStore, writeJSON } from './persist';

export { DIARY_KEY, parseDiary };

const readDiary = () => readJSON(DIARY_KEY, parseDiary, EMPTY_DIARY);

export const $diary = atom<Diary>(readDiary());

syncStore($diary, DIARY_KEY, readDiary, writeJSON);

/**
 * O valor salvo mais recente: outra aba pode ter gravado sem o evento ter chegado. Sem nada salvo
 * (ou com o armazenamento bloqueado), vale o da memória.
 */
const latest = () => readJSON(DIARY_KEY, parseDiary, $diary.get());

/** Guarda o BPM do exercício no dia, trocando o ponto anterior. Ponto igual ao que já existe não regrava. */
export function saveBpmPoint(p: BpmPoint): void {
  if (hasBpmPoint($diary.get(), p)) return;
  $diary.set(recordBpm(latest(), p));
}

/**
 * Guarda a nota do dia; texto vazio apaga. `false` se o navegador não gravou (cheio ou bloqueado):
 * a nota vale só enquanto a página está aberta.
 */
export function saveNote(date: string, text: string): boolean {
  $diary.set(setNote(latest(), date, text));
  return readDiary().notes[date] === $diary.get().notes[date];
}
