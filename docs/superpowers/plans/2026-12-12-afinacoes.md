# Afinações (MVP 7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Catálogo de afinações publicado: `/afinacoes/` e uma página estática por afinação (`/afinacoes/[id]/`). Cada página mostra as notas das cordas, como chegar nela a partir da padrão, o aviso de cordas mais grossas, a enarmonia (Drop C♯ = Drop D♭), alguns acordes já recalculados para ela e as músicas verificadas que a usam. Antes disso, corrige a pendência do plano de Acordes em que um link compartilhado com `?afinacao=` trocava a afinação salva do visitante.

**Architecture:** Os dados de cada afinação continuam em `src/theory/tunings.ts`, a fonte única dos IDs. O texto didático vem de uma Content Collection nova (`tuningTexts`, YAML validado por Zod), uma entrada por `TuningId`. O passo a passo "da padrão para cá" é calculado por uma função pura nova (`retuneSteps`). As partes interativas são ilhas pequenas: ouvir cada corda solta (reusa `playStrum`) e usar esta afinação no site (grava `$settings.tuning`). O `<Acorde>` ganha uma prop opcional `tuning` para mostrar o desenho numa afinação fixa.

**Tech Stack:** Astro 7, React 19, TypeScript strict, nanostores, Vitest + Testing Library (happy-dom), Playwright (chromium, iPhone 15, Pixel 8).

**Spec:** `PROMPT.md` ("Afinações" nas Obrigatórias, linhas ~78–83; Roadmap item 7; "Padrão de toda ferramenta") e `docs/arquitetura.md` (§ do catálogo de afinações, rotas `/afinacoes/` e `/afinacoes/[id]/`). Pendência herdada do plano de Acordes: "a `?afinacao=` de um link compartilhado sobrescreve `$settings.tuning`; corrigir antes de qualquer plano que leia `$settings.tuning` como a afinação do visitante".

## Global Constraints

- Continua valendo tudo da Fundação e de Acordes:
  - interface 100% pt-BR;
  - base `/shut-up-and-play`, com todo link interno via `url()`;
  - sem kit de UI;
  - ♯/♭ em unicode na tela;
  - contraste AA ≥ 4,5:1;
  - toques ≥ 44×44 px;
  - `[data-reduced-motion="true"]` desliga animações.
