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

/** Dias cuja última nota não foi gravada: a tela não a mostra como salva. */
export const $unsavedNotes = atom<readonly string[]>([]);

/** A nota salva do dia, mesmo que a última gravação de outra aba ainda não tenha chegado aqui. */
export const savedNote = (date: string): string | undefined => latest().notes[date];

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
  const before = latest();
  $diary.set(setNote(before, date, text));
  const ok = readDiary().notes[date] === $diary.get().notes[date];
  if (!ok && $diary.get().notes[date] === undefined) {
    // não apagou: a nota continua salva, então continua na tela
    $diary.set(before);
    return false;
  }
  // gravou: o que estava só na memória foi junto, ou já saiu dela
  $unsavedNotes.set(ok ? [] : [...new Set([...$unsavedNotes.get(), date])]);
  return ok;
}
