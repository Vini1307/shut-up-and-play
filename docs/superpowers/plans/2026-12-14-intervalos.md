# Intervalos (V1 item 13) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar a seção Intervalos com áudio. São 12 intervalos, de 2m a 8ª, numa página de índice `/intervalos/` e numa página por intervalo `/intervalos/[id]/`.

Cada intervalo mostra:
- O **nome**, a **abreviação** e os **semitons**.
- O **som** em uma frase.
- **Como ele aparece no braço**:
  - Dois diagramas, com a tônica na corda mais grave e na segunda mais grave.
  - Os diagramas são calculados para a afinação escolhida.
  - Cada nota-alvo tem a descrição em texto ("Corda 5, casa 7: 2 casas à frente").
- **Áudio** em três botões: subindo, descendo e juntas. As notas acendem enquanto tocam.
- **Músicas de referência** para reconhecer o intervalo de ouvido, todas com fonte escrita.
- O padrão de conteúdo do site: dica, erro comum e veja também.

**Architecture:**
- O motor puro e testado fica em `src/theory/intervals.ts`, sobre a tonal. Ele cuida da grafia da nota-alvo, dos diagramas por afinação e das descrições.
- As rotas ficam em `src/lib/intervalRoutes.ts`.
- Os textos ficam numa coleção nova, `intervals`, com um YAML por intervalo.
- Uma ilha React, `IntervalExplorer`, reaproveita `Fretboard`, `TuningSelect` e `LabelModeToggle`, além de `playNotes` com `onNote`.
- As páginas são estáticas: 1 índice e 12 intervalos.

**Tech Stack:** Astro 7, React 19, TypeScript strict, tonal 6.19, Tone.js 15 (carregado sob demanda), nanostores, Vitest + Testing Library (happy-dom), Playwright.

**Spec:**
- `PROMPT.md`:
  - Roadmap item 13: "Intervalos, com áudio".
  - Na lista de ferramentas: "Intervalos: nomes, semitons, como aparecem no braço, músicas de referência para reconhecer de ouvido".
  - Áudio: ouvir intervalos sincronizado com as animações.
  - "Escalas/intervalos: notas acendendo em sequência no braço enquanto tocam".
  - Modo canhoto espelha os intervalos.
  - Estado na URL.
- `docs/arquitetura.md` §5: a rota `/intervalos/`.
- `docs/pesquisa/02-teoria-e-trilha.md`: T6, T11, T13 e T19 apontam para a ferramenta Intervalos.
- Pesquisa de músicas de referência, com fontes: `interval-songs.md`, no workspace desta execução.

## Global Constraints

- **Interface:**
  - 100% em pt-BR, sem kit de UI.
  - Todo link interno usa `url()`.
  - ♯/♭ em unicode na tela.
  - Contraste AA ≥ 4,5:1.
  - Áreas de toque ≥ 44×44 px.
  - `[data-reduced-motion="true"]` desliga o acender das notas; o som toca mesmo assim.
  - Sem rolagem horizontal a 320 px.
- **Intervalos** (id/slug, abreviação, nome na tela, semitons, intervalo na tonal):

  | id/slug | Abrev. | Nome na tela | Semitons | Tonal |
  |---|---|---|---|---|
  | `segunda-menor` | 2m | Segunda menor | 1 | `2m` |
  | `segunda-maior` | 2M | Segunda maior | 2 | `2M` |
  | `terca-menor` | 3m | Terça menor | 3 | `3m` |
  | `terca-maior` | 3M | Terça maior | 4 | `3M` |
  | `quarta-justa` | 4J | Quarta justa | 5 | `4P` |
  | `tritono` | 4aum/5dim | Trítono | 6 | `5d` |
  | `quinta-justa` | 5J | Quinta justa | 7 | `5P` |
  | `sexta-menor` | 6m | Sexta menor | 8 | `6m` |
  | `sexta-maior` | 6M | Sexta maior | 9 | `6M` |
  | `setima-menor` | 7m | Sétima menor | 10 | `7m` |
  | `setima-maior` | 7M | Sétima maior | 11 | `7M` |
  | `oitava` | 8ª | Oitava | 12 | `8P` |

