# Shut Up & Play: Arquitetura (Etapa 2)

Data: 11/12/2026. Fonte dos requisitos: `PROMPT.md`. Este documento fixa as **decisões de estrutura** (pastas, modelo de dados, rotas, esquemas e estado). O plano de implementação da Fundação, em tarefas, está em `docs/superpowers/plans/2026-12-11-fundacao.md`.

---

## 1. Ambiente e versões

| Item | Versão | Observação |
|---|---|---|
| Node | **24** (`.nvmrc`) | O Astro 7 exige Node ≥ 22.23.4. O Node 20 padrão desta máquina não serve; o 24 já está instalado (`nvm use 24`) |
| Astro | 7.x | Geração estática, `@astrojs/react`, `@astrojs/mdx`, `@astrojs/sitemap` |
| React | 19.x | Só nas ilhas |
| TypeScript | `strict` | `astro/tsconfigs/strictest` |
| tonal | 6.19.x | Motor de teoria |
| Tone.js | 15.x | Import dinâmico, só no primeiro toque |
| `@mediapipe/tasks-vision` | **0.10.21 exata** | Modo Maestro. Não subir: ver a seção 8.1 |
| nanostores | 1.x | + `@nanostores/react` |
| Zod | o do Astro (`astro/zod`) | Uma versão só no projeto |
| Vitest | 5.x | Motor de teoria, esquemas, stores e componentes (happy-dom) |
| Playwright | 1.66 | Fluxos, celular e regressão visual dos temas |
| Fontes | Fontsource (`@fontsource/big-shoulders-display`, `ibm-plex-sans`, `ibm-plex-mono`, `ibm-plex-sans-jp`, `noto-music`) e `src/assets/fontes/acidentes.woff2` | Hospedadas no projeto. A Acidentes são os ♯ ♭ ♮ da Noto Music na altura das letras (no original, o ♯ fica abaixo da linha); sai de `scripts/make-accidentals.py` |

**Site no GitHub Pages:** `https://<usuário>.github.io/shut-up-and-play/`. Por isso `base: '/shut-up-and-play'` no `astro.config.mjs`, e **todo link interno passa pelo helper `url()`**. Link escrito como `"/acordes"` quebra em produção.

## 2. Pastas

```
shut-up-and-play/                 (raiz = esta pasta; docs/ e data/ continuam)
├─ .github/
│  ├─ workflows/ci.yml            PR e push: check, testes, build, Playwright
│  ├─ workflows/deploy.yml        main → GitHub Pages
│  └─ ISSUE_TEMPLATE/             sugerir-musica.yml, corrigir-acorde.yml
├─ .nvmrc                         24
├─ astro.config.mjs
├─ src/
│  ├─ theory/                     MOTOR DE TEORIA: TS puro, sem DOM, sem React
│  │  ├─ notes.ts                 classes de altura, grafia ♯/♭, nomes PT, parse de nota
│  │  ├─ tunings.ts               catálogo de afinações (fonte única dos IDs)
│  │  ├─ chords.ts                catálogo de tipos de acorde, notas, símbolo BR, parse de cifra
│  │  ├─ voicings.ts              geração de digitações + dedos, para qualquer afinação/nº de cordas
│  │  ├─ circle.ts                ciclo das quintas: posição, relativa, armadura, setores e giro
│  │  └─ index.ts
│  ├─ audio/                      Tone.js (lazy) + agenda da palhetada + aviso de modo silencioso
│  ├─ maestro/                    Modo Maestro: gestures, chords e conductor (puros) e recognizer (MediaPipe, sob demanda)
│  ├─ assets/maestro/             hand_landmarker.task, o modelo das mãos (7,8 MB)
│  ├─ assets/guitarras/           um SVG por tema, gerado por `scripts/guitarras`; não editar à mão
│  ├─ pwa/                        service worker (`sw.js`, `sw-off.js`), lista do pré-carregamento, registro e convite de instalação (seção 9)
│  ├─ stores/                     nanostores + persistência em localStorage
│  ├─ design/themes.ts            valores dos 6 temas (fonte única; gera o CSS e alimenta o teste de contraste)
│  ├─ styles/                     tokens.css, typography.css, global.css
│  ├─ components/
│  │  ├─ fretboard/Fretboard.tsx  ÚNICO componente de braço (diagrama vertical e braço horizontal)
│  │  ├─ chord/ChordCard.tsx      diagrama + nome + botões ▼/▲ + instrução dedo a dedo
│  │  ├─ home/                    HeroGuitar.astro (topo da home) e heroGuitar.ts (morph, cordas, inclinação)
│  │  ├─ circle/                  CircleOfFifths.tsx (o SVG) e CircleTool.tsx (estado e painel)
│  │  ├─ training/                TrainingTool (telas), TrainingSetup, TrainingRun (timer e metrônomo), TrainingSummary
│  │  ├─ diary/                   Diary (a página), BpmChart (o SVG) e NoteEditor (também no fim do treino)
│  │  ├─ trail/                   CriterionCheck, LevelProgress, TrailDone, Quiz, TabSnippet, ProgressBackup (salvar e restaurar)
│  │  ├─ settings/                SettingsSheet, ThemeSwitcher, LeftyToggle
│  │  └─ layout/                  BaseLayout.astro, ThemeScript.astro, BottomNav.astro
│  ├─ content/
│  │  ├─ schemas.ts               esquemas Zod (testáveis fora do Astro)
│  │  ├─ songs/*.yaml             uma música por arquivo
│  │  ├─ concepts/*.mdx           um conceito por arquivo
│  │  └─ levels/*.yaml            um nível da trilha por arquivo (0–7)
│  ├─ content.config.ts           liga os esquemas às coleções
│  ├─ lib/url.ts                  helper de link com base path
│  ├─ lib/training.ts             treino de hoje: monta os blocos e conduz a sessão (puro)
│  ├─ lib/trainingSongs.ts        treino de hoje: músicas que dá para tocar em cada nível (build)
│  ├─ lib/diary.ts                diário: pontos de BPM e notas, com os limites (puro)
│  ├─ lib/diaryView.ts            diário na tela: datas, séries, escalas do gráfico e lista de dias (puro)
│  ├─ lib/backup.ts               arquivo de progresso: monta, confere e resume (puro)
│  ├─ lib/circleParams.ts         `tom` e `modo` do ciclo das quintas na URL
│  └─ pages/                      rotas (seção 5)
├─ scripts/import-playlists.ts    CSV + 04-titulos → rascunhos de música (verified: false)
├─ scripts/guitarras/             desenha as 6 guitarras e a prévia: `node scripts/guitarras/gerar.mjs`
├─ tests/
│  ├─ unit/                       Vitest (espelha src/)
│  └─ e2e/                        Playwright
├─ public/                        samples, licenças e `icones/` (aplicativo; gerados por `scripts/make-icons.mjs`)
├─ LICENSE                        MIT
├─ LICENSE-CONTENT                CC BY-SA 4.0
├─ README.md
└─ CONTRIBUTING.md
```

