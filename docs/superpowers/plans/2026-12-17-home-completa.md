# Home completa — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** fechar o que falta no painel da home: o riff do dia e uma música que combina com o acorde do dia.

**Architecture:** duas funções puras em `src/lib/homePanel.ts` escolhem pela data; a ilha da home reusa o gerador de riff e o `Tab`, que já existem.

**Tech Stack:** Astro, React, Vitest, Playwright.

**Spec:** `PROMPT.md`: "Home: hub de estudo" ("Acorde/riff do dia com uma música das minhas playlists") e item 28.

**Divisão:** as 6 guitarras em SVG, o morph e a vibração delas são de outro trabalho (branch `Vini1307/guitarras-previa`), que mexe em `src/pages/index.astro`, `src/components/chord/ChordCard.tsx`, um store novo e arquivos novos da guitarra em `src/components/home/`. Aqui não se toca em `ChordCard.tsx` nem se cria guitarra; em `index.astro`, só os dados das músicas.

## Global Constraints

- A home diz só o que os dados provam: música ligada ao acorde é a que está **no tom** dele, com `verified: true`, afinação padrão e sem capotraste. Nada de afirmar que a música "usa" o acorde. Sem letras.
- O dia é o local (`dayNumber`), decidido ao montar: nada troca no meio da visita.
- Nada novo em `sup:*`; temas, ids e formatos não mudam.
- pt-BR curto, para iniciante; 320 px sem rolagem da página, 44×44, AA nos 6 temas, canhoto, movimento reduzido.
- A primeira visita continua com "Comece aqui" acima de tudo e não ganha blocos novos. A home continua abrindo sem internet.

## Review Focus

- Dia sem música no tom (hoje, Lá maior): continua "Música do dia", sem afirmar ligação.
- O riff da home e o do link têm de ser o mesmo, para quem tem outra afinação salva.
- Dois sons na home (acorde e riff): tocar um durante o outro.
- Peso da home: o gerador entra na ilha sem atrasar a primeira pintura.
- Dias seguidos com o mesmo riff.

---

### Task 1: riff do dia e música do acorde
**Files:** Modify `src/lib/homePanel.ts`, `src/components/home/FirstVisit.tsx`, `src/components/home/FirstVisit.module.css`, `src/pages/index.astro` (dados das músicas e CSS do `Tab`), `docs/arquitetura.md`, `README.md`. Test: `tests/unit/lib/homePanel.test.ts`, `tests/unit/components/FirstVisit.test.tsx`, `tests/e2e/home.spec.ts`.
```ts
export interface PanelSong { /* campos atuais + */ key: string; tuning: TuningId; capo: number; fromPlaylist: boolean }
/** Nível fácil, afinação padrão; muda todo dia e é igual para todo mundo. */
export function riffOfDay(d: Date): RiffOptions;
/** Verificada, afinação padrão, sem capotraste e no tom do acorde; as da playlist antes das outras. Rodízio por dia. */
export function songForChord<T extends PanelSong>(songs: readonly T[], symbol: string, d: Date): T | undefined;
```
- No cartão do acorde: com música no tom, título "Para tocar depois" e a linha "No tom de Mi menor, o acorde de hoje." Sem, o bloco "Música do dia" de hoje, igual.
- Cartão "Riff do dia", só no painel de quem volta: título com tom e escala, `Tab` com as mesmas opções de som do gerador, e link "Abrir no gerador" (`riffSearch`) que mostra o mesmo riff.
- [ ] Testes que falham: riff igual no dia todo, diferente em dias seguidos por um ano, sempre disponível; link abre o mesmo riff com outra afinação salva; para cada acorde do dia e cada dia, a música escolhida cumpre as regras (dados reais); playlist antes; sem música no tom cai na atual; primeira visita sem blocos novos; 320 px sem rolagem; home sem rede → implementar → prints a 320, 390 e 1280 px → commit `feat(home): riff of the day and matching song`.
