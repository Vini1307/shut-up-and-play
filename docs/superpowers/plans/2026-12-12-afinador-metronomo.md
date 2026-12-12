# Afinador e Metrônomo (MVP 8) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar `/afinador/` (microfone, modo cordas da afinação escolhida e modo cromático, Lá de referência 432–444 Hz, nota de referência tocável por corda) e `/metronomo/` (2/4 a 12/8, subdivisões com tercina, swing, acento/normal/mudo por tempo, tap tempo, atalhos de teclado, estado na URL), os dois com Wake Lock.

**Architecture:**
- **Detecção de altura:** fica em funções puras testáveis. `src/audio/pitch.ts` usa a biblioteca `pitchy` (MPM) com portão de volume e correção de oitava. A matemática de nota e cents fica em `src/theory/pitch.ts`.
- **Microfone:** um hook React (`useMicPitch`) é a única peça que toca em `getUserMedia` e `AudioContext`.
- **Metrônomo:**
  - um padrão de compasso puro (`buildBar`), que diz o que soa e quando;
  - um motor fino sobre o Tone.js já usado no site (import dinâmico), que só agenda o padrão em loop;
  - o estado é serializado na URL por funções puras.
- **Páginas:** seguem o "Padrão de toda ferramenta" do PROMPT (Como usar → Dica → Teoria → ferramenta → Erro comum → Veja também). Os textos ficam inline no `.astro`; não precisa de coleção.

**Tech Stack:** Astro 7, React 19, TypeScript strict, nanostores, Tone.js 15 (lazy), `pitchy` 4.x (nova dependência, MIT, ~33 KB), Vitest + Testing Library (happy-dom), Playwright (chromium, iPhone 15, Pixel 8).

**Spec:** `PROMPT.md`:
- Obrigatórias: "Afinador … e metrônomo …";
- Roadmap item 8;
- "Ideias da pesquisa de sites em português (12/12/2026)": blocos Afinador e Metrônomo;
- "Padrão de toda ferramenta".

`docs/arquitetura.md`:
- §5, rotas `/afinador/` e `/metronomo/` com `?bpm=80&compasso=12-8&swing=60`;
- §6, `$settings`;
- §8, áudio lazy.

## Global Constraints

- Tudo da Fundação, de Acordes e de Afinações continua valendo:
  - interface 100% pt-BR;
  - base `/shut-up-and-play`, com todo link interno via `url()`;
  - sem kit de UI;
  - ♯/♭ em unicode na tela;
  - contraste AA ≥ 4,5:1;
  - toques ≥ 44×44 px;
  - `[data-reduced-motion="true"]` desliga animações (ponteiro e pulso viram mudança sem transição).
- Node 24: rode `source ~/.nvm/nvm.sh && nvm use 24` antes de qualquer comando.
- **Commits:** só o usuário como autor, sem `Co-Authored-By` e sem mencionar o Claude. Não dar push: o controlador publica.
- **Não editar** `src/components/chord/TuningSelect.tsx`, `ChordExplorer.tsx`, `ChordCard.tsx` nem `src/audio/messages.ts`. São do plano de Afinações, que roda em paralelo. Use o `TuningSelect` como ele é hoje (sem props, grava `$settings.tuning`): no afinador, trocar a afinação é uma escolha explícita.
- **Privacidade:** o áudio do microfone nunca sai do aparelho. A frase exata, mostrada junto do botão que pede permissão: `O som do microfone é analisado no seu aparelho e não sai dele.`
- **Microfone só depois de um clique** em "Ativar microfone", nunca no carregamento. Ao sair da página, parar ou desmontar: parar todas as faixas (`track.stop()`) e fechar o `AudioContext`.
- **Faixas de valor:**
  - BPM: 30–250, inteiro;
  - swing: 50–75 (50 = reto, 67 = shuffle de tercina);
  - Lá de referência: 432, 440, 442 ou 444 Hz, padrão 440;
  - "afinado" = |cents| ≤ 5.
- **Compassos** (o BPM conta o pulso):
  - x/4 → semínima;
  - 6/8, 9/8, 12/8 → semínima pontuada, com 3 colcheias por pulso;
  - 7/8 → colcheia, com grupos 2+2+3 e acento no início de cada grupo.
  - Lista exata: `2/4 3/4 4/4 5/4 6/4 7/4 6/8 7/8 9/8 12/8`.
