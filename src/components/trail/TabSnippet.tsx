export interface TabSnippetProps {
  /** Corda 1 (Mi agudo) a 6 (Mi grave). */
  string: 1 | 2 | 3 | 4 | 5 | 6;
  fret: number;
}

/** Rótulos das linhas, de cima (corda 1) para baixo (corda 6). Canhoto não muda a tab. */
const NAMES = ['e', 'B', 'G', 'D', 'A', 'E'] as const;

/** Uma tab de uma nota só, em texto monoespaçado: `G|--7---|`. */
export function TabSnippet({ string, fret }: TabSnippetProps) {
  const cell = (s: number) => (s === string ? `--${String(fret).padEnd(2, '-')}--` : '------');
  const text = NAMES.map((n, i) => `${n}|${cell(i + 1)}|`).join('\n');
  return (
    <pre
      role="img"
      aria-label={`Tab: corda ${string}, casa ${fret}`}
      style={{
        margin: 0,
        fontFamily: 'var(--font-mono)',
        fontSize: 'var(--step-1)',
        lineHeight: 1.25,
        color: 'var(--text)',
      }}
    >
      {text}
    </pre>
  );
}