- Node 24: rode `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
- **Commits:** só o usuário como autor, sem `Co-Authored-By` e sem mencionar o Claude. Não dar push: o controlador publica.
- **As 15 afinações** são os `TUNING_IDS` de `src/theory/tunings.ts`, sem criar nem renomear IDs. Aliases: `mi-bemol` → `meio-tom-abaixo`, `um-tom-abaixo` → `d-padrao`, `drop-d-bemol` → `drop-c-sustenido`.
- **Corda 1 é a mais aguda** (convenção brasileira). `Tuning.strings` vai da mais grave para a mais aguda, então a corda número `n` é `strings[strings.length - n]`.
- **Músicas:** só as de `songs` com `verified: true`. Sem letras. Os textos das afinações não citam músicas nem artistas; podem citar gêneros.
- **Nada de verificação de ouvido.** O botão de ouvir a corda é uma ferramenta para o visitante, não uma conferência feita por nós.
- Drop B, Drop A, Dó padrão, Si padrão, Drop C e 7 cordas em Lá têm `heavierStrings: true` e mostram o aviso de cordas mais grossas.

## Review Focus

1. **Link compartilhado não troca a afinação salva.** Quem tem `drop-d` salvo e abre `/acordes/la/menor/?afinacao=open-g` vê Open G nessa página. `$settings.tuning` continua `drop-d`, e outra página de acorde sem query mostra Drop D. → teste na Tarefa 1.
2. **URL de alias:** `/afinacoes/drop-d-bemol/`, `/afinacoes/mi-bemol/` e `/afinacoes/um-tom-abaixo/` não dão 404. Elas levam à página canônica e a página tem `<link rel="canonical">` para o ID canônico. → testes na Tarefa 4 e e2e na Tarefa 5.
3. **7 cordas a partir da padrão:** a corda 7 não existe na padrão. O passo a passo diz "corda extra (7ª): Si" sem quebrar e sem pedir para afinar uma corda que não existe. → teste na Tarefa 2.
4. **Os chips de acorde da página de uma afinação mostram essa afinação**, não a do site. Na página de Drop D, o chip "D5" mostra o desenho de Drop D, mesmo com `$settings.tuning = 'padrao'`. O link "Ver acorde completo" leva `?afinacao=drop-d`. → teste na Tarefa 4.
5. **Ouvir a corda com o áudio falhando** (amostras bloqueadas): aparece o aviso de áudio que o site já usa, o resto da página segue funcionando e não há erro no console. → teste na Tarefa 4 (unitário, engine mockado) e e2e na Tarefa 5.

---

### Task 1: A afinação do link não sobrescreve a afinação salva

**Files:**
- Modify: `src/components/chord/ChordExplorer.tsx`, `src/components/chord/TuningSelect.tsx` (se precisar de `value`/`onChange` controlados)
- Test: `tests/unit/components/ChordExplorer.test.tsx`, `tests/e2e/chords.spec.ts`

**Interfaces:**
- Produces: `TuningSelect` aceita props opcionais `{ value?: TuningId; onChange?: (id: TuningId) => void }`. Sem props, continua lendo e escrevendo `$settings` (o uso atual não muda).
- `ChordExplorer` passa a ter a afinação da página em estado local:
  - No mount, `resolveTuningParam(location.search, $settings.get().tuning)`.
  - Se `canonicalSearch !== null`, chama `replaceState`, como hoje.
  - Se a URL não tem `?afinacao=` e a afinação salva não é `padrao`, escreve `?afinacao=<salva>` com `replaceState`, para o link copiado levar a afinação.
  - **Só uma escolha explícita** (trocar o select, ou o botão "Ver na afinação padrão") grava em `$settings.tuning` e na URL.

- [ ] **Step 1: Write the failing tests** (`ChordExplorer.test.tsx`):
  - `$settings.tuning='drop-d'`, URL `?afinacao=open-g` → select em Open G; `$settings.get().tuning === 'drop-d'`.
  - Mesmo caso, depois trocar o select para `drop-c` → `$settings.get().tuning === 'drop-c'` e `location.search === '?afinacao=drop-c'`.
  - `$settings.tuning='drop-d'`, URL sem query → select em Drop D e `location.search === '?afinacao=drop-d'`.
  - `$settings.tuning='padrao'`, URL sem query → `location.search === ''`.
  - Os testes atuais de alias (`drop-d-bemol` → `drop-c-sustenido`) e de valor inválido (`xyz` → afinação salva, query removida) continuam passando sem mudar o que verificam, exceto onde esperavam que a URL gravasse em `$settings`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/components/ChordExplorer.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar. A afinação efetiva da página vem de `useState`, inicializado em `useLayoutEffect` para não piscar. O select passa `value`/`onChange` ao `TuningSelect`.
- [ ] **Step 4:** Em `chords.spec.ts` (chromium):
  - Gravar `drop-d` pelo select em `/acordes/la/menor/`.
  - Abrir `/acordes/do/maior/?afinacao=open-g` → select em Open G.
  - Abrir `/acordes/re/maior/` → select em Drop D e URL `?afinacao=drop-d`.
  - Run `npm test && npm run check && npx playwright test tests/e2e/chords.spec.ts --project=chromium` → PASS.
- [ ] **Step 5: Commit** `fix(chords): a tuning from the URL no longer overwrites the saved tuning`

### Task 2: Passo a passo para afinar e rotas de afinação

**Files:**
- Create: `src/theory/retune.ts`, `src/lib/tuningRoutes.ts`
- Modify: `src/theory/index.ts` (exportar `retune`)
- Test: `tests/unit/theory/retune.test.ts`, `tests/unit/lib/tuningRoutes.test.ts`

**Interfaces:**
- Produces (em `src/theory/retune.ts`):
  ```ts
  export interface RetuneStep {
    stringNumber: number;          // 1 = mais aguda
    from: string | null;           // nota na afinação de origem, ex. 'Mi'; null = corda que não existe na origem
    to: string;                    // nota na afinação de destino, ex. 'Ré'
    semitones: number;             // destino − origem em MIDI; 0 quando from é null
    action: 'manter' | 'afrouxar' | 'apertar' | 'extra';
    text: string;                  // frase pronta em pt-BR
  }
  export function retuneSteps(from: Tuning, to: Tuning): RetuneStep[]; // ordem: da corda mais grave (maior número) para a 1
  export function describeInterval(semitones: number): string;          // 1 → 'meio tom', 2 → '1 tom', 3 → '1 tom e meio', 4 → '2 tons', 5 → '2 tons e meio'…
  ```
  - As notas saem em nome PT (`Mi`, `Ré`, `Dó♯`, `Mi♭`), com a grafia `spelling` de cada afinação. Reuse os helpers de `notes.ts` que já dão nome PT a uma nota.
  - Cordas são casadas pelo número (corda 1 com corda 1). Se o destino tem mais cordas que a origem, as que sobram são `action: 'extra'`.
  - Se a origem tem mais cordas que o destino (7 → 6), as sobras não entram, e a primeira linha avisa: `text: 'Tire ou ignore a corda 7.'` com `action: 'extra'` e `to: ''`.
- Textos exatos:
  - `manter`: `Corda 6: fica em Mi.`
  - `afrouxar`: `Corda 6: afrouxe 1 tom, de Mi para Ré.`
  - `apertar`: `Corda 3: aperte meio tom, de Sol para Sol♯.`
  - `extra`: `Corda 7 (extra): Si.`
- Produces (em `src/lib/tuningRoutes.ts`):
  - `tuningPath(id: TuningId): string` → `url('/afinacoes/<id>/')`.
  - `tuningStaticPaths(): { params: { id: string }; props: { tuningId: TuningId; alias: boolean } }[]` → 15 canônicas + 3 aliases (18 entradas). Cada alias leva no `tuningId` o ID canônico.

- [ ] **Step 1: Write the failing tests:**
  - `retuneSteps(padrao, drop-d)`:
    - 6 passos;
    - corda 6 é `afrouxar`, `semitones -2`, `text 'Corda 6: afrouxe 1 tom, de Mi para Ré.'`;
    - as cordas 5..1 são `manter`.
  - `retuneSteps(padrao, meio-tom-abaixo)` → as 6 cordas são `afrouxar`, com `-1`. A corda 1 vai de `Mi` para `Mi♭` (grafia flat).
  - `retuneSteps(padrao, open-g)` → cordas 6, 5 e 1 `afrouxar` 1 tom; cordas 4, 3 e 2 `manter`.
  - `retuneSteps(padrao, padrao)` → todas `manter`.
  - `retuneSteps(padrao, 7-cordas-padrao)` → 7 passos. O primeiro é `{ stringNumber: 7, action: 'extra', from: null, to: 'Si' }`, e as cordas 6..1 são `manter`.
  - `retuneSteps(7-cordas-padrao, padrao)` → o primeiro passo tem o texto `'Tire ou ignore a corda 7.'`.
  - `retuneSteps(drop-d, padrao)` → corda 6 `apertar` 1 tom.
  - `describeInterval`: `1→'meio tom'`, `2→'1 tom'`, `3→'1 tom e meio'`, `4→'2 tons'`, `7→'3 tons e meio'`.
  - `tuningStaticPaths().length === 18`. A entrada `drop-d-bemol` tem `{ tuningId:'drop-c-sustenido', alias:true }`.
  - `tuningPath('drop-d') === '/shut-up-and-play/afinacoes/drop-d/'`.
- [ ] **Step 2:** Run os dois arquivos → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(tunings): retune steps from standard and tuning routes`