- Subdivisões (só nos x/4): semínima (1), colcheia (2), tercina (3), semicolcheia (4). O swing só vale nos x/4 com colcheia ou semicolcheia; nos /8 o controle fica desabilitado, com a explicação "Nos compassos em 8 a colcheia já é a subdivisão".
- **Nada de verificação de ouvido** feita por nós: a validação é por testes com sinais sintéticos.

## Review Focus

1. **Microfone negado, ausente ou em contexto inseguro:**
   - aparece uma mensagem clara (textos na Tarefa 4);
   - o botão vira "Tentar de novo";
   - as notas de referência por corda continuam funcionando.
   → teste na Tarefa 4.
2. **Cordas graves sem erro de oitava:** Drop A e 7 cordas em Lá (A1 = 55 Hz) e um sinal com 2º harmônico mais forte que a fundamental são lidos na fundamental, não uma oitava acima. → teste na Tarefa 1.
3. **Silêncio ou ruído:** a tela não pisca notas aleatórias. Mostra "Toque uma corda" e o ponteiro volta ao centro. → testes nas Tarefas 1 e 4.
4. **Trocar BPM, compasso ou acento com o metrônomo tocando:** não pode dobrar cliques, perder o tempo 1 nem deixar o metrônomo tocando depois de parar ou sair da página. → testes nas Tarefas 6 e 7.
5. **URL inválida** (`?bpm=9999&compasso=xyz&swing=-3&acentos=zz`): valores corrigidos para a faixa ou o padrão, e a URL reescrita na forma canônica com `replaceState`. → testes nas Tarefas 5 e 7.

---

### Task 1: Detecção de altura e matemática de afinação (puras)

**Files:**
- Create: `src/audio/pitch.ts`, `src/theory/pitch.ts`
- Modify: `src/theory/index.ts` (exportar `pitch`), `package.json` (`npm i pitchy@^4.1.0`)
- Test: `tests/unit/audio/pitch.test.ts`, `tests/unit/theory/pitch.test.ts`, `tests/unit/audio/signals.ts` (helpers de sinal sintético)

**Interfaces:**
- Produces (em `src/theory/pitch.ts`, sem DOM e sem `pitchy`):
  ```ts
  export const A4_OPTIONS = [432, 440, 442, 444] as const;
  export type A4 = (typeof A4_OPTIONS)[number];
  export const IN_TUNE_CENTS = 5;
  export function midiToFreq(midi: number, a4?: A4): number;           // padrão 440
  export function freqToNote(freq: number, a4?: A4): { midi: number; cents: number }; // cents em [-50, 50), arredondado a 0,1
  export function nearestString(freq: number, strings: readonly number[], a4?: A4):
    { index: number; stringNumber: number; midi: number; cents: number }; // stringNumber 1 = mais aguda; cents relativo à corda alvo (pode passar de ±50)
  export type TuneStatus = 'afinado' | 'baixo' | 'alto';
  export function tuneStatus(cents: number): TuneStatus;               // |c| ≤ 5 → afinado; c < −5 → baixo; c > 5 → alto
  ```
  `nearestString` escolhe a corda com menor distância em cents.
- Produces (em `src/audio/pitch.ts`):
  ```ts
  export interface PitchReading { freq: number; clarity: number; rms: number }
  export const MIN_RMS = 0.01;
  export const MIN_CLARITY = 0.9;
  export const FREQ_RANGE = { min: 50, max: 1200 } as const;
  export function createPitchDetector(bufferSize: number): (buf: Float32Array, sampleRate: number) => PitchReading | null;
  export function createSmoother(size?: number): { push(freq: number | null): number | null; reset(): void };
  ```
  - O detector usa `PitchDetector.forFloat32Array(bufferSize)` do `pitchy`. Devolve `null` quando rms < `MIN_RMS`, clarity < `MIN_CLARITY` ou a frequência fica fora de `FREQ_RANGE`.
  - **Correção de oitava:** se metade da frequência achada ainda está na faixa e a autocorrelação nesse período é ≥ 0,9 × a do período achado, usa a metade.
  - `createSmoother(5)` devolve a mediana das últimas leituras válidas. Três `null` seguidos zeram o histórico e devolvem `null`.

