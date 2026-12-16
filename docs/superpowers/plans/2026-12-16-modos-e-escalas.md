# Modos, menor harmônica e frígio dominante — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** acrescentar às Escalas a menor harmônica, o frígio dominante, os modos gregos e as escalas japonesas, com páginas, desenhos, acordes e conceitos.

**Architecture:** novos itens em `SCALE_TYPES`; notas, desenhos e páginas já saem daí. Crescem só a grafia da tônica, os acordes, a relativa e a comparação com a escala de base.

**Tech Stack:** tonal, Astro, React, Vitest, Playwright.

**Spec:** `PROMPT.md` (linha "Escalas" das obrigatórias e item 23) e `docs/pesquisa/02-teoria-e-trilha.md` T25–T27.

## Global Constraints

- Slugs e URLs que já existem não mudam.
- Música só com `verified: true` e 2 fontes escritas, abertas e lidas, que concordem em tom e afinação. Nada que dependa de ouvido. Sem letras.
- pt-BR, frases curtas, para iniciante. 320 px sem rolagem lateral, toque 44×44, AA nos 6 temas.
- Link interno com `url()`. Zod não vai para o cliente.

## Tipos novos

| id | nome na página ("Mi …") | tonal | graus | notas/corda | nota característica | compara com |
|---|---|---|---|---|---|---|
| `menor-harmonica` | menor harmônica | harmonic minor | 1 2 ♭3 4 5 ♭6 7 | 3 | 7 | menor |
| `frigio-dominante` | frígio dominante | phrygian dominant | 1 ♭2 3 4 5 ♭6 ♭7 | 3 | 3 | frigio |
| `frigio` | frígio | phrygian | 1 ♭2 ♭3 4 5 ♭6 ♭7 | 3 | ♭2 | menor |
| `dorico` | dórico | dorian | 1 2 ♭3 4 5 6 ♭7 | 3 | 6 | menor |
| `lidio` | lídio | lydian | 1 2 3 ♯4 5 6 7 | 3 | ♯4 | maior |
| `mixolidio` | mixolídio | mixolydian | 1 2 3 4 5 6 ♭7 | 3 | ♭7 | maior |
| `locrio` | lócrio | locrian | 1 ♭2 ♭3 4 ♭5 ♭6 ♭7 | 3 | ♭5 | menor |
| `hirajoshi` | hirajoshi | hirajoshi | 1 2 ♭3 5 ♭6 | 2 | – | menor |
| `in-sen` | in-sen | in-sen | 1 ♭2 4 5 ♭7 | 2 | – | menor |
| `iwato` | iwato | iwato | 1 ♭2 4 ♭5 ♭7 | 2 | – | menor |
| `kumoijoshi` | kumoijoshi | kumoijoshi | 1 ♭2 4 5 ♭6 | 2 | – | menor |
| `yo` | yo | ritusen | 1 2 4 5 6 | 2 | – | maior |

Jônio e eólio são a maior e a menor natural: aparecem com esses nomes nos textos, sem página própria.
Os nomes das escalas japonesas variam entre as fontes. O texto diz isso em uma frase e segue a definição da tabela.

## Decisões

- **Grafia:** a tônica é escrita na enarmônica com menos ♯ e ♭; no empate fica a de `ROOTS`. Ex.: Lá♭ frígio vira Sol♯ frígio e Dó♯ maior vira Ré♭ maior. O slug continua o de `ROOTS` (`la-bemol`, `do-sustenido`) e a página diz "o mesmo som de Lá♭ …". Vale para todos os tipos, inclusive os já publicados.
- **Relativa:** modos apontam para a maior com as mesmas notas; `menor-harmonica` ↔ `frigio-dominante`. Japonesas: sem relativa; a seção conta de qual escala ela é um recorte.
- **Acordes:** 7 notas = tríade em cada grau, com ♭/♯ no grau, `°` e `+`. Japonesas = tríades maiores e menores e power chords cujas notas estão todas na escala.
- **Índice `/escalas/`:** grupos "Primeiras escalas", "Menor harmônica e frígio", "Modos gregos" e "Escalas japonesas"; seletor com `<optgroup>` ou o equivalente do componente atual.

## Review Focus

- Dobrado bemol ou sustenido em qualquer uma das 12 × 17 páginas.
- Desenho com casa negativa ou acima de 24, ou largo demais para a mão (mais de 6 casas), nas 19 afinações, incluindo 7 cordas.
- Seletor com 17 tipos no celular: cabe a 320 px, sem esconder a pentatônica de quem está começando.
- Trocar de tipo mantém tônica e afinação, e não quebra links antigos com `?desenho=`.
- Texto que promete "modo = escala maior começando em outra nota" sem explicar por que soa diferente.