**Regra de dependência:** `theory/` não importa nada do projeto; `audio/` e `components/` importam `theory/`; `pages/` importam tudo. Isso mantém o motor testável e reutilizável.

## 3. Modelo de dados da teoria (`src/theory`)

```ts
type PitchClass = 0|1|2|3|4|5|6|7|8|9|10|11;          // 0 = Dó
type Accidentals = 'sharp' | 'flat' | 'auto';          // 'auto' = grafia correta do tom/acorde
interface SpelledNote { letter: 'C'|'D'|'E'|'F'|'G'|'A'|'B'; alt: -2|-1|0|1|2 }
type Midi = number;                                    // 40 = Mi grave da guitarra (E2)

interface Tuning {
  id: TuningId;            // 'padrao' | 'meio-tom-abaixo' | 'd-padrao' | 'do-padrao' | 'si-padrao'
                           // | 'drop-d' | 'drop-c-sustenido' | 'drop-c' | 'drop-b' | 'drop-a'
                           // | 'open-g' | 'open-d' | 'open-e' | '7-cordas-padrao' | '7-cordas-la'
  name: string;            // "Drop C♯ (= Drop D♭)"
  aliases: string[];       // ['drop-d-bemol'] → mesma afinação, outro nome (enarmonia)
  strings: Midi[];         // da corda mais grave para a mais aguda; length 6 ou 7
  family: 'padrao' | 'abaixada' | 'drop' | 'aberta' | '7-cordas';
  heavierStrings: boolean; // avisar "precisa de cordas mais grossas"
}

interface ChordQuality {
  id: ChordQualityId;      // slug da URL: 'maior','menor','dim','aum','5','7','7m','m7','m7b5','dim7','sus2','sus4','add9','9','11','13','7-sustenido-9'
  tonal: string;           // símbolo que o tonal entende: '', 'm', 'dim', 'aug', '5', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'sus2', 'sus4', 'add9', '9', '11', '13', '7#9'
  symbol: string;          // símbolo BR exibido: '', 'm', 'dim', '+', '5', '7', '7M', 'm7', 'm7(♭5)', '°7', 'sus2', 'sus4', 'add9', '9', '11', '13', '7(♯9)'
  namePt: string;          // "menor com sétima"
  formula: string[];       // ['1','♭3','5','♭7']
  group: 'triade' | 'power' | 'tetrade' | 'sus-add' | 'extensao';
  omittable: string[];     // graus que a digitação pode omitir: ['5'] nas tétrades, ['5','9'] no 13…
}

interface Voicing {
  frets: (number | null)[];          // por corda, grave → agudo; null = abafada (X); 0 = solta
  fingers: (0|1|2|3|4|null)[];       // 0 = solta, null = abafada
  barre?: { fret: number; fromString: number; toString: number };
  baseFret: number;                  // primeira casa mostrada no diagrama de 4 casas
  degrees: (string | null)[];        // grau de cada corda: '1','3','5'…
}
```

**Decisões fixas do motor:**
- A afinação é um array de MIDI, então **N cordas** sai de graça (6 e 7). O motor nunca assume 6.
- **Enarmonia:** a grafia vem da raiz e da fórmula (B♭ = B♭–D–F, nunca A♯). Drop C♯ e Drop D♭ têm os **mesmos `strings`**: são uma afinação com dois nomes (`aliases`).
- **Digitações** são geradas por busca, não por tabela. O algoritmo está no plano (Tarefa 5). Nas extensões (9, m9, 7M(9), 11, 13, 7♯9), a lista sempre inclui a melhor digitação **móvel** (sem corda solta) com baixo na 5ª e na 6ª cordas mais agudas, se existirem. As que faltam tomam o lugar das últimas, e a ordem segue a pontuação. Com `limit` 1 ou 2 vale só a pontuação. Assim o E7(♯9) mostra o desenho x 7 6 7 8 x. Extensão que não cabe em 4 casas com pelo menos 3 digitações (ex.: Fm9 em Open D) é buscada de novo com 5 casas. `QUALITY_IDS` (os 20 tipos) tem página própria: 12 × 20 = 240.
- **Canhoto não existe no motor.** É só desenho: o `Fretboard` espelha. Dedos, notas e nomes continuam iguais.
- Nomes em português na tela (`Dó`, `Ré♯`) e cifra (`C`, `D♯`) lado a lado. O parse aceita `C#`, `Db`, `C♯`, `D♭`, `Dó`, `do`, `Dó#`, `C7M`, `Cmaj7`, `CM7`, `Cm7b5`, `Cm7(b5)`, `Cø`, `C°`, `Cº`, `Cdim7`.