- [ ] **Step 1: Write the failing tests.**
  - Em `signals.ts`: `sine(freq, sr, n, amp)` e `harmonic(freq, sr, n, [a1, a2, a3])`, este com a amplitude de cada harmônico.
  - `theory/pitch.test.ts`:
    - `midiToFreq(69) === 440`;
    - `midiToFreq(69, 432) === 432`;
    - `midiToFreq(40)` ≈ 82,41;
    - `freqToNote(440)` → `{ midi: 69, cents: 0 }`;
    - `freqToNote(445)` → midi 69 com cents ≈ 19,6;
    - `freqToNote(432, 432)` → `{ midi: 69, cents: 0 }`;
    - `nearestString(84, padrao.strings)` → `stringNumber 6`, cents ≈ +33,6;
    - `nearestString(55, 7-cordas-la.strings)` → `stringNumber 7`;
    - `tuneStatus(-5) === 'afinado'`, `tuneStatus(-5.1) === 'baixo'`, `tuneStatus(12) === 'alto'`.
  - `audio/pitch.test.ts` (sr 48000, buffer 4096):
    - `sine(82.41)` → freq a ±0,5 Hz de 82,41;
    - `sine(55)` → 55 ±0,5;
    - `sine(329.63)` → ±1;
    - `harmonic(55, [0.4, 1, 0.3])` → 55 ±0,5, sem cair na oitava (Review Focus 2);
    - `harmonic(110, [1, 0.6, 0.4])` → 110 ±0,5;
    - silêncio (zeros) → `null`;
    - ruído branco de amplitude 0,3 com semente fixa → `null` (Review Focus 3);
    - `sine(30)` → `null`.
  - Smoother:
    - `[100, 101, 300, 102, 100]` → o último push devolve 101;
    - três `null` → `null`, e o push seguinte de 200 devolve 200.
- [ ] **Step 2:** Run `npx vitest run tests/unit/audio/pitch.test.ts tests/unit/theory/pitch.test.ts` → FAIL.
- [ ] **Step 3:** Implementar e instalar `pitchy`.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(tuner): pitch detection and tuning math`

### Task 2: Lá de referência nas preferências e nota de referência no áudio

**Files:**
- Modify: `src/stores/settings.ts` (campo `a4`), `src/audio/engine.ts` (opção `a4` em `playStrum`)
- Test: `tests/unit/stores/settings.test.ts`, `tests/unit/audio/engine.test.ts`

**Interfaces:**
- Consumes: `A4`, `A4_OPTIONS` e `midiToFreq` (Tarefa 1).
- Produces:
  - `Settings.a4: A4`, com padrão `440`. `parseSettings` valida com `oneOf(raw['a4'], A4_OPTIONS, 440)`.
  - `playStrum(events, opts?: { onNote?; a4?: A4 })`: a frequência de cada nota passa a ser `midiToFreq(e.midi, opts.a4 ?? 440)`. Quem não passa `a4` continua idêntico.

- [ ] **Step 1: Write the failing tests:**
  - `parseSettings({ a4: 442 }).a4 === 442`;
  - `parseSettings({ a4: 450 }).a4 === 440`;
  - `DEFAULT_SETTINGS.a4 === 440`.
  - Engine, com o Tone mockado como nos testes atuais:
    - `playStrum([{ midi: 69, stringIndex: 0, offsetMs: 0 }], { a4: 432 })` → `triggerAttackRelease` recebe 432;
    - sem `a4` → 440.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(audio): reference pitch setting for tuner and reference notes`

### Task 3: Wake Lock e microfone (`useMicPitch`)

**Files:**
- Create: `src/lib/wakeLock.ts`, `src/components/tuner/useMicPitch.ts`
- Test: `tests/unit/lib/wakeLock.test.ts`, `tests/unit/components/useMicPitch.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // src/lib/wakeLock.ts: nunca rejeita; sem suporte = no-op
  export function keepScreenOn(): { release(): void };  // re-adquire em visibilitychange → visible enquanto não liberado
  // src/components/tuner/useMicPitch.ts
  export type MicState = 'idle' | 'pedindo' | 'ouvindo' | 'negado' | 'sem-microfone' | 'inseguro' | 'sem-suporte' | 'erro';
  export function useMicPitch(): { state: MicState; freq: number | null; start(): Promise<void>; stop(): void };
  ```
- Mapa de erros de `getUserMedia`:
  - `NotAllowedError` / `SecurityError` → `negado`;
  - `NotFoundError` / `OverconstrainedError` → `sem-microfone`;
  - `!window.isSecureContext` → `inseguro`, checado antes de pedir;
  - sem `navigator.mediaDevices` → `sem-suporte`;
  - qualquer outro erro → `erro`.
- `getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })`.
- `AnalyserNode` com `fftSize = 4096`.
- Leitura em `requestAnimationFrame` com `getFloatTimeDomainData` → `createPitchDetector(4096)` → `createSmoother(5)`.
- Em `ouvindo`, `keepScreenOn()`.
- `stop()` e o unmount param as faixas, fecham o contexto, cancelam o rAF e liberam o wake lock.