### Task 3: Textos das 15 afinações (coleção `tuningTexts`)

**Files:**
- Create: `src/content/tunings/<TuningId>.yaml` × 15 (nome do arquivo = `TuningId`)
- Modify: `src/content/schemas.ts` (`tuningTextSchema`), `src/content.config.ts` (coleção `tuningTexts`, base `src/content/tunings`), `tests/unit/content/integrity.test.ts`, `src/content/concepts/drop-d.mdx` (tirar a frase provisória "O texto completo vem na etapa de Afinações.")
- Test: `tests/unit/content/schemas.test.ts`

**Interfaces:**
- Produces: `tuningTextSchema`, com todos os campos de texto em pt-BR, cada um com no máximo 400 caracteres:
  - `summary`: 1 frase. Usado como `description` da página.
  - `sound`: como soa, 1–2 frases.
  - `styles`: em que estilos aparece, 1–2 frases, com gêneros e sem artistas.
  - `howTo`: o "Como usar" da página, 2–4 frases. Explica o que fazer com o afinador e em que ordem.
  - `tip`: 1 frase.
  - `commonMistake`: 1–2 frases.
  - `enharmonic?`: só em `drop-c-sustenido`. Explica que Drop C♯ e Drop D♭ são a mesma afinação com dois nomes, como C♯ e D♭ são a mesma tecla do piano.
  - `conceptIds?`: IDs da coleção `concepts`.
  - `related`: `TuningId[]`, tipado como `TuningId[]` (não `string[]`), com 1 a 4 itens.

