# Treino de ouvido e treinador de notas (V1 item 16) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar duas ferramentas:
- `/ouvido/`: treino livre de ouvido, com quiz de intervalos e de tipos de acorde.
- `/treinador-de-notas/`: a nota aparece na tela, a pessoa toca na guitarra e o microfone reconhece, em qualquer oitava.

**Architecture:**
- O quiz da trilha (`src/components/trail/Quiz.tsx`) já toca, pergunta, corrige e cuida do foco. A parte reutilizável vira `QuizRunner`. `Quiz` continua sendo a casca que grava a rodada do critério, e `EarTrainer` é a casca do treino livre.
- As perguntas do treino livre saem de um gerador puro com semente, `src/quiz/ear.ts`. O estado na URL fica em `src/lib/earTraining.ts`.
- O treinador de notas reaproveita `useMicPitch` (afinador). A lógica de acerto é pura e testada em `src/quiz/noteTrainer.ts`.
- As duas páginas usam `ToolPage`.

**Tech Stack:** Astro 7, React 19, TypeScript strict, nanostores, Tone.js 15 (sob demanda), pitchy, Vitest + Testing Library, Playwright. Nenhuma dependência nova.

**Spec:**
- `PROMPT.md`:
  - Roadmap item 16.
  - "Treino de ouvido: quiz de intervalos e de tipos de acorde (maior, menor, 7…), usado também para avançar na trilha."
  - "Treinador de notas com a guitarra de verdade: a nota aparece/cai na tela e a pessoa toca na guitarra; o microfone reconhece (qualquer oitava vale). Reaproveita a detecção de nota do afinador."
- `docs/arquitetura.md`: a rota `/ouvido/`. A rota `/treino/` é do item 20 e não é usada aqui.
- `docs/pesquisa/02-teoria-e-trilha.md`: os conjuntos por nível (5J × 8ª; 3m × 3M × 4J × 5J; tríades; tétrades).

## Global Constraints

- **Interface:** 100% em pt-BR, segunda pessoa, frases curtas. Todo link interno usa `url()`. ♯/♭ em unicode na tela. Contraste AA ≥ 4,5:1. Áreas de toque ≥ 44×44 px. Sem rolagem horizontal a 320 px.
- **Cor nunca é o único sinal:** certo e errado têm texto ou símbolo.
- **Movimento:** com `[data-reduced-motion="true"]` a nota não cai; o tempo aparece só em número.
- **Nada depende do ouvido do desenvolvedor.** A resposta certa sai do código (MIDI). Nenhum texto pede para conferir a correção de ouvido.
- **Estado na URL:** valor padrão não aparece. Parâmetro inválido cai no padrão e a URL é reescrita sem ele (`replaceSearch`). A URL só é lida depois de montar, para o HTML do servidor e a hidratação baterem.
- **Trilha intacta:** os ids, as notas gravadas e o comportamento do `Quiz` da trilha não mudam. `tests/unit/components/Quiz.test.tsx` passa sem edição.
- **O treino livre não grava nada** em `localStorage` e não conta como critério da trilha. A página diz isso e leva à trilha.
- **Microfone:**
  - Só liga por clique da pessoa. Desliga ao parar, ao acabar a rodada, ao sair da página e em aba oculta.
  - O aviso "O som do microfone é analisado no seu aparelho e não sai dele." fica junto do botão.
  - O treinador de notas nunca toca som: o alto-falante acertaria a nota sozinho.