- **Rotas:**
  - `/intervalos/` e `/intervalos/<id>/`.
  - Estado na URL:
    - `?tonica=<slug de ROOTS>`, com padrão `la`.
    - `?afinacao=<id>`, com o mesmo `resolveTuningParam` dos acordes.
    - No índice, também `?intervalo=<id>`, com padrão `quinta-justa`.
  - Parâmetro inválido: a página cai no padrão e reescreve a URL sem ele, como `resolveShapeParam`.
- **Grafia da nota-alvo:** `Note.transpose(tônica, tonal)`. Se sair com dobrado (𝄪/𝄫), use `Note.simplify`. E♯, B♯, C♭ e F♭ ficam como estão.
- **Canhoto:** respeita `$settings.leftHanded`, pelo `Fretboard`.
- **Tônica com cor e forma**, como no `Fretboard` (`isRoot`).
- **Músicas de referência:**
  - Só entram as que têm fonte escrita (URL) na pesquisa.
  - Exemplos marcados como "disputado" na pesquisa ficam de fora.
  - Nada de "confira de ouvido".
- **Ambiente e commits:**
  - Node 24: rode `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
  - Os commits têm só o usuário como autor: sem `Co-Authored-By` e sem menção ao Claude.
  - Não dar push.
- **e2e:**
  - Rode com `PW_PORT=44xx`.
  - As 6 falhas antigas do iPhone 15 em `audio.spec` e `home.spec` estão fora do escopo.

## Review Focus

1. **Afinações não padrão e 7 cordas.**
   - Em Drop D, Open G e 7 cordas, os diagramas saem do mesmo algoritmo.
   - Nenhuma casa é negativa.
   - A tônica é a mais grave da corda dentro de 0–11.
   - Em 7 cordas, os rótulos dizem "corda 7" e "corda 6".

   Testes na Tarefa 1, para todas as afinações de `TUNINGS`.
2. **A corda Si na afinação padrão.** Uma 5J da corda 3 para a corda 2 fica 3 casas à frente, não 2. O motor calcula pela altura real, não por regra fixa. Teste na Tarefa 1, com tônica na corda 3.
3. **Tônica em corda solta.** Mi na corda 6 fica na casa 0, então não há alvo "atrás". Nenhum alvo pode ter casa negativa, e o diagrama começa na casa 0. Teste na Tarefa 1.
4. **Grafia.** Exemplos:
   - Lá + trítono = E♭.
   - Fá♯ + 7M = E♯.
   - Lá♭ + trítono = D (simplificado de E𝄫).
   - Dó♯ + 3M = E♯.

   Teste na Tarefa 1.
5. **Clique duplo e troca de intervalo durante o som.** O destaque antigo para, e não ficam dois conjuntos de notas acesas. Teste na Tarefa 3.

---

### Task 1: Motor de intervalos (`src/theory/intervals.ts`) e rotas (`src/lib/intervalRoutes.ts`)

**Files:**
- Create:
  - `src/theory/intervals.ts`, exportado em `src/theory/index.ts`
  - `src/lib/intervalRoutes.ts`
- Test:
  - `tests/unit/theory/intervals.test.ts`
  - `tests/unit/lib/intervalRoutes.test.ts`

**Interfaces:**
- Consumes: `ROOTS`, `SpelledNote`, `parseNote`, `toPitchClass`, `tonalName`, `notePt`, `Tuning` e `TUNINGS` de `src/theory`; `url()`; `resolveTuningParam` de `chordRoutes.ts`.
- Produces:
  - `export type IntervalId = 'segunda-menor' | … | 'oitava'` (os 12 da tabela).
  - `export interface IntervalInfo { id: IntervalId; short: string; name: string; semitones: number; tonal: string }`
  - `export const INTERVALS: readonly IntervalInfo[]`, na ordem da tabela.
  - `export function getInterval(id: IntervalId): IntervalInfo`
  - `export function intervalNote(root: SpelledNote, id: IntervalId): SpelledNote`
  - `export interface IntervalTarget { string: number; fret: number; fretOffset: number; stringOffset: number; midi: number; text: string }`
    - `string` vai do grave ao agudo, como `FretboardMarker`.
    - `fretOffset` é a casa do alvo menos a casa da tônica.
    - `stringOffset` é o índice da corda do alvo menos o da corda da tônica.
  - `export interface IntervalShape { rootString: number; rootFret: number; rootMidi: number; targets: IntervalTarget[]; frets: { from: number; to: number }; label: string }`
  - `export function intervalShapes(tuning: Tuning, root: SpelledNote, id: IntervalId): IntervalShape[]`. Algoritmo:
    1. Para cada uma das 2 cordas mais graves (`rootString` 0 e 1), `rootFret` é a menor casa em 0–11 cuja classe de altura é a da tônica. `rootMidi = tuning.strings[s] + rootFret` e `alvo = rootMidi + semitons`.
    2. Mesma corda: um alvo em `rootFret + semitons`, desde que ≤ 24.
    3. Cordas mais agudas (`s+1` … `s+3`, se existirem): um alvo em `alvo − tuning.strings[t]`, se essa casa for ≥ 0 e `|casa − rootFret| ≤ 4`.
    4. `frets = { from: max(0, min−1), to: min(24, max+1) }`, sobre a tônica e os alvos.
    5. `label` é "Tônica na corda N", com N = `tuning.strings.length − rootString`.
    6. `text` de cada alvo: `Corda N, casa F: <relativo>`, sendo `<relativo>` um destes:
       - "na mesma casa"
       - "1 casa à frente" ou "K casas à frente"
       - "1 casa atrás" ou "K casas atrás"

       Na mesma corda, o texto é `Mesma corda, casa F: K casas à frente`.
  - `intervalRoutes.ts`:
    - `INTERVAL_IDS`
    - `intervalPath(id, opts?: { root?: string; tuning?: TuningId; keepPadrao?: boolean })`, com `url()`. Omite `tonica=la`, e também `afinacao=padrao`, salvo com `keepPadrao`.
    - `intervalsIndexPath(opts?: { id?: IntervalId; root?: string; tuning?: TuningId })`, que omite os padrões.
    - `intervalStaticPaths()`: 12 caminhos.
    - `resolveRootParam(search): { root: string; canonicalSearch: string | null }`, com padrão `la`. Com parâmetro inválido, `canonicalSearch` é a query sem `tonica`.
    - `resolveIntervalParam(search): { id: IntervalId; canonicalSearch: string | null }`, com padrão `quinta-justa`.
    - `intervalTitle(id)`: "Quinta justa (5J)".
    - Reexporta `resolveTuningParam`.

- [ ] **Step 1: Testes que falham.**
  - **`intervalNote`:**
    - Lá: 2m = B♭, 3m = C, 3M = C♯, 4J = D, trítono = E♭, 5J = E, 7m = G, 8ª = A.
    - Os casos do Review Focus 4.
    - Para as 12 raízes × 12 intervalos, a nota nunca tem dobrado, e a classe de altura é a da tônica + semitons (mod 12).
  - **`intervalShapes`, Lá 5J, afinação padrão:**
    - O desenho 1 tem a tônica na corda 6, casa 5, midi 45. Os alvos são:
      - a corda 5, casa 7, com o texto "Corda 5, casa 7: 2 casas à frente";
      - a corda 4, casa 2, com o texto "Corda 4, casa 2: 3 casas atrás";
      - a mesma corda, casa 12, com o texto "Mesma corda, casa 12: 7 casas à frente".
    - O desenho 2 tem a tônica na corda 5, casa 0. Os alvos são:
      - a corda 4, casa 2;
      - a corda 5, casa 7;
      - e nenhum com casa negativa.
  - **Corda Si (Review Focus 2):** numa afinação de teste com as cordas `[55, 59, 64]` (Sol, Si, Mi), Sol 5J dá o alvo na corda seguinte, casa `rootFret + 3`.
  - **Lá 8ª, desenho 1:** inclui a corda 4, casa 7.
  - **Para todas as afinações de `TUNINGS`, as 12 raízes e os 12 intervalos:**
    - A tônica está em 0–11.
    - Todo alvo tem casa em 0–24 e `midi === rootMidi + semitons`.
    - `frets.from ≤` toda casa `≤ frets.to`.
    - Cada desenho tem ao menos um alvo.
  - **Rotas:**
    - `intervalPath('quinta-justa')` termina com `/intervalos/quinta-justa/`.
    - Com `{ root: 'mi', tuning: 'drop-d' }`, termina com `?tonica=mi&afinacao=drop-d`.
    - `resolveRootParam('?tonica=xx')` dá `{ root: 'la', canonicalSearch: '' }`.
    - `resolveIntervalParam('?intervalo=terca-menor')` dá `canonicalSearch: null`.
    - `intervalStaticPaths().length === 12`.
- [ ] **Step 2: Rode e veja os testes falharem.** Implemente. Rode e veja passar. Rode `npx astro check`.
- [ ] **Step 3:** Commit `feat(theory): intervals, neck shapes and routes`

### Task 2: Textos dos intervalos (coleção `intervals`)

**Files:**
- Create:
  - `src/content/intervals/<id>.yaml`, um por intervalo (12).
  - `intervalSchema` em `src/content/schemas.ts` e a coleção em `src/content.config.ts`.
- Test: amplie `tests/unit/content/schemas.test.ts` e `integrity.test.ts`.

**Interfaces:**
- Produces: a coleção `intervals`. Os campos de texto têm de 1 a 400 caracteres:
  - `title`, igual ao nome da tabela.
  - `sound`: o som, em uma frase.
  - `whereOnNeck`: como achar no braço, em texto. Não pode contradizer o motor; na afinação padrão, cite o desenho da corda 6 para a 5.
  - `tip`
  - `commonMistake`
  - `references`: de 1 a 4 itens `{ song, artist?, where, direction: 'sobe' | 'desce', source: url, songId? }`.
    - `where` diz onde ouvir, por exemplo "as duas primeiras notas do canto".
    - `songId`, se existir, aponta para uma música da coleção `songs`.
  - `conceptIds?`
  - `related`: de 1 a 3 `IntervalId`.

**Conteúdo:**
- pt-BR, para iniciante, segunda pessoa, frases curtas.
- **As referências vêm só de `interval-songs.md`, com status "confirmed".** Copie a URL da fonte. Prefira, nesta ordem:
  1. melodias que todo brasileiro conhece;
  2. rock, metal e grunge;
  3. J-rock e anime.
- Se um intervalo ficar sem nenhum candidato confirmado, deixe `references` com o melhor confirmado de outra direção e registre isso no relatório. Nunca invente.
- A teoria precisa estar certa: os semitons da tabela, trítono = 6 semitons = 4aum/5dim, e a inversão (5J ↔ 4J, 3m ↔ 6M e assim por diante).
- Ligue os conceitos que já existem: `intervalos-quinta-oitava` na 5J e na 8ª, `power-chord` na 5J, `acorde-maior-e-menor` na 3m e na 3M.

- [ ] **Step 1: Testes que falham.**
  - O esquema recusa campo vazio ou acima de 400 caracteres, `references` vazio e `direction` desconhecida.
  - `integrity`:
    - Há um arquivo para cada `IntervalId`.
    - Todo `related` existe e não aponta para si mesmo.
    - Todo `conceptIds` existe.
    - Todo `songId` existe em `songs`.
    - Toda `source` começa com `https://`.
