# Modo Maestro — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** tocar a progressão do Campo harmônico com gestos das mãos pela webcam.

**Architecture:** um módulo puro (`src/maestro/`) transforma landmarks em gesto, gesto em acorde e acorde em som. Um hook cuida de câmera e reconhecedor, carregados só ao ativar. A ilha `HarmonyTool` ganha uma seção fechada "Modo Maestro"; sem ela aberta, nada muda.

**Tech Stack:** `@mediapipe/tasks-vision` **0.10.21 exata**, Tone.js, React, Vitest, Playwright.

**Spec:** `PROMPT.md`, item 22b.

## Global Constraints

- Mão esquerda: nº de dedos = grau (🤘 = vi), inclinar = maior/menor. Mão direita: dedos = tríade/tétrade, altura = volume.
- Código próprio. Não copiar nem consultar o código do Strino.
- `@mediapipe/tasks-vision` fixado em `"0.10.21"` (sem `^`). **Não subir a versão:** a partir da 1.0.0 o pacote envia métricas ao Google (`odml.pa.googleapis.com`). A 0.10.21 não envia nada e é a menor (wasm 9,5 MB; 2,9 MB comprimido). Registrar o motivo em comentário junto do import.
- Modelo e wasm servidos pelo próprio site, baixados só depois do clique em "Ativar câmera". Nenhum pedido a outro domínio.
- O Campo harmônico funciona igual sem câmera.
- pt-BR, frases curtas, para iniciante. Sem rolagem lateral a 320 px, toque 44×44, AA nos 6 temas, `prefers-reduced-motion`.
- Links e arquivos internos com `url()`; preferências com `useSettings()`; nada novo em `sup:*`.
- Nada de `useStore($settings)`. CSS de componente filho de ilha `client:only` é importado na página.

## Decisões

| Ponto | Decisão |
|---|---|
| vii | 🤙 (polegar + mínimo). O PROMPT só define até vi |
| Punho fechado (esquerda) | silêncio |
| Inclinar | troca a terça do acorde do campo: maior vira menor, menor vira maior. Com tétrade: `maj7→m7`, `m7→7`, `7→m7`. Diminuto não muda |
| Limiar de inclinação | liga em 35°, desliga em 25° (mão relaxada fica até ±18° nas fotos) |
| Direita | 1 a 3 dedos = tríade, 4 ou 5 = tétrade ("3 dedos, 3 notas; 4 dedos, 4 notas"). Punho = mantém o último tipo |
| Sem a mão direita | o acorde que soa e o volume ficam; um acorde novo, depois de 1 s sem ela, usa o tipo da página e volume 0,8 |
| Repetir o mesmo acorde | feche a mão e abra de novo |
| Canhoto (`leftHanded`) | os papéis das mãos trocam |
| Guia | mostra o gesto do próximo acorde da progressão montada e avança quando ele soa. Acorde sem gesto (fora do campo e não alcançável por inclinação) é pulado, com aviso |
| Som | ao ativar, o loop do montador para; ao tocar o loop, o Maestro para |

## Review Focus

- Mão que treme entre dois números de dedos: só troca de acorde depois de estável por 150 ms.
- Mão some do quadro: o acorde atual soa até o fim, e nada novo toca.
- Câmera negada, em uso, desconectada no meio, aba em segundo plano: mensagem clara, câmera solta, botão para tentar de novo.
- Desativar ou sair da página durante o download: nada liga depois, a luz da câmera apaga.
- Duas mãos com o mesmo rótulo: vale a de maior `score`; nenhuma vira a outra.

---

### Task 1: lógica dos gestos e canal de som

**Files:**
- Create: `src/maestro/gestures.ts`, `src/maestro/chords.ts`, `src/maestro/conductor.ts`
- Create: `tests/fixtures/maestro/landmarks.json` (dados em `/tmp/sup/fix22b/landmarks-0.10.21.json` e `duas.json`, unidos) e `tests/fixtures/maestro/README.md` (origem: fotos de teste do MediaPipe, Apache-2.0, gravadas com a 0.10.21)
- Modify: `src/audio/engine.ts`
- Test: `tests/unit/maestro-*.test.ts`, testes do motor

**Interfaces (Produces):**