Conteúdo:
- Tom de professor para iniciante, com frases curtas.
- Fontes: PROMPT "Afinações" e `docs/pesquisa/02-teoria-e-trilha.md`, `03`, `07`.
- Termos explicados na primeira vez em que aparecem: "afrouxar = a nota fica mais grave", "semitom = 1 casa".
- Nas afinações com `heavierStrings: true`, `tip` ou `commonMistake` falam das cordas mais grossas e da regulagem.
- Nas abertas, citar slide e o acorde maior com as cordas soltas.
- Em `7-cordas-padrao` e `7-cordas-la`, dizer que a interface usa 6 cordas por padrão e que esta afinação pede uma guitarra de 7 cordas.

- [ ] **Step 1: Write the failing tests:**
  - `schemas.test.ts`:
    - sem `sound` → erro;
    - `related: ['xyz']` → erro;
    - um texto com 401 caracteres → erro;
    - `related: []` → erro.
  - `integrity.test.ts`:
    - exatamente 1 arquivo para cada um dos 15 `TUNING_IDS`, e nenhum outro;
    - `enharmonic` presente só em `drop-c-sustenido`;
    - todo `conceptIds` e todo `related` resolve;
    - nenhuma afinação lista a si mesma em `related`.
  - Teste de tipo (`expectTypeOf`): `related` é inferido como `TuningId[]`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Esquema, coleção, os 15 textos e o ajuste em `drop-d.mdx`.
- [ ] **Step 4:** Run `npm test && npm run check && npm run build` → PASS.
- [ ] **Step 5: Commit** `feat(content): beginner texts for the 15 tunings`

### Task 4: Página de cada afinação `/afinacoes/[id]/`

**Files:**
- Create:
  - `src/pages/afinacoes/[id].astro`
  - `src/components/tuning/OpenStrings.tsx` + `.module.css`
  - `src/components/tuning/UseTuningButton.tsx`
  - `src/audio/messages.ts`
- Modify:
  - `src/components/chord/ChordPopover.tsx`, `src/components/chord/Acorde.astro`: prop opcional `tuning`.
  - `src/components/chord/ChordCard.tsx`: usa `AUDIO_FAILED_MESSAGE`.
  - `src/components/layout/BaseLayout.astro`, só se precisar aceitar `canonicalPath` para as páginas de alias.
- Test: `tests/unit/components/OpenStrings.test.tsx`, `tests/unit/components/UseTuningButton.test.tsx`, `tests/unit/components/ChordPopover.test.tsx`

**Interfaces:**
- Consumes:
  - `retuneSteps`, `describeInterval`, `tuningPath` e `tuningStaticPaths` (Tarefa 2);
  - a coleção `tuningTexts` (Tarefa 3);
  - `getTuning`, `tuningLabel`, `TUNINGS` e `playStrum` (`src/audio/engine.ts`), que recebe eventos `StrumEvent` de uma corda só;
  - o aviso de áudio que o `ChordCard` já usa quando `playStrum` devolve `{ ok:false }` ("Não foi possível carregar o áudio. O diagrama continua funcionando."). Hoje é texto inline em `ChordCard.tsx`. Mova-o para a constante `AUDIO_FAILED_MESSAGE` em `src/audio/messages.ts` e use-a nos dois lugares, sem copiar o texto. No `OpenStrings`, a frase vira "Não foi possível carregar o áudio. As notas das cordas continuam aqui." Por isso `messages.ts` exporta as duas, com o começo comum numa constante. O aviso do iPhone (`shouldShowIosNotice`) também aparece no `OpenStrings`.