## 4. Modelo de dados do conteúdo (`src/content/schemas.ts`)

### 4.1 Música (`src/content/songs/<artista>--<titulo>.yaml`)
Nome do arquivo em slug ASCII (`lisa--gurenge.yaml`). O ID da coleção é o nome do arquivo.

| Campo | Tipo | Regra |
|---|---|---|
| `titleOriginal` | string | Obrigatório. Kanji/kana para JP, título normal para ocidental |
| `titleLatin` | string? | Obrigatório se `titleOriginal` tiver caractere japonês |
| `titleLatinOfficial` | boolean | Padrão `true` |
| `artist` | string | Nome do canal oficial (`ZUTOMAYO`, `CiON`) |
| `genre` | enum | `metal`, `nu-metal`, `grunge`, `punk`, `rock`, `blues`, `soul`, `funk`, `j-rock`, `j-pop`, `city-pop`, `anisong` |
| `key` | string | Tom em cifra: `Em`, `B♭`, `F♯m` (aceita `#`/`b`; validado pelo parse de nota) |
| `tonicOnly` | booleano | `true` quando a música não é maior nem menor (modo, dupla harmônica, terças misturadas): a ficha diz só "Mi". Padrão `false` |
| `tuning` | `TuningId` | Um dos IDs de `theory/tunings.ts`. Para "microafinado" (Walk), a afinação mais próxima + `notes` |
| `capo` | int 0–12 | Padrão 0 |
| `examples` | lista | Pelo menos 1. Cada um: `{ conceptId, section, level (0–7), training? }`. `training` só vale no Treino de hoje: texto = a parte do trecho que dá para tocar no nível; `false` = o exemplo fica fora do treino. Uma música pode ilustrar vários conceitos em trechos diferentes |
| `version` | enum? | `estudio`, `ao-vivo`, `unplugged`, `remaster` |
| `fromPlaylist` | boolean | `false` = "fora da playlist" (mostrar o aviso) |
| `searchTerms` | string[] | Romaji/kana para a busca (`gurenge`, `ぐれんげ`) |
| `searchLinks` | `{ youtube?, spotify? }` | Opcional: se ausente, gerado de `artist + titleOriginal` |
| `sources` | `{ title, url, kind }[]` | `kind`: `tab`, `cifra`, `licao`, `artigo`, `wiki`, `oficial` |
| `verified` | boolean | **Se `true`, exige `sources.length ≥ 2`** (regra "duas fontes") |
| `notes` | string? | Avisos: "microafinação do Dimebag", "versão de 1947" |

> **Mudança em relação ao PROMPT:** o PROMPT tem `conceptIds[]`, `level` e `section` soltos. Aqui eles viram a lista `examples`, porque a mesma música aparece em níveis e trechos diferentes (Chop Suey!: Drop C no nível 2 opcional e no 6; Blue Bird: Royal Road na Bメロ e dominante secundária no refrão). Os campos são os mesmos; só ficam agrupados.

### 4.2 Conceito (`src/content/concepts/<id>.mdx`)
Frontmatter: `title`, `kind` (`acorde`, `escala`, `tecnica`, `progressao`, `afinacao`, `ritmo`, `teoria`, `ouvido`), `level` (0–7), `summary` (1 frase), `tool?` (rota da ferramenta, ex.: `acordes?tipo=5`), `related?` (IDs). O corpo MDX é o texto "teoria para iniciante".

### 4.3 Nível da trilha (`src/content/levels/<n>.yaml`)
```yaml
level: 2
name: Power chords, palm mute e shuffle
tracks:
  acordes-ritmo:  { items: [...], conceptIds: [...], criterion: { id, text, bpm?, tools?: [{ label, tool }], kind: execucao } }
  riffs-solo:     { ... }
  teoria:         { ..., criterion: { id, text, kind: quiz, minScore: 0.8, rounds: 2, questions: 10 } }
  ouvido:         { ... }
```
- Execução: vale só se marcada **em dois dias diferentes**. Quiz: `minScore` 0,9 nos níveis 0–1, 0,8 nos demais.
- `tools` (opcional, só em `execucao`, de 1 a 3): as ferramentas ligadas ao critério, com o texto do link em `label`. `tool` segue o formato do `tool` de conceito (ex.: `metronomo?bpm=70`), e o teste de integridade exige rota existente e query canônica. Num quiz, `tools` é erro e quebra o build.
- Textos e BPMs: copiados de `docs/pesquisa/02-teoria-e-trilha.md` §2.2–2.3.

### 4.4 Validação cruzada
Um teste Vitest (`tests/unit/content/integrity.test.ts`) lê todos os YAML/MDX e falha se: um `conceptId` não existir, um `tuning` não existir, dois arquivos tiverem o mesmo título+artista, ou um `verified: true` tiver menos de 2 fontes. Roda no CI: **uma contribuição errada quebra o build, não o site.**

## 5. Rotas

URLs em português, sem acento, com o **estado na URL** via query string (link compartilhável).