- [ ] **Step 1: Write the failing tests** (mocks de `navigator.mediaDevices`, `AudioContext` e `navigator.wakeLock`):
  - `start()` com `getUserMedia` rejeitando `DOMException('','NotAllowedError')` → `state 'negado'`;
  - `NotFoundError` → `'sem-microfone'`;
  - `isSecureContext=false` → `'inseguro'`, sem chamar `getUserMedia`;
  - sucesso → `'ouvindo'` e `wakeLock.request('screen')` chamado;
  - unmount → `track.stop` chamado, `ctx.close` chamado e o sentinel do wake lock liberado;
  - `keepScreenOn()` sem `navigator.wakeLock` → não lança;
  - `keepScreenOn()` com `request` rejeitando → não lança.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(tuner): microphone pitch hook and screen wake lock`

### Task 4: Componente `Tuner`

**Files:**
- Create: `src/components/tuner/Tuner.tsx` + `Tuner.module.css`
- Test: `tests/unit/components/Tuner.test.tsx`

**Interfaces:**
- Consumes:
  - `useMicPitch` (Tarefa 3);
  - `freqToNote`, `nearestString`, `tuneStatus`, `A4_OPTIONS` e `IN_TUNE_CENTS` (Tarefa 1);
  - `$settings` (`tuning`, `a4`) e `updateSettings`;
  - `TuningSelect` (sem props);
  - `playStrum` com `a4` (Tarefa 2);
  - `shouldShowIosNotice` e `dismissIosNotice`;
  - `notePt`, `noteSymbol`, `midiToNote` e `getTuning`.
- Produces: `Tuner` (sem props), exportação nomeada.

Comportamento:
- **Abas** "Cordas" e "Cromático": `role="tablist"`, estado local, padrão "Cordas".
- **Leitura:**
  - nota grande (símbolo, ex. `E`, com o nome PT ao lado, `Mi`);
  - em "Cordas", também `Corda 6`;
  - ponteiro de −50 a +50 cents, com `role="meter"`, `aria-valuemin=-50`, `aria-valuemax=50`, `aria-valuenow` = cents arredondado;
  - Hz com 1 casa;
  - status em texto:
    - `afinado` → `Afinado`;
    - `baixo` → `Baixo: aperte a tarraxa devagar`;
    - `alto` → `Alto: afrouxe um pouco`.
  - No modo "Cordas" o alvo é `nearestString` da afinação de `$settings.tuning`. Os cents ficam presos em ±50 no ponteiro, mas o texto continua valendo.
  - Sem leitura (`freq === null`) → `Toque uma corda`, com o ponteiro no centro e sem status (Review Focus 3).
- **Microfone:**
  - botão `Ativar microfone`, com a frase de privacidade logo abaixo;
  - em `ouvindo`, o botão vira `Parar`.
  - Mensagens por estado:
    - `negado` → `O navegador bloqueou o microfone. Libere o acesso nas configurações do site (ícone ao lado do endereço) e tente de novo.`
    - `sem-microfone` → `Não encontramos um microfone. Conecte um e tente de novo.`
    - `inseguro` → `O microfone só funciona em páginas seguras (https).`
    - `sem-suporte` → `Este navegador não dá acesso ao microfone. Tente o Chrome, o Safari ou o Firefox atualizados.`
    - `erro` → `Não foi possível usar o microfone.`
  - Nos estados de erro, o botão vira `Tentar de novo` (Review Focus 1).
- **Afinação e referência:**
  - `TuningSelect` acima da leitura;
  - select "Lá de referência" com 432/440/442/444 Hz, que grava `$settings.a4`.
- **Notas de referência:**
  - Seção "Afinar de ouvido": um botão por corda, da 1 (mais aguda) à última, no formato `Ouvir corda 6 (Mi)`, com ≥ 44 px.
  - Cada clique chama `playStrum([{ midi, stringIndex, offsetMs: 0 }], { a4 })`.
  - Se falhar → `Não foi possível carregar o áudio. O afinador pelo microfone continua funcionando.`
  - Funciona com o microfone em qualquer estado.
  - Aviso do iPhone como no `ChordCard`.

- [ ] **Step 1: Write the failing tests** (`useMicPitch` e `playStrum` mockados):
  - Sem leitura → texto `Toque uma corda` e `aria-valuenow="0"`.
  - Afinação padrão, `freq=84`:
    - aba Cordas → `Corda 6`, `E`, `Alto: afrouxe um pouco`;
    - aba Cromático → `E` sem `Corda`.
  - `freq=82.4` → `Afinado`.
  - `$settings.tuning='drop-d'` → 6 botões "Ouvir corda"; o da corda 6 diz `(Ré)`. Clicar → `playStrum` com midi 38 e `a4: 440`.
  - Trocar "Lá de referência" para 432 → `$settings.get().a4 === 432`. O próximo "Ouvir" usa `a4: 432`.
  - `state='negado'` → a mensagem de negado e o botão `Tentar de novo`; os botões "Ouvir corda" continuam habilitados.
  - `playStrum` devolvendo `{ ok:false }` → o aviso de áudio aparece.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar. Visual coerente com os cartões de acorde: tokens do tema, nota em Big Shoulders Display e ponteiro em SVG.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(tuner): tuner component with strings and chromatic modes`