- Produces:
  - `ChordPopover` props `{ symbol: string; label?: string; tuning?: TuningId }`. Quando há `tuning`, ele substitui `$settings.tuning` no desenho e no link, que vira `chordPath(..., tuning)`. `Acorde.astro` repassa `tuning`, e o fallback SSR usa o mesmo href.
  - `OpenStrings` props `{ tuningId: TuningId }`. É uma lista das cordas, da 1 (mais aguda) até a última, cada uma com o número, a nota em PT e o botão "Ouvir corda N" (≥ 44 px). Respeita `$settings.leftHanded` só na ordem visual horizontal, se houver; as notas e os números não mudam.
  - `UseTuningButton` props `{ tuningId: TuningId }`. Mostra "Usar esta afinação no site" e grava `$settings.tuning`. Quando a afinação já é a do site, mostra "Esta é a afinação do site" com `aria-pressed="true"`.

Página (`.astro`, estática; ordem conforme o PROMPT):
- `h1` = `name`, com `tuningLabel` logo abaixo, da corda grave para a aguda (ex.: `D A D G B E`).
- "Como usar" (`howTo`) e "Dica" (`tip`).
- "As cordas" (`OpenStrings`, `client:only="react"`, com fallback estático da lista sem botões).
- "Da padrão para cá": lista ordenada com o `text` de cada `retuneSteps(padrao, esta)`. Na própria padrão, a seção diz "Esta é a afinação de referência: as outras partem dela."
- Aviso de cordas mais grossas quando `heavierStrings`, num bloco `role="note"`.
- "Mesmo som, outro nome" (`enharmonic`), quando existe.
- "Como soa" (`sound`) e "Onde aparece" (`styles`).
- "Acordes nesta afinação": chips `<Acorde s={…} tuning={id} />` para `${raizDaCordaMaisGrave}5`, `Em`, `Am`, `C`, `G` e `D`, sem repetir. A raiz da corda mais grave sai com a grafia da afinação (ex.: Drop C♯ → `C♯5`).
- `UseTuningButton`.
- "Erro comum" (`commonMistake`).
- "Músicas nesta afinação": `songs` com `verified: true` e `tuning === id`. Se não houver nenhuma, a seção mostra a frase "Ainda não temos músicas verificadas nesta afinação." (a seção aparece sempre, porque mostrar as músicas é parte do pedido).
- "Veja também": links `tuningPath` para `related`, e os nomes dos `conceptIds` em texto simples (ainda não há páginas de conceito).

SEO:
- `<title>`: `Afinação Drop D na guitarra: D A D G B E | Shut Up & Play`.
- `description`: `summary`.
- Canonical sem query, sempre o ID canônico.
- As páginas de alias renderizam a mesma página com o canonical do ID canônico e `<meta name="robots" content="noindex">`. Não usar redirect por JS.

- [ ] **Step 1: Write the failing tests:**
  - `OpenStrings` com `drop-d`:
    - 6 itens; o primeiro é "Corda 1" com "Mi", o último é "Corda 6" com "Ré";
    - clicar "Ouvir corda 6" chama `playStrum` (mockado) com um evento de `midi 38`.
  - `OpenStrings` com `playStrum` mockado devolvendo `{ ok:false, reason:'load-failed' }` → aparece o aviso de áudio e os botões continuam habilitados (Review Focus 5).
  - `OpenStrings` com `7-cordas-la` → 7 itens.
  - `UseTuningButton` com `$settings.tuning='padrao'` e prop `drop-d`:
    - clicar → `$settings.get().tuning === 'drop-d'`;
    - o botão passa a `aria-pressed="true"` com o texto "Esta é a afinação do site".
  - `ChordPopover` com `symbol="D5" tuning="drop-d"` e `$settings.tuning='padrao'` → aberto, o desenho tem as cordas 6, 5 e 4 na casa 0 e o link termina em `?afinacao=drop-d` (Review Focus 4).
  - `ChordPopover` sem `tuning` → continua seguindo `$settings` (o teste atual não muda).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar a página e os componentes.
- [ ] **Step 4:** Run `npm test && npm run check && npm run build`. Depois `find dist/afinacoes -name index.html | wc -l` deve dar **19** (18 páginas + o índice). `grep -c 'rel="canonical" href="[^"]*drop-c-sustenido/"' dist/afinacoes/drop-d-bemol/index.html` deve dar 1. Conferir `/afinacoes/drop-d/` num screenshot a 1440 e a 390 px.
- [ ] **Step 5: Commit** `feat(tunings): static page per tuning with retune steps and open strings`

