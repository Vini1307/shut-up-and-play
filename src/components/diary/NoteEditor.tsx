import { useStore } from '@nanostores/react';
import { useEffect, useId, useRef, useState } from 'react';
import { NOTE_MAX } from '../../lib/diary';
import { $diary, $unsavedNotes, savedNote, saveNote } from '../../stores/diary';
import styles from './NoteEditor.module.css';

export interface NoteEditorProps {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Texto acima do campo. */
  label: string;
  /** Completa "Editar nota" e "Apagar nota" para o leitor de tela (` de 3 de dez.`). */
  suffix?: string;
  /** A nota foi apagada: se o componente vai sumir junto, quem chama cuida do foco. */
  onDeleted?: () => void;
}

const NOT_SAVED =
  'O navegador não deixou gravar: o espaço dele está cheio ou bloqueado. Copie o texto antes de sair da página.';
const NOT_DELETED = 'O navegador não deixou apagar a nota: o espaço dele está cheio ou bloqueado. Tente de novo.';
/** Perto do limite, o leitor de tela avisa de 10 em 10. */
const WARN_AT = 50;

const characters = (n: number) => `${n} ${n === 1 ? 'caractere' : 'caracteres'}`;

function liveCount(left: number): string {
  if (left < 0) return `Passou do limite de ${NOTE_MAX} caracteres.`;
  if (left === 0) return 'Chegou ao limite.';
  return left <= WARN_AT ? `Faltam menos de ${Math.floor(left / 10) * 10 + 10} caracteres.` : '';
}

/**
 * A nota de um dia: escrever, editar e apagar.
 *
 * Ao sair (página fechada ou oculta, treino encerrado, virada do dia), só uma nota nova é guardada, e
 * no dia deste editor: quem troca de dia troca de editor, com `key`. Se o dia já tem outra nota, ou se
 * a que foi guardada assim sumiu, nada é gravado. Uma edição só vale com "Salvar nota".
 */
export function NoteEditor({ date, label, suffix = '', onDeleted }: NoteEditorProps) {
  const note = useStore($diary).notes[date];
  const unsaved = useStore($unsavedNotes).includes(date);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  /** Para onde vai o foco quando a tela troca: o botão tocado sumiu. */
  const focusNext = useRef<(() => HTMLElement | null) | null>(null);

  const writing = note === undefined || mode === 'edit';
  // conta o que vai ser gravado: espaço nas pontas sai
  const length = draft.trim().length;

  useEffect(() => {
    focusNext.current?.()?.focus();
    focusNext.current = null;
  });

  /** O campo veio de "Editar nota": sair sem salvar não grava nada. */
  const editing = useRef(false);
  /** O que esta tela guardou sozinha, sem "Salvar nota": ainda é o rascunho da pessoa. */
  const autosaved = useRef<string | undefined>(undefined);
  const leave = useRef(() => {});
  leave.current = () => {
    if (editing.current) return;
    const saved = savedNote(date);
    if (saved !== autosaved.current || (length === 0 && saved === undefined)) return;
    saveNote(date, draft);
    autosaved.current = savedNote(date);
  };
  useEffect(() => {
    const onLeave = () => leave.current();
    // no celular, a aba em segundo plano pode ser fechada sem `pagehide`
    const onHide = () => {
      if (document.visibilityState === 'hidden') onLeave();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
      onLeave();
    };
  }, []);

  function edit() {
    editing.current = true;
    setDraft(note ?? '');
    setMode('edit');
    setStatus('');
    focusNext.current = () => field.current;
  }

  function cancel() {
    editing.current = false;
    autosaved.current = undefined;
    setDraft('');
    setError('');
    setMode('view');
    focusNext.current = () => editRef.current;
  }

  function save() {
    setStatus('');
    if (length === 0) setError('Escreva algo antes de salvar.');
    else if (length > NOTE_MAX) setError(`A nota passou do limite. Tire ${characters(length - NOTE_MAX)} para salvar.`);
    else if (!saveNote(date, draft)) {
      // continua no campo: o texto não pode sumir da tela
      setMode('edit');
      setError(NOT_SAVED);
    } else {
      editing.current = false;
      autosaved.current = undefined;
      setDraft('');
      setError('');
      setMode('view');
      setStatus('Nota salva.');
      focusNext.current = () => editRef.current;
      return;
    }
    focusNext.current = () => field.current;
  }

  function remove() {
    setMode('view');
    const gone = saveNote(date, '');
    setStatus(gone ? 'Nota apagada.' : NOT_DELETED);
    focusNext.current = () => statusRef.current;
    if (gone) onDeleted?.();
  }

  return (
    <div className={styles.note}>
      {writing ? (
        <>
          <label htmlFor={`${id}-campo`}>{label}</label>
          {/* sem maxLength: texto colado maior não é cortado sem aviso */}
          <textarea
            ref={field}
            id={`${id}-campo`}
            className={styles.field}
            rows={3}
            value={draft}
            aria-describedby={`${id}-conta`}
            aria-invalid={length > NOTE_MAX || undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              // se outra aba gravar a nota deste dia agora, o texto daqui continua na tela
              setMode('edit');
              setError('');
              setStatus('');
            }}
          />
          <p id={`${id}-conta`} className={styles.count}>
            {length} de {NOTE_MAX} caracteres{length > NOTE_MAX && `. Encurte antes de sair: só os primeiros ${NOTE_MAX} ficam.`}
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.button} onClick={save}>
              Salvar nota
            </button>
            {note !== undefined && (
              <button type="button" className={styles.button} onClick={cancel}>
                Cancelar
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className={styles.text}>{note}</p>
          {unsaved && <p className={styles.message}>{NOT_SAVED}</p>}
          {mode === 'confirm' ? (
            <div role="group" aria-labelledby={`${id}-apagar`} className={styles.confirm}>
              <p id={`${id}-apagar`}>Apagar esta nota? Não dá para desfazer.</p>
              <div className={styles.row}>
                <button
                  ref={keepRef}
                  type="button"
                  className={styles.button}
                  onClick={() => {
                    setMode('view');
                    focusNext.current = () => deleteRef.current;
                  }}
                >
                  Não apagar
                </button>
                <button type="button" className={styles.button} onClick={remove}>
                  Sim, apagar
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.row}>
              <button ref={editRef} type="button" className={styles.button} onClick={edit}>
                Editar nota
                {suffix && <span className="visually-hidden">{suffix}</span>}
              </button>
              <button
                ref={deleteRef}
                type="button"
                className={styles.button}
                onClick={() => {
                  setMode('confirm');
                  setStatus('');
                  focusNext.current = () => keepRef.current;
                }}
              >
                Apagar nota
                {suffix && <span className="visually-hidden">{suffix}</span>}
              </button>
            </div>
          )}
        </>
      )}
      <p role="alert" className={error ? styles.message : 'visually-hidden'}>
        {error}
      </p>
      <p ref={statusRef} tabIndex={-1} role="status" className={status ? styles.message : 'visually-hidden'}>
        {status}
      </p>
      <p aria-live="polite" data-testid="limite" className="visually-hidden">
        {writing ? liveCount(NOTE_MAX - length) : ''}
      </p>
    </div>
  );
}
