import { useStore } from '@nanostores/react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  backupFileName,
  backupSummary,
  readBackup,
  type Backup,
  type BackupError,
  type BackupSummary,
} from '../../lib/backup';
import { currentBackup, restoreBackup } from '../../stores/backup';
import { $diary } from '../../stores/diary';
import { $progress } from '../../stores/progress';
import { $training } from '../../stores/training';
import { applyTheme, updateSettings } from '../settings/actions';
import styles from './ProgressBackup.module.css';

const MAX_BYTES = 1024 * 1024;
/** O Safari ainda lê a URL depois do clique: só solta bem mais tarde. */
const REVOKE_MS = 60_000;

type Problem = BackupError | 'too-big' | 'unreadable' | 'not-saved';

const PROBLEMS: Record<Problem, string> = {
  'too-big': 'Este arquivo tem mais de 1 MB, grande demais para ser o seu progresso. Escolha o que você salvou aqui no site.',
  unreadable: 'Não deu para abrir este arquivo. Veja se ele ainda está neste aparelho e escolha de novo.',
  'not-json': 'Este arquivo está vazio ou incompleto, ou é de outro tipo. Escolha outra cópia do seu progresso.',
  'not-ours': 'Este arquivo não é do Shut Up & Play ou está faltando um pedaço. Escolha o que você salvou aqui no site.',
  newer: 'Este arquivo veio de uma versão mais nova do site. Recarregue esta página e tente de novo.',
  'not-saved':
    'O navegador não deixou gravar: o espaço dele está bloqueado ou cheio. Saia da janela anônima ou libere espaço e tente de novo.',
};

type View =
  | { kind: 'idle' }
  | { kind: 'preview'; backup: Backup }
  | { kind: 'done' }
  | { kind: 'problem'; problem: Problem };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function describe({ criteria, quizRounds, trainingDays }: BackupSummary): string {
  const quiz = count(quizRounds, 'rodada de quiz', 'rodadas de quiz');
  return `${count(criteria, 'critério marcado', 'critérios marcados')}, ${quiz} e ${count(trainingDays, 'dia de treino', 'dias de treino')}`;
}

const plural = (n: number, one: string, many: string, none: string) =>
  n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`;

function describeDiary({ bpmDays, notes }: { bpmDays: number; notes: number }): string {
  return `${plural(bpmDays, 'dia com BPM', 'dias com BPM', 'nenhum dia com BPM')} e ${plural(notes, 'nota', 'notas', 'nenhuma nota')}`;
}

function download() {
  const now = new Date();
  const href = URL.createObjectURL(new Blob([JSON.stringify(currentBackup(now))], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = backupFileName(now);
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), REVOKE_MS);
}

async function openFile(file: File): Promise<View> {
  if (file.size > MAX_BYTES) return { kind: 'problem', problem: 'too-big' };
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { kind: 'problem', problem: 'unreadable' };
  }
  const result = readBackup(text);
  return result.ok ? { kind: 'preview', backup: result.backup } : { kind: 'problem', problem: result.reason };
}

/** Salva o progresso num arquivo e restaura de um. Nada muda antes de "Substituir pelo arquivo". */
export function ProgressBackup() {
  const [view, setView] = useState<View>({ kind: 'idle' });
  const input = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);

  // o botão tocado sumiu com a prévia: o foco segue para o resultado
  useEffect(() => {
    if (view.kind === 'done') doneRef.current?.focus();
  }, [view]);

  function cancel() {
    setView({ kind: 'idle' });
    restoreRef.current?.focus();
  }

  function replace(backup: Backup) {
    if (!restoreBackup(backup)) {
      setView({ kind: 'problem', problem: 'not-saved' });
      restoreRef.current?.focus();
      return;
    }
    applyTheme(backup.theme);
    updateSettings(backup.settings);
    setView({ kind: 'done' });
  }

  return (
    <div className={styles.backup}>
      <div className={styles.row}>
        <button type="button" className={styles.button} onClick={download}>
          Salvar num arquivo
        </button>
        <button ref={restoreRef} type="button" className={styles.button} onClick={() => input.current?.click()}>
          Restaurar de um arquivo
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) {
              // tira o aviso antes: com o mesmo problema de novo, ele volta a ser anunciado
              setView({ kind: 'idle' });
              void openFile(file).then(setView);
            }
            // vazio de novo, para o mesmo arquivo poder ser escolhido outra vez
            e.currentTarget.value = '';
          }}
        />
      </div>

      {view.kind === 'preview' && (
        <Preview backup={view.backup} onReplace={() => replace(view.backup)} onCancel={cancel} />
      )}
      {view.kind === 'done' && (
        <p ref={doneRef} tabIndex={-1} role="status" className={styles.message}>
          Progresso restaurado. O tema e os ajustes do arquivo também já valem.
        </p>
      )}
      {view.kind === 'problem' && (
        <p role="alert" className={styles.message}>
          {PROBLEMS[view.problem]} <strong>Nada mudou aqui.</strong>
        </p>
      )}
    </div>
  );
}

function Preview({ backup, onReplace, onCancel }: { backup: Backup; onReplace: () => void; onCancel: () => void }) {
  const progress = useStore($progress);
  const training = useStore($training);
  const diary = useStore($diary);
  const hasDiary = diary.bpm.length > 0 || Object.keys(diary.notes).length > 0;
  const box = useRef<HTMLDivElement>(null);
  const title = useId();

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'nearest' });
  }, [backup]);

  return (
    <div ref={box} tabIndex={-1} role="group" aria-labelledby={title} className={styles.preview}>
      <h3 id={title}>Substituir o seu progresso?</h3>
      {backup.exportedAt && <p>Arquivo salvo em {new Date(backup.exportedAt).toLocaleDateString('pt-BR')}.</p>}
      <p className={styles.counts}>O arquivo tem {describe(backupSummary(backup))}.</p>
      <p className={styles.counts}>Aqui você tem {describe(backupSummary({ progress, training }))}.</p>
      {backup.diary ? (
        <p className={styles.counts}>No diário do arquivo: {describeDiary(backupSummary(backup).diary!)}.</p>
      ) : (
        hasDiary && <p>Este arquivo não tem diário de treino. O daqui fica como está.</p>
      )}
      {(backup.diary || hasDiary) && (
        <p className={styles.counts}>No diário daqui: {describeDiary(backupSummary({ progress, training, diary }).diary!)}.</p>
      )}
      <p>
        {!backup.diary && hasDiary
          ? 'O resto do arquivo entra no lugar do que há aqui'
          : 'O arquivo entra no lugar de tudo o que há aqui'}
        , junto com o tema e os ajustes.
        {training.session && ' O treino em andamento também se perde.'}
      </p>
      <div className={styles.row}>
        <button type="button" className={styles.primary} onClick={onReplace}>
          Substituir pelo arquivo
        </button>
        <button type="button" className={styles.button} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