| Rota | Conteúdo | Marco |
|---|---|---|
| `/` | Home: primeira visita × painel. No painel, `src/lib/homePanel.ts` escolhe pelo dia local o acorde, a música e o riff. A música é ligada ao acorde só se está no tom dele (mesma nota e mesmo modo), verificada, na afinação padrão e sem capotraste, as da playlist antes; sem nenhuma, é a "Música do dia", sem falar do acorde. O riff do dia é fácil, na afinação padrão, e abre igual no gerador pelo link | MVP, V2 |
| `/acordes/` | Dicionário: escolher raiz, tipo, afinação | MVP |
| `/acordes/[raiz]/[tipo]/` | Uma página por acorde (12 raízes × 20 tipos = 240 páginas estáticas). Ex.: `/acordes/la/menor/`, `/acordes/si-bemol/7m/`. `?afinacao=drop-d` recalcula na ilha | MVP |
| `/afinacoes/` e `/afinacoes/[id]/` | Catálogo e página de cada afinação, com músicas | MVP |
| `/afinador/`, `/metronomo/` | Ferramentas (`?bpm=80&compasso=12-8&swing=60`) | MVP |
| `/musicas/`, `/musicas/[id]/`, `/artistas/[slug]/` | Lista com busca, página da música, página do artista | MVP |
| `/trilha/`, `/trilha/[nivel]/` | Trilha 0–7, com os 8 níveis publicados (`PUBLISHED_LEVELS`). Nível fora da lista sai em "Em breve", sem página nem link. Com tudo cumprido, `TrailDone` dá os parabéns em `/trilha/` e no último nível | MVP |
| `/conceitos/[id]/` | Página de conceito | MVP |
| `/creditos/`, `/sobre/` | Créditos dos samples e licenças | MVP |
| `/escalas/…`, `/intervalos/`, `/tecnicas/…`, `/blues/`, `/ouvido/`, `/treinador-de-notas/`, `/campo-harmonico/` (com o montador de progressão; estado na URL, ex.: `?tom=la&modo=menor&p=i-VI-III-VII`), `/ciclo-das-quintas/` (estado na URL, ex.: `?tom=la&modo=menor`; Dó maior é o padrão e fica sem query), `/transpositor/` | — | V1 |
| `/gerador-de-riff/` | Riff sorteado por regras, com tab, som em repetição e "Por que funciona". Todas as opções na URL, os padrões também (`?tom=mi&escala=pentatonica-menor&afinacao=padrao&nivel=facil&compassos=2&bpm=90&riff=1`): a mesma URL dá o mesmo riff para qualquer pessoa. Mudar as regras em `src/riff/` muda o riff de links já compartilhados | V2 |
| `/treino/` | Treino de hoje: 15, 30 ou 60 min montados pelo progresso salvo, com timer e metrônomo. O estado fica só no navegador, não na URL. Durante o treino, a ilha põe `data-training` no `<html>` e a página mostra só o bloco | V1 |
| `/offline/` | Página sem internet: o service worker a mostra no endereço pedido, quando não há rede nem cópia. `noindex`, fora do sitemap | V2 |
| `/og/geral.png`, `/og/musicas/<id>.png`, `/og/acordes/<raiz>/<tipo>.png`, `/og/tecnicas/<id>.png` | Imagem de prévia do link (Open Graph, 1200×630, até 120 KB; hoje 32–47 KB). Gerada no build por `src/pages/og/[...path].png.ts`; ver 7.2 | V2 |
| `/manifest.webmanifest`, `/sw.js` | Manifesto do aplicativo e service worker (este só existe no `dist/`) | V2 |
| `/diario/` | Diário de treino: resumo, gráfico de BPM de um exercício por vez, dias e notas. Tudo sai do navegador; nada na URL | V2 |

Raízes (slug → cifra): `do` C, `do-sustenido` C♯, `re` D, `mi-bemol` E♭, `mi` E, `fa` F, `fa-sustenido` F♯, `sol` G, `la-bemol` A♭, `la` A, `si-bemol` B♭, `si` B. Uma grafia canônica por raiz (a mais usada na guitarra). A grafia de cada nota dentro do acorde segue a regra de enarmonia da seção 3.

## 6. Estado e persistência

| Store (nanostores) | Chave `localStorage` | Conteúdo |
|---|---|---|
| `$theme` | `sup:theme` | `'sg-cherry'` (padrão) e os outros 5 IDs. Chave separada porque o script inline do `<head>` lê só ela |
| `$settings` | `sup:settings:v1` | `{ leftHanded: false, reducedMotion: 'system' \| 'on' \| 'off', fontScale: 1 \| 1.125 \| 1.25, accidentals: 'auto', labelMode: 'dedos' \| 'notas' \| 'graus', tuning: 'padrao' }` |
| `$progress` | `sup:progress:v1` | `{ criteria: Record<criterionId, string[] /* datas ISO */>, quizzes: Record<criterionId, number[]>, lastVisited?: { path, title, at } }` |
| `$training` | `sup:training:v1` | `{ session: Session \| null, history: { date, minutes, blocks }[] /* 1 por dia, 400 dias */, bpm: Record<drillId, number> }`. É a única cópia da sessão: se outra aba encerra ou troca o treino, a ilha acompanha e não grava de volta |
| `$diary` | `sup:diary:v1` | `{ bpm: { date, drillId, bpm }[] /* 1 por dia e exercício, 400 dias */, notes: Record<data, string> /* texto puro, até 500 caracteres */ }`. O BPM entra depois de 30 s seguidos com o timer andando e o metrônomo ligado nele, no dia em que o treino começou |

