# Treino de hoje e backup do progresso (V1 item 20) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar `/treino/`, que monta um treino de 15, 30 ou 60 minutos a partir do progresso da pessoa, com timer e metrônomo embutidos, e permitir salvar e restaurar o progresso num arquivo.

**Architecture:**
- Os exercícios são conteúdo: cada `src/content/levels/<n>.yaml` ganha `training`. `src/lib/training.ts` (puro) escolhe os blocos e conduz a sessão. `src/stores/training.ts` guarda sessão, histórico e BPM por exercício em `sup:training:v1`.
- A ilha `TrainingTool` reaproveita `createMetronomeEngine`, `keepScreenOn`, `Quiz` e `CriterionCheck`.
- O backup é um JSON com as chaves `sup:*`, validado pelos mesmos `parse*` dos stores.

**Tech Stack:** Astro 7, React 19, TypeScript strict, nanostores, Tone.js 15 (sob demanda), Vitest + Testing Library, Playwright. Nenhuma dependência nova.

**Spec:**
- `PROMPT.md`: "Treino de hoje" e "exportar/importar progresso" na Trilha; "Controles grandes no Treino de hoje"; Roadmap item 20.
- `docs/pesquisa/02-teoria-e-trilha.md` §3: blocos e regras do gerador.
- `docs/arquitetura.md` §6: persistência.

## Global Constraints