### Task 5: Padrão do metrônomo, tap tempo e estado na URL (puros)

**Files:**
- Create: `src/audio/metronome/pattern.ts`, `src/audio/metronome/params.ts`
- Test: `tests/unit/audio/metronome-pattern.test.ts`, `tests/unit/audio/metronome-params.test.ts`

**Interfaces:**
- Produces (em `pattern.ts`):
  ```ts
  export const METERS = ['2/4','3/4','4/4','5/4','6/4','7/4','6/8','7/8','9/8','12/8'] as const;
  export type Meter = (typeof METERS)[number];
  export type Subdivision = 1 | 2 | 3 | 4;
  export type Accent = 'a' | 'n' | 'm';           // acento, normal, mudo
  export interface Click { atBeats: number; beat: number; level: 'acento' | 'normal' | 'sub' }  // atBeats em pulsos desde o início do compasso
  export function beatsPerBar(m: Meter): number;   // 2/4→2 … 7/4→7; 6/8→2, 9/8→3, 12/8→4; 7/8→7
  export function defaultAccents(m: Meter): Accent[]; // 'a' no 1 e o resto 'n'; 7/8 → a n a n a n n
  export function buildBar(o: { meter: Meter; subdivision: Subdivision; swing: number; accents: Accent[] }): Click[];
  export function tapTempo(timesMs: number[]): number | null; // média dos até 4 últimos intervalos; intervalo > 2000 ms reinicia; <2 batidas → null; resultado arredondado e preso em 30–250
  export function tempoName(bpm: number): string;  // Largo <60, Adagio 60–75, Andante 76–107, Moderato 108–119, Allegro 120–155, Vivace 156–175, Presto ≥176
  ```
- Regras do `buildBar`:
  - Nos tempos com `m`, não entra nenhum clique: nem o do tempo, nem as subdivisões.
  - Nos /8 compostos, cada pulso tem 3 colcheias: a 1ª vem com o nível do tempo e as outras 2 como `sub`. O `subdivision` é ignorado.
  - No 7/8, cada colcheia é um tempo (`beatsPerBar` 7) e não há `sub`.
  - **Swing** (só x/4 com subdivisão 2 ou 4):
    - com subdivisão 2, a 2ª colcheia de cada pulso cai em `swing/100` do pulso, em vez de 0,5;
    - com subdivisão 4, o swing vale para as semicolcheias: a 0,5 fica fixa, e a 2ª semicolcheia de cada metade cai em `swing/100` da metade (ex.: swing 67 → 0; 0,335; 0,5; 0,835);
    - fora disso, o swing é ignorado.
- Produces (em `params.ts`):
  ```ts
  export interface MetronomeParams { bpm: number; meter: Meter; subdivision: Subdivision; swing: number; accents: Accent[] }
  export const DEFAULT_PARAMS: MetronomeParams; // 80, '4/4', 1, 50, defaultAccents('4/4')
  export function parseParams(search: string): { params: MetronomeParams; canonicalSearch: string | null };
  export function toSearch(p: MetronomeParams): string; // omite o que é padrão; ordem: bpm, compasso, sub, swing, acentos
  ```
- Chaves da URL: `bpm`, `compasso` (com `-` no lugar de `/`, ex. `12-8`), `sub` (1–4), `swing` (50–75) e `acentos` (string de `a`/`n`/`m` com o tamanho de `beatsPerBar`).
- Valores inválidos são presos à faixa ou voltam ao padrão. `acentos` de tamanho errado ou com caractere inválido → `defaultAccents`.
- `canonicalSearch` é `null` quando a URL já está canônica.

