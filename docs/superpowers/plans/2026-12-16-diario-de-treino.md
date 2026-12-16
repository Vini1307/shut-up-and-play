# Diário de treino com gráfico de BPM — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mostrar o que a pessoa treinou, o BPM de cada exercício ao longo do tempo e as anotações dela.

**Architecture:** uma chave nova, `sup:diary:v1`, guarda o BPM por dia e as notas; dias e minutos continuam vindo de `sup:training:v1`, que não muda. A página `/diario/` junta os dois. O gráfico é SVG próprio.

**Tech Stack:** Astro, React, nanostores, Vitest, Playwright. Sem biblioteca de gráfico.

**Spec:** `PROMPT.md` linha "Diário de treino" e item 25; `docs/pesquisa/02-teoria-e-trilha.md` §3 (fechamento de 60 min e BPM automático).

## Global Constraints

- `sup:training:v1` e os outros formatos e ids salvos não mudam. O histórico de BPM começa do zero; não inventar pontos a partir do último BPM salvo.
- Arquivo de salvar/restaurar: `version` continua 1, com o campo `diary` opcional. Arquivo antigo, sem `diary`, restaura tudo e **não apaga** o diário que está no navegador.
- Datas no fuso local, por `localDay`. Um ponto por exercício por dia: vale o último BPM do dia.
- `$diary` só em ilha `client:only` ou depois de clique. `useSettings()` para preferências.
- pt-BR curto, 320 px, 44×44, AA nos 6 temas, `prefers-reduced-motion`.

## Decisões

- Limites: 400 dias de pontos e 400 notas de até 500 caracteres (o mesmo teto do histórico).
- O BPM entra no diário depois de 30 s seguidos com o timer andando e o metrônomo ligado nesse BPM. Mudar o BPM, pausar ou desligar o metrônomo zera a conta. Assim nenhum ponto vem de um BPM que a pessoa não tocou, e fechar a página no meio não perde o registro.
- Notas: uma por dia, no fim do treino e na página do diário. Texto puro.
- O gráfico mostra um exercício por vez, com a meta do critério como linha de referência quando o exercício tem uma, e a mesma informação em tabela.
- Excluir: dá para apagar a nota de um dia. Apagar o diário inteiro não entra.

## Review Focus

- 0, 1 e 400 pontos; buracos de semanas; BPM que cai.
- Exercício cujo id saiu do conteúdo: os pontos antigos não quebram a página.
- Duas abas abertas e dois treinos no mesmo dia.
- `localStorage` cheio ou bloqueado: o treino não pode falhar por causa do diário.
- Nota com HTML, emoji ou texto colado muito longo.

---

### Task 1: dados e arquivo de progresso
**Files:** Create `src/stores/diary.ts`, `src/lib/diary.ts`; Modify `src/components/training/TrainingRun.tsx` (registro do BPM no relógio do bloco), `src/lib/backup.ts`, `src/stores/backup.ts`, resumo da restauração. Test: unidade de cada um.

```ts
export interface BpmPoint { date: string; drillId: string; bpm: number }
export interface Diary { bpm: BpmPoint[]; notes: Record<string, string> }  // data → nota
export const DIARY_KEY = 'sup:diary:v1';
export function parseDiary(v: unknown): Diary;                  // campo ruim cai fora, sem perder o resto
export function recordBpm(d: Diary, p: BpmPoint): Diary;        // troca o ponto do mesmo dia e exercício
export function setNote(d: Diary, date: string, text: string): Diary; // vazio apaga
export function seriesFor(d: Diary, drillId: string): { date: string; bpm: number }[]; // ordem de data
```
- [ ] Testes que falham (um ponto por dia, limites, dados corrompidos, arquivo antigo mantém o diário atual, arquivo novo vai e volta, arquivo mais novo é recusado como hoje) → implementar → `feat(diary): bpm history and notes`.

### Task 2: página e gráfico
**Files:** Create `src/pages/diario/index.astro`, `src/components/diary/{Diary,BpmChart}.tsx` + CSS; Modify `TrainingSummary.tsx` (nota do dia e link), `/treino/`, `/trilha/#progresso`, painel da home e menu de ferramentas, `docs/arquitetura.md`.
- [ ] Testes que falham: estado vazio com link para o treino; escolher exercício; pontos, linha da meta e tabela; leitor de tela lê um resumo ("de 60 a 84 BPM em 5 treinos"); escrever e apagar nota; treino de verdade gera ponto; 320 px; 6 temas.
- [ ] Implementar, usando a skill `dataviz` para forma, escala de tempo e cores. Commit `feat(diary): training diary page with bpm chart`.
