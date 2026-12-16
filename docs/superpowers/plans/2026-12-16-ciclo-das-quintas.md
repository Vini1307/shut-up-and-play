# Ciclo das quintas (V1 item 18) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar `/ciclo-das-quintas/`: um ciclo interativo com armaduras, relativas e o caminho até o montador de progressão.

**Architecture:**
- O campo harmônico e o montador (loop, metrônomo, transpor) já existem em `/campo-harmonico/`. Falta só o ciclo.
- A teoria fica em `src/theory/circle.ts` (pura) e o estado da URL em `src/lib/circleParams.ts`. A ilha `CircleTool` junta o desenho (`CircleOfFifths`, SVG) e o painel, e reaproveita `HarmonicField`.
- A ilha é `client:load`, renderizada no servidor em Dó maior: dá para ler sem JavaScript.

**Tech Stack:** Astro 7, React 19, TypeScript strict, tonal, Vitest + Testing Library, Playwright. Nenhuma dependência nova.

**Spec:**
- `PROMPT.md`: "Ciclo das quintas: interativo, com armaduras, relativos e como montar progressões"; "rotação suave ao trocar de tom"; Roadmap item 18.
- `docs/pesquisa/02-teoria-e-trilha.md`: no nível 4 o ciclo é um mapa de armaduras e relativos; como motor de progressões (ii–V–I, cadeia de dominantes) é assunto do nível 5.
- `docs/pesquisa/01-sites-referencia.md`: o concorrente só escreve com sustenidos; o nosso usa a grafia certa.

## Global Constraints

