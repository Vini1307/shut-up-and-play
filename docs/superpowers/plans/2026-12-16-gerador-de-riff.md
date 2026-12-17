# Gerador de riff — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** criar riffs tocáveis: power chords com a tônica como âncora e notas soltas da pentatônica ou de outra escala entre eles.

**Architecture:** um gerador puro e com semente (`src/riff/`) devolve a tab no texto que o componente `Tab` já lê (`parseTab`), desenha e toca. A página só escolhe opções e mostra o resultado.

**Tech Stack:** Astro, React, tonal, Vitest, Playwright.

**Spec:** `PROMPT.md`: "Gerador de riff (notas soltas da pentatônica/escala sobre power chord, com a tônica como âncora)" e item 27.

## Global Constraints

- Mesmo tom, opções e semente dão sempre o mesmo riff, e tudo vai na URL para compartilhar. URL inválida cai no padrão.
- Todo riff sai tocável: regras abaixo garantidas por teste com milhares de sementes, não por sorte.
- Nada em `sup:*` além das preferências que já existem. Sem rede.
- O riff é gerado por regra; a página não diz que ele imita músicas ou artistas.
- pt-BR curto, 320 px sem rolagem da página (a tab rola dentro dela), 44×44, AA nos 6 temas, `prefers-reduced-motion`.

## Opções

| Opção | Valores | Padrão |
|---|---|---|
| Tom | 12 tônicas | Mi |
| Escala | pentatônica menor, blues, menor natural, frígio, frígio dominante | pentatônica menor |
| Afinação | todas as do site cujas duas cordas mais graves estão a uma 4ª ou 5ª justa | a salva em Ajustes, se servir; senão a padrão |
| Nível | fácil (colcheias, 2 cordas), médio (3 cordas, pausas), difícil (semicolcheias, 3 cordas) | fácil |
| Tamanho | 1 ou 2 compassos de 4/4 | 2 |
| Andamento | 50 a 180 BPM | 90 |

## Regras do riff

1. O tempo 1 de cada compasso é o power chord da tônica (fundamental na corda mais grave ou na seguinte, na casa mais baixa que couber, até a casa 12); o riff termina em nota que leva de volta à tônica: ♭7, ♭2, 4 ou 5, se estiver na escala.
2. Outros power chords só em graus da escala cuja 5ª justa também está na escala.
3. Notas soltas só da escala, nas 3 cordas mais graves, dentro de uma janela de 5 casas que contém a âncora. Corda solta vale quando a tônica é a corda solta.
4. Nenhum salto de casa maior que 4 entre ataques seguidos; nenhuma nota repetida mais de 3 vezes fora do pedal.
5. Palm mute no pedal da tônica; power chord sem palm mute.
6. O segundo compasso repete o começo do primeiro e muda o final: é isso que faz soar como riff.

## Review Focus

- Tônica que cai muito acima na corda grave em Drop C ou meio tom abaixo.
- "Outro riff" devolvendo o mesmo riff duas vezes seguidas.
- Clicar em tocar várias vezes, trocar opção tocando, sair da página tocando.
- Leitor de tela lendo a tab (a versão em texto do `Tab`), e foco depois de "Outro riff".
- Frígio dominante: power chords que saem da escala.

---

### Task 1: gerador
**Files:** Create `src/riff/generate.ts`, `src/riff/params.ts`. Test: `tests/unit/riff/*.test.ts`.
```ts
export interface RiffOptions { tonic: SpelledNote; scale: RiffScale; tuning: TuningId; level: 'facil' | 'medio' | 'dificil'; bars: 1 | 2; bpm: number; seed: number }
/** `src` é o texto que `Tab` recebe; `subdivision`: 2 = colcheias, 4 = semicolcheias. */
export interface Riff { src: string; subdivision: 2 | 4; chords: string[]; notes: string[] }
export function generateRiff(o: RiffOptions): Riff;
export function readRiffParams(search: string, saved: TuningId): { options: RiffOptions; canonicalSearch: string | null };
export function riffSearch(o: RiffOptions): string;
```
- `RiffScale` é um subconjunto de `ScaleTypeId`; as notas vêm de `scaleNotes`, com a grafia do tom. Aleatoriedade só por um gerador com semente (nada de `Math.random` aqui).
- Se uma combinação não tiver digitação dentro das regras, ela não é oferecida; o teste lista as que ficaram de fora e a página não deixa escolher.
- `nextSeed(o: RiffOptions): number` devolve a próxima semente cujo riff é diferente do atual.
- [ ] Testes que falham para cada regra em todas as combinações × 50 sementes; determinismo; duração exata dos compassos; ida e volta da URL → implementar → `feat(riff): seeded riff generator`.

### Task 2: página
**Files:** Create `src/pages/gerador-de-riff/index.astro`, `src/components/riff/RiffTool.tsx` + CSS; Modify menu Ferramentas, atalhos da home, página da pentatônica e do power chord (link), `docs/arquitetura.md`, `README.md`.
- `Tab` ganha a opção `loop?: boolean` (padrão `false`, sem mudar nada onde já é usado): repete sem buraco entre uma volta e outra até parar.
- Trocar qualquer opção ou sair da página para o som. A URL muda com `replaceState`.
- A página fica fora do pré-carregamento offline: abre sem rede depois de visitada.
- Botões: "Outro riff", "Ouvir", "Repetir" (loop) e "Copiar link"; link para o metrônomo no mesmo BPM. Texto curto "Por que funciona" com os power chords e as notas do riff na tela, e "Como treinar".
- [ ] Testes que falham (unidade e e2e nos 3 projetos: gerar, ouvir com destaque, URL compartilhada abre o mesmo riff, 320 px, teclado) → implementar → prints → `feat(riff): riff generator page`.