- Toda leitura passa por `readJSON(key, schema, fallback)`, com **try/catch e validação Zod**. Se o `localStorage` estiver bloqueado (aba anônima do Safari), corrompido ou numa versão antiga, o site usa o padrão e não quebra.
- O `:v1` no nome permite migrar depois.
- As 5 chaves acompanham as outras abas e o botão Voltar (`syncStore`, em `persist.ts`): o valor é relido, nunca gravado de volta. O `ThemeScript` reaplica tema e ajustes no `<html>` nos mesmos casos.
- **Salvar e restaurar** (seção "Seu progresso" de `/trilha/#progresso`): o arquivo `shut-up-and-play-AAAA-MM-DD.json` leva `{ app, version: 1, exportedAt, theme, settings, progress, training, diary? }`, sem a sessão em andamento. Arquivo antigo, sem `diary`, não mexe no diário daqui. `readBackup` recusa arquivo de outro app, com a estrutura quebrada ou de versão futura. `restoreBackup` só roda depois da confirmação e grava todas as chaves ou nenhuma.
- "Primeira visita" = não existe nenhuma chave `sup:*`.

## 7. Temas, fontes e acessibilidade

- `src/design/themes.ts` guarda os 6 temas (valores da tabela do PROMPT). Um componente Astro gera o CSS `[data-theme="…"] { --bg: … }`. **O mesmo arquivo alimenta o teste de contraste WCAG AA** (≥ 4,5:1 em text/bg, text/surface, muted/bg, on-primary/primary).
- `ThemeScript.astro`: script inline no `<head>`, antes de qualquer CSS, que lê `sup:theme` e põe `data-theme` no `<html>` (com try/catch). Reaplicado em `astro:before-swap`.
- Canhoto: atributo `data-lefty` no `<html>` (aplicado pelo mesmo script) **e** prop do `Fretboard`. A guitarra da home espelha com CSS (`rotateY(180deg)`) via `data-lefty`.
- **Guitarra da home** (`HeroGuitar.astro`, sem React): segue `$theme`, venha a troca do topo ou do "Do seu jeito". As 6 têm o contorno do corpo e do headstock com os mesmos comandos SVG, e o morph interpola os números (um teste confere); escudo, captadores e ferragens se dissolvem. `ChordCard` avisa cada nota tocada em `$plucked` (só memória) e a corda vibra. Com movimento reduzido, a troca é seca, a guitarra não inclina e a corda só acende. Prévia de todas: `docs/guitarras.html`.
- A íris da troca de tema fica em `switchTheme` (`themeTransition.ts`), usada pelo `ThemeSwitcher` e pelo topo da home.
- **Ilhas leem as preferências por `useSettings()`** (`src/components/settings/useSettings.ts`), nunca por `useStore($settings)`: o HTML do servidor sai com os padrões, e hidratar já com as salvas dá erro #418 ou deixa o desenho antigo sem avisar (canhoto). Um teste confere. `$progress`, `$training` e `$diary` só aparecem em ilhas `client:only` ou depois de um clique.
- `<meta name="theme-color">` vem antes do `ThemeScript`, que põe nele o `bg` do tema salvo; a troca de tema o atualiza (`applyTheme`).
- Áreas seguras: no aplicativo do iPhone a página vai até as bordas. Cabeçalho, conteúdo e navegação usam `--safe-top`, `--gutter-left` e `--gutter-right`.
- Reduzir animações: `prefers-reduced-motion` **ou** `$settings.reducedMotion === 'on'` → atributo `data-reduced-motion` no `<html>`; CSS e JS consultam só esse atributo.
- Tamanho de fonte: `--font-scale` no `<html>`.
- **`@media` em `rem`, nunca em `px`.** Em `@media`, `rem` é a letra padrão do navegador: com ela a 200%, o layout de celular vale até 1536 px e nada rola para o lado em 320, 390, 640, 800, 1024 e 1440 px (`zoom.spec.ts`). Colunas de grid que podem ter conteúdo largo usam `minmax(0, 1fr)`, nunca `auto`; `@media (max-width: 18rem)` é o degrau do celular com a letra a 200% (a 16 px ele nunca vale); dado largo (tabela de acordes, de intervalos, capotraste) rola só dentro do próprio quadro, rotulado e focável. A letra dos Ajustes (`--font-scale`) não muda o `rem` das `@media`: o que depende dela usa `@container`.
- "Comece aqui" fica no topo da home (`index.astro`), não na ilha, para caber na primeira tela a 320×568. Um script inline logo depois dele o tira se houver chave `sup:*`, a mesma regra de `isFirstVisit`.
- Tônica marcada com **cor e forma** (quadrado arredondado × círculo).

### 7.1 Gráfico de BPM (`BpmChart`)

- SVG próprio, sem biblioteca. Eixo de tempo proporcional às datas; a linha para quando passam mais de 14 dias sem o exercício, para não inventar progresso. Eixo de BPM com no máximo 6 números redondos e pelo menos 20 BPM de altura.
- **Meta:** `targetBpm` do exercício em `levels/*.yaml`, só quando o exercício é o próprio pedido do critério do nível. Preparação, parte do critério ou dúvida: sem meta. O teste de integridade confere o número no texto do critério e a lista inteira.
- Cores: linha e pontos em `--text`, meta em `--muted`. `--primary` só preenche o ponto escolhido, que tem contorno em `--text`: no SG Cherry ele dá 2,8:1 sobre `--surface`.
- O desenho é um `role="slider"` (setas, Home, End, ponteiro e toque escolhem o dia). O resumo em texto e a tabela dizem o mesmo sem ele.