- **Interface:** 100% em pt-BR, segunda pessoa, frases curtas, para iniciante. Todo link interno usa `url()`. ♯/♭ em unicode na tela. Contraste AA ≥ 4,5:1 nos 6 temas. Sem rolagem horizontal a 320 px.
- **Cores:** texto só em `--text`/`--muted` sobre `--bg`/`--surface`, e `--on-primary` sobre `--primary`. Nunca só cor: grau e nome do acorde sempre aparecem escritos.
- **Áreas de toque ≥ 44×44 px.** Exceção: os setores do anel de dentro no celular, que têm caminho equivalente (o botão da relativa, de 44 px).
- **Grafia certa:** Fá maior tem Si♭, nunca Lá♯. A armadura sai na ordem Fá Dó Sol Ré Lá Mi Si (♯) e Si Mi Lá Ré Sol Dó Fá (♭).
- **Texto e desenho batem:** o que o texto afirma confere com `circle.ts` e `diatonicChords`. Confira rodando o código.
- **Movimento:** com `data-reduced-motion="true"` no `<html>`, nada gira.
- **Nada depende do ouvido do desenvolvedor.**
- **Link no texto:** o build do Astro come a quebra de linha entre o texto e um `<a>`. Deixe o espaço na mesma linha.
- **Ambiente e commits:**
  - Node 24: `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
  - Só o usuário como autor: sem `Co-Authored-By` e sem menção ao Claude. Não dar push.
  - e2e com `PW_PORT=44xx`.

## Review Focus

1. **Tons de 6 e 7 acidentes** (Fá♯/Sol♭, Dó♯/Ré♭, Si/Dó♭ e os menores). Armadura, relativa, vizinhos e rótulos ficam na mesma grafia da tônica escolhida. Teste na Tarefa 1.
2. **Passar de Fá (posição 11) para Dó (0).** O giro vai pelo caminho mais curto, 30°, e não dá a volta. Teste na Tarefa 1.
3. **Link compartilhado com valor inválido** (`?tom=xx`, `?tom=sol-bemol&modo=menor`). A página abre num tom válido e corrige a URL. Teste na Tarefa 1.
4. **Só teclado.** O ciclo é uma única parada de Tab, as setas andam, e o foco segue o setor e fica visível. Teste nas Tarefas 1 e 2.
5. **Celular de 320 px.** Todos os rótulos legíveis, sem sobrepor, e toda troca de tom possível com alvos de 44 px. Teste na Tarefa 2.

---

### Task 1: Teoria, estado da URL e ilha do ciclo

**Files:**
- Create: `src/theory/circle.ts`, `src/lib/circleParams.ts`, `src/components/circle/CircleOfFifths.tsx`, `src/components/circle/CircleTool.tsx`, `src/components/circle/circle.module.css`
- Modify: `src/theory/index.ts`
- Test: `tests/unit/theory/circle.test.ts`, `tests/unit/lib/circleParams.test.ts`, `tests/unit/components/CircleTool.test.tsx`

**Interfaces:**
- Consumes: `preferredTonic`, `alternateTonic`, `keyTonics`, `keySlug`, `parseKeySlug`, `keyNamePt`, `keyAccidentalCount`, `diatonicChords`, `scaleNotes`, `chordSymbol`, `notePt`, `noteSymbol`, `toPitchClass`; `HarmonicField`; `writeProgressionState`; `scalePath`, `scaleTitle`; `replaceSearch`; `url`.
- Produces:
  - `circle.ts`:
    - `interface KeyRef { tonic: SpelledNote; mode: Mode }`
    - `circlePosition(key: KeyRef): number` (0 = Dó maior e Lá menor, 1 = Sol e Mi menor, sentido horário, até 11 = Fá e Ré menor)
    - `keyAtPosition(position: number, mode: Mode): KeyRef` (grafia de `preferredTonic`)
    - `relativeKey(key: KeyRef): KeyRef`
    - `keySignature(key: KeyRef): SpelledNote[]`
    - `interface CircleSector { position: number; mode: Mode; labels: string[]; degree: string | null; key: KeyRef }`
    - `circleSectors(selected: KeyRef): CircleSector[]` (24 itens: 12 maiores e depois 12 menores, por posição)
    - `nextAngle(current: number, position: number): number`
  - `circleParams.ts`: `DEFAULT_CIRCLE: KeyRef` (Dó maior), `readCircleParams(search): { key: KeyRef; canonicalSearch: string | null }`, `circleSearch(key): string`.
  - `CircleTool()`: sem props.

**Regras:**
- **Setores:** `key` é o tom que o clique escolhe. O setor escolhido e os vizinhos que são acordes do campo (posições p−1, p e p+1, nos dois anéis) usam a grafia do tom escolhido, trazem `degree` e têm um só rótulo. Os outros usam `keyAtPosition`. A posição 6, quando não é acorde do campo, mostra as duas grafias: `['F♯', 'G♭']` e `['D♯m', 'E♭m']`. Clicar num vizinho escolhe o tom na grafia mostrada, se for um tom de até 7 acidentes; senão, a de `keyAtPosition`.
- **Graus:** no maior, I em p, IV em p−1, V em p+1 (anel de fora) e vi, ii, iii (anel de dentro). No menor, i, iv, v (dentro) e III, VI, VII (fora). Tire de `diatonicChords`, não de uma tabela à mão.
- **Ângulo:** a posição escolhida fica no topo. `nextAngle(a, p)` devolve o ângulo congruente a `-30·p` (mód. 360) mais perto de `a`. Empate de 180°: qualquer lado, sempre o mesmo.
- **URL:** `?tom=la&modo=menor`, sem os padrões (`tom=do`, `modo=maior`). Inválido cai no padrão. Tônica sem armadura válida no modo vira `preferredTonic`. Parâmetros de fora ficam, como em `readNoteTrainerParams`.

**Desenho (`CircleOfFifths`, props `{ selected: KeyRef; angle: number; animate: boolean; onSelect: (key: KeyRef) => void }`):**
- SVG com `viewBox` centrado em 0,0, largura 100% e máximo de 30rem. Anel de fora: maiores. Anel de dentro: menores. No centro, o número de acidentes do tom escolhido (`3♯`, `2♭`, `0`), com `aria-hidden`.
- O grupo gira com `transform: rotate()` e cada rótulo gira ao contrário, com a mesma duração e curva, para ficar sempre em pé. Use `--dur` × 2 no máximo e `--ease-out`. `animate` é `false` até a primeira escolha da pessoa: abrir um link não gira nada.
- Setor escolhido: `--primary` com `--on-primary`. Vizinhos do campo: fundo mais forte, borda `--text` e o grau escrito sob o nome. Resto: `--bg` com `--muted`.
- Acessibilidade: `role="radiogroup"` com `aria-label="Ciclo das quintas"`; cada setor é `role="radio"`, `aria-checked`, `aria-label` como `Lá maior, 3 sustenidos` e, com grau, `Mi maior, 4 sustenidos, grau V`. Uma parada de Tab (tabindex móvel). → e ← andam no anel (horário e anti-horário, com volta), ↑ e ↓ trocam de anel (↑ maior, ↓ menor) na mesma posição; a seta escolhe e leva o foco. Espaço e Enter escolhem o setor focado. O foco visível é um traço grosso no próprio setor.

**Painel (`CircleTool`), nesta ordem, ao lado do ciclo a partir de 64rem e embaixo antes disso:**
1. Nome do tom (`keyNamePt`) com `role="status"` e `data-testid="tom"`.
2. **Armadura:** `3 sustenidos: Fá♯, Dó♯ e Sol♯`, `1 bemol: Si♭`, ou `Nenhum sustenido nem bemol`.
3. **Relativa:** `A relativa menor é Fá♯ menor: as mesmas notas, com outra tônica.` e o botão `Ir para Fá♯ menor` (no menor, `A relativa maior é …`).
4. Se houver `alternateTonic`: botão `Escrever como Sol♭ maior`. Trocar a grafia não gira o ciclo.
5. **Acordes deste tom** (h3): `HarmonicField` em tríades, e a frase `Seis desses acordes ficam lado a lado no ciclo. O vii° (G♯°) fica de fora: acorde diminuto não dá nome a um tom.` (grau e cifra vêm do código; a cifra, de `chordSymbol`).
6. **Monte uma progressão** (h3): três links para `/campo-harmonico/` com `writeProgressionState` a 80 BPM, cada um com uma frase que liga a progressão ao desenho.
   - Maior: `I-IV-V-I` ("A tônica e os dois vizinhos dela no anel de fora."), `I-V-vi-IV` ("Os mesmos três, mais a relativa menor."), `ii7-V7-I7M-I7M` ("Cada raiz fica uma quinta abaixo da anterior: é o ciclo no sentido anti-horário.").
   - Menor: `i-iv-v-i` ("A tônica e os dois vizinhos dela no anel de dentro."), `i-VI-III-VII` ("A tônica e os três acordes maiores ao lado dela: VI, III e VII andam no sentido horário."), `i-VII-VI-VII` ("Os dois acordes maiores ao lado da relativa, com a tônica.").
7. Link para a escala do tom (`scalePath`, tipo `maior` ou `menor`). O texto usa a grafia da página de destino (`ROOTS`).

- [ ] **Step 1: Testes de teoria** em `tests/unit/theory/circle.test.ts`:
  - `circlePosition`: Dó, Sol, Ré, Lá, Mi, Si, Fá♯, Ré♭, Lá♭, Mi♭, Si♭, Fá maiores dão 0…11; todo par relativo tem a mesma posição.
  - `keySignature`: Lá maior → Fá♯ Dó♯ Sol♯; Mi♭ maior → Si♭ Mi♭ Lá♭; Dó maior → `[]`; Sol♭ maior → 6 bemóis, com Dó♭ por último; Dó♯ maior → 7 sustenidos. Para todo tom de `keyTonics`, o tamanho é `keyAccidentalCount` e as notas são exatamente as alteradas da escala.
  - `relativeKey`: Lá maior ↔ Fá♯ menor, Fá♯ maior → Ré♯ menor, Sol♭ maior → Mi♭ menor; ida e volta devolve o mesmo tom para todo `keyTonics`.
  - `circleSectors`: em Dó maior, os seis com grau são C I, G V, F IV, Am vi, Em iii, Dm ii; a posição 6 mostra as duas grafias. Em Ré♭ maior, o IV é `G♭`, sozinho. Em Si maior, o V é `F♯`. Para todo `keyTonics`, há exatamente 6 graus, e cada cifra e grau batem com `diatonicChords`.
  - `nextAngle`: de −330 (Fá) para a posição 0 dá −360; de 0 para a 11 dá 30; para todo par de posições, a mudança é de no máximo 180°.
- [ ] **Step 2: Rode e veja falhar.** `npx vitest run tests/unit/theory/circle.test.ts`
- [ ] **Step 3: Implemente `circle.ts`** e exporte no índice. Rode de novo: PASS.
- [ ] **Step 4: Testes da URL** em `tests/unit/lib/circleParams.test.ts`: `''` → Dó maior e `null`; `?tom=la&modo=menor` canônica; `?tom=do&modo=maior` → `''`; `?tom=xx` → Dó maior e `''`; `?tom=sol-bemol&modo=menor` → Fá♯ menor e `?tom=fa-sustenido&modo=menor`; `?tom=sol-bemol` é válida e fica; `?tom=la&utm=x` não muda; para todo `keyTonics`, ler o que `circleSearch` escreve devolve o mesmo tom.
- [ ] **Step 5: Implemente `circleParams.ts`.** PASS.
- [ ] **Step 6: Testes da ilha** em `tests/unit/components/CircleTool.test.tsx`:
  - Abre em Dó maior, com `Nenhum sustenido nem bemol` e 24 rádios, um marcado e um só com `tabindex=0`.
  - Clicar em Lá maior mostra `3 sustenidos: Fá♯, Dó♯ e Sol♯`, a relativa Fá♯ menor e a URL `?tom=la`.
  - `Ir para Fá♯ menor` escolhe o setor menor na mesma posição, sem mudar o ângulo.
  - Em Fá♯ maior, `Escrever como Sol♭ maior` troca a armadura para 6 bemóis, sem mudar o ângulo.
  - →, ←, ↑ e ↓ movem a escolha e o foco; de Fá, → vai para Dó.
  - Abrir com `?tom=mi-bemol&modo=menor` mostra Mi♭ menor e não anima; depois de um clique, anima.
  - Os links do montador levam o tom e o modo certos e são canônicos para `readProgressionState` em todo `keyTonics`.
- [ ] **Step 7: Implemente `CircleOfFifths`, `CircleTool` e o CSS.** PASS. `npx astro check` sem erros nem avisos.
- [ ] **Step 8: Commit** `feat(circle): circle of fifths island`

### Task 2: Página, navegação, conceito e e2e

**Files:**
- Create: `src/pages/ciclo-das-quintas/index.astro`, `tests/e2e/circle.spec.ts`
- Modify: `src/components/layout/ToolPage.astro`, `src/components/layout/BottomNav.astro`, `src/components/home/FirstVisit.tsx`, `src/pages/campo-harmonico/index.astro`, `src/content/concepts/armaduras-e-relativo.mdx`, `docs/arquitetura.md`, `PROMPT.md` (só se ele marca itens feitos)
- Test: `tests/unit/content/integrity.test.ts`, `tests/unit/components/FirstVisit.test.tsx`, `tests/e2e/base-path.spec.ts`, `tests/e2e/layout.spec.ts`, `tests/e2e/harmony.spec.ts`

**Interfaces:**
- Consumes: `CircleTool` (sem props, `client:load`), `readCircleParams`, `circleSearch`.
- Produces: rota `/ciclo-das-quintas/`.

**Conteúdo da página** (`ToolPage`, `current="ciclo-das-quintas"`, título `Ciclo das quintas`):
- **Lead:** `Os 12 tons em círculo: veja os sustenidos e bemóis, a relativa e os acordes de cada um.`
- **Como usar:** toque num tom e ele gira para o topo; o anel de fora tem os maiores e o de dentro, as relativas menores; os setores com grau são os acordes do tom.
- **Dica:** tons vizinhos têm só uma nota de diferença. Por isso os acordes vizinhos combinam.
- **Teoria:** sentido horário sobe uma quinta justa e ganha um sustenido (ou perde um bemol); anti-horário sobe uma quarta justa e ganha um bemol (ou perde um sustenido); a relativa tem a mesma armadura; Fá♯ e Sol♭ soam iguais e mudam só o nome.
- **Erro comum:** escrever Lá♯ no lugar de Si♭ em Fá maior: cada letra aparece uma vez só na escala.
- **Veja também:** Campo harmônico, Escalas, Transpositor e o conceito `armaduras-e-relativo`.
- Se a página fica sem JavaScript, o ciclo em Dó maior continua legível e um `<noscript>` diz que para trocar de tom é preciso JavaScript.

- [ ] **Step 1: Testes que falham.**
  - `integrity.test.ts`: `canonicalQuery['ciclo-das-quintas']`, a linha de `armaduras-e-relativo` passa a `ciclo-das-quintas`, e `toolProblem('ciclo-das-quintas?tom=xx')` dá `query inválida`.
  - `FirstVisit.test.tsx`: o atalho `Ciclo das quintas` existe, com a nota `Armaduras, relativas e acordes vizinhos de cada tom.`
  - Rotas novas nas listas de `layout.spec.ts`, `base-path.spec.ts` e nas duas de `harmony.spec.ts`.
  - `circle.spec.ts`: clicar em Lá maior atualiza o painel e a URL, e recarregar mantém; com o movimento reduzido, o ângulo muda sem transição; Tab chega ao ciclo numa parada só e as setas andam com foco visível; a 320 px não há rolagem lateral, os rótulos não se sobrepõem, e os botões do painel e os setores do anel de fora têm 44 px nos dois lados; o link I–IV–V abre o montador no mesmo tom; sem JavaScript o ciclo aparece; sem erros no console.
- [ ] **Step 2: Implemente a página e as ligações.** O conceito ganha o `tool` novo e uma frase em "Como fazer" que aponta para o ciclo. Conceitos têm limite de 300 palavras.
- [ ] **Step 3: Rode tudo.** `npx vitest run`, `npx astro check`, `npx astro build`, `PW_PORT=4471 npx playwright test circle harmony layout base-path home`. Tudo passa, salvo as 6 falhas antigas de iPhone 15 em audio e home.
- [ ] **Step 4: Veja a página** num navegador a 320, 390 e 1280 px, em pelo menos dois temas (um claro, se houver), e anexe os prints no relatório.
- [ ] **Step 5: Docs.** `docs/arquitetura.md`: o estado na URL do ciclo e os arquivos novos, no estilo das outras ferramentas.
- [ ] **Step 6: Commit** `feat(circle): publish circle of fifths page`
