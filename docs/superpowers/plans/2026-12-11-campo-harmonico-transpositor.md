# Campo harmônico, montador de progressão e transpositor (V1 18–19) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Duas ferramentas publicadas. A primeira é `/campo-harmonico/`: escolho o tom e o modo e vejo os 7 acordes com grau em romano (caixa correta), função T/SD/D e progressões comuns. Ela traz o **montador de progressão**, que toca em loop com clique, mostra o desenho de cada acorde e transpõe com um botão. A segunda é `/transpositor/`: transpõe uma sequência de cifras com a grafia ♯/♭ certa e sugere o capotraste. As duas guardam o estado na URL.

**Architecture:** Toda a teoria nova é TS puro em `src/theory/`. `keys.ts` cuida de tons, graus, campo e da grafia no tom, sobre o `Key` do tonal. `transpose.ts` cuida da transposição, da leitura de uma linha de cifras e do guia de capotraste. A progressão é uma lista de compassos de **graus** (`I`, `vi7`, `bVII`), não de acordes. Por isso transpor é só trocar o tom, e a URL (`?tom=la&modo=menor&p=i-VI-III-VII`) vale em qualquer tom. As progressões prontas são uma Content Collection YAML. O loop usa uma agenda pura (`progressionSchedule`) e o `Tone.Transport` dentro do `engine.ts` que já existe.

**Tech Stack:** Astro 7, React 19, TypeScript strict, tonal 6.19 (`Key`), Tone.js 15, nanostores, Vitest + Testing Library (happy-dom), Playwright (chromium, iPhone 15, Pixel 8).

**Spec:** `PROMPT.md` (Funcionalidades: "Padrão de toda ferramenta", "Campo harmônico", "Montador de progressão", "Transpositor de tom e guia de capotraste"; Roadmap itens 18 e 19), `docs/arquitetura.md` §5 (rotas) e o adendo do fim ("Montador de progressão"), `docs/pesquisa/02-teoria-e-trilha.md` (T15, T18, T29 e §"Backing loop"). Leia todos antes de cada tarefa.

**Pré-requisitos:**
- **Plano de Acordes concluído** (`2026-12-11-acordes.md`). Este plano usa `chordPath`, `ROOTS`, `MVP_QUALITY_IDS` e `getQuality`. Usa também `ChordPopover` (Tarefa 5 de lá) e `TuningSelect` e `LabelModeToggle` (Tarefa 4 de lá).
- **Metrônomo:** se o plano do Metrônomo (MVP, item 8) já tiver criado um som de clique em `src/audio/`, reutilize esse som na Tarefa 4. Se não existir, a Tarefa 4 cria o `click` descrito lá.

## Global Constraints

- Tudo da Fundação e do plano de Acordes continua valendo:
  - interface 100% pt-BR;
  - base `/shut-up-and-play`, com todo link interno via `url()`;
  - sem kit de UI;
  - ♯/♭ em unicode na tela, aceitando `#`/`b` na entrada;
  - contraste AA ≥ 4,5:1;
  - toques ≥ 44×44 px;
  - `[data-reduced-motion="true"]` desliga as animações.
- Node 24: `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
- **Commits só com o usuário como autor:** sem `Co-Authored-By` e sem menção ao Claude. Não dar push: a publicação é feita pelo controlador.
- **Estrutura de toda página de ferramenta:** Como usar → dica → teoria para iniciante → ferramenta → erro comum → veja também.
- **Graus em romano com caixa correta:**
  - maiúscula = acorde maior e minúscula = menor (`vi`, nunca `VIm`);
  - na tela: `vii°`, `viiø7`, `♭VII`, `IV7M`.
- **Graus relativos à escala do modo escolhido**, como no exemplo da arquitetura (`?tom=la&modo=menor&p=i-VI-III-VII`). Em Lá menor, `VII` = Sol e `VI` = Fá. A cadência andaluza no modo menor é `i–VII–VI–V`. A página explica numa frase que alguns livros escrevem `i–♭VII–♭VI–V` porque comparam com a escala maior.
- **Modos:** `maior` e `menor` (menor natural). Os modos gregos ficam no plano de Escalas e Modos.
- **Funções T/SD/D:** as do tonal (`Key.majorKey(t).chordsHarmonicFunction`, `Key.minorKey(t).natural.chordsHarmonicFunction`). Na tela, a função aparece com **cor e letra** (`T`, `SD`, `D`) e nunca só com cor.
- **Tons oferecidos:** só tons com no máximo 7 acidentes na armadura (nada de Sol♯ maior com Fá𝄪).
- **Sem letras de música.** Exemplos de música só de `songs` com `verified: true`.

## Review Focus

1. **Tônica enarmônica e grafia do tom.** Exemplos: `?tom=sol-sustenido&modo=maior` (8♯, fora da lista) cai para Lá♭ maior, e a URL é reescrita. Em Ré♭ maior, o campo mostra `G♭` e nunca `F♯`. O botão ♯/♭ alterna Fá♯ maior ↔ Sol♭ maior e mantém os graus. → testes nas Tarefas 1 e 5.
2. **URL de progressão quebrada ou editada à mão.** Exemplos: `p=I-xyz-V`, `p=` vazio e `p` com 20 compassos. Os graus inválidos são descartados, o excesso passa de 12 compassos e é cortado, e a URL é reescrita sem erro. Sem nenhum grau válido, entra a progressão pronta padrão. → testes nas Tarefas 3 e 6.
3. **Texto colado no transpositor com coisas que não são acorde.** Exemplos: `Intro: G D/F# Em7 | C7M  (2x)`, `Bb`, `Dó`, linhas em branco. Os acordes são transpostos, o baixo do acorde com barra também é transposto, e o resto é preservado **exatamente** como veio, marcado como "não reconhecido", nunca apagado. → teste na Tarefa 2.
4. **Loop de áudio.** Trocar a progressão, o andamento ou o tom com o loop tocando atualiza o loop sem criar um segundo loop. Sair da página (`pagehide` ou troca de rota) para o som. Com "reduzir animações", o som continua, mas o compasso atual muda sem animação. → testes nas Tarefas 4 e 6.
5. **Capotraste com afinação abaixada.** Uma música em E♭ com guitarra meio tom abaixo dá "forma de E, sem capotraste". As afinações drop e abertas não entram no cálculo, e a página diz por quê. O capotraste nunca passa da casa 7. → testes nas Tarefas 2 e 7.