```ts
// gestures.ts — puro, sem DOM
export interface Point { x: number; y: number }          // normalizado, quadro NÃO espelhado
export interface DetectedHand { hand: 'Left' | 'Right'; score: number; points: Point[] } // 21 pontos
export type Finger = 'polegar' | 'indicador' | 'medio' | 'anelar' | 'minimo';
export function extendedFingers(points: Point[], aspect: number): Set<Finger>; // aspect = largura/altura
export function tiltDegrees(points: Point[], aspect: number): number;  // 0 = dedos para cima; sinal = lado na tela
export function degreeOf(f: Set<Finger>): 0|1|2|3|4|5|6|7;
export function volumeOf(points: Point[]): number;      // 0.15..1 pela altura do ponto 9; y 0.85→0.15, y 0.2→1
export interface HandsReading { degree: 0|1|2|3|4|5|6|7; tilted: boolean; kind: 'triades'|'tetrades'|null; volume: number|null }
export function readHands(hands: DetectedHand[], o: { aspect: number; leftHanded: boolean; wasTilted: boolean }): HandsReading | null; // null = sem a mão do grau

// chords.ts
export interface MaestroChord { symbol: string; root: SpelledNote; quality: ChordQualityId; degree: string }
export function gestureChord(g: { degree: 1|2|3|4|5|6|7; tilted: boolean; kind: 'triades'|'tetrades' }, tonic: SpelledNote, mode: Mode): MaestroChord;
export interface GestureCue { degree: 1|2|3|4|5|6|7; tilted: boolean; kind: 'triades'|'tetrades' }
export function cueFor(token: string, tonic: SpelledNote, mode: Mode): GestureCue | null; // inverso, por altura da tônica e qualidade; null = sem gesto

// conductor.ts — máquina de estados com relógio passado de fora
export const STABLE_MS = 150;
export interface ConductorOutput { play: GestureCue | null; current: GestureCue | null; volume: number }
export function createConductor(defaultKind: 'triades'|'tetrades'): { push(r: HandsReading | null, now: number): ConductorOutput; reset(): void };

// engine.ts
export function maestroStrum(events: StrumEvent[], volume: number): Promise<PlayResult>; // corta o acorde anterior em 30 ms
export function maestroVolume(volume: number): void;   // rampa curta no acorde que soa
export function maestroSilence(): void;
export function unlockAudio(): void;                    // chama start() dentro do gesto do clique; nunca lança
```

Dedo estendido (indicador a mínimo): `dist(ponta, pulso) / dist(PIP, pulso) > 1.05` **e** ângulo MCP–PIP–ponta > 130°. Polegar: `dist(4,17) / dist(2,17) > 1.0` **e** ângulo 2–3–4 > 140°. Medido nas fotos: estendido dá 1,22–1,43 e 158–180°; dobrado dá 0,55–0,76 e 4–67°. Polegar aberto 1,10–1,38; fechado 0,40–0,92. Corrija `x` por `aspect` antes de medir.
`degreeOf`: {indicador, mínimo} com ou sem polegar = 6; {polegar, mínimo} = 7; senão, a contagem.

- [ ] **Step 1: testes que falham** com os landmarks gravados: `fist` = 0; `pointing_up` = 1 e o girado também = 1; `victory` = 2; `left_hands`/`right_hands` = 5; `thumb_up` = 1. Poses sem foto (3, 4, 🤘, 🤙) montadas dobrando dedos da mão aberta no próprio teste. `duas`: esquerda 2, direita 5 → `ii` em tétrade.
- [ ] **Step 2: testes do acorde**: em Dó maior, 1 reto tríade = `C`; 1 inclinado = `Cm`; 3 inclinado tétrade = `E7`; 4 reto tétrade = `Fmaj7`; 5 inclinado tétrade = `Gm7`; 7 = `Bdim`, inclinado também. Em Lá menor, 5 reto = `Em`, inclinado = `E`. `cueFor` desfaz `gestureChord` para os 7 graus × 2 tipos × 2 modos; Royal Road (`IVmaj7 V7 iii7 vi7`) inteira tem gesto; `III7` = grau 3 inclinado; `bVII` = null.
- [ ] **Step 3: testes do maestro**: toca uma vez depois de 150 ms estável; tremor de 1 quadro não toca nem reinicia; mesmo gesto mantido não repete; punho e de novo o gesto repete; mão sumida por qualquer tempo não toca, e voltar com o mesmo gesto não repete sem passar por punho; mão direita em punho mantém o tipo; histerese 35°/25°.
- [ ] **Step 4: motor**: testes no padrão dos existentes; volume limitado a 0..1; acorde novo corta o anterior; `maestroSilence` antes de carregar impede o som.
- [ ] **Step 5:** implementar, `npx vitest run` e `npx astro check` verdes, commit `feat(maestro): hand gestures to chords`.