- [ ] **Step 2: Escreva os 12 YAML.** Rode `npx vitest run` e `npx astro check`.
- [ ] **Step 3:** Commit `feat(content): interval texts and reference songs`

### Task 3: Ilha `IntervalExplorer`

**Files:**
- Create:
  - `src/components/interval/IntervalExplorer.tsx` e `IntervalExplorer.module.css`.
  - `src/components/interval/IntervalPicker.tsx`, com os 12 intervalos (abreviação + nome), no padrão visual do `ScalePicker`.
- Test: `tests/unit/components/IntervalExplorer.test.tsx`

**Interfaces:**
- Consumes:
  - A Tarefa 1.
  - `Fretboard` (`markers` com `active`, `orientation='vertical'`, `frets`, `leftHanded`, `tuning`).
  - `TuningSelect`.
  - `LabelModeToggle`:
    - No modo `notas`, os marcadores mostram a nota.
    - Nos modos `graus` e `dedos`, mostram "1" na tônica e a abreviação (ex.: "5J") no alvo.
  - `$settings`, `isMotionReduced`, `useIdleAudioPreload`, `preloadSamples`, `shouldShowIosNotice` e `dismissIosNotice`.
  - `playNotes(midis, mode, { gapMs, onNote })`.
  - Copie de `ScaleExplorer` o padrão de URL (`replaceSearch`/`writeParam`), o token de geração do destaque e o aviso de modo silencioso do iOS.