---

### Task 1: Motor de tons, graus e campo harmônico (`src/theory/keys.ts`)

**Files:**
- Create: `src/theory/keys.ts`
- Modify: `src/theory/index.ts` (reexportar), `src/lib/chordRoutes.ts` (`rootSlugForNote`), `src/components/chord/ChordPopover.tsx` (usar `rootSlugForNote` no link)
- Test: `tests/unit/theory/keys.test.ts`, `tests/unit/lib/chordRoutes.test.ts`, `tests/unit/components/ChordPopover.test.tsx`

**Interfaces:**
- Consumes: `SpelledNote`, `PitchClass`, `parseNote`, `toPitchClass`, `noteSymbol`, `notePt`, `tonalName` (`notes.ts`); `ChordQualityId`, `ROOTS` (`chords.ts`); `Key` do tonal.
- Produces (em `src/theory/keys.ts`):
  - `type Mode = 'maior' | 'menor'`.
  - `type HarmonicFunction = 'T' | 'SD' | 'D'`.
  - `interface Degree { accidental: -1 | 0 | 1; step: 1|2|3|4|5|6|7; quality: ChordQualityId }`.
  - `parseDegree(token: string): Degree | null`. Gramática ASCII: `^(b|#)?(romano)(sufixo)?$`.
    - Romano **minúsculo** aceita os sufixos `''`→menor, `7`→m7, `o`→dim, `o7`→dim7, `7b5`→m7b5 e `5`→5.
    - Romano **maiúsculo** aceita `''`→maior, `7`→7, `7M`→7m, `+`→aum e `5`→5.
    - Caixa misturada (`Vi`) ou sufixo de fora da lista dá `null`.
  - `formatDegree(token: string): string`. Exibe com `♭`, `♯`, `°`, `ø7` (para `7b5`), `°7` (para `o7`), e mantém `7M`. Exemplos: `bVII`→`♭VII`, `viio`→`vii°`, `vii7b5`→`viiø7`.
  - `degreeToChord(token: string, tonic: SpelledNote, mode: Mode): { root: SpelledNote; quality: ChordQualityId } | null`.
    - A raiz é a nota do grau na escala do modo (tonal `Key`), com `alt += accidental`.
  - `interface DiatonicChord { step: 1..7; token: string; root: SpelledNote; quality: ChordQualityId; fn: HarmonicFunction }`.
  - `diatonicChords(tonic: SpelledNote, mode: Mode, kind: 'triades' | 'tetrades'): DiatonicChord[]` (7 itens). Tokens:
    - maior, tríades: `I ii iii IV V vi viio`;
    - maior, tétrades: `I7M ii7 iii7 IV7M V7 vi7 vii7b5`;
    - menor, tríades: `i iio III iv v VI VII`;
    - menor, tétrades: `i7 ii7b5 III7M iv7 v7 VI7M VII7`.
  - `keyAccidentalCount(tonic: SpelledNote, mode: Mode): number`. Número de ♯ ou ♭ da armadura.
  - `keyTonics(mode: Mode): SpelledNote[]`. Todas as tônicas com `keyAccidentalCount ≤ 7` e sem acidente duplo.
  - `preferredTonic(pc: PitchClass, mode: Mode): SpelledNote`. Devolve a grafia com menos acidentes na armadura. No empate, vale a grafia de `ROOTS` (F♯ maior, E♭ menor).
  - `alternateTonic(tonic: SpelledNote, mode: Mode): SpelledNote | null`. A outra grafia enarmônica, se ela também estiver em `keyTonics`.
  - `keySlug(n: SpelledNote): string` (`do`, `re-bemol`, `fa-sustenido`…) e `parseKeySlug(slug: string): SpelledNote | null`.
  - `keyNamePt(tonic: SpelledNote, mode: Mode): string` → `"Lá menor (Am)"`, `"Ré♭ maior (D♭)"`.
  - `spellInKey(pc: PitchClass, tonic: SpelledNote, mode: Mode): SpelledNote`. Se a nota é do tom, usa a grafia do tom. Se não é, usa ♭ quando a armadura tem bemóis ou é Dó maior/Lá menor, e ♯ nos outros casos.
- Produces (em `src/lib/chordRoutes.ts`): `rootSlugForNote(n: SpelledNote): string`. Devolve o slug de `ROOTS` com a mesma classe de altura (`D♭`→`do-sustenido`, `A♯`→`si-bemol`). Isso resolve as "raízes enarmônicas" que o plano de Acordes deixou para cá: **não** cria páginas novas, a enarmonia vira link para a página canônica.