---

### Task 1: teoria, rotas e páginas

**Files:** Modify `src/theory/scales.ts`, `src/lib/scaleRoutes.ts`, `src/components/scale/ScalePicker.tsx`, `ScaleExplorer.tsx`, `src/pages/escalas/index.astro`, `src/pages/escalas/[raiz]/[tipo].astro`; Create `src/content/scaleTypes/<id>.yaml` (12). Test: `tests/unit/theory/scales.test.ts`, `tests/unit/lib/scaleRoutes.test.ts`, integridade, `tests/e2e/scales*.spec.ts`.

**Interfaces (Produces):**
```ts
type ScaleGroup = 'primeiras' | 'menores' | 'modos' | 'japonesas';
interface ScaleType { /* atuais */ group: ScaleGroup; characteristic?: string; compareWith?: ScaleTypeId }
function scaleTonic(root: SpelledNote, type: ScaleTypeId): SpelledNote; // enarmônica sem dobrados
function compareScales(tonic: SpelledNote, type: ScaleTypeId): { base: ScaleTypeId; changes: { from: string; to: string; note: SpelledNote }[] } | null;
// só entre escalas de 7 notas; ex.: Mi frígio → base 'menor', [{ from: '2', to: '♭2', note: Fá }]
```

- [ ] **Step 1: testes que falham.** Mi frígio = E F G A B C D; Mi frígio dominante = E F G♯ A B C D; Lá menor harmônica = A B C D E F G♯; Ré dórico, Fá lídio, Sol mixolídio e Si lócrio = notas naturais; Mi hirajoshi = E F♯ G B C; Lá in-sen = A B♭ D E G; Dó yo = C D F G A; Ré♭ frígio escrito em C♯. Nenhum dobrado acidente em 12 × 17. Relativas: Mi frígio → Dó maior; Lá menor harmônica ↔ Mi frígio dominante. Acordes de Lá menor harmônica: Am, B°, C+, Dm, E, F, G♯°. Graus do frígio: i ♭II ♭III iv v° ♭VI ♭vii. Todos os desenhos dentro de 0–24 em todas as afinações.
- [ ] **Step 2:** implementar teoria e rotas.
- [ ] **Step 3: páginas e índice.** Fatos "Nota característica" e "Comparando com a …" em texto estático. Seletor agrupado.
- [ ] **Step 4: textos** dos 12 tipos, no tom dos atuais, com `conceptIds` só de conceitos que existem (Task 2 completa).
- [ ] **Step 5:** e2e: abrir Mi frígio dominante, ouvir, trocar para Lá menor harmônica mantendo a afinação, índice com 17 × 12 links, 320 px e axe. Commit `feat(scales): modes, harmonic minor and japanese scales`.

### Task 2: conceitos e músicas

**Files:** Create `src/content/concepts/{menor-harmonica,frigio-e-frigio-dominante,modos-gregos,escalas-japonesas}.mdx`, `src/content/songs/lamb-of-god--laid-to-rest.yaml`; Modify YAMLs das escalas (`conceptIds`), `docs/pesquisa/09-musicas-v2.md`.

- `menor-harmonica` (nível 6, T25): o que muda da menor natural (♭7 → 7), por que o V vira maior, cadência andaluza. Exemplo: Sultans of Swing (Dm–C–B♭–A), já na coleção.
- `frigio-e-frigio-dominante` (6, T26): ♭2 como assinatura; a terça separa os dois; relação com a menor harmônica. Exemplo: Laid to Rest, riff da intro (compasso 12/8 não confirmado: só o Songsterr dizia, e ele não abriu), Drop D, Ré frígio dominante, **fora da playlist** (`docs/pesquisa/07-verificacao-navegador.md` §5).
- `modos-gregos` (7, T27): mesmas notas, outra tônica; nota característica; maior, menor e lócrio agrupados por som; tabela comparando com a maior.
- `escalas-japonesas` (7): as cinco, com o aviso de que os nomes variam.
- Músicas para dórico, mixolídio e frígio: só se houver 2 fontes abertas e lidas. Sem isso, o conceito fica sem música e o registro vai para a pesquisa 09.

- [ ] **Step 1:** testes de integridade (existem, níveis, links, 2 fontes). **Step 2:** escrever. **Step 3:** e2e dos 4 conceitos e da música a 320 px. **Step 4:** commit `feat(scales): mode concepts and songs`.