- Produces: `<IntervalExplorer intervalId? />`, com `client:only="react"` e um bloco de altura mínima no SSR para não deslocar a página.
  - **Sem `intervalId` (índice):** mostra o `IntervalPicker` e lê e escreve `?intervalo=`.
  - **Com `intervalId` (página do intervalo):** o intervalo é fixo, sem o picker.
  - **Sempre:**
    - Um seletor de tônica com os 12 `ROOTS` (`?tonica=`).
    - Afinação (`?afinacao=`) e rótulos.
    - Um título com a nota resultante: "Lá → Mi: 7 semitons".
  - **Dois diagramas,** um por `IntervalShape`, com o `label` acima e, abaixo, a lista de `text` dos alvos.
  - **Botões "Subindo", "Descendo" e "Juntas":**
    - Usam a tônica do primeiro desenho e `gapMs` 600.
    - "Subindo" toca `[rootMidi, rootMidi+semitons]` em sequência.
    - "Descendo" toca `[rootMidi+semitons, rootMidi]` em sequência.
    - "Juntas" toca as duas em `together`.
    - Com `onNote(i)`, acende no primeiro diagrama a tônica (nota 0 de "Subindo") ou os alvos daquela altura. O destaque some 500 ms depois da última nota.
    - Com animação reduzida, nada acende.
    - Um novo clique ou uma troca de intervalo, tônica ou afinação cancela o destaque antigo pelo token de geração.
  - **Falha de áudio:** mostra a mensagem de `src/audio/messages.ts`. Crie `INTERVAL_AUDIO_FAILED_MESSAGE` lá, no padrão de `SCALE_AUDIO_FAILED_MESSAGE`.