- [ ] **Step 1: Write the failing tests:**
  - `buildBar` 4/4, sub 1 → 4 clicks em 0, 1, 2 e 3, com o 1º `acento`.
  - 4/4, sub 2, swing 50 → 8 clicks; o 2º em 0,5 com `sub`.
  - 4/4, sub 2, swing 67 → o 2º em 0,67.
  - 4/4, sub 3 → 12 clicks, com o 2º em ≈0,333.
  - 4/4, sub 4, swing 67 → as semicolcheias do 1º pulso em `[0, 0.335, 0.5, 0.835]` (±0,001).
  - 12/8 → 12 clicks, `beatsPerBar 4`, níveis `acento sub sub normal sub sub …`; o swing 67 não muda nada.
  - 7/8 → 7 clicks; níveis `acento normal acento normal acento normal normal`.
  - Acentos `['a','m','n','n']` → nenhum click com `atBeats` em [1, 2).
  - `tapTempo([0,500,1000,1500])` → 120.
  - `tapTempo([0,500,4000,4500])` → 120 (reinicia depois da pausa).
  - `tapTempo([0])` → null.
  - `tapTempo([0,100,200])` → 250.
  - `tempoName(100) === 'Andante'`.
  - `parseParams('?bpm=9999&compasso=xyz&swing=-3&acentos=zz')`:
    - `params` = `{ bpm: 250, meter: '4/4', swing: 50, accents: defaultAccents('4/4') }`;
    - `canonicalSearch = '?bpm=250'` (Review Focus 5).
  - `parseParams('?bpm=80&compasso=12-8&swing=60')`:
    - meter `12/8`;
    - swing 60, guardado mesmo sem efeito neste compasso;
    - `canonicalSearch = '?compasso=12-8&swing=60'`.
  - `toSearch(DEFAULT_PARAMS) === ''`.
  - Para 3 combinações, `parseParams(toSearch(p)).params` volta igual a `p`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(metronome): bar pattern, tap tempo and URL params`

### Task 6: Motor e componente `Metronome`

**Files:**
- Create:
  - `src/audio/metronome/engine.ts`
  - `src/components/metronome/Metronome.tsx` + `Metronome.module.css`
- Test: `tests/unit/audio/metronome-engine.test.ts`, `tests/unit/components/Metronome.test.tsx`

**Interfaces:**
- Consumes:
  - `buildBar`, `beatsPerBar`, `defaultAccents`, `tapTempo`, `tempoName`, `parseParams`, `toSearch`, `METERS` (Tarefa 5);
  - `keepScreenOn` (Tarefa 3);
  - o mesmo padrão de import dinâmico do Tone do `engine.ts`, com `loadTone` copiado localmente (não editar `engine.ts` de novo).
- Produces (em `engine.ts`):
  ```ts
  export interface MetronomeEngine {
    start(p: MetronomeParams): Promise<{ ok: boolean }>;  // nunca rejeita
    update(p: MetronomeParams): void;                     // vale a partir do próximo compasso; BPM imediato
    stop(): void;
    onBeat(cb: (beat: number) => void): () => void;       // via Tone.getDraw(), para o pulso visual
  }
  export function createMetronomeEngine(): MetronomeEngine;
  ```
- O motor usa `Transport.bpm` e um `scheduleRepeat` por compasso, de duração `beatsPerBar` pulsos, que agenda os `Click` do `buildBar` atual.
- O som é um `Tone.Synth` curto (envelope de ~30 ms). Frequências: `acento` 1760 Hz, `normal` 1320 Hz, `sub` 880 Hz em volume −10 dB.
- **Uma única instância de Transport:**
  - `start` com o metrônomo já tocando = `update`;
  - `stop` limpa o repeat (`Transport.clear`), chama `Transport.stop()` e `cancel()` (Review Focus 4).

Componente `Metronome` (sem props):
- O estado inicial vem de `parseParams(location.search)` no mount. Se houver `canonicalSearch`, aplica com `replaceState`. Toda mudança grava `toSearch` com `replaceState`.
- **Controles:**
  - BPM: número grande + `tempoName`, botões −10, −1, +1, +10 e `<input type="range">` de 30 a 250;
  - "Tap": botão que alimenta `tapTempo` com `performance.now()`;
  - "Compasso": `<select>` com `METERS`;
  - "Subdivisão": botões ♩ / ♫ / 3 / ♬, com rótulos acessíveis "Semínimas", "Colcheias", "Tercinas" e "Semicolcheias". Ficam desabilitados nos /8, com a explicação da Global Constraints;
  - "Swing": `<input type="range">` de 50 a 75 com rótulo "Reto" em 50 e "Shuffle" em 67. Fica desabilitado quando não se aplica, com a mesma explicação nos /8; com subdivisão 1, a explicação é "O swing mexe nas colcheias: escolha colcheias ou semicolcheias";
  - "Tocar"/"Parar".
- **Tempos:** uma fila de botões, um por tempo, com o número do tempo. Cada clique cicla `a → n → m → a`. O `aria-label` diz `Tempo 1: acento` / `normal` / `mudo`. O tempo atual ganha destaque visual via `onBeat`, sem animação quando `data-reduced-motion`.
- **Atalhos** no `document`, ignorados quando o foco está em `input`, `select`, `textarea` ou `[contenteditable]`:
  - `Espaço` toca e para (com `preventDefault`);
  - `↑`/`↓` mudam ±1, e com `Shift` ±10;
  - `T` marca o tap.
  - Uma linha de ajuda visível lista os atalhos (só a partir de 768 px).
- Enquanto toca, `keepScreenOn()`. Parar ou desmontar → `engine.stop()` e liberar o wake lock.
- Se o áudio falhar → `Não foi possível iniciar o som do metrônomo.`

- [ ] **Step 1: Write the failing tests:**
  - Engine, com o Tone mockado:
    - `start` duas vezes → um único `scheduleRepeat` ativo;
    - `stop` → `Transport.stop` e `clear` chamados;
    - `update({ bpm: 120 })` → `Transport.bpm.value === 120`.
  - Componente, com o engine mockado:
    - URL `?bpm=9999` → mostra `250` e `location.search === '?bpm=250'`;
    - clicar `+1` → `?bpm=81`;
    - compasso `12/8` → 4 botões de tempo, os botões de subdivisão desabilitados e a explicação visível;
    - clicar no tempo 2 duas vezes → `aria-label` `Tempo 2: mudo` e `?acentos=anmn`;
    - Tap em 0, 500, 1000 e 1500 ms (`performance.now` mockado) → `120`;
    - `Espaço` com o foco no `body` → `engine.start`; de novo → `engine.stop`;
    - `↑` com o foco no `<select>` → o BPM não muda;
    - unmount tocando → `engine.stop` e o wake lock liberado (Review Focus 4).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test && npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(metronome): audio engine and metronome component`