- [ ] **Step 1: Write the failing tests** (`keys.test.ts`):
  - `diatonicChords(C,'maior','triades')`:
    - `chordSymbol` de cada um = `['C','Dm','Em','F','G','Am','Bdim']`;
    - `fn` = `['T','SD','T','SD','D','T','D']`;
    - tokens = `['I','ii','iii','IV','V','vi','viio']`.
  - `diatonicChords(A,'menor','tetrades')`:
    - tokens = `['i7','ii7b5','III7M','iv7','v7','VI7M','VII7']`;
    - `fn` = `['T','SD','T','SD','D','SD','SD']`.
  - `diatonicChords(Db,'maior','triades')[3].root` = G♭, nunca F♯.
  - `degreeToChord('bVII', C, 'maior')` = `{ root: B♭, quality: 'maior' }`.
  - `degreeToChord('VII', A, 'menor')` = `{ root: G, quality: 'maior' }`.
  - `degreeToChord('IV', A, 'menor')` = Ré maior (empréstimo dórico).
  - `degreeToChord('i5', E, 'menor')` = `{ root: E, quality: '5' }`.
  - `parseDegree` devolve `null` para `'Vi'`, `'vi7M'`, `'IVo'`, `'VIII'` e `''`.
  - `formatDegree('vii7b5') === 'viiø7'` e `formatDegree('bVII') === '♭VII'`.
  - `keyTonics('maior')` não contém G♯, D♯ nem A♯, e contém C♯, D♭, F♯, G♭, B e C♭.
  - `preferredTonic(1,'maior')` = D♭; `preferredTonic(6,'maior')` = F♯; `preferredTonic(3,'menor')` = E♭; `preferredTonic(8,'menor')` = G♯.
  - `alternateTonic(F♯,'maior')` = G♭; `alternateTonic(C,'maior')` = `null`.
  - `parseKeySlug('re-bemol')` = D♭; `keySlug(F♯) === 'fa-sustenido'`; `parseKeySlug('h') === null`.
  - `spellInKey(10, C, 'maior')` = B♭; `spellInKey(6, D, 'maior')` = F♯.
  - Em `chordRoutes.test.ts`: `rootSlugForNote(D♭) === 'do-sustenido'`.
  - Em `ChordPopover.test.tsx`: `symbol="D♭"` → o link "Ver acorde completo" aponta para `/shut-up-and-play/acordes/do-sustenido/maior/`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/theory/keys.test.ts tests/unit/lib/chordRoutes.test.ts tests/unit/components/ChordPopover.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. As escalas vêm de `Key.majorKey(t).scale` e `Key.minorKey(t).natural.scale`, e as funções vêm de `chordsHarmonicFunction`. Os romanos e a caixa são gerados aqui, não pelos `grades` do tonal, que usam `bIII` no menor.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(theory): keys, roman-numeral degrees and diatonic chords`

### Task 2: Transposição, leitura de cifras e guia de capotraste (`src/theory/transpose.ts`)

**Files:**
- Create: `src/theory/transpose.ts`
- Modify: `src/theory/tunings.ts` (`uniformOffset`), `src/stores/settings.ts` (`accidentals: 'auto' | 'sharp' | 'flat'`), `src/theory/index.ts`
- Test: `tests/unit/theory/transpose.test.ts`, `tests/unit/theory/tunings.test.ts`, `tests/unit/stores/settings.test.ts`

**Interfaces:**
- Consumes: `parseChordSymbol`, `chordSymbol`, `parseNote`, `noteSymbol`, `toPitchClass`, `spellPitchClass` (já existentes); `preferredTonic`, `spellInKey`, `Mode` (T1).
- Produces:
  - Em `tunings.ts`: `uniformOffset(t: Tuning): number | null`. Devolve a diferença em semitons para `padrao` quando as 6 cordas mudam igual (`meio-tom-abaixo` −1, `d-padrao` −2, `do-padrao` −4, `si-padrao` −5, `padrao` 0). Nas outras (drop, aberta, 7 cordas) devolve `null`.
  - Em `settings.ts`: `accidentals` passa a aceitar `'auto' | 'sharp' | 'flat'`. Um valor salvo antigo (`'auto'`) continua válido, e um valor desconhecido volta para `'auto'`.
  - Em `transpose.ts`:
    - `type LineToken = { kind: 'chord'; original: string; root: SpelledNote; quality: ChordQualityId; bass: SpelledNote | null } | { kind: 'text'; original: string }`.
    - `parseChordLine(text: string): LineToken[]`. Separa em espaços em branco e `|`, **preservando** os separadores como tokens `text`. Um acorde com barra (`D/F#`) é lido como acorde + baixo. O que `parseChordSymbol` não entende vira `text`. Juntar os `original` de todos os tokens devolve exatamente o texto de entrada.
    - `transposeTokens(tokens: LineToken[], semitones: number, accidentals: 'auto' | 'sharp' | 'flat'): LineToken[]`. Transpõe a raiz e o baixo. Com `'auto'`, o tom de destino é o 1º acorde transposto: `menor` se a qualidade for `menor`, `m7` ou `m7b5`, `maior` nos outros casos, com a tônica de `preferredTonic`. Todas as raízes são grafadas com `spellInKey` desse tom. Os tokens `text` passam sem mudança.
    - `tokenSymbol(t: LineToken): string`. Para um acorde, devolve `chordSymbol` + `/baixo` em unicode. Para texto, devolve `original`.
    - `EASY_SHAPES`: as formas abertas fáceis (maior: C A G E D; menor: Am Em Dm; 7: A7 B7 C7 D7 E7 G7; m7: Am7 Em7 Dm7), como `{ root, quality }[]`.
    - `interface CapoOption { capo: number; shapes: string[]; easy: number }`.
    - `capoSuggestions(chords: { root: SpelledNote; quality: ChordQualityId }[], opts?: { tuningOffset?: number; maxCapo?: number }): CapoOption[]`.
      - Para cada `capo` de 0 a `maxCapo` (padrão 7), forma = som − capo − `tuningOffset`, grafada com ♯ (as formas abertas não têm ♭).
      - `easy` = quantas formas estão em `EASY_SHAPES`.
      - Ordena por `easy` (maior primeiro) e depois por `capo` (menor primeiro), e devolve as 3 primeiras.