### 7.2 Favicon e imagens de prévia (Open Graph)
- `BaseLayout` põe `og:*`, `twitter:card=summary_large_image` e os ícones (`favicon.svg`, PNG 192, apple-touch). `og:url` e `og:image` são absolutos (`Astro.site` + base). A prop `ogImage` recebe o caminho da página (`/musicas/<id>/`); sem ela vale `/og/geral.png`.
- `src/lib/og.ts` monta os dados do cartão (`OgCard`) e o caminho (`ogPath`); `ogRender.ts` desenha com satori + resvg e reduz a 256 cores com sharp (o grão e o degradê estouram os 120 KB em 32 bits); o fundo é desenhado uma vez e os textos entram por cima. Cores: tema SG Cherry de `themes.ts`.
- `ogFonts.ts` lê os `.woff` (o satori não aceita woff2) de Big Shoulders 800, IBM Plex Sans 400/600 e do Noto Sans JP, que vem em ~120 pedaços por faixa de caractere. Todos entram, cada um com nome próprio (`Noto Sans JP 109`…) e `ogFontStack()` lista os nomes na `font-family`: com o mesmo nome em todos, o satori usa só o primeiro e desenha quadrado nos outros caracteres. Título japonês mantém o original.
- As imagens só servem a quem compartilha o link: o pré-carregamento do service worker só segue arquivos de `_astro/`, então não as baixa (teste em `precache.test.ts`).
- Custo no build: de ~4 s para ~26 s (297 imagens, ~70 ms cada).

### 7.3 Ilustrações SVG do nível 0 (`src/components/illustrations`)
- `GuitarParts`, `StringNumbers`, `FingerNumbers` e `PickGrip` são `<figure>` com `<svg role="img" aria-labelledby>`, `<title>` em pt-BR, `<g class="art">` (desenho), `<g class="labels">` (texto) e `<figcaption>`. `GuitarParts` aceita `labels?: boolean`. Estilo comum em `illustrations.css`, só com `--text`, `--muted`, `--surface`, `--bg`, `--border`: sem cor fixa (teste em `illustrations-contrast.test.ts`, traço ≥ 3:1 nos 6 temas).
- Canhoto (`html[data-lefty]`): `.art` leva `scaleX(-1)` em torno do centro do `<rect class="bbox">` (que ocupa o viewBox todo); `.labels` nunca é espelhado. Rótulos sobre peças do desenho ficam num `<g class="lx" style="--lx: largura − 2x">` e andam para onde a peça foi parar; `GuitarParts` é simétrica e as setas terminam no eixo, então não precisa disso.
- Onde aparecem: `partes-da-guitarra` (GuitarParts, StringNumbers), `ler-tab-e-diagrama` (FingerNumbers), `segurar-a-palheta` (PickGrip; conceito novo do nível 0, na trilha acordes-ritmo, ao lado de `contar-colcheias`, que não tem figura).

### 7.4 Fotos e loops nas técnicas (`TechniqueMedia`)
- `media` (1 a 3 itens) no YAML da técnica: `image` é o id do registro em `src/content/images/`, `label` (`certo`, `errado`, `antes`, `depois`, `mão`) vira um selo de texto, `caption` é a legenda, `loop` é o nome base em `public/loops/<nome>.{webm,mp4}` (até 400 KB cada). Com `loop`, o registro da imagem (`kind: loop`, poster em `src/assets/img/tecnicas/`, nunca em `public/loops/`) é o poster. A página mostra a seção "Como fica a mão" só quando `media` existe.
- Foto: `<Picture>` avif/webp em 400 e 800 px. Loop: `<video controls muted loop playsinline preload="none">` (os `controls` vêm no HTML, então funciona sem JS); o script tira os `controls` e dá `play()` só com o vídeo visível e sem `data-reduced-motion="true"` (com reduzir animações, mantém os `controls` e não toca). Toque/clique no vídeo pausa ou retoma (WCAG 2.2.2); o que a pessoa pausou não volta a tocar ao reaparecer na tela. A legenda do loop traz a dica "Toque no vídeo para pausar." Canhoto espelha só `img` e `video`.
- Teste do componente: `tests/unit/components/technique-media.test.astro.ts` usa `experimental_AstroContainer`. Arquivos `*.test.astro.ts` rodam no projeto `astro` (`vitest.astro.config.ts`, que usa `getViteConfig`). A imagem de teste fica em `tests/fixtures/img/`, fora de `src/` e `public/`.

## 8. Áudio

- `audio/engine.ts` importa o Tone.js **dentro** da primeira chamada (`await import('tone')`) e chama `Tone.start()` no clique.
- `strumSchedule(midis, direction, spreadMs)` é **função pura** (testável): devolve `{ midi, stringIndex, offsetMs }[]`. Para baixo = grave → agudo; para cima = agudo → grave; cordas abafadas ficam de fora. O mesmo agendamento alimenta o som e a vibração das cordas no SVG.
- **Fonte do som no MVP:** amostras de violão de aço (tonejs-instruments, CC BY 3.0, creditadas em `/creditos/`) tocadas por um único `Tone.Sampler`, em `public/samples/violao/`. As amostras de guitarra elétrica continuam bloqueadas pela licença do Karoryfer.
- **Acorde e riff na home:** o último pedido cala o outro, soando ou carregando. `playStrum` aceita `signal`, como `playSteps`; sem ele, a batida toca como antes.
- **Tab em repetição:** `<Tab loop>` põe "Repetir" ao lado de "Ouvir". `playSteps` agenda cada volta uns 2 s antes, em hora contada desde o começo: sem buraco e sem somar atraso. O som sai por um canal próprio, e parar, trocar a tab ou sair da página o cala em 30 ms. `muteRests` faz a pausa abafar as cordas. As tabs sem essas opções tocam como antes.
- **Tab mais larga que a tela:** em todas, a região da tab salta para manter a coluna acesa à vista. Não mexe na página nem em tab que cabe, e espera 2 s depois que a pessoa rola a tab.
- Aviso "tire do silencioso" no iPhone: mostrado na **primeira** vez que o áudio toca em iOS, com botão "entendi" (não há como detectar a chave de silencioso com certeza).

### 8.1 Modo Maestro (`/campo-harmonico/`)