### Task 7: Páginas `/afinador/` e `/metronomo/`, navegação e e2e

**Files:**
- Modify:
  - `src/pages/afinador/index.astro` (substitui o `ComingSoon`);
  - `src/components/layout/BottomNav.astro` (`match` aceita lista: "Ferramentas" fica ativo em `/afinador/` e `/metronomo/`);
  - `src/components/home/FirstVisit.tsx` (o item vira "Afinador", com nota "Para afinar pelo microfone ou de ouvido.", mais um item "Metrônomo" → `/metronomo/`, nota "Para tocar no tempo, com swing e compassos ímpares.");
  - `src/content/concepts/afinar-a-guitarra.mdx` (troca "O texto completo vem na etapa de Ferramentas." por um link em texto para o afinador).
- Create: `src/pages/metronomo/index.astro`, `tests/e2e/tuner.spec.ts`, `tests/e2e/metronome.spec.ts`, `tests/fixtures/audio/a2-110hz.wav` (gerado e commitado por `scripts/make-test-tone.mjs`, Node puro sem dependência: seno 110 Hz, 2 s, 48 kHz, mono, 16 bit)
- Test: os e2e acima e `tests/e2e/base-path.spec.ts` (as duas rotas novas dão 200)

Páginas: `BaseLayout`, ilha `client:only="react"` com `<noscript>`, e cabeçalho no padrão das páginas de acorde (`poster-title`, eyebrow "Ferramentas"). Cada página tem link para a outra no topo ("Afinador · Metrônomo").

Textos do afinador, em seções `h2`:
- **Como usar:** os 5 passos do Strino reescritos para guitarra:
  1. escolha a afinação (a padrão é E A D G B E, da corda mais grossa para a mais fina);
  2. ative o microfone perto da guitarra, em lugar sem barulho;
  3. toque uma corda solta por vez e espere o som firmar;
  4. "Baixo" = aperte devagar; "Alto" = afrouxe;
  5. confira de novo a primeira corda.