- [ ] **Step 1: Testes que falham.**
  - **Lá 5J:** renderiza dois diagramas. O primeiro tem a tônica `isRoot` na corda 6, casa 5, e o texto "Corda 5, casa 7: 2 casas à frente".
  - **No índice:** `?intervalo=terca-menor&tonica=mi` mostra "Mi → Sol: 3 semitons". `?tonica=xx` cai em Lá e reescreve a URL sem `tonica`.
  - **Picker:** escolher "3M" no índice escreve `?intervalo=terca-maior`.
  - **Afinação:** trocar para `drop-d` muda a casa da tônica na corda 6. Ré em Drop D fica na casa 0.
  - **Áudio:** com `playNotes` mockado:
    - "Subindo" chama `playNotes([45, 52], 'sequence', …)`.
    - `onNote(1)` marca os alvos como `active`.
    - Um segundo clique antes do fim deixa ativos só os marcadores da execução nova.
  - **Rótulos:** no modo `graus`, o alvo mostra "5J".
- [ ] **Step 2: Implemente.** Rode `npx vitest run` e `npx astro check`.
- [ ] **Step 3:** Commit `feat(intervals): interval explorer island with neck shapes and playback`

### Task 4: Páginas, navegação e e2e

**Files:**
- Create:
  - `src/pages/intervalos/index.astro`
  - `src/pages/intervalos/[id].astro`
  - `tests/e2e/intervals.spec.ts`