A pessoa toca a progressão com gestos, pela câmera. Partes: `src/maestro/` (leitura dos dedos, acorde de cada gesto, quando tocar) é puro e testado com pontos gravados de fotos; `useHandCamera` cuida da câmera, no padrão do `useMicPitch`; `MaestroPanel` é a tela; `maestroStrum` e companhia, em `engine.ts`, são o canal de som.

- **`@mediapipe/tasks-vision` fixado em 0.10.21, sem `^`.** A partir da 1.0.0 o pacote envia métricas de uso ao Google (`odml.pa.googleapis.com`), e a página promete que nada sai do aparelho. A 0.10.21 não envia nada. Antes de subir a versão, procure `https://` no pacote novo; o e2e `maestro.spec.ts` falha se houver pedido a outro domínio.
- **Nada é baixado antes de "Ativar câmera".** O wasm (9,6 MB; 2,9 MB com gzip) sai de `node_modules` por `?url`, com caminho relativo porque o `exports` do pacote não expõe a pasta `wasm`. O modelo fica em `src/assets/maestro/`. `recognizer.ts` baixa os dois com `fetch`, para mostrar a porcentagem e cancelar.
- Só a versão com SIMD é publicada: sem SIMD, a página diz que o navegador não serve, sem baixar nada.
- GPU primeiro; se ela falhar ao ligar ou num quadro de teste, CPU. Sem `EXT_color_buffer_float`, vai direto para a CPU: a versão de GPU ligaria sem erro e nunca acharia mãos. Sem WebGL 2 nem a CPU funciona, e a página avisa antes de baixar. No máximo 30 detecções por segundo; uma que passa de 25 ms faz a próxima esperar o dobro do tempo dela.
- Se a placa de vídeo reinicia (`webglcontextlost`), a biblioteca não avisa e para de achar mãos. Por isso o canvas é nosso: a detecção seguinte lança, a câmera é solta e a página oferece "Tentar de novo".
- Quando tocar é decidido por votação dos últimos quadros (`conductor.ts`): o gesto precisa ter aparecido há 150 ms e ser mais de 2/3 dos quadros desde então. As duas mãos votam à parte.
- O quadro vai para o reconhecedor sem espelhar (o rótulo `Left`/`Right` é a mão real da pessoa). O espelho é só CSS.
- **PWA:** o service worker não pré-carrega o `.wasm`, o `.task` nem os `vision_*.js`: são 17 MB descomprimidos que a maioria nunca usa. Entram em cache só depois do primeiro uso.

## 9. PWA: instalar e usar sem internet

Tudo em `src/pwa/`, sem biblioteca. A integração `pwa()` (a última do `astro.config.mjs`) lê o `dist/` pronto, calcula a lista de arquivos e escreve o `sw.js`: uma linha `self.SUP = {…}` com versão, lista e hashes, seguida de `src/pwa/sw.js`.

**A regra que manda nas outras:** uma versão nova nunca pode ficar presa.

| Pedido | Estratégia |
|---|---|
| Página (navegação) | Rede, conferindo com o servidor (`no-cache`: os 10 min de cache do GitHub Pages não contam como rede). Sem rede, depois de 4 s ou com o servidor quebrado (5xx), a guardada; sem guardada, espera a rede e repassa o que vier, e só sem rede mostra `/offline/`. 404 e redirecionamento são sempre repassados. Nas do pré-carregamento, os 4 s valem até o fim do corpo, e por isso elas não aparecem aos poucos |
| `_astro/*` e `samples/*` | Cache primeiro: versão atual, versão anterior, avulsos |
| Maestro (wasm, modelo, `vision_*.js`) | Cache primeiro, só depois do primeiro uso |
| Outros do site | Rede, depois cache |
| `sw.js`, manifesto, outra origem, outro projeto, `POST`, `Range` | Não intercepta |

| Cache | Conteúdo | Limite |
|---|---|---|
| `sup-pre-<versão>` | Pré-carregamento. Ficam a versão atual e a anterior | 2 versões |
| `sup-pages` | Páginas visitadas fora da lista | 60 |
| `sup-assets` | O que essas páginas usam | 300; a cada versão nova sai o que nenhuma usa |
| `sup-maestro` | Reconhecedor de mãos | 4 |

