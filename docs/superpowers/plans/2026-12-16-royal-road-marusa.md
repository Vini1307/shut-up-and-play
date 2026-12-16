# Royal Road e 丸サ com exemplos (V2 item 22) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Explicar a Royal Road e a 丸サ para iniciante, cada uma com página própria, músicas conferidas e ligação com o montador de progressão.

**Architecture:** Duas páginas de conceito (`royal-road` e `marusa`) na coleção que já existe. A coleção `progressions` ganha `conceptId` opcional, e o Campo harmônico passa a mostrar, em cada progressão pronta, o link da explicação e as músicas daquele conceito. Sem ilha nova.

**Tech Stack:** Astro 7, MDX, Zod (só no build), Vitest, Playwright. Nenhuma dependência nova.

**Spec:**
- `PROMPT.md`: "Campo harmônico" (Royal Road e 丸サ進行) e Roadmap item 22.
- `docs/pesquisa/02-teoria-e-trilha.md`: T20 (Royal Road, nível 5), T28 e §1.1 (丸サ, nível 7), §2.3 (critérios dos níveis 5 e 7).
- `docs/pesquisa/09-musicas-v2.md` seções B, C e "Decisões": única fonte dos fatos das músicas.

## Global Constraints

- Interface 100% em pt-BR, segunda pessoa, frases curtas, para iniciante. ♯/♭ em unicode na tela. Texto em japonês leva `lang="ja"`.
- Graus em romano com a caixa certa (`vi`, nunca `VIm`). Acorde no texto usa `<Acorde>`.
- Música só com `verified: true` e 2 fontes escritas de sites diferentes, que concordem em tom e afinação. Sem letras. Não escreva V7 nem 7ª onde as fontes não trazem.
- Música de fora da playlist leva `fromPlaylist: false`.
- Todo link interno usa `url()`. Sem rolagem lateral a 320 px. Toque ≥ 44×44 px. Contraste AA nos 6 temas.
- Nenhum endereço, id de conceito ou chave `sup:*` que já existe muda.
- Node 24. e2e com `PW_PORT=44xx`. Commits só com o autor do git config, sem menção a IA. Não dar push.

## Review Focus

1. **Quem nunca ouviu falar de campo harmônico abre a página pela busca.** O texto explica grau, 7ª e "acorde de casa" na primeira vez que usa, e liga aos conceitos de base. Conferido na revisão.
2. **Kanji no celular e no leitor de tela.** 王道進行 e 丸サ進行 têm `lang="ja"` e a leitura em romaji ao lado. Teste e2e.
3. **Progressão em tom menor.** Just the Two of Us está em Fá menor, e os graus da 丸サ contam a partir de Lá♭ maior. O texto explica isso. Teste na integridade: os acordes da música batem com os graus nesse tom.
4. **Progressão pronta sem conceito ou sem música** (ii–V–I, dórica). O cartão continua como hoje, sem título vazio. Teste e2e.
5. **O botão "Abrir na ferramenta"** abre o montador já com a progressão e no tom do texto. Teste e2e.

---

### Task 1: Conceitos, músicas e ligação com o Campo harmônico

**Files:**
- Create: `src/content/concepts/royal-road.mdx`, `src/content/concepts/marusa.mdx`, `src/content/songs/grover-washington-jr--just-the-two-of-us.yaml`
- Modify: `src/content/schemas.ts` (`progressionSchema.conceptId`), `src/content/progressions/*.yaml`, `src/pages/campo-harmonico/index.astro`, `src/content/concepts/campo-harmonico.mdx` e `i-v-vi-iv.mdx` (só `related`), os YAML de `ikimonogakari--hotarunohikari`, `eir-aoi--ignite`, `yoasobi--gunjo`, `flow--sign`, `ikimonogakari--blue-bird` e `taeko-onuki--4-00-am`
- Test: `tests/unit/content/integrity.test.ts`, `tests/e2e/harmony.spec.ts`, `tests/e2e/songs.spec.ts`

**Interfaces:**
- Produces: `progressionSchema` com `conceptId: z.string().min(1).optional()`.
- Produces: conceitos `royal-road` (nível 5, `kind: progressao`, `tool: campo-harmonico?tom=do&modo=maior&p=IV7M-V7-iii7-vi7&bpm=70`) e `marusa` (nível 7, `kind: progressao`, `tool: campo-harmonico?tom=do&modo=maior&p=IV7M-III7-vi7_v7-I7&bpm=80`).

**Progressões prontas:** `conceptId` em `royal-road` (`royal-road`), `marusa` (`marusa`), `pop-i-v-vi-iv` (`i-v-vi-iv`), `rock-i-iv-v` (`i-iv-v`) e `blues-12` (`blues-12-compassos`). O `level` passa a 5 na Royal Road e a 7 na 丸サ, como na pesquisa.

