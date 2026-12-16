# Trilha níveis 5, 6 e 7 — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** publicar os níveis 5, 6 e 7 da trilha com conceitos, critérios, quizzes e exercícios do Treino de hoje.

**Architecture:** conteúdo em `levels/*.yaml` e `concepts/*.mdx`, perguntas em `src/quiz/levels567.ts`, e por último `PUBLISHED_LEVELS`. Nada fica publicado pela metade: os níveis só abrem na última tarefa.

**Tech Stack:** Astro, React, tonal, Vitest, Playwright.

**Spec:** `docs/pesquisa/02-teoria-e-trilha.md` §2.2, §2.3 e tabela T19–T31; `PROMPT.md`, tabela da Trilha.

## Global Constraints

- Critérios e BPMs são os da §2.3, sem mudar números.
- Critérios de execução valem em 2 dias; quizzes: `minScore: 0.8, rounds: 2, questions: 10`.
- Ids novos seguem `n5-acordes-ritmo`, `n5-riffs-solo`, `n5-teoria`, `n5-ouvido` (idem 6 e 7). Ids que já existem não mudam; formatos de `sup:*` também não.
- Exercício: `goal` ≤ 60 caracteres e sem BPM; conceito de nível ≤ ao do exercício; metrônomo na ordem canônica do site; pelo menos 1 de aquecimento, 1 de acordes e 1 de técnica por nível (o nível 4 tem 1 + 3 + 2).
- Notas, casas e sequências citadas em texto são conferidas por teste contra `src/theory`.
- Música só com `verified: true` e 2 fontes escritas, abertas e lidas, que concordem em tom e afinação. Sem letras, sem verificação de ouvido. Sem fonte boa, o conceito fica sem música.
- pt-BR, frases curtas, para iniciante. Conceito novo no formato dos atuais. 320 px, 44×44, AA nos 6 temas, `url()`.

## Conceitos por nível (negrito = novo)

| Nível | Acordes & Ritmo | Riffs & Solo | Teoria | Ouvido |
|---|---|---|---|---|
| 5 | `tetrades`, `royal-road`, `acorde-hendrix`, `acordes-7-e-9`, **`sus-e-add9`**, **`semicolcheias-funk`** | **`ligar-a-pentatonica`** (5 desenhos, CAGED), **`arpejos-de-tetrades`** | `tetrades`, **`campo-em-tetrades`**, **`ii-v-i`** (ciclo como motor) | **`ouvir-tetrades`** |
| 6 | **`afinacoes-graves`** (Drop C/B, 7 cordas opcional), **`chug-em-semicolcheias`**, **`cadencia-andaluza`** | **`palhetada-alternada-rapida`** (com tremolo picking), **`pinch-harmonic`**, `menor-harmonica`, `frigio-e-frigio-dominante` | `menor-harmonica`, `frigio-e-frigio-dominante` | **`ouvir-escalas-menores`** (com 2m × 2M) |
| 7 | `marusa`, **`acordes-emprestados`**, **`modulacao`**, `extensoes`, **`compassos-7-4-e-7-8`** | **`improviso-modal`**, **`mirar-notas-do-acorde`** | `modos-gregos`, **`dominantes-secundarias`**, `acordes-emprestados`, `modulacao` | **`ouvir-modos-e-modulacao`** |

## Decisões

- Afinação drop do nível 6: a mesma técnica serve em Drop D; Drop C e B são opcionais, porque podem pedir cordas mais grossas.
- Vamp modal pelo montador do Campo harmônico: dórico `i–IV` em Ré, mixolídio `I–♭VII` em Sol, a 90 BPM. Link pronto no critério e no conceito.
- No quiz, modo e escala soam como sequência de notas, subindo, com a mesma tônica em todas as opções.
- "Modulou meio tom ou um tom?": IV–V–I num tom e de novo no tom acima.
- Último nível: sem "em breve". No fim da trilha, o site parabeniza e manda para o Treino de hoje e as Músicas.

## Review Focus

- Quem já concluiu 0–4 e tem progresso salvo: o painel, o treino e "Onde parei" apontam para o nível 5, sem perder nada.
- Critério que o metrônomo ou o montador do site não abre (compasso 7/4, `bVII` na URL).
- Pergunta com duas respostas certas (enarmonia, acordes com as mesmas notas) ou opção que entrega a resposta pela grafia.
- Quem está no nível 0 vê 8 níveis: a lista continua leve e clara a 320 px.
- Texto do nível 7 que exige teoria nunca explicada antes.

---

### Task 1: quizzes dos níveis 5 a 7

**Files:** Create `src/quiz/levels567.ts`; Modify `src/quiz/generators.ts` (`QUIZ_IDS`, `MAKERS`), `src/quiz/ear.ts` se faltar áudio de escala. Test: `tests/unit/quiz/levels567.test.ts`.