- **Origem dividida:** outros projetos do mesmo usuário estão em `vini1307.github.io`. Só se lê ou apaga cache com prefixo `sup-`.
- **Pré-carregamento:** home, `/offline/`, os índices de acordes e de afinações (atalhos da barra de baixo; cada acorde e cada afinação, só depois de visitados), afinador, metrônomo, treino, diário, gerador de riff (a home, que abre sem rede, leva até ele), trilha, os níveis e os conceitos que eles citam, com todo CSS, JS (inclusive `import()`), fonte woff2 e sample que usam. **Medido em 18/12/2026: 191 arquivos, 1,64 MB de download** (gzip no texto, como o GitHub Pages envia), 4,55 MB no aparelho. Meta: até 3 MB; o build mostra o número e avisa se passar.
- **Versão** = hash da lista e do conteúdo. A instalação confere o hash de cada arquivo: portal de Wi-Fi, cópia velha ou deploy pela metade não entram. Faltou um, a versão não assume; a próxima tentativa aproveita o que já foi conferido. Arquivo igual ao da versão anterior é copiado, sem baixar.
- **Ativa na hora** (`skipWaiting` e `clients.claim`), sem recarregar ninguém. Uma aba aberta antes do deploy acha os arquivos dela no cache da versão anterior, mesmo que o servidor já dê 404. A garantia vale para os arquivos do pré-carregamento e por um deploy. Numa página visitada fora da lista, ou dois deploys depois, a aba só tem certo o que já tinha carregado; recarregar resolve.
- **Reparo:** outro projeto da mesma origem pode apagar os caches daqui, e o navegador não chamaria `install` de novo, porque o `sw.js` não mudou. Por isso cada página aberta com rede confere se o pré-carregamento está completo e, se não, baixa de novo sem segurar a página. Um Web Lock (`sup-install`) impede dois workers de encher cache ao mesmo tempo; o reparo dá a vez à versão nova. Se falhar, só tenta de novo quando o worker reiniciar.
- **Página visitada** entra com todos os arquivos dela, ou não entra. As do pré-carregamento não são trocadas uma a uma: mudam juntas, na instalação da versão nova, para nunca haver HTML novo com JS que não veio.
- **Só se guarda** resposta 200, da mesma origem (`basic`), sem redirecionamento e do tipo certo. Guardar que falha (cota) é ignorado.
- **Registro:** só no site construído, depois do `load` e com o navegador ocioso; não com economia de dados (`saveData`). Ligada depois de instalar, versão nova e reparo também não são baixados: sem rede, fica a versão que já está no aparelho; com rede, as páginas continuam vindo novas. A saída de emergência funciona mesmo assim. Ao voltar para a aba, procura versão nova no máximo uma vez por hora (o navegador já procura a cada página aberta).
- **Convite:** em Ajustes, um botão quando o navegador oferece; no iPhone, uma linha de texto. Nunca pop-up. No iPhone, o aplicativo instalado tem armazenamento separado do Safari: o progresso vai pelo arquivo de salvar e restaurar.
- **Ícones:** a silhueta da SG (vinho sobre preto), do contorno de `src/assets/guitarras/sg-cherry.svg`. `node scripts/make-icons.mjs` escreve `public/favicon.svg` e os quatro PNG de `public/icones/` (192, 512, maskable com o desenho nos 80% centrais, apple-touch 180). Os PNG ficam versionados.

### 9.1 Saída de emergência

Se o service worker der problema em produção:

1. Em `src/pwa/enabled.ts`, mude `PWA_ENABLED` para `false` e publique na `main`.
2. O build passa a publicar `src/pwa/sw-off.js` como `sw.js`, e as páginas param de registrar.
3. Na próxima página aberta, o navegador de cada pessoa busca o `sw.js` novo. Ele apaga os caches `sup-` e se desregistra. O progresso (`localStorage`) não é tocado, e nenhuma aba é recarregada.
4. Deixe publicado por alguns meses antes de apagar o `sw.js`: um 404 nele não desregistra ninguém.

Para religar, volte para `true`.

Avisos:

- Por até 10 min, uma página ainda pode vir do cache HTTP do navegador com o HTML antigo. Passa sozinho.
- Não reverta o commit do PWA no lugar do interruptor. Sem `sw.js` no servidor, quem já instalou continua com o service worker antigo e, sem rede, vê a versão velha.
- Na CI, os testes que instalam o service worker são pulados com `false`.

## 10. Testes e CI

| Camada | Ferramenta | O que garante |
|---|---|---|
| Motor de teoria | Vitest | Notas, grafia, afinações, acordes, digitações conhecidas (C = x32010…) |
| Esquemas e conteúdo | Vitest | YAML/MDX válidos e referências cruzadas |
| Stores | Vitest | Padrões, localStorage quebrado, persistência |
| Componentes | Vitest + Testing Library (happy-dom) | Fretboard: espelhamento, rótulos, acessibilidade |
| Fluxos | Playwright (desktop + iPhone 15 + Pixel 8) | Tema sem piscar, canhoto, navegação inferior, base path |
| PWA | Vitest (`sw.js` com `caches` e `fetch` falsos) e `pwa.spec.ts`, nos 3 projetos | Sem rede, rede lenta, deploy com aba aberta, portal de Wi-Fi, instalação interrompida, cota, saída de emergência. Só esse arquivo libera service worker; nos outros e2e ele é bloqueado |
| Visual | Playwright screenshots × 6 temas | Regressão visual (V1) |

O e2e é mudo: todo arquivo importa `test` de `tests/e2e/muted.ts`, que põe um ganho zero antes da saída de som, e não de `@playwright/test`. Um teste confere.

`ci.yml`: `npm ci` → `astro check` → `vitest run` → `astro build` → `playwright test`. `deploy.yml`: em `main`, `withastro/action` + `actions/deploy-pages`.

## 11. Fora desta etapa (decidido para depois)
- Samples reais de guitarra (bloqueado pela licença).
- alphaTab, Giscus, contas: conforme o Roadmap do PROMPT.
- Importação completa das playlists: o script `import-playlists.ts` gera rascunhos com `verified: false`; cada música é verificada e publicada nas etapas de conteúdo (Músicas, no MVP).

## Adendo (11/12/2026): ideias aprovadas depois do plano

- **`<Acorde>` inline (MVP, etapa Acordes):** `src/components/chord/ChordPopover.tsx`. Recebe o símbolo (`"Am"`, `"F#m7"`), usa `parseChordSymbol` + `findVoicings` com a afinação de `$settings` e mostra o `ChordCard` num popover (atributo `popover` nativo; hover/foco no desktop, toque no celular, Esc fecha, `aria-describedby`). Em MDX: `<Acorde s="Am" />`. Não muda nada na Fundação: depende só de `ChordCard` e do motor de teoria.
- **Montador de progressão (V1, junto do Campo harmônico):** função pura `diatonicChords(tonic, mode)` em `src/theory/keys.ts` (tonal `Key`), graus em romano com caixa correta e função T/SD/D; progressões prontas como dados; reaproveita metrônomo, `playStrum` e `<Acorde>`.
- **Gerador de riff (V2):** depois das escalas; fica fora da arquitetura atual.