---

### Task 2: câmera, tela, créditos e e2e

**Files:**
- Create: `src/maestro/recognizer.ts`, `src/components/harmony/useHandCamera.ts`, `src/components/harmony/MaestroPanel.tsx` + `.module.css`
- Create: `src/assets/maestro/hand_landmarker.task` (copiar de `/tmp/sup/mp/hand_landmarker.task`, 7.819.105 bytes), `public/licencas/apache-2.0.txt` (de `/tmp/sup/fix22b/apache-2.0.txt`)
- Create: `tests/fixtures/maestro/duas-maos.mjpeg` (de `/tmp/sup/fix22b/duas.jpg`, com ffmpeg, poucos quadros, < 600 KB), `tests/e2e/maestro.spec.ts`
- Modify: `package.json`, `HarmonyTool.tsx`, `ProgressionBuilder.tsx`, `src/pages/campo-harmonico/…`, `src/pages/creditos.astro`, `docs/arquitetura.md`, `README.md`

**Interfaces:**
- Consumes: tudo da Task 1.
- Produces: `createHandRecognizer(signal: AbortSignal): Promise<{ detect(video: HTMLVideoElement, now: number): DetectedHand[]; close(): void }>`; `useHandCamera({ onHands }): { state: CameraState; start(video): Promise<void>; stop(): void }`, com `CameraState = 'idle'|'pedindo'|'carregando'|'ativa'|'negado'|'sem-camera'|'em-uso'|'inseguro'|'sem-suporte'|'erro'`.

Regras:
- Biblioteca por `import()` dinâmico; wasm, loader e modelo por `?url` do Vite, passados direto como `WasmFileset` (sem `FilesetResolver`, que procuraria a versão sem SIMD). `runningMode: 'VIDEO'`, `numHands: 2`, delegate GPU e, se falhar, CPU. No máximo 30 detecções por segundo; se uma passar de 25 ms, esperar o dobro do tempo dela antes da próxima (o gesto precisa soar rápido sem travar a página).
- Vídeo `facingMode: 'user'`, 640×480, `playsInline muted`, espelhado só no CSS. O rótulo `Left`/`Right` da biblioteca já é a mão real da pessoa em quadro não espelhado (conferido com as fotos).
- Seguir `useMicPitch` em: tentativa cancelável, soltar em `visibilitychange`, faixa encerrada e desmontagem, `keepScreenOn`.
- A seção é um `<details>` "Modo Maestro" abaixo do montador. Antes de ativar, dizer: o que faz; que funciona melhor no computador; que baixa cerca de 11 MB na primeira vez; "A imagem da câmera é analisada no seu aparelho e não sai dele."; e a tabela dos gestos com desenho dos dedos em SVG próprio (não depender só de emoji) e texto.
- Ativo: vídeo com os pontos das mãos por cima, acorde atual grande com grau, tipo e volume em texto, diagrama do acorde, guia do próximo gesto e "Parar câmera". Trocar o acorde não deve despejar anúncios no leitor de tela: só o estado da câmera usa `role="status"`.
- Som: mesmas digitações do montador (`firstVoicing`, exportar e reusar).

- [ ] **Step 1: testes de unidade** de `useHandCamera` (cada erro do `getUserMedia`, parar durante o download, aba escondida) e do painel com leituras simuladas.
- [ ] **Step 2: e2e.** (a) Todos os projetos: sem ativar, nenhum pedido a `.wasm`/`.task`; câmera negada mostra a mensagem e o montador segue tocando; axe e largura 320 px como nos outros specs. (b) Só Chromium, com `--use-file-for-fake-video-capture` e o modelo de verdade: ativar → aparece `Dm7` em Dó maior; nenhum pedido fora do domínio; parar solta as faixas.
- [ ] **Step 3:** implementar; créditos do MediaPipe e do modelo (Apache-2.0, com link para a licença local); documentar em `docs/arquitetura.md` a versão fixada e o porquê, e que o item 26 (PWA) não deve pré-carregar wasm nem modelo.
- [ ] **Step 4:** vitest, astro check, build e os e2e `maestro` e `harmony` nos 3 projetos; commit `feat(maestro): play the progression with your hands`.