- **Dica:** afine sempre subindo até a nota. Se passou, afrouxe abaixo e suba de novo: a corda segura melhor a afinação.
- **Teoria para iniciante:** o que são Hz e cents (100 cents = 1 semitom = 1 casa), e por que o Lá 440 é a referência.
- **Erro comum:** afinar com a guitarra plugada num pedal de distorção, ou com as outras cordas soando junto.
- **Veja também:** `/afinacoes/`, `/acordes/` e `/metronomo/`.
- `title`: `Afinador de guitarra online pelo microfone | Shut Up & Play`.
- `description`: `Afine a guitarra pelo microfone em qualquer afinação (padrão, Drop D, E♭, 7 cordas), ou de ouvido com a nota de cada corda. O som não sai do seu aparelho.`

Textos do metrônomo:
- **Como usar:** escolha o BPM (ou use Tap junto com a música), o compasso e a subdivisão; toque em um tempo para acentuar ou silenciar.
- **Dica:** comece num BPM em que você toca sem errar; tocou limpo 3 vezes seguidas, suba 4 a 8 BPM.
- **Teoria para iniciante:**
  - pulso e compasso;
  - 4/4 × 6/8 (dois pulsos de três);
  - o que o swing faz com as colcheias (o shuffle do blues);
  - compassos ímpares (7/8 = 2+2+3).
- **Erro comum:** acelerar o BPM antes de tocar limpo, ou tocar "em cima" do clique sem contar.
- **Veja também:** `/afinador/` e `/trilha/0/`.
- `title`: `Metrônomo online com swing e compassos ímpares | Shut Up & Play`.
- `description`: `Metrônomo grátis no navegador: 2/4 a 12/8, 7/8, tercinas, swing/shuffle, tempos acentuados ou mudos e tap tempo.`

- [ ] **Step 1: Write the failing e2e tests:**
  - `tuner.spec.ts`, chromium, com `test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=<abs>/tests/fixtures/audio/a2-110hz.wav'] } })`:
    - abrir `afinador/` → texto da privacidade visível;
    - clicar "Ativar microfone" → em até 5 s aparece `A` e `Corda 5`;
    - clicar "Parar" → `Toque uma corda`.
  - `tuner.spec.ts`, os 3 projetos, sem microfone falso:
    - `context.grantPermissions([])` e stub de `navigator.mediaDevices.getUserMedia` via `addInitScript` rejeitando `NotAllowedError` → a mensagem de negado e "Tentar de novo";
    - "Ouvir corda 6 (Mi)" → nenhum erro no console.
  - `metronome.spec.ts`:
    - `metronomo/?bpm=9999&compasso=xyz` → `250` visível e a URL termina em `?bpm=250`;
    - `metronomo/?compasso=7-8` → 7 botões de tempo;
    - chromium: Tocar → o botão vira "Parar";
    - chromium: com o metrônomo tocando, ir para `afinador/` pelo link → a navegação completa sem erro no console;
    - `Espaço` toca e para (chromium);
    - na barra de navegação, "Ferramentas" tem `aria-current="page"` nas duas rotas.
  - `base-path.spec.ts`: `afinador/` e `metronomo/` → 200, e todo link interno começa com o base.
- [ ] **Step 2:** Gerar o WAV (`node scripts/make-test-tone.mjs`). Run `npx playwright test tests/e2e/tuner.spec.ts tests/e2e/metronome.spec.ts --project=chromium` → FAIL.
- [ ] **Step 3:** Implementar as páginas e os ajustes de navegação e home.
- [ ] **Step 4:** Run `npm test && npm run check && npx playwright test tests/e2e/tuner.spec.ts tests/e2e/metronome.spec.ts tests/e2e/base-path.spec.ts` (os 3 projetos, `--workers=2`) → PASS. As 6 falhas antigas de iPhone 15 em `audio.spec`/`home.spec` já existiam antes e ficam fora deste plano. Screenshot das duas páginas a 1440 e a 390 px.
- [ ] **Step 5: Commit** `feat(tools): tuner and metronome pages`

---

## Fora deste plano
- Metrônomo embutido no "Treino de hoje" e no montador de progressão (V1). Eles reusam `createMetronomeEngine` e `buildBar`.
- `<Batida>` com setas que toca junto com o metrônomo → plano de Músicas (item 9). Vai reusar `buildBar` para a grade de tempo.
- Treinador de notas com a guitarra de verdade (V1, item 16) → reusa `createPitchDetector` e `useMicPitch`.
- Sons de percussão brasileira no lugar do clique → descartado (ver PROMPT).