- Modify:
  - `src/components/layout/ToolPage.astro`: entra `{ id: 'intervalos', label: 'Intervalos' }` depois de Escalas. Inclua os mesmos links de ferramenta na página de escala, se ela tiver a sua própria lista.
  - `src/components/layout/BottomNav.astro`: o `match` de "Ferramentas" inclui `/intervalos/`.
  - `src/components/home/FirstVisit.tsx`: atalho "Intervalos" ("Do semitom à oitava, com som e músicas de referência.").
  - `src/content/concepts/intervalos-quinta-oitava.mdx`: `tool: "intervalos/quinta-justa"`.
  - O verificador de `tool` em `integrity.test.ts`: passa a aceitar `intervalos` e `intervalos/<id>`.
  - `tests/e2e/layout.spec.ts` e `base-path.spec.ts`: incluem as rotas novas.

**Página do intervalo** (siga `src/pages/escalas/[raiz]/[tipo].astro`):
- Título poster: eyebrow "Intervalo"; h1 com `intervalTitle(id)`.
- `sound` em destaque.
- Um bloco estático, legível sem JS: "N semitons", "Em Lá: A → E" (com `intervalNote`) e a inversão ("Invertido, vira 4J"). A inversão é a do intervalo de 12 − semitons; a da 8ª não aparece.
- **Ordem do conteúdo:**
  1. A ilha.
  2. "Como achar no braço" (`whereOnNeck`).
  3. "Músicas de referência": uma lista com música, artista, `where`, "sobe" ou "desce", a fonte como link externo pequeno ("fonte", `rel="noopener"`) e o link para `/musicas/<songId>/` quando houver.
  4. Dica.
  5. Erro comum.
  6. Veja também: os `related` e os conceitos.
- Navegação "anterior/próximo" entre os 12 intervalos.

**`/intervalos/`:**
- Uma explicação curta: o que é intervalo, semitom e como se conta.
- Uma tabela estática com os 12 (abreviação, nome, semitons, exemplo em Lá, primeira referência), cada linha com link para a página.
- A ilha sem `intervalId`.

- [ ] **Step 1: e2e** (`intervals.spec.ts`).
  - `/intervalos/quinta-justa/` mostra o h1 "Quinta justa (5J)", "7 semitons" e "A → E" sem JS (`javaScriptEnabled: false`), e os dois diagramas depois da hidratação.
  - Clicar em "Subindo" não gera erro no console.
  - Trocar a tônica para Mi escreve `?tonica=mi`, e recarregar mantém a escolha.
  - O índice tem 12 linhas na tabela, todas com links que respondem 200.
  - A 320 px, não há rolagem horizontal.
  - O item "Ferramentas" da navegação inferior tem `aria-current` em `/intervalos/`.
  - Todos os links usam o base path.
- [ ] **Step 2: Verificação completa.** Rode `npm test`, `npx astro check`, `npx astro build` (320 páginas ou mais) e `PW_PORT=44xx npx playwright test`.
- [ ] **Step 3:** Commit `feat(intervals): interval pages, navigation and e2e`