- [ ] **Step 1: Write the failing tests:**
  - `parseChordLine('Intro: G D/F# Em7 | C7M  (2x)')`:
    - os tokens `chord` são G, D (baixo F♯), Em7 e C7M;
    - `Intro:`, `|` e `(2x)` são `text`;
    - `tokens.map(t => t.original).join('')` é igual à entrada, inclusive com os dois espaços.
  - `transposeTokens(parseChordLine('G D/F# Em C'), 2, 'auto').map(tokenSymbol)` sem os espaços = `['A','E/G♯','F♯m','D']`.
  - `transposeTokens(parseChordLine('C F G'), 1, 'auto')` → `D♭ G♭ A♭`, porque o tom de destino é D♭.
  - `transposeTokens(parseChordLine('C F G'), 1, 'sharp')` → `C♯ F♯ G♯`.
  - `transposeTokens(parseChordLine('Am'), -12, 'auto')` → `Am`.
  - A entrada `'Bb Dó xyz'` dá B♭ como acorde, `Dó` como acorde (raiz C, maior) e `xyz` como texto preservado.
  - `capoSuggestions([A, E, F♯m, D])[0]` = `{ capo: 2, shapes: ['G','D','Em','C'], easy: 4 }`.
  - `capoSuggestions([E♭, A♭, D♭], { tuningOffset: -1 })[0]` = `{ capo: 0, shapes: ['E','A','D'], easy: 3 }`. As casas 2 e 7 também dão 3 formas fáceis, e o desempate escolhe a casa mais baixa (Review Focus 5).
  - Nenhuma opção tem `capo > 7`.
  - `uniformOffset(getTuning('meio-tom-abaixo')!) === -1`; `uniformOffset(getTuning('drop-d')!) === null`.
  - Em `settings.test.ts`: `parseSettings({ accidentals: 'flat' }).accidentals === 'flat'`; `parseSettings({ accidentals: 'x' }).accidentals === 'auto'`.