**Interfaces (Produces):** `LEVEL_567_MAKERS: Record<'n5-teoria'|'n5-ouvido'|'n6-teoria'|'n6-ouvido'|'n7-teoria'|'n7-ouvido', ((rng: Rng) => QuizQuestion)[]>`.

| Quiz | Tipos de pergunta |
|---|---|
| `n5-teoria` | notas de uma tétrade (7M, 7, m7, m7♭5); acorde de um grau no campo em tétrades; qual forma do CAGED tem a tônica naquela casa (na casa 3, Dó usa a forma de Lá) |
| `n5-ouvido` | 7M × 7 × m7 × m7(♭5) |
| `n6-teoria` | nota que muda da menor natural para a harmônica; de qual menor harmônica vem o frígio dominante de X; o V da cadência andaluza; qual grau separa frígio e frígio dominante |
| `n6-ouvido` | menor natural × menor harmônica × frígio (escala subindo); 2m × 2M |
| `n7-teoria` | nota característica do modo; de qual escala maior vem o modo; dominante secundária de um grau (V7 de vi em Dó = E7); de qual tom vem o acorde emprestado (♭VI, iv, ♭VII) |
| `n7-ouvido` | maior × mixolídio × dórico; modulou meio tom ou um tom |

- [ ] **Step 1: testes que falham:** 200 sementes por quiz × 10 perguntas: sem repetição, 1 resposta certa, opções com rótulo e altura diferentes, sem dobrado acidente, explicação de até 2 frases. Casos fixos: `Cmaj7` = Dó Mi Sol Si; iii em Ré = F♯m7; Lá menor → harmônica muda Sol para Sol♯; Mi frígio dominante vem de Lá menor harmônica; V7/vi em Dó = E7; ♭VI em Dó (A♭) vem de Dó menor.
- [ ] **Step 2:** implementar e deixar verde. Commit `feat(quiz): questions for levels 5 to 7`.

### Task 2: nível 5
**Files:** Create `src/content/levels/5.yaml` e os 6 conceitos novos da tabela; músicas candidatas já pesquisadas em `03-exemplos-ocidentais.md`: Still Got the Blues (tétrades e ciclo), Kiss (funk e 9ª), Snow (arpejo). Test: integridade, e2e de conceitos.
Critérios: Royal Road em Ré com tétrades (G7M–A7–F♯m7–Bm7), 4 voltas a 70, e 1 minuto de semicolcheias abafadas a 80; 5 desenhos da pentatônica de Lá, da casa 5 à 17, em colcheias a 70, e arpejos de 7M, m7 e 7 em 1 posição a 70.
- [ ] Testes das notas e casas citadas → conteúdo → verde → commit `feat(trail): level 5 content`.

### Task 3: nível 6
**Files:** Create `src/content/levels/6.yaml` e os 6 conceitos novos; músicas candidatas: Chop Suey! ou Toxicity (Drop C), Duality (Drop B), Blind (7 cordas), Cowboys From Hell (pinch), Sultans of Swing (andaluza, já na coleção: novo exemplo de nível 6).
Critérios: chug em semicolcheias com palm mute em afinação drop, alternando com power chord de um dedo, 4 compassos a 100, e andaluza Am–G–F–E, 4 voltas a 80; tremolo em uma nota, 30 s em semicolcheias a 120, e menor harmônica e frígio dominante em 1 posição, colcheias a 90.
- [ ] Testes → conteúdo → verde → commit `feat(trail): level 6 content`.

### Task 4: nível 7
**Files:** Create `src/content/levels/7.yaml` e os 7 conceitos novos; se o metrônomo não tiver 7/4 e 7/8, acrescentar em `src/audio/metronome/params.ts` sem mudar as URLs atuais.
Critérios: 丸サ em Dó (Fmaj7–E7–Am7–Gm7–C7), 4 voltas a 80, e padrão em 7/4 contando, 4 compassos a 80 com acento no 1; improvisar 2 min sobre vamp dórico ou mixolídio a 90, mirando a nota característica (6 no dórico, ♭7 no mixolídio) em cada compasso.
- [ ] Testes → conteúdo → verde → commit `feat(trail): level 7 content`.

### Task 5: publicar os níveis
**Files:** Modify `src/lib/trailProgress.ts` (`PUBLISHED_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7]`), `FirstVisit.tsx`, `trilha/index.astro` (seção "Em breve" some quando não há nível a lançar), `trilha/[nivel].astro`, `docs/arquitetura.md`, testes com "5 níveis" e "em breve"; revisar `training: false` nos exemplos de música dos níveis 5–7.
- [ ] **Step 1: testes que falham:** 8 níveis; nenhum "em breve" na trilha e na home; com 0–4 concluídos, a home aponta para o nível 5 e o treino monta blocos do 5; com tudo concluído, mensagem final com links; o arquivo de salvar antigo restaura.
- [ ] **Step 2:** implementar; e2e de trilha, treino, home e quiz nos 3 projetos. Commit `feat(trail): publish levels 5 to 7`.