**No Campo harmônico,** o cartão de cada progressão com conceito ganha o link "Entenda esta progressão" e, se houver música verificada com esse conceito, "Músicas:" com até 4 links (título e artista; kana e kanji com `lang="ja"`). Ordem: da playlist primeiro, depois por artista.

**Texto dos conceitos** (O que é, Como fazer, Dica, Erro comum):
- **`royal-road`:** nome em japonês (<span lang="ja">王道進行</span>, *ōdō shinkō*, "o caminho real"). Forma simples IV–V–iii–vi (em Dó: F–G–Em–Am) e com 7ª (F7M–G7–Em7–Am7). Por que prende: começa fora de casa, o V pede o I, e ela vai para o iii e o vi, que são da mesma família do I. Comparar com I–V–vi–IV, que começa em casa. Como tocar: primeiro as tríades, depois as 7ªs; a versão do critério do nível 5, em Ré: G7M–A7–F♯m7–Bm7, a 70 BPM. Erro comum: escrever ou tocar o iii e o vi como maiores.
- **`marusa`:** nome em japonês (<span lang="ja">丸サ進行</span>, *marusa shinkō*), abreviação de 丸ノ内サディスティック, de Sheena Ringo, que usa A♭7M–G7–Cm7–E♭7; fora do Japão, "progressão Just the Two of Us". IV7M–III7–vi7–v7–I7 (em Dó: F7M–E7–Am7–Gm7–C7), com o vi7 e o v7 dividindo um compasso. Por que funciona, em duas peças: o E7 é de fora do tom e puxa para o Am; o Gm7 e o C7 puxam de volta para o F, e o ciclo recomeça. A primeira metade (IV7M–III7–vi) aparece sozinha em 4:00 A.M. e no refrão de Blue Bird. Em tom menor (Just the Two of Us, em Fá menor), os graus contam a partir da relativa maior, Lá♭. Erro comum: trocar o III7 (E7) pelo iii menor (Em7), que é o do campo e tira a puxada para o Am.

**Músicas** (dados e fontes da pesquisa 09; as fontes novas entram em `sources`):

| Música | Conceito | Trecho | Nível |
|---|---|---|---|
| ホタルノヒカリ | `royal-road` | refrão (B♭7M–C–Am7–Dm7) | 5 |
| IGNITE | `royal-road` | refrão (F–G–Em–Am) | 5 |
| 群青 | `royal-road` | primeira frase do refrão (E♭–F–Dm–Gm) | 5 |
| Sign | `royal-road` | pré-refrão (G–A–F♯m–Bm) | 5 |
| Just the Two of Us (nova, fora da playlist) | `marusa` | introdução e verso (D♭7M–C7–Fm7–E♭m7–A♭7) | 7 |
| 4:00 A.M. | `marusa` | a parte do G♭7M–F7–B♭m7, só a primeira metade | 7 |
| ブルーバード | `marusa` | refrão (D7M–C♯7–F♯m), só a primeira metade | 7 |

As quatro primeiras ganham o trecho em `progression`. 勘冴えて悔しいわ, フライディ・チャイナタウン e o Bメロ de ブルーバード ficam de fora. Os exemplos novos são dos níveis 5 e 7: a dificuldade da música vem do menor nível e não muda.

- [ ] **Step 1: Testes.** Integridade: todo `conceptId` de progressão existe e é do mesmo `level` da progressão ou menor; para cada música com exemplo `royal-road`, algum trecho de `progression` é IV, V, iii e vi (com ou sem 7ª) no tom maior da música ou da relativa, conferido com `degreeToChord`; para `marusa`, os 3 primeiros acordes são IV7M, III7 e vi (com ou sem 7ª), e em Just the Two of Us os 5 batem.
- [ ] **Step 2: Rode e veja falhar.** `npx vitest run tests/unit/content`
- [ ] **Step 3: Esquema, progressões, conceitos e músicas.** PASS.
- [ ] **Step 4: Página do Campo harmônico.**
- [ ] **Step 5: e2e** nos 3 projetos: o cartão da Royal Road tem o link e as músicas; o cartão do ii–V–I não tem "Músicas:"; "Abrir na ferramenta" em `/conceitos/marusa/` abre o montador com F7M, E7, Am7, Gm7 e C7; os dois kanji têm `lang="ja"`; sem rolagem lateral a 320 px; sem erro no console.
- [ ] **Step 6: Rode tudo** (`npx vitest run`, `npx astro check`), veja as páginas a 320 e 1280 px e faça o commit `feat(harmony): royal road and marusa explained, with songs`.