- **Interface:** 100% em pt-BR, segunda pessoa, frases curtas, para iniciante. Todo link interno usa `url()`. ♯/♭ em unicode na tela. Contraste AA ≥ 4,5:1 nos 6 temas. Áreas de toque ≥ 44×44 px. Sem rolagem horizontal a 320 px.
- **Legível a 1 metro:** durante o treino, o objetivo, o tempo, o BPM e o botão iniciar/pausar são os maiores elementos da tela e cabem juntos num celular de 390×844 sem rolar.
- **Progresso salvo intacto:** `sup:progress:v1`, `sup:settings:v1` e `sup:theme` mantêm formato e ids. Dado novo vai em `sup:training:v1`. Armazenamento bloqueado ou corrompido não quebra a página.
- **Nada sobrescreve o progresso sem a pessoa confirmar.**
- **Sem Zod no cliente:** a validação segue `src/stores/persist.ts`.
- **Texto e desenho batem:** todo exercício confere com o conceito, o critério ou a ferramenta que cita.
- **Nada depende do ouvido do desenvolvedor.**
- **Diário e gráfico de BPM são do V2:** não cite como se existissem.
- **Link no texto:** o build do Astro come a quebra de linha entre o texto e um `<a>`. Deixe o espaço na mesma linha.
- **Ambiente e commits:**
  - Node 24: `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
  - Só o usuário como autor: sem `Co-Authored-By` e sem menção ao Claude. Não dar push.
  - e2e com `PW_PORT=44xx`.

## Review Focus

1. **Sair para uma ferramenta no meio do treino, recarregar, ou o celular fechar a aba.** A sessão volta no mesmo bloco, pausada, com o tempo certo. Testes nas Tarefas 1 e 2.
2. **Tela apagada ou aba em segundo plano por muito tempo.** O treino não pula vários blocos: passa no máximo um, e o próximo começa do zero. Teste na Tarefa 1.
3. **Duas abas abertas.** Fazer um quiz em outra aba não é desfeito quando o treino grava. Teste na Tarefa 1.
4. **Arquivo errado na importação** (outro JSON, vazio, cortado, versão futura). Mensagem clara, e nada muda. Teste na Tarefa 3.
5. **Quem está começando (nada salvo) e quem já cumpriu tudo.** Os dois recebem um treino completo. Teste na Tarefa 1.

---

### Task 1: Exercícios, gerador e estado do treino

**Files:**
- Create: `src/lib/training.ts`, `src/stores/training.ts`
- Modify: `src/content/schemas.ts`, `src/content/levels/0.yaml` a `4.yaml`, `src/stores/persist.ts`, `src/stores/progress.ts`
- Test: `tests/unit/lib/training.test.ts`, `tests/unit/stores/training.test.ts`, `tests/unit/stores/progress.test.ts`, `tests/unit/content/integrity.test.ts`

**Interfaces:**
- Consumes: `isCriterionDone`, `localDay`, `TRACK_IDS`, `PUBLISHED_LEVELS`, `pickOfDay`, `songOfDay`, `dayNumber`, `parseParams`/`toSearch` do metrônomo, `readJSON`, `writeJSON`, `isRecord`.
- Produces (`lib/training.ts`):
  - `interface Drill { id: string; goal: string; how: string; metronome?: string; tool?: { label: string; tool: string }; conceptId: string }` (`metronome` é a query canônica do metrônomo sem `?`, ex.: `bpm=80&sub=2&swing=67`; sem ela, o bloco não tem metrônomo)
  - `interface TrainingLevel { level: number; criteria: Record<TrackId, Criterion>; warmup: Drill[]; chords: Drill[]; technique: Drill[]; songs: PanelSong[] }`
  - `type BlockKind = 'aquecimento' | 'acordes' | 'tecnica' | 'musica' | 'ouvido' | 'fechamento'`
  - `interface Block { kind: BlockKind; seconds: number; level: number; drillId?: string; songId?: string; quizId?: string }` (só ids: os textos vêm do conteúdo atual)
  - `type Minutes = 15 | 30 | 60`
  - `currentLevel(levels, track, progress): number`
  - `buildBlocks(minutes, levels, progress, history, now): Block[]`
  - `startBpm(drill, kind, savedBpm): number | null`, `bpmUp(bpm): number` (+4), `bpmDown(bpm): number` (−10%, arredondado), os dois entre 30 e 250
  - `interface Session { minutes: Minutes; blocks: Block[]; index: number; elapsedMs: number; runningSince: number | null; trainedMs: number; done: BlockKind[]; startedAt: string }`
  - funções puras da sessão: `play(s, now)`, `pause(s, now)`, `goTo(s, index, now)`, `blockElapsed(s, now)`, `tick(s, now): { session: Session; event: 'advance' | 'time-up' | null }`
  - `streak(history, now): number`
- Produces (`stores/training.ts`): `$training: atom<Training>`, `interface Training { session: Session | null; history: { date: string; minutes: number; blocks: BlockKind[] }[]; bpm: Record<string, number> }`, `parseTraining(raw)`, `saveSession`, `saveBpm(drillId, bpm)`, `finishSession(now)`, `discardSession()`.
- Produces (`persist.ts`): `onKeyChange(key, cb): () => void`, que avisa quando outra aba muda a chave (evento `storage`).

**Conteúdo (`training` em cada nível; `warmup`, `chords`, `technique`).** O `goal` é curto, com no máximo 60 caracteres, sem BPM (a tela mostra). O `how` tem uma ou duas frases.

| Nível | warmup | chords | technique |
|---|---|---|---|
| 0 | Cromático 1-2-3-4, só para baixo (60) | Colcheias abafadas, contando "1 e 2 e" (60, sub 2); Semínimas abafadas, 1 batida por clique (60) | Cromático da corda 6 à 1 e de volta (60) |
| 1 | Cromático 1-2-3-4, só para baixo (60) | Trocar Em → G, 1 batida por tempo (60); Trocas de 1 minuto entre Em e Am (sem metrônomo); Batida básica em Em (60, sub 2) | Riff nas cordas graves, em colcheias (60, sub 2) |
| 2 | Cromático 1-2-3-4, só para baixo (80) | Shuffle de 12 compassos em Lá (80, sub 2, swing 67); Trocar E5 → A5 → G5 → D5 (80) | Palm mute na corda 6, só para baixo (100, sub 2); Hammer-on, pull-off e slide (60) |
| 3 | Pentatônica menor de Lá, desenho 1 (80, sub 2) | 12 compassos em Lá com A7, D7 e E7 (70, sub 2, swing 67); Trocar Fmaj7 → C (60) | Bend de 1 tom até a nota certa (sem metrônomo, afinador); Improvisar nos 12 compassos em Lá (sem metrônomo, base no montador a 80) |
| 4 | Escala maior de Sol em 1 posição (80, sub 2) | G – D – Em – C com pestanas (70); Dedilhado simples (60); Contar em 6/4 (70, compasso 6-4) | Pentatônica menor em 3 tons: Lá, Mi e Sol (80, sub 2); Pentatônica maior de Sol (80, sub 2) |

Cada exercício cita um conceito do próprio nível e, se ajuda, uma ferramenta. Use `F7M` se é assim que o site escreve.

**Regras do gerador:**
- **Nível por trilha:** o primeiro nível publicado com o critério daquela trilha em aberto; se todos estão cumpridos, o último publicado. O aquecimento usa o nível de Riffs & Solo.
- **Blocos (minutos):**
  - 15: aquecimento 3, acordes 5, técnica **ou** música 5, ouvido 2.
  - 30: aquecimento 5, acordes 8, técnica 7, música 7, ouvido 3.
  - 60: aquecimento 10, acordes 10, técnica 10, música 15, ouvido 10, fechamento 5.
- **Técnica ou música (15):** o que está há mais dias sem aparecer no histórico; nunca feito conta como o mais antigo; empate: dia ímpar do mês técnica, par música.
- **Rodízio:** `pickOfDay` nos exercícios do bloco. Na técnica e no aquecimento, o mesmo exercício não sai duas vezes no mesmo treino.
- **Música:** `songOfDay` entre as do nível de Acordes & Ritmo; sem nenhuma, o nível anterior mais próximo que tenha.
- **Teoria:** nos treinos de 30 e 60, o bloco de acordes leva o `quizId` da Teoria. O bloco de ouvido leva o de Ouvido.
- **BPM:** começa no salvo para aquele exercício, ou no do conteúdo. No aquecimento, 10% abaixo.

**Regras da sessão:**
- O tempo vem do relógio (`now − runningSince`), não de contagem de ticks.
- `tick` num bloco no fim: com `quizId`, ou no último bloco, o tempo acaba e a sessão espera a pessoa (`time-up`, uma vez só); nos outros, passa para o próximo, que começa do zero em `now` (`advance`), um bloco por vez.
- `trainedMs` soma o tempo rodado, no máximo a duração do bloco em cada bloco. `done` recebe o tipo do bloco quando ele rodou pelo menos metade da duração.
- `finishSession` grava no histórico se `done` não está vazio (uma entrada por dia: soma minutos e junta blocos) e apaga a sessão. O histórico guarda os últimos 400 dias.
- Sessão lida do armazenamento volta pausada, sem contar o tempo em que a página esteve fechada além do que o relógio já mostrava no último salvamento. Sessão de outro dia, ou com exercício, música ou quiz que não existe mais, é descartada, mas o que já foi treinado entra no histórico do dia dela.
- `streak`: dias seguidos com treino, terminando hoje ou ontem.

**Duas abas:** `$progress` e `$training` releem a chave quando outra aba grava, sem regravar.

- [ ] **Step 1: Testes do conteúdo.** Todo nível publicado tem pelo menos um exercício por grupo; ids únicos; `goal` ≤ 60 caracteres; `metronome` canônica; `toolProblem` nulo; `conceptId` existe e é de nível ≤ ao do exercício.
- [ ] **Step 2: Esquema e YAML.** PASS.
- [ ] **Step 3: Testes do gerador.** Progresso vazio → nível 0 em tudo, nos três tamanhos, com a soma dos segundos exata; tudo cumprido → nível 4; trilhas em níveis diferentes → cada bloco no seu; alternância técnica/música pelo histórico e pelo dia; nível sem música cai no anterior; 60 dias seguidos geram treinos válidos sem repetir exercício no mesmo treino.
- [ ] **Step 4: Testes da sessão.** Pausa e retomada; aba dormindo 40 minutos avança um bloco só; `time-up` sai uma vez; voltar de bloco; `trainedMs` e `done`; BPM 60 → 64 → 58 e os limites.
- [ ] **Step 5: Testes do store.** Ida e volta; JSON corrompido campo a campo; sessão de ontem; exercício que sumiu; evento `storage` atualiza `$progress` e `$training` sem gravar de volta; marcar um critério depois mantém o quiz feito na outra aba.
- [ ] **Step 6: Implemente e rode tudo.** `npx vitest run`, `npx astro check`. Commit `feat(training): daily training planner and session`

### Task 2: Página e ilha do treino

**Files:**
- Create: `src/pages/treino/index.astro`, `src/components/training/TrainingTool.tsx`, `TrainingSetup.tsx`, `TrainingRun.tsx`, `TrainingSummary.tsx`, `training.module.css`, `tests/unit/components/TrainingTool.test.tsx`, `tests/e2e/training.spec.ts`
- Modify: `src/components/home/FirstVisit.tsx`, `src/components/layout/ToolPage.astro`, `src/components/layout/BottomNav.astro`, `src/pages/trilha/index.astro`, `docs/arquitetura.md`
- Test: `FirstVisit.test.tsx`, `layout.spec.ts`, `base-path.spec.ts`, `harmony.spec.ts` (listas de rotas)

**Interfaces:**
- Consumes: tudo da Tarefa 1; `createMetronomeEngine`, `playNotes`, `preloadAudio`, `keepScreenOn`, `Quiz`, `CriterionCheck`, `toolPath`.
- Produces: rota `/treino/`; `TrainingTool({ levels: TrainingLevel[] })`, `client:only` (lê o progresso salvo).

**Telas:**
1. **Escolha:** "Quanto tempo você tem hoje?", três botões grandes (15, 30 e 60 min; 15 marcado quando o nível de Acordes & Ritmo é 0 ou 1, senão 30), a lista de blocos com tempo e objetivo, e `Começar o treino`. Se há sessão salva: `Continuar o treino` e `Começar outro`.
2. **Treino:** "Bloco 2 de 4: Acordes & Ritmo", o objetivo em letra enorme, o tempo que falta, `Pausar`/`Continuar` grande, e o metrônomo: BPM enorme, `Ligar metrônomo`/`Desligar metrônomo`, `Errei 2 seguidas: −10%` e `3 limpas: +4`. Depois, menores: como fazer, link da ferramenta e do conceito (em outra aba, com aviso no texto), `Bloco anterior`, `Próximo bloco`, `Encerrar treino`.
   - Música: título, artista, o trecho do nível e o link da página. Frase: "Trabalhe o trecho que ainda não sai, não a música inteira."
   - Ouvido e, em 30 e 60, teoria: o `Quiz` do critério, embutido. No ouvido não há metrônomo.
   - Nos 60 min, os últimos 2 minutos do aquecimento mostram "Agora sem olhar para a mão".
3. **Fim:** "Treino feito", minutos treinados, sequência de dias ("3 dias seguidos"), e os dois critérios de execução do nível atual com `CriterionCheck` ("Consegui hoje"). No de 60, é o bloco de fechamento.

**Regras:**
- O timer só anda depois de `Começar`. Trocar de bloco desliga o metrônomo e carrega o BPM do próximo. Pausar desliga os dois; continuar religa o metrônomo se estava ligado.
- Na troca e no fim do tempo, dois sinos curtos (`playNotes`). Se o áudio falha, o treino segue e a tela avisa.
- A tela fica acesa enquanto o timer anda. `role="status"` anuncia a troca de bloco e o fim do tempo, nunca cada segundo.
- `Encerrar treino` antes do fim pede confirmação na própria tela.
- A sessão é salva a cada mudança e a cada 5 segundos rodando, e quando a página some (`visibilitychange`, `pagehide`).

- [ ] **Step 1: Testes da ilha** com relógio falso: escolha, começar, avanço automático com aviso, `time-up` no ouvido, pausa, BPM salvo por exercício, recarregar e continuar, encerrar antes e no fim, áudio que falha.
- [ ] **Step 2: Implemente a ilha.** PASS.
- [ ] **Step 3: Página e ligações.** `ToolPage` (`current="treino"`, primeiro da lista de ferramentas) com Como usar ("tocar não é treinar"), Dica (3 limpas sobem, 2 erros descem), Teoria (por que blocos curtos e dias seguidos), Erro comum e Veja também. Na home de quem volta, `Treino de hoje` é botão no cartão "Próximo passo da trilha", e a lista de atalhos ganha a entrada. Link em `/trilha/`.
- [ ] **Step 4: e2e** com o relógio do Playwright: um treino de 15 minutos inteiro; recarregar no meio; metrônomo liga e muda de BPM; a 390×844 objetivo, tempo, pausa e BPM cabem sem rolar; 320 px sem rolagem lateral; sem erros no console; sair da página para o som.
- [ ] **Step 5: Rode tudo**, veja a página a 320, 390 e 1280 px, atualize `docs/arquitetura.md`. Commit `feat(training): publish daily training page`

### Task 3: Salvar e restaurar o progresso

**Files:**
- Create: `src/lib/backup.ts`, `src/components/trail/ProgressBackup.tsx`, `ProgressBackup.module.css`, `tests/unit/lib/backup.test.ts`, `tests/unit/components/ProgressBackup.test.tsx`
- Modify: `src/pages/trilha/index.astro`, `src/pages/trilha/[nivel].astro`, `src/components/settings/SettingsSheet.tsx`, `docs/arquitetura.md`
- Test: `tests/e2e/trilha.spec.ts`

**Interfaces:**
- Produces:
  - `interface Backup { app: 'shut-up-and-play'; version: 1; exportedAt: string; theme: ThemeId; settings: Settings; progress: Progress; training: Training }`
  - `createBackup(state, now): Backup`, `backupFileName(now): string` (`shut-up-and-play-2026-12-16.json`)
  - `readBackup(text): { ok: true; backup: Backup } | { ok: false; reason: 'not-json' | 'not-ours' | 'newer' }`
  - `backupSummary(b: Pick<Backup, 'progress' | 'training'>): { criteria: number; quizRounds: number; trainingDays: number }`

**Regras:**
- Seção "Seu progresso" em `/trilha/`, com `id="progresso"`: `Salvar num arquivo` e `Restaurar de um arquivo`. O texto diz que o progresso fica só neste navegador e para que serve o arquivo.
- Restaurar mostra antes o que o arquivo tem e o que há aqui ("O arquivo tem 5 critérios, 12 rodadas de quiz e 8 dias de treino. Aqui você tem…") e pede `Substituir pelo arquivo` ou `Cancelar`. Só então grava, e aplica tema e ajustes na hora.
- A sessão de treino em andamento não entra no arquivo. Restaurar apaga a que houver aqui.
- Arquivo com mais de 1 MB é recusado sem ler. Cada motivo de erro tem sua frase, com o que fazer. O mesmo arquivo pode ser escolhido de novo depois de um erro.
- Os níveis da trilha e `Ajustes` levam a `/trilha/#progresso`.

- [ ] **Step 1: Testes de `backup.ts`:** ida e volta idêntica; cada motivo de erro; JSON de outro app; campos inválidos caem no padrão; caminho suspeito em `lastVisited` não vira link.
- [ ] **Step 2: Implemente.** PASS.
- [ ] **Step 3: Testes do componente:** baixar, prévia, cancelar não muda nada, confirmar muda tudo, erro claro.
- [ ] **Step 4: Implemente o componente e as ligações.**
- [ ] **Step 5: e2e:** marcar um critério, salvar, limpar o `localStorage`, restaurar e ver o critério marcado.
- [ ] **Step 6: Rode tudo** e faça o commit `feat(trail): save and restore progress`