### Task 5: Índice `/afinacoes/`, link a partir dos acordes e e2e

**Files:**
- Modify: `src/pages/afinacoes/index.astro` (substitui o `ComingSoon`), `src/components/chord/ChordExplorer.tsx` (link "Sobre esta afinação" abaixo do select), `tests/e2e/base-path.spec.ts`
- Create: `tests/e2e/tunings.spec.ts`

**Interfaces:**
- Consumes: `TUNINGS`, `tuningLabel`, `tuningPath`, a coleção `tuningTexts` (`summary`) e `$settings.tuning`.

Índice:
- Título "Afinações" e um parágrafo de "Como usar". O parágrafo diz que a padrão é a referência e que afinações mais baixas deixam o som mais grave e pesado.
- Grupos por `family`, nesta ordem:
  1. Padrão
  2. Abaixadas
  3. Drop
  4. Abertas
  5. 7 cordas
- Cada afinação é um cartão-link (`tuningPath`) com nome, `tuningLabel`, `summary` e o selo "Cordas mais grossas" quando `heavierStrings`.
- O cartão da afinação atual do site ganha o selo "Afinação do site". O cartão vem do HTML estático; o selo é uma ilha pequena ou um script que lê `$settings`, sem esconder conteúdo sem JS.

`ChordExplorer`: abaixo do `TuningSelect`, link "Sobre a afinação {name}" para `tuningPath(tuning.id)`. Esse link não aparece na `padrao`.

- [ ] **Step 1: Write the failing e2e tests** (`tunings.spec.ts`, os 3 projetos, salvo indicação):
  - `/afinacoes/`:
    - tem 15 cartões, cujos links começam com `/shut-up-and-play/afinacoes/`;
    - a ordem dos grupos é a da lista acima.
  - `/afinacoes/drop-d/`:
    - mostra "Drop D", "D A D G B E" e "Corda 6: afrouxe 1 tom, de Mi para Ré.";
    - clicar "Ouvir corda 6" → nenhum erro no console.
  - `/afinacoes/drop-b/` mostra o aviso de cordas mais grossas; `/afinacoes/drop-d/` não mostra.
  - `/afinacoes/drop-c-sustenido/` mostra a seção "Mesmo som, outro nome".
  - `/afinacoes/drop-d-bemol/` responde 200 e o canonical aponta para `drop-c-sustenido` (Review Focus 2).
  - Chromium:
    - em `/afinacoes/drop-d/`, clicar "Usar esta afinação no site" e abrir `/acordes/la/menor/` → o select está em Drop D;
    - voltar para `/afinacoes/` → o cartão de Drop D tem o selo "Afinação do site".
  - Chromium: em `/afinacoes/drop-d/`, hover no chip "D5" → popover visível e o link "Ver acorde completo" com `?afinacao=drop-d`.
  - Chromium: em `/acordes/la/menor/?afinacao=drop-d`, o link "Sobre a afinação Drop D" leva a `/shut-up-and-play/afinacoes/drop-d/`.
  - `base-path.spec.ts`: requisitar as 15 páginas canônicas e as 3 de alias → todas 200.
- [ ] **Step 2:** Run `npx playwright test tests/e2e/tunings.spec.ts --project=chromium` → FAIL.
- [ ] **Step 3:** Implementar o índice e o link.
- [ ] **Step 4:** Run `npm test && npm run check && npx playwright test tests/e2e/tunings.spec.ts tests/e2e/base-path.spec.ts tests/e2e/chords.spec.ts` (os 3 projetos, `--workers=2`) → PASS. As 6 falhas antigas de iPhone 15 em `audio.spec`/`home.spec` já existiam antes e ficam fora deste plano.
- [ ] **Step 5: Commit** `feat(tunings): tuning catalog index, link from chord pages and e2e`

---

## Fora deste plano
- Afinador com microfone e metrônomo → plano seguinte (Roadmap item 8). Ele vai ler `$settings.tuning`, que agora só muda por escolha explícita.
- Músicas em cada afinação além das já verificadas → plano de Músicas (item 9). A seção já existe e cresce sozinha.
- Páginas de conceito (`/conceitos/[id]/`) → plano de Trilha. Por enquanto, os conceitos aparecem em texto simples.
- Microafinação (Dimebag, A = 425 Hz) → fica como `notes` na música, sem afinação própria.