- **Afinador intacto:** o comportamento do `Tuner` não muda.
- **Ambiente e commits:**
  - Node 24: `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
  - Só o usuário como autor: sem `Co-Authored-By` e sem menção ao Claude. Não dar push.
  - e2e com `PW_PORT=44xx`. As 6 falhas antigas do iPhone 15 em `audio.spec` e `home.spec` estão fora do escopo.

## Review Focus

1. **A leitura velha do microfone.** `useMicPitch` segura `freq` por 2 s depois que a corda para. Um estalo curto não pode virar acerto, e a nota que ainda soa da pergunta anterior não pode aparecer como erro na seguinte. Testes na Tarefa 3.
2. **Trocar opções no meio da rodada.** A rodada antiga é descartada, o som pendente não libera botões da nova, e nada quebra. Teste na Tarefa 2.
3. **Seleção com menos de 2 itens.** Não existe quiz de uma opção só: o último par não pode ser desmarcado, e uma URL com 1 item válido cai no padrão. Testes nas Tarefas 1 e 2.
4. **Aba oculta ou microfone cortado no meio da rodada.** O relógio para, a rodada não é perdida e aparece "Continuar". Teste na Tarefa 3.
5. **Guitarra desafinada ou com outro Lá de referência.** A comparação usa o `a4` das preferências e a nota mais próxima. Longe do centro, a página sugere o afinador. Teste na Tarefa 3.

---

### Task 1: Gerador de perguntas e estado na URL

**Files:**
- Create: `src/quiz/ear.ts`, `src/lib/earTraining.ts`
- Modify: `src/quiz/types.ts`
- Test: `tests/unit/quiz/ear.test.ts`, `tests/unit/lib/earTraining.test.ts`

**Interfaces:**
- Consumes: `makeRng`, `randInt`, `pick` de `src/quiz/rng.ts`; `INTERVALS`, `getInterval`, `intervalNote`, `ROOTS`, `chordNotes`, `chordNamePt`, `notePt`, `toPitchClass` de `src/theory`.
- Produces:
  - `types.ts`: `export interface QuizAudio { midis: number[]; mode: 'sequence' | 'together' }`; `QuizQuestion.audio?: QuizAudio`; novo campo opcional `optionAudio?: Record<string, QuizAudio>` (som de cada opção, com a mesma nota de partida).
  - `earTraining.ts`:
    - `export type EarMode = 'intervalos' | 'acordes'`
    - `export type EarSound = 'subindo' | 'descendo' | 'juntas'`
    - `export const EAR_CHORDS = ['maior', 'menor', 'dim', 'aum', '7', '7m', 'm7', 'm7b5'] as const`
    - `export interface EarOptions { mode: EarMode; items: string[]; sound: EarSound }`
    - `export const DEFAULT_ITEMS: Record<EarMode, readonly string[]>`: intervalos = `quinta-justa, oitava`; acordes = `maior, menor`.
    - `export const DEFAULT_EAR: EarOptions` (intervalos, subindo).
    - `export const EAR_PRESETS: Record<EarMode, readonly { id: string; label: string; items: readonly string[] }[]>`
    - `export function earItemIds(mode: EarMode): readonly string[]` na ordem canônica (`INTERVALS` ou `EAR_CHORDS`).
    - `export function readEarParams(search: string): { options: EarOptions; canonicalSearch: string | null }`: `null` quando a URL já está canônica.
    - `export function earSearch(o: EarOptions): string`: `''` no padrão.
    - `export function earPath(o: Partial<EarOptions>): string`: `/ouvido/` + busca, sem a base.
  - `ear.ts`:
    - `export function earOptionLabel(mode: EarMode, id: string): string`
    - `export function buildEarQuiz(o: EarOptions, count: number, rng: () => number): QuizQuestion[]`. Lança `Error` com menos de 2 itens.

**Regras:**
- **URL:** `?modo=acordes&itens=maior,menor,7&som=descendo`. `itens` na ordem canônica, sem repetição; ids desconhecidos são ignorados; menos de 2 válidos = padrão do modo. `som` só existe em `intervalos` e some quando é `subindo`. Parâmetros alheios são preservados (siga `bluesForm.ts`).
- **Presets:**

  | modo | id | label | itens |
  |---|---|---|---|
  | intervalos | `quinta-oitava` | 5ª e 8ª | quinta-justa, oitava |
  | intervalos | `tercas` | 3ª menor e 3ª maior | terca-menor, terca-maior |
  | intervalos | `pentatonica` | 3ªs, 4ª e 5ª | terca-menor, terca-maior, quarta-justa, quinta-justa |
  | intervalos | `todos` | Todos | os 12 |
  | acordes | `maior-menor` | Maior e menor | maior, menor |
  | acordes | `com-setima` | Maior, menor e 7 | maior, menor, 7 |
  | acordes | `triades` | Tríades | maior, menor, dim, aum |
  | acordes | `tetrades` | Tétrades | 7, 7m, m7, m7b5 |

- **Opções da pergunta:** todos os itens escolhidos, sempre na ordem canônica (a posição fixa ajuda a aprender).
- **Intervalos:** nota grave entre MIDI 45 e 60. `subindo` = `[grave, aguda]`, `descendo` = `[aguda, grave]` em `sequence`; `juntas` = `together`.
- **Acordes:** fundamental entre MIDI 48 e 59, posição fechada, `together`. As alturas saem de `chordNotes` (classes de altura empilhadas para cima), sem tabela nova.
- **Nomes das opções de acorde:** "Maior", "Menor", "Diminuto", "Aumentado", "Com sétima (7)", "Sétima maior (7M)", "Menor com sétima (m7)", "Meio-diminuto (m7♭5)". De intervalo: o `name` de `INTERVALS`.
- **Prompt:** "Que intervalo é este?" e "Que tipo de acorde é este?".
- **`explanation`:** intervalo: "Quinta justa: 7 semitons, de Lá a Mi." (em `descendo`, "de Mi a Lá"; em `juntas`, "Lá e Mi"). "1 semitom" no singular. Acorde: "Lá menor com sétima: Lá, Dó, Mi e Sol."
- **`id`** único por nota de partida + item. Nenhuma repetição na rodada, e nunca a mesma resposta 4 vezes seguidas.

- [ ] **Step 1: Testes que falham.**
  - Para sementes 1–100 e cada preset × som: 10 perguntas, ids únicos, `answer` está em `options`, opções na ordem canônica, o intervalo em semitons entre os MIDI bate com a resposta, `optionAudio` tem uma entrada por opção e `optionAudio[answer]` é igual a `audio`.
  - Acordes: `7` com fundamental 48 = `[48, 52, 55, 58]`; `m7b5` = `[48, 51, 54, 58]`; `aum` = `[48, 52, 56]`.
  - `som: 'descendo'`: o primeiro MIDI é o maior. Nenhuma sequência de 4 respostas iguais.
  - URL: ida e volta de cada preset; `?itens=oitava` cai no padrão e devolve `canonicalSearch`; `?itens=oitava,quinta-justa` canoniza a ordem (e vira vazio, por ser o padrão); `?modo=acordes&som=descendo` perde o `som`; `?utm=x` fica.
- [ ] **Step 2:** Rode e veja falhar. **Step 3:** Implemente. **Step 4:** `npx vitest run` e `npx astro check` limpos.
- [ ] **Step 5:** Commit `feat(ear): free ear-training questions and URL state`

### Task 2: `QuizRunner` e a ilha `EarTrainer`

**Files:**
- Create: `src/components/quiz/QuizRunner.tsx`, `src/components/quiz/QuizRunner.module.css` (o CSS do quiz muda de lugar), `src/components/ear/EarTrainer.tsx`, `src/components/ear/EarTrainer.module.css`
- Modify: `src/components/trail/Quiz.tsx` (vira casca), `src/components/trail/Quiz.module.css` (só o que sobrar, ou some)
- Test: `tests/unit/components/EarTrainer.test.tsx`; `Quiz.test.tsx` **sem edição**

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `export interface RoundResult { correct: number; total: number; wrong: { question: QuizQuestion; answer: string | null }[] }`
  - `export function QuizRunner(props: { build: (rng: () => number) => QuizQuestion[]; onFinish?: (r: RoundResult) => void; preloadAudio?: boolean; status?: ReactNode; renderResult?: (r: RoundResult) => ReactNode }): JSX.Element`
  - `export function EarTrainer(): JSX.Element`
  - `Quiz.tsx` continua exportando `Quiz`, `QuizProps` e `AUDIO_FAILED_MESSAGE`.

**Comportamento:**
- **QuizRunner:** tudo o que o `Quiz` faz hoje (foco, teclado, tempo, token, pedido agrupado). Duas diferenças:
  - Teclas numéricas de 1 a 9, conforme o número de opções. O número do botão só aparece nas 9 primeiras.
  - Resposta errada numa pergunta com `optionAudio`: aparece "Ouvir a sua resposta: Quarta justa" e "Ouvir a certa: Quinta justa", para comparar. Esses botões nunca mudam a resposta nem roubam o foco de "Próxima".
- **EarTrainer:**
  - Grupo "O que treinar": Intervalos | Acordes (`aria-pressed`).
  - Grupo "Conjuntos": os presets do modo; o preset igual à seleção fica pressionado.
  - `<details>` "Escolher um por um": um botão por item. Com 2 marcados, os marcados ficam `aria-disabled` com a dica "Escolha pelo menos 2."
  - Grupo "Como tocar" só em intervalos: Subindo | Descendo | Juntas.
  - Mudou uma opção: a URL muda e a rodada em andamento é descartada (remonte o runner com `key`).
  - Rodada de 10. No fim: "Você acertou N de 10" e, se houve erro, "Para treinar mais:" com cada item errado uma vez, quantas vezes errou e link para `/intervalos/<id>/` ou `/acordes/la/<tipo>/` (use os helpers de rota que existem).
  - Aviso do iPhone (`shouldShowIosNotice`/`dismissIosNotice`), como no afinador.

- [ ] **Step 1: Testes que falham.** Troca de modo, preset e som na URL; URL válida lida ao montar; URL inválida reescrita; não dá para ficar com 1 item; trocar opção no meio da rodada volta para "Começar rodada" e o som atrasado da antiga não libera nada; erro mostra os dois botões de comparar e cada um chama `playNotes` com as notas certas; resumo final agrupa os erros e liga para as páginas; nada é gravado em `localStorage`.
- [ ] **Step 2:** Veja falhar. **Step 3:** Extraia o runner com `Quiz.test.tsx` verde, depois a ilha. **Step 4:** `npx vitest run` e `npx astro check` limpos.
- [ ] **Step 5:** Commit `feat(ear): reusable quiz runner and EarTrainer island`

### Task 3: Treinador de notas com microfone

**Files:**
- Create: `src/quiz/noteTrainer.ts`, `src/lib/noteTrainerParams.ts`, `src/components/tuner/micMessages.ts`, `src/components/ear/NoteTrainer.tsx`, `src/components/ear/NoteTrainer.module.css`
- Modify: `src/components/tuner/useMicPitch.ts` (opção nova), `src/components/tuner/Tuner.tsx` (importa as mensagens)
- Test: `tests/unit/quiz/noteTrainer.test.ts`, `tests/unit/lib/noteTrainerParams.test.ts`, `tests/unit/components/NoteTrainer.test.tsx`, `tests/unit/components/useMicPitch.test.tsx`

**Interfaces:**
- Consumes: `freqToNote`, `toPitchClass`, `spellPitchClass`, `notePt`, `noteSymbol`; `$settings` (`a4`, `tuning`, `leftHanded`); `Fretboard`; `isMotionReduced`.
- Produces:
  - `useMicPitch(opts?: { onReading?: (freq: number | null, now: number) => void })`: chamado a cada quadro com a saída do suavizador, **sem** o `HOLD_MS`. Guarde em ref: trocar a função não reinicia o microfone. Sem `opts`, nada muda.
  - `noteTrainer.ts`:
    - `export type NoteSet = 'naturais' | 'todas'`
    - `export function buildDeck(set: NoteSet, count: number, rng: () => number): PitchClass[]`: embaralha o conjunto inteiro antes de repetir, e nunca duas iguais seguidas.
    - `export const MATCH_HOLD_MS = 150` e `export const FAR_CENTS = 30`
    - `export type Heard = { pc: PitchClass; cents: number }`
    - `export function createNoteMatcher(a4: A4): { setTarget(pc: PitchClass): void; push(freq: number | null, now: number): { matched: boolean; heard: Heard | null } }`
  - `noteTrainerParams.ts`: `NoteTrainerOptions { set: NoteSet; seconds: 0 | 10 | 6 | 4 }`, `DEFAULT_NOTE_TRAINER` (`naturais`, `0` = sem tempo), `readNoteTrainerParams`, `noteTrainerSearch`. URL `?notas=todas&tempo=6`.
  - `export function NoteTrainer(): JSX.Element`

**Regras do acerto (`createNoteMatcher`):**
- Acerta quando a classe de altura mais próxima é a do alvo por `MATCH_HOLD_MS` seguidos. Qualquer oitava vale. `null` ou outra nota zera a contagem.
- `setTarget` zera a contagem e guarda a nota que acabou de acertar: enquanto ela seguir soando sem interrupção, `heard` é `null`. Depois de um `null` ou de outra nota, volta ao normal.
- `heard` só aparece com a mesma nota por `MATCH_HOLD_MS`. Nota errada não tira ponto: só informa.

**Tela:**
- Opções: "Notas" (Naturais | Com ♯ e ♭) e "Tempo por nota" (Sem tempo | 10 s | 6 s | 4 s). Mudar descarta a rodada.
- "Ativar microfone e começar" liga o microfone; a rodada de 10 só começa com o estado `ouvindo`. Erros usam as mensagens do afinador e "Tentar de novo".
- Durante: "Nota 3 de 10"; a nota grande com símbolo e nome ("F♯/G♭" e "Fá sustenido ou Sol bemol" nas pretas); "Você tocou Fá" quando a nota ouvida é outra; "Mostrar no braço" abre o `Fretboard` com todas as posições da nota até a casa 12 na afinação escolhida; "Pular"; "Parar".
- Acertou: "Certo! ✓" por 800 ms e vem a próxima. Com tempo, acabou o prazo: "Era Fá" por 1500 ms e vem a próxima.
- Com tempo, a nota desce por uma pista até uma linha no fim do prazo, e o número de segundos aparece. Com movimento reduzido, só o número.
- Com `|cents| > FAR_CENTS` em 3 acertos da rodada: "Sua guitarra parece desafinada." com link para `/afinador/`.
- Microfone caiu no meio (aba oculta): o relógio para e aparece "Microfone parado." com "Continuar", que religa e segue da mesma nota com o prazo cheio.
- Fim: "Você acertou N de 10", quantas com ajuda do braço, e as notas que faltaram, cada uma uma vez. Pular e prazo estourado não contam como acerto. O microfone desliga. "Nova rodada".
- A nota nova e o resultado são anunciados numa região `role="status"`; o segundo a segundo não.

- [ ] **Step 1: Testes que falham.**
  - Matcher: Lá em 110, 220 e 440 Hz acerta; 100 ms de Lá + `null` + 100 ms não acerta; com `a4 = 432`, 432 Hz é Lá com 0 cents; a nota do acerto anterior soando não vira `heard`; depois de `null`, vira.
  - Deck: 1–100 sementes; `naturais` em 10 tem as 7 nas 7 primeiras; nenhuma igual seguida, inclusive na emenda.
  - `useMicPitch`: `onReading` recebe `null` logo que o suavizador perde a nota, com `freq` ainda segurado; sem `opts`, os testes atuais passam.
  - Componente (com `useMicPitch` simulado): acerto avança; nota errada informa e não avança; pular conta como não acerto; prazo estoura e avança; microfone cai, o relógio para e "Continuar" retoma a mesma nota; desmontar no meio dos 800 ms não gera erro; opção na URL; movimento reduzido sem animação; o fim chama `stop()`.
- [ ] **Step 2:** Veja falhar. **Step 3:** Implemente. **Step 4:** `npx vitest run` e `npx astro check` limpos.
- [ ] **Step 5:** Commit `feat(ear): note trainer with the microphone`

### Task 4: Páginas, navegação, ligações e e2e

**Files:**
- Create: `src/pages/ouvido/index.astro`, `src/pages/treinador-de-notas/index.astro`, `tests/e2e/ear.spec.ts`
- Modify: `ToolPage.astro`, `BottomNav.astro`, `FirstVisit.tsx`, `src/pages/intervalos/[intervalo].astro`, `src/pages/afinador/index.astro`, conceitos, `integrity.test.ts`, `layout.spec.ts`, `base-path.spec.ts`

**Conteúdo:**
- As duas páginas usam `ToolPage` com os blocos Como usar, Dica, Teoria para iniciante, Erro comum e Veja também, e `<noscript>`. Ilhas com `client:load`.
- `/ouvido/`: título "Treino de ouvido". Diz que o treino livre não conta para a trilha e leva às trilhas de Ouvido dos níveis publicados (`PUBLISHED_LEVELS`). A dica usa as músicas de referência da página de intervalos, com link, sem citar música nova.
- `/treinador-de-notas/`: título "Treinador de notas". Explica que qualquer oitava vale, que uma nota de cada vez funciona melhor, e que o microfone não sabe em qual corda você tocou.
- `ToolPage`: entram "Treino de ouvido" e "Treinador de notas" depois de Blues, com `current` próprio. `BottomNav`: os dois caminhos no `match` de Ferramentas. `FirstVisit`: "Treino de ouvido" ("Reconheça intervalos e acordes pelo som.") e "Treinador de notas" ("A nota aparece, você toca e o microfone confere.").
- Página de intervalo: link "Treinar este intervalo de ouvido" para `earPath` com ele e a quinta justa (na quinta justa, com a oitava). Afinador: "Veja também" ganha o treinador.
- Conceitos: `notas-nas-cordas-6-e-5` e `notas-naturais-e-semitons` ganham `tool: "treinador-de-notas"`. O verificador de `tool` aceita `ouvido?<query canônica>` e `treinador-de-notas?<query canônica>`.

- [ ] **Step 1: e2e** (`ear.spec.ts`).
  - Sem JS, as duas páginas mostram o h1, o texto e o aviso do `noscript`.
  - `/ouvido/`: escolher Acordes e "Maior, menor e 7" muda a URL; uma rodada inteira pelo teclado chega ao resultado (som real ou simulado como os specs atuais fazem); um estilo calculado do CSS da ilha está aplicado no build.
  - `/treinador-de-notas/` no chromium, com `a2-110hz.wav` como microfone falso (veja `tuner.spec.ts`): "Pular" até aparecer Lá; aí acerta sozinho e avança. Sem tempo, naturais.
  - Microfone negado: mensagem do afinador e "Tentar de novo".
  - 320 px sem rolagem horizontal, inclusive com os 12 intervalos na pergunta. "Ferramentas" com `aria-current` nas duas rotas. Todos os links com o base path e respondendo 200.
- [ ] **Step 2: Verificação completa.** `npm test`, `npx astro check`, `npx astro build` (342 páginas ou mais) e `PW_PORT=44xx npx playwright test`.
- [ ] **Step 3:** Commit `feat(ear): ear-training and note-trainer pages, navigation and e2e`