- [ ] **Step 2:** Run os três arquivos de teste → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(theory): chord-line transposition and capo suggestions`

### Task 3: Progressões prontas e estado da progressão na URL

**Files:**
- Create: `src/content/progressions/*.yaml` (9 arquivos, lista abaixo), `src/lib/progressionState.ts`
- Modify: `src/content/schemas.ts` (`progressionSchema`), `src/content.config.ts` (coleção `progressions`), `tests/unit/content/integrity.test.ts`
- Test: `tests/unit/content/schemas.test.ts`, `tests/unit/lib/progressionState.test.ts`

**Interfaces:**
- Consumes: `parseDegree`, `parseKeySlug`, `keySlug`, `keyTonics`, `preferredTonic`, `toPitchClass`, `Mode` (T1).
- Produces:
  - `type Bar = [string] | [string, string]`: um compasso com 1 grau, ou 2 graus que dividem o compasso ao meio.
  - `progressionSchema`, com os campos:
    - `name` (≤ 60 caracteres, pt-BR);
    - `mode`;
    - `bars: string[]`. Cada item é `"tok"` ou `"tok_tok"`, cada `tok` válido por `parseDegree`, com 1 a 12 itens;
    - `defaultTonic` (slug de `keySlug`);
    - `summary` (≤ 300 caracteres: o que é e onde aparece);
    - `level` (0–7);
    - `order` (int, para a lista).
  - Em `progressionState.ts`:
    - `MAX_BARS = 12` e `DEFAULT_PROGRESSION_ID = 'pop-i-v-vi-iv'`.
    - `serializeBars(bars: Bar[]): string` (`i-VI-vi7_v7`).
    - `parseBars(p: string): Bar[]`. Descarta os graus inválidos e corta em `MAX_BARS`.
    - `interface ProgressionState { tonic: SpelledNote; mode: Mode; bars: Bar[]; bpm: number }`.
    - `readProgressionState(search: string, fallback: ProgressionState): { state: ProgressionState; canonicalSearch: string | null }`. Recebe `tom`, `modo`, `p` e `bpm` (40–200, padrão 80). Uma tônica fora de `keyTonics(mode)` vira `preferredTonic` da mesma classe de altura. `canonicalSearch` vem preenchido só quando a URL precisa ser reescrita.
    - `writeProgressionState(s: ProgressionState): string`. Devolve a query na ordem `tom`, `modo`, `p`, `bpm`, sempre com os 4.

Progressões (arquivo = id). Os textos de `summary` são de teoria, sem letra de música:

| id | mode | bars | defaultTonic |
|---|---|---|---|
| `pop-i-v-vi-iv` | maior | I, V, vi, IV | do |
| `rock-i-iv-v` | maior | I, IV, V, IV | la |
| `ii-v-i` | maior | ii7, V7, I7M, I7M | do |
| `blues-12` | maior | I7 ×4, IV7 ×2, I7 ×2, V7, IV7, I7, V7 | mi |
| `andaluza` | menor | i, VII, VI, V | la |
| `dorico-i-vii-iv` | menor | i, VII, IV, i | mi |
| `metal-i-vi-vii` | menor | i5, VI5, VII5, i5 | mi |
| `royal-road` | maior | IV7M, V7, iii7, vi7 | do |
| `marusa` | maior | IV7M, III7, vi7_v7, I7 | do |

O `summary` de `royal-road` cita 王道進行, e o de `marusa` cita 丸サ進行 e "Just the Two of Us" (em Dó: F7M–E7–Am7–Gm7–C7).

- [ ] **Step 1: Write the failing tests:**
  - Em `schemas.test.ts`:
    - `bars: ['I','xyz']` dá erro;
    - `bars` com 13 itens dá erro;
    - `bars: ['vi7_v7']` é aceito.
  - Em `integrity.test.ts`: existem os 9 ids, e todo `defaultTonic` está em `keyTonics(mode)`.
  - Em `progressionState.test.ts`:
    - `parseBars('I-xyz-V')` = `[['I'],['V']]`;
    - `parseBars` de 20 graus devolve 12 compassos;
    - `serializeBars(parseBars('i-VI-vi7_v7')) === 'i-VI-vi7_v7'`.
  - `readProgressionState('?tom=sol-sustenido&modo=maior&p=I-V', fb)` → tônica A♭ e `canonicalSearch` com `tom=la-bemol` (Review Focus 1).
  - `readProgressionState('?p=', fb)` → `bars` do fallback e `canonicalSearch` reescrito (Review Focus 2).
  - `readProgressionState('?tom=la&modo=menor&p=i-VI-III-VII&bpm=80', fb).canonicalSearch === null`.
  - `bpm=999` vira 200, e `bpm=abc` vira 80.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar o esquema, a coleção, os 9 YAML e `progressionState.ts`.
- [ ] **Step 4:** Run `npm test && npm run build` → PASS.
- [ ] **Step 5: Commit** `feat(content): ready-made progressions and progression URL state`

### Task 4: Loop da progressão com clique (`src/audio/loop.ts` + `engine.ts`)

**Files:**
- Create: `src/audio/loop.ts`
- Modify: `src/audio/engine.ts` (`startLoop`, `stopLoop`, `isLooping`)
- Test: `tests/unit/audio/loop.test.ts`, `tests/unit/audio/engine.test.ts` (seguir o mock de `tone` que já existe nesse arquivo)

**Interfaces:**
- Consumes: `Bar` (T3); `StrumEvent`, `strumSchedule`, `voicingMidis` (`schedule.ts`); o carregamento lazy do Tone e do sampler que `engine.ts` já tem.
- Produces:
  - Em `loop.ts`:
    - `interface LoopBeat { timeSec: number; barIndex: number; chordIndex: 0 | 1; beat: number; accent: boolean }`.
    - `progressionSchedule(bars: Bar[], opts: { bpm: number; beatsPerBar?: number }): { beats: LoopBeat[]; durationSec: number }`.
      - Um evento por tempo, com `beatsPerBar` padrão 4 e `accent` no tempo 1 de cada compasso.
      - Num compasso dividido, a 1ª metade dos tempos tem `chordIndex: 0` e a 2ª tem `chordIndex: 1`.
  - Em `engine.ts`:
    - `startLoop(cycle: { beats: LoopBeat[]; durationSec: number }, strums: StrumEvent[][][], opts?: { onBeat?: (b: LoopBeat) => void }): Promise<PlayResult>`.
      - `strums[barIndex][chordIndex]` são os eventos da batida para baixo daquele acorde.
      - Em cada tempo toca a batida do acorde atual e o clique (mais agudo no `accent`). O ciclo repete com `Tone.Transport` (`loop = true`, `loopEnd = durationSec`).
      - Chamar `startLoop` de novo com o loop tocando **substitui** o ciclo: para a `Part` antiga antes de criar a nova, e nunca deixa duas tocando.
    - `stopLoop(): void` para o Transport e limpa a `Part`. `isLooping(): boolean`.
    - O clique: reutilize o do Metrônomo se ele existir. Se não existir, crie um `Tone.Synth` curto (`envelope.release` ≤ 0,05 s), com frequência 1500 Hz no `accent` e 1000 Hz nos outros tempos, também lazy.
  - O `onBeat` é chamado via `Tone.getDraw().schedule`, como o `onNote` de `playStrum`.

- [ ] **Step 1: Write the failing tests:**
  - `progressionSchedule([['I'],['V']], { bpm: 120 })`:
    - 8 `beats`;
    - `timeSec` = 0, 0.5, … 3.5;
    - `accent` só nos índices 0 e 4;
    - `durationSec === 4`.
  - `progressionSchedule([['vi7','v7']], { bpm: 60 })` → `chordIndex` = `[0,0,1,1]`.
  - Em `engine.test.ts` (com o Tone mockado):
    - `startLoop` → `Transport.start` chamado uma vez;
    - um segundo `startLoop` → a `Part` anterior recebe `dispose`, e existe uma só `Part` ativa (Review Focus 4);
    - `stopLoop` → `Transport.stop` e `isLooping() === false`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test` → PASS. Os testes antigos de `playStrum` continuam passando.
- [ ] **Step 5: Commit** `feat(audio): looped progression playback with click`

### Task 5: Página `/campo-harmonico/` com o seletor de tom e o campo

**Files:**
- Create: `src/pages/campo-harmonico/index.astro`, `src/components/harmony/HarmonyTool.tsx`, `src/components/harmony/KeyPicker.tsx`, `src/components/harmony/HarmonicField.tsx`, `src/components/harmony/harmony.module.css`
- Modify: `src/design/themes.ts` (`--fn-t`, `--fn-sd`, `--fn-d`), `tests/unit/design/contrast.test.ts`
- Test: `tests/unit/components/HarmonicField.test.tsx`

**Interfaces:**
- Consumes: T1 (`diatonicChords`, `keyTonics`, `alternateTonic`, `keyNamePt`, `formatDegree`, `keySlug`, `parseKeySlug`); `readProgressionState` e `writeProgressionState` (T3); `ChordPopover` (Acordes T5); a coleção `progressions` (T3).
- Produces:
  - `KeyPicker` props `{ tonic: SpelledNote; mode: Mode; onChange: (tonic: SpelledNote, mode: Mode) => void }`.
    - 12 botões de tônica, um por classe de altura, com a grafia `preferredTonic`, mais o modo (maior/menor) e o botão "♯/♭".
    - O botão "♯/♭" troca para `alternateTonic` e só aparece quando ela existe.
    - Os botões têm ≥ 44 px e usam `aria-pressed`.
  - `HarmonicField` props `{ tonic; mode; kind: 'triades' | 'tetrades'; onPick?: (token: string) => void }`.
    - 7 colunas, cada uma com: o grau (`formatDegree`), o acorde (`ChordPopover` com o símbolo), a função (letra + cor via `--fn-t`, `--fn-sd`, `--fn-d`) e o nome PT.
    - A legenda das funções fica embaixo: "T = tônica (repouso), SD = subdominante (afasta), D = dominante (pede a volta)".
  - `HarmonyTool` (`src/components/harmony/HarmonyTool.tsx`, ilha `client:only="react"`) é a única ilha da página. Nesta tarefa, ela tem só `KeyPicker` + `HarmonicField` e lê e grava `tom` e `modo` com `readProgressionState` e `writeProgressionState`. A Tarefa 6 acrescenta o montador.

Página (`.astro`):
- `h1` "Campo harmônico".
- **Como usar:** escolha o tom e o modo, passe o mouse ou toque num acorde para ver o desenho, e monte uma progressão abaixo.
- **Dica:** as músicas quase sempre usam acordes do mesmo campo, então descobrir o tom diz quais acordes esperar.
- **Teoria para iniciante:** a escala maior empilhada em terças gera 7 acordes (maior, menor, menor, maior, maior, menor, diminuto). O mesmo vale para o menor natural. A caixa do romano mostra se o acorde é maior ou menor. Explica também o que são as funções T/SD/D, o que é um acorde emprestado (com o exemplo `♭VII` no maior) e a modulação de meio tom ou um tom no último refrão, em texto curto e sem exemplo musical.
- **Ferramenta.**
- **Progressões comuns:** lista da coleção `progressions` por `order`. Cada item mostra o nome, os graus (`formatDegree`) e o `summary`, e tem um link "Abrir no montador" com a query de `writeProgressionState`.
- **Erro comum:** escrever `VIm` em vez de `vi`, e achar que todo acorde de uma música tem que ser do campo.
- **Veja também:** `/acordes/`, `/transpositor/` e `/afinacoes/`.
- **SEO:** `<title>` "Campo harmônico na guitarra: acordes de cada tom | Shut Up & Play". Canonical sem query.

As cores `--fn-t`, `--fn-sd` e `--fn-d` vão em `src/design/themes.ts` para os 6 temas, e o teste de contraste existente passa a cobrir texto/fundo de cada uma (≥ 4,5:1).

- [ ] **Step 1: Write the failing tests** (`HarmonicField.test.tsx`):
  - Dó maior, tríades → 7 colunas com os graus `I ii iii IV V vi vii°` e as letras `T SD T SD D T D` em texto.
  - Ré♭ maior → a 4ª coluna mostra `G♭` (Review Focus 1).
  - `KeyPicker` em F♯ maior → clicar "♯/♭" chama `onChange` com G♭ e `maior`; em Dó maior, o botão "♯/♭" não existe.
  - Em `contrast.test.ts`: `--fn-t`, `--fn-sd` e `--fn-d` passam em AA nos 6 temas.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar a página, os componentes e as cores.
- [ ] **Step 4:** Run `npm test && npm run check && npm run build` → PASS. `dist/campo-harmonico/index.html` existe.
- [ ] **Step 5: Commit** `feat(harmony): harmonic field page with key picker and functions`

### Task 6: Montador de progressão (`HarmonyTool` completa)

**Files:**
- Create: `src/components/harmony/ProgressionBuilder.tsx`, `src/components/harmony/ProgressionBuilder.module.css`
- Modify: `src/components/harmony/HarmonyTool.tsx`, `src/pages/campo-harmonico/index.astro` (passa `presets` da coleção)
- Test: `tests/unit/components/ProgressionBuilder.test.tsx`

**Interfaces:**
- Consumes: T1, T3 (`ProgressionState`, `read/writeProgressionState`, `parseBars`, `MAX_BARS`), T4 (`progressionSchedule`, `startLoop`, `stopLoop`), `generateVoicings`, `getTuning`, `voicingMidis`, `strumSchedule`, `Fretboard`, `$settings` (`tuning`, `leftHanded`, `labelMode`), `TuningSelect` (Acordes T4).
- Produces: `HarmonyTool` props `{ presets: { id: string; name: string; mode: Mode; bars: string[]; defaultTonic: string }[] }`, ilha `client:only="react"`. É dona do `ProgressionState`, e sincroniza esse estado com a URL via `history.replaceState`.

Comportamento:
- **No mount:** `readProgressionState(location.search, fallback)`. O fallback é o preset `DEFAULT_PROGRESSION_ID` no seu `defaultTonic`. Se `canonicalSearch !== null`, chama `replaceState`.
- **Paleta:**
  - os 7 acordes de `HarmonicField`, com um alternador tríades/tétrades;
  - uma linha "Fora do campo": no maior, `iv bVII bVI bIII`; no menor, `V V7 IV`.
  - Clicar adiciona um compasso no fim, até `MAX_BARS`. Com um compasso selecionado, o clique **troca** o grau desse compasso.
- **Compassos:**
  - lista numerada, e clicar num compasso o seleciona;
  - o compasso selecionado mostra "Dividir" (vira `[a, a]`; o próximo clique na paleta troca a 2ª metade), "Juntar" e "Remover";
  - o mínimo é 1 compasso, e o "Remover" do último compasso fica desabilitado.
- **Presets:** um `<select>` "Começar de uma progressão pronta" carrega `bars`, `mode` e `defaultTonic`.
- **Transpor:** botões "−½ tom" e "+½ tom" mudam só a tônica (`preferredTonic` da nova classe de altura). Os graus ficam iguais.
- **Tocar/Parar:** um botão com `aria-pressed`, e um andamento 40–200 BPM (`<input type="range">` + número).
  - Mudar `bars`, `tonic`, `mode`, `bpm` ou `tuning` tocando chama `startLoop` de novo, o que substitui o ciclo.
  - Ao desmontar, em `pagehide` e em `astro:before-swap`, chama `stopLoop()`.
  - O compasso atual é destacado via `onBeat`. Com `data-reduced-motion="true"`, o destaque é só a troca de classe, sem transição.
- **Desenhos:** abaixo dos compassos, um `Fretboard` vertical por acorde **distinto** da progressão, com a 1ª digitação na afinação de `$settings`, mais o `TuningSelect`. Um acorde sem digitação mostra a mesma mensagem da página de acorde.
- **URL:** toda mudança de estado passa por `writeProgressionState` → `replaceState`.

- [ ] **Step 1: Write the failing tests** (happy-dom, `Tone` mockado como na Tarefa 4):
  - URL `?tom=la&modo=menor&p=i-VI-III-VII&bpm=80` → 4 compassos com os rótulos `Am F C G`.
  - URL `?p=I-xyz-V` → 2 compassos e a URL reescrita sem `xyz` (Review Focus 2).
  - Clicar `IV` na paleta (Dó maior, preset padrão) → 5 compassos e `p=I-V-vi-IV-IV` na URL.
  - Selecionar o compasso 2 e clicar `vi` → o compasso 2 vira `vi`.
  - Com 12 compassos, a paleta fica desabilitada.
  - "+½ tom" em Dó maior → tônica D♭, os graus iguais e `tom=re-bemol` na URL.
  - Escolher o preset `blues-12` → 12 compassos, `tom=mi`.
  - Tocar e depois mudar o BPM → `startLoop` chamado 2 vezes e `stopLoop` nenhuma; desmontar → `stopLoop` chamado (Review Focus 4).
  - Com `andaluza` em Lá menor, aparecem 4 diagramas: Am, G, F e E.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check && npm run build` → PASS.
- [ ] **Step 5: Commit** `feat(harmony): progression builder with loop, transpose and diagrams`

### Task 7: Página `/transpositor/` com o guia de capotraste

**Files:**
- Create: `src/pages/transpositor/index.astro`, `src/components/harmony/Transposer.tsx`, `src/components/harmony/Transposer.module.css`
- Test: `tests/unit/components/Transposer.test.tsx`

**Interfaces:**
- Consumes: T2 (`parseChordLine`, `transposeTokens`, `tokenSymbol`, `capoSuggestions`, `uniformOffset`), `TUNINGS`, `getTuning`, `$settings.accidentals` e `$settings.tuning`, `ChordPopover`.
- Produces: `Transposer` (ilha `client:only="react"`, sem props).

Comportamento:
- `<textarea>` "Cole os acordes da música" (padrão `G D Em C`).
- Semitons de −11 a +11, com botões "−½ tom" e "+½ tom" e o texto "sobe/desce X tons".
- Seletor de grafia com 3 botões (`Automática`, `♯`, `♭`) que grava em `$settings.accidentals`.
- **Resultado:** cada token `chord` vira `ChordPopover` com `tokenSymbol`. Os tokens `text` aparecem como vieram, numa fonte monoespaçada, com `title="não reconhecido"` e sublinhado pontilhado quando não são só espaços ou `|`. As quebras de linha são mantidas. Um botão "Copiar" põe o texto transposto no clipboard.
- **Guia de capotraste:** "Em qual afinação está a sua guitarra?". Lista só as afinações com `uniformOffset !== null` e começa por `$settings.tuning`, se for uniforme. Se a afinação atual não for uniforme, mostra: "Drop e afinações abertas mudam cordas diferentes, então o guia usa a afinação padrão." Depois vem uma tabela com as 3 `capoSuggestions` dos acordes **transpostos**, com as colunas: Capotraste (casa), Formas que você toca, e Formas fáceis (n de m).
- **URL:** `?acordes=<texto>&semitons=<n>` via `replaceState`. Um `semitons` fora de −11..11 ou que não é número vira 0, e a URL é reescrita.

Página: Como usar (colar, escolher semitons, ler o capotraste), dica (afinar meio tom abaixo é o mesmo que tocar meio tom abaixo com as mesmas formas), teoria (transpor é somar os mesmos semitons em todo acorde; o capotraste sobe a guitarra inteira), ferramenta, erro comum (transpor só a raiz e esquecer o baixo do acorde com barra; confundir "subir 1 tom" com "1 semitom"), veja também (`/campo-harmonico/`, `/afinacoes/`, `/acordes/`). `<title>` "Transpositor de acordes e guia de capotraste | Shut Up & Play".

- [ ] **Step 1: Write the failing tests:**
  - Entrada `G D/F# Em C`, +2 → o resultado mostra `A`, `E/G♯`, `F♯m` e `D`.
  - Entrada `Intro: G | Em (2x)`, +2 → `Intro:` e `(2x)` aparecem iguais e marcados "não reconhecido" (Review Focus 3).
  - Grafia `♭`, +1 sobre `C` → `D♭`; grafia `♯` → `C♯`.
  - Afinação `meio-tom-abaixo` e entrada `Eb Ab Db` com 0 semitons → a 1ª linha da tabela tem capotraste 0 e as formas `E A D` (Review Focus 5).
  - `$settings.tuning = 'drop-d'` → aparece a mensagem sobre afinações não uniformes, e o select fica em `padrao`.
  - URL `?semitons=99` → 0 e a URL reescrita.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check && npm run build` → PASS.
- [ ] **Step 5: Commit** `feat(harmony): chord transposer with capo guide`

### Task 8: Navegação e e2e

**Files:**
- Modify: `src/components/home/FirstVisit.tsx` (atalhos "Campo harmônico" e "Transpositor"), `tests/e2e/base-path.spec.ts`
- Create: `tests/e2e/harmony.spec.ts`

**Interfaces:**
- Consumes: as duas páginas (T5–T7).

- [ ] **Step 1: Write the failing e2e tests** (`harmony.spec.ts`; os 3 projetos, salvo indicação):
  - `/campo-harmonico/?tom=la&modo=menor&p=i-VI-III-VII` → mostra `Am`, `F`, `C` e `G` nos compassos e "Lá menor (Am)".
  - Clicar "+½ tom" → a URL contém `tom=si-bemol` (`preferredTonic(10,'menor')` = B♭, com 5♭ contra os 7♯ de A♯). Recarregar mantém o tom.
  - Chromium: clicar "Tocar" → nenhum erro no console e o botão fica `aria-pressed="true"`; navegar para `/acordes/` → nenhum erro no console.
  - iPhone 15: tocar num acorde do campo → o popover abre sem navegar.
  - `/transpositor/?acordes=G%20D%20Em%20C&semitons=2` → mostra `A E F♯m D` e a sugestão "Capotraste na casa 2".
  - A home (primeira visita) tem os atalhos para `/shut-up-and-play/campo-harmonico/` e `/shut-up-and-play/transpositor/`.
  - Em `base-path.spec.ts`: `/campo-harmonico/` e `/transpositor/` respondem 200, e todo link "Abrir no montador" começa com `/shut-up-and-play/campo-harmonico/?`.
- [ ] **Step 2:** Run `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar os atalhos e corrigir o que os e2e revelarem.
- [ ] **Step 4:** Run `npm test && npm run check && npm run test:e2e` (os 3 projetos) → PASS.
- [ ] **Step 5: Commit** `feat(harmony): home shortcuts and e2e coverage for harmony tools`

---

## Fora deste plano
- **Ciclo das quintas** (`/ciclo-das-quintas/`, também no item 18 do Roadmap): o plano dele reutiliza `keys.ts` (armaduras, relativos, `keyNamePt`).
- **Modos gregos no campo** (dórico, mixolídio…): ficam no plano de Escalas e Modos. Hoje `IV` no menor já cobre o empréstimo dórico como grau.
- **Modulação dentro do montador** (mudar o tom no meio da progressão): por ora só aparece como texto na teoria.
- **Swing/shuffle e compassos irregulares no loop:** ficam com o Metrônomo. O loop deste plano é 4/4 reto.
- **Backing track com baixo e bateria:** está em "Sugestões" do PROMPT.
- **Músicas de exemplo por progressão:** a lista entra quando houver músicas `verified: true` com `conceptIds` de progressão (plano de Músicas e Trilha).
- **Publicação:** o controlador dá push no fim.
