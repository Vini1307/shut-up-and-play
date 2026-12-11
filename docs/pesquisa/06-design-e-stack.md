# 06 — Referências de design e validação da stack

> Etapa 1, itens 4 e 5 do `PROMPT.md`. Pesquisa feita em 11/12/2026.
> Todos os números de pacote vieram do registro do npm (`npm view`) e de builds locais com esbuild (minificado + gzip -9), não de estimativas.

---

## Parte A — Referências de design

**Como ler:** os sites abaixo são galerias de inspiração. Quase todas mostram páginas de venda (SaaS, agências). O nosso site é um **hub de estudo**, então o que serve é o *padrão* (como organizam, como animam), não o visual. Nada aqui deve ser copiado.

| Site | Conseguiu abrir? | O que é |
|---|---|---|
| land-book.com | **Não** (HTTP 403, desafio do Cloudflare; precisa de navegador real) | Galeria de landing pages |
| landdding.com | Sim | Galeria de landing pages (~2,8 mil), por categoria e tag |
| supahero.io | Sim (só a lista de nomes; os detalhes estão nas páginas internas) | ~1.000 heros de sites |
| wonderlist.design | Sim | Loja de 127 layouts em Figma (página de venda) |
| recent.design | Sim | Feed de inspiração (web, branding, motion, **pôsteres**, print) |
| modulify.ai | Sim | Construtor de sites por IA |
| modulify.ai/templates | Sim | 37 categorias de templates em grade de cards |
| 60fps.design | Sim (lista; os vídeos precisam de JS) | Microinterações de apps iOS, por gesto/efeito/elemento |
| motionin.design | Sim (catálogo; as demos são WebGL/canvas, só com JS) | Seções interativas "premium" |
| scrolltide.co | Sim (Next.js; prévias dependem de JS) | Biblioteca paga de prompts/templates e shaders |
| cta.gallery | Sim (filtros por indústria/modo vazios sem JS) | Galeria de CTAs |
| footer.design | Sim | Galeria de rodapés por estilo |
| grainient.supply | Sim | Gradientes granulados (pago; "Freebies" sem detalhe) |
| backgrounds.supply | Sim | Fundos e gradientes; alguns grátis + Gradient Lab grátis |
| iconly.design | Sim | **Não é kit de ícones**: é galeria de ícones de apps (de terceiros, só para inspiração) |
| fontinlogo.com | Sim | Que fonte cada logo usa; seção de títulos de filmes/anime/games |
| on.design | Pulado (pede login) | — |

### Ideias aplicáveis, site a site

**land-book.com** (não abriu)
- Não deu para ver o conteúdo. Se você quiser, abro pelo navegador (claude-in-chrome) depois que você passar pelo Cloudflare.

**landdding.com**
1. **Navegação por "abas de tempo" (Diário / Semanal)**: vira "Acorde do dia / Riff da semana" na home, como abas pequenas acima do card.
2. **Tags em linha com "Em alta"** (Tech, Design…): na biblioteca de músicas, uma faixa de chips "Em alta" com gêneros (J-rock, grunge, metal, city pop) e técnicas (palm mute, power chord).
3. **Card com miniatura + atribuição** (nome do autor com avatar): nas músicas enviadas por contribuidores, mostrar "adicionada por @fulano" (via PR). Reconhece a comunidade.

**supahero.io**
1. Os heros listados com "Grainient", "Glass abstract" e "letras 3D" confirmam que **hero = 1 objeto forte + 1 frase curta**. Para nós: a guitarra do tema (SVG) como objeto e o título em Big Shoulders.
2. **Hero com função**, não decorativo: o nosso hero deve *fazer* algo (tocar o acorde do dia ao tocar na guitarra), em vez de só vender.

**wonderlist.design**
1. **Cards de categoria com contagem** ("SaaS · 34 sites"): na trilha, "Nível 2 · Acordes com sétima · 8 lições". Ajuda o iniciante a ver o tamanho do caminho.
2. **FAQ em acordeão com +/−**: serve para os blocos "Como usar" de cada ferramenta (fechados por padrão, abertos na primeira visita).
3. **Rodapé profundo com links internos** (bom para SEO): rodapé com todos os acordes/escalas mais buscados ("Am7", "Pentatônica menor"…). *Evitar*: timer de urgência, preços, prova social. É o oposto do nosso tom.

**recent.design**
1. Tem uma categoria **Posters**: boa fonte para a tipografia "pôster de show" (títulos gigantes, condensados, caixa alta, blocos de cor chapada).
2. **Grade em alvenaria (masonry) com tamanhos mistos**: página de "Músicas" com cards de alturas diferentes (o de destaque maior), em vez de grade uniforme de template.
3. **Indicador "4 slides" em cards**: num card de música, "3 riffs" ou "5 acordes" como selo.

**modulify.ai**
1. **Grid "bento"** (cards de tamanhos diferentes numa grade): é o formato certo para o **painel de estudo** da home (Continuar, Acorde do dia, Treino de hoje, Ferramentas, Próximo passo da trilha).
2. **"Sobrancelha" + título** (eyebrow: rótulo pequeno em caixa alta acima do título): "NÍVEL 1 · TEORIA" em Plex Sans 600 acima do título em Big Shoulders. Combina com o pôster de show.
3. Linha de "tipos" abaixo do hero (chips): na primeira visita, "Comece aqui / Já toco, quero as ferramentas" como dois chips grandes.

**modulify.ai/templates**
1. **Filtro horizontal com contagem por categoria**: biblioteca de acordes com "Maiores (12) · Menores (12) · Com sétima (48)…". Rola na horizontal no celular.
2. **Card com duas ações** ("Clonar" + "Ver ao vivo"): card de acorde com "Tocar" (ícone) e "Abrir página".

**60fps.design** (a referência de animação mais útil para nós)
1. Os efeitos listados batem com o nosso plano: **Sequence / Stagger** (notas da escala acendendo em sequência), **Pulse / Wiggle** (corda vibrando), **Morph** (troca de guitarra), **Ticker / Counter** (BPM do metrônomo rolando como contador).
2. **Streak, Reward, Success State, Confetti**: "Treino de hoje" com sequência de dias (streak) e um estado de sucesso discreto ao fim do treino. Sem confete exagerado; um "acorde de vitória" tocado é mais a nossa cara.
3. **Bottom Sheet, Segmented Control, Picker, Scrub**: no celular, escolher tom e tipo de acorde num *bottom sheet* (gaveta que sobe de baixo); "Scrub" = arrastar no braço para navegar pelas casas.

**motionin.design**
1. **"Iris" / abertura a partir do ponto de clique**: é exatamente a troca de tema que o PROMPT pede (círculo saindo do botão). Fazer com View Transitions + `clip-path: circle()`, sem WebGL.
2. **Física com o cursor** (elementos que se afastam do ponteiro): versão leve no braço da home: as cordas "balançam" quando o dedo/ponteiro passa (como dedilhar). Só com `pointer: fine` e sem `prefers-reduced-motion`.
3. Todas as demos citam **pausar fora da tela e respeitar reduced-motion**: adotar como regra (IntersectionObserver para pausar animações do braço fora da tela).
- *Evitar*: WebGL/Three.js. Pesado demais para "aparelho intermediário a 60 fps".

**scrolltide.co**
1. Categoria **Shaders** (gradientes animados, "metal", halftone): ideia para o **Silverburst**, com brilho metálico sutil animado no hero. Fazer em CSS (`conic-gradient` + animação lenta) em vez de shader.
2. **Halftone** (retícula de pontos) é estética de pôster de show impresso: textura de pontos em SVG nos cabeçalhos de seção.
3. Lenis (rolagem suave): **não usar**. Atrapalha leitura e acessibilidade num site de estudo.

**cta.gallery**
1. Categorias "Download / Newsletter / Pricing" não servem. O que serve é o CTA como **"próximo passo"**: fim de cada lição com um bloco "Próximo: Acordes com pestana →" + "Praticar agora" (abre o treino).
2. CTA tipo **Modal/Pop-up**: só para "Instalar o app (PWA)". Aparece uma vez, depois de 2–3 visitas, nunca na primeira.

**footer.design**
1. Estilos **"Large Type"** e **"Typographic"**: rodapé com `SHUT UP & PLAY` gigante em Big Shoulders, cortado na borda (assinatura de pôster).
2. Estilo **"Illustrative"**: rodapé com o braço da guitarra correndo na horizontal, as casas como divisórias das colunas de links.
3. Incluir no rodapé as licenças (MIT / CC BY-SA), "Como contribuir" e o seletor de tema (segunda chance de achar).

**grainient.supply**
1. Confirma a direção: **grão sobre degradê** é o que faz o sunburst parecer madeira envernizada e não um "gradiente de app". Aplicar no Sunburst e no Silverburst.
2. Não comprar: fazer o grão com **SVG `feTurbulence`** (filtro de ruído) sobreposto em `mix-blend-mode: overlay`. Custa ~1 KB, muda de cor com o tema e não tem licença a gerenciar.
3. Coleção "hero gradients / mesh": inspiração para o hero dos temas claros (Seafoam, Butterscotch), que hoje têm degradê linear simples.

**backgrounds.supply**
1. **Gradient Lab** (grátis até 1920×1080) serve para *experimentar* os degradês radiais dos acabamentos antes de traduzir para CSS.
2. Os freebies podem ser usados sem atribuição, mas **preferir CSS/SVG gerado**: os PNGs de 3K pesam e não acompanham o tema.

**iconly.design**
1. Não é uma fonte de ícones (os ícones são de terceiros, "para fins editoriais"). Serve só como referência: **ícone de app com uma silhueta forte e fundo chapado**. Ideia para o ícone do PWA: a silhueta da SG em vinho sobre preto.
2. Ícones da interface: usar um conjunto livre (ex.: Lucide, ISC/MIT) + **ícones próprios de guitarra** (palheta, diapasão, metrônomo, braço) desenhados no mesmo traço.

**fontinlogo.com**
1. A seção de títulos de filmes/anime/games mostra que **fontes condensadas pesadas** (Anton, Bebas Neue) são a linguagem de "pôster". Confirma Big Shoulders Display 800 como escolha; Anton fica como plano B se faltar algum glifo.
2. Ideia de conteúdo: um "cartaz" por música (título em Big Shoulders + artista + tom + BPM), no formato de um pôster de show. É também a **imagem Open Graph** de cada página de música.

### Síntese de design (o que levar para o `frontend-design`)
- **Home = bento grid** de cards de estudo (modulify), não hero + seções.
- **Tipografia de pôster**: eyebrow pequeno + título gigante condensado; rodapé "Large Type"; textura halftone/grão.
- **Grão SVG sobre degradê** nos acabamentos (grainient), feito em código.
- **Movimento**: sequence/stagger/pulse/morph (60fps); abertura em círculo na troca de tema (motionin "Iris"); sempre pausar fora da tela e respeitar reduced-motion.
- **Mobile**: bottom sheet para escolher tom/acorde; scrub no braço.
- **Fim de lição = "próximo passo"**, nunca CTA de venda.

---

## Parte B — Validação da stack

### Tabela-resumo (npm, 11/12/2026)

| Pacote | Versão | Licença | Tamanho desempacotado | Peso real no navegador (min / gzip) |
|---|---|---|---|---|
| `@coderline/alphatab` | 1.9.0 | **MPL-2.0** | 14,4 MB | core: 1,2 MB / **~310 KB gzip** + fonte Bravura 313 KB + soundfont 977 KB (sf3) |
| `tonal` | 6.19.1 | MIT | 1,08 MB | tudo: 129 KB / **46 KB**; só Chord+Scale+Key+Note+Interval: 69 KB / **24 KB** |
| `tone` | 15.1.22 | MIT | 5,4 MB | tudo: 349 KB / 83 KB; Sampler+Transport+Loop: 242 KB / **62 KB** |
| `wanakana` | 5.3.1 | MIT | 520 KB | toRomaji/toHiragana/toKatakana: 12 KB / **4,8 KB** |
| `nanostores` | 1.5.5 | MIT | 55 KB | atom+map+computed: 2 KB / **1,1 KB** |
| `@nanostores/react` | 2.0.1 | MIT | 7,5 KB | desprezível |
| `motion` | 15.0.2 | MIT | 1,1 MB | `motion/mini` animate: 8,6 KB / **3,3 KB**; `motion/react` `m`+LazyMotion: 98 KB / 37 KB; `motion` completo: 156 KB / 56 KB (sem React) |
| `react-aria-components` | 1.23.0 | Apache-2.0 | 7,4 MB | Button: 38 KB / 13 KB; Button+Toggle+Slider+Select+ListBox+Popover: 181 KB / **58 KB** |
| `pagefind` | 1.6.0 | MIT | 38 KB (o binário vem à parte) | roda no build; no navegador carrega só fragmentos do índice |
| `astro` | 7.5.0 | MIT | — | — |

Licenças: todas compatíveis com um projeto MIT. Apache-2.0 (React Aria) só exige manter o aviso de licença, o que o bundler já preserva nos comentários `@license`.

---

### 1. alphaTab

**Licença: MPL-2.0 (confirmado no npm e no GitHub).**
- A MPL-2.0 é um *copyleft por arquivo*: só os **arquivos do alphaTab** continuam MPL. O nosso código pode ser MIT e usar o alphaTab como dependência sem problema.
- Obrigações se usarmos sem modificar: manter os avisos de licença e informar onde está o código-fonte do alphaTab (um link para o repositório oficial no `LICENSE`/créditos basta).
- Se **modificarmos** arquivos do alphaTab (patch), esses arquivos modificados precisam ser publicados como MPL. Recomendação: nunca fazer fork/patch; só configurar.
- Os recursos que vêm junto têm licenças próprias: fonte **Bravura** = SIL OFL; soundfont **SONiVOX** = Apache-2.0. Ambas livres para uso público; listar nos créditos.

**Peso (medido no pacote 1.9.0):**
- `alphaTab.core.min.mjs`: 1,2 MB minificado, **~310 KB gzip** (a própria doc da Vite diz "~300 KB gzip" e pede `chunkSizeWarningLimit: 1500`).
- Fonte Bravura (woff2): 313 KB.
- Soundfont: `sonivox.sf2` 1,35 MB ou `sonivox.sf3` 977 KB (só se usar o player).
- **Total para mostrar e tocar uma tab: ~1,6 MB.** Só para renderizar (sem player): ~620 KB.
- Pacote no npm: 14,4 MB (não importa para o usuário, só para o `node_modules`).

**Dá para carregar só onde precisa?** Sim.
- No Astro, colocar a tab numa ilha React com `client:visible` e fazer `import("@coderline/alphatab")` **dinâmico** dentro do componente. O chunk de ~310 KB só baixa quando a tab aparece na tela. Páginas sem tab não carregam nada.
- Soundfont só baixa ao apertar "Tocar" (o player pode ser criado depois).
- Existe `core.enableLazyLoading` (renderiza só as partes visíveis da partitura) e `staveProfile: Tab` (**só tablatura, sem partitura**). Os dois confirmados no `alphaTab.d.ts`.

**Integração com Astro/Vite (pela doc oficial):**
- Usa o plugin `@coderline/alphatab-vite` (Vite 6–8) em `astro.config` → `vite.plugins`. Ele gera o **web worker** (renderização fora da thread principal) e o **audio worklet** como chunks e copia `font/` e `soundfont/` para `public/`.
- Pegadinha documentada: em produção, sem `core.fontDirectory` apontando para `${import.meta.env.BASE_URL}font/`, a tab **não aparece** (no dev funciona e esconde o erro). No GitHub Pages com subpasta (`/shut-up-and-play/`) isso é certo de acontecer. Configurar desde o início.
- Adicionar `public/font` e `public/soundfont` ao `.gitignore` (são gerados).
- O alphaTab mexe no DOM e usa `window`: só roda no cliente (nunca no SSR do Astro). Ilha com `client:only="react"` ou import dinâmico dentro de `useEffect`.
- O PWA precisa decidir se faz cache do soundfont (1 MB) para o modo offline.

**Alternativa: tab própria em texto monoespaçado/SVG.**
- Um riff curto (2–4 compassos) é um array de `{corda, casa, duração, técnica}`. Renderizar como **texto em IBM Plex Mono** (o PROMPT já exige a fonte mono para alinhar a tab) ou como SVG simples custa **poucos KB**, aceita os temas (cores via CSS), espelha no modo canhoto e é **indexável pelo Google** (texto real no HTML estático).
- Tocar: o mesmo dado vira notas no **Tone.js** (que já estará na página por causa dos acordes), com o cursor sincronizado pelo `Transport`. Isso também reaproveita os samples de guitarra (o soundfont do alphaTab é um General MIDI genérico, com timbre pior que samples de guitarra).
- O que se perde: partitura, ritmo com figuras musicais, ligaduras, importação de Guitar Pro.

**Recomendação para o MVP:** **não usar alphaTab no MVP.** Fazer um componente `<Tab>` próprio:
1. Formato de dados simples no frontmatter da música (validado pelo Zod), por exemplo `{ s: 6, f: 0, d: "8", t: "PM" }`.
2. Renderização estática no build (HTML/SVG com Plex Mono, zero JS) + ilha opcional para tocar com Tone.js e destacar a nota atual.
3. Deixar o formato próximo do **alphaTex** (`casa.corda.duração`, ex.: `0.6.8`), para migrar depois sem retrabalho.
4. Reavaliar o alphaTab na fase 2, se o site passar a ter tabs longas, solos ou partitura. Aí ele entra só na página "Tab completa", com import dinâmico.

---

### 2. tonal: o que cobre e o que fica para a camada própria

**Pacote:** `tonal` 6.19.1 (MIT) reexporta os módulos `@tonaljs/*`. Importar só os módulos usados cai de 46 KB para ~24 KB gzip. Como a teoria roda **no build** na maior parte das páginas (Astro gera o HTML), o navegador só paga isso nas ilhas interativas.

**Teste local real** (`npm i tonal`, Node, saída copiada):

```
C7#9   → "C dominant sharp ninth"  1P 3M 5P 7m 9A → C E G Bb D#
Bbmaj9 → "Bb major ninth"  aliases [maj9, Δ9, ^9] → Bb D F A C
Bm7b5  → "B half-diminished"  aliases [m7b5, ø, -7b5, h7, h] → B D F A
Cadd9  → 1P 3M 5P 9M → C E G D            (type vem vazio "", name "Cadd9")
Dsus2  → D E A
G13    → 1P 3M 5P 7m 9M 13M → G B D F A E
E5     → "E fifth" → E B
Cm(maj7) → C Eb G B
C6/9 e C69 → C E G A D
Fdim7  → F Ab Cb Ebb                       (grafia "correta", mas estranha para iniciante)
C°7    → ok;  Caug → C E G#
C7M    → VAZIO   (notação brasileira não existe)
Cø7    → VAZIO   ("ø" sozinho funciona; "ø7" não)
Dó, C♯, C♯m7♭5 → VAZIO (não aceita nomes em português nem ♯/♭ unicode)

ChordType.all(): 115 tipos.  ScaleType.all(): 110 tipos.

E phrygian dominant → E F G# A B C D   (aliases: spanish, phrygian major, freygish)
A harmonic minor    → A B C D E F G#
D dorian, E phrygian, G mixolydian → ok
A minor pentatonic  → A C D E G
A blues             → "A minor blues" A C D Eb E G
C major blues       → C D Eb E G A
E hirajoshi → E F# G B C;  A in-sen → A Bb D E G;  D iwato;  C kumoijoshi → ok
"japanese", "yo"    → VAZIO

Key.majorKey("G").chords                  → Gmaj7 Am7 Bm7 Cmaj7 D7 Em7 F#m7b5
Key.majorKey("G").chordsHarmonicFunction  → T SD T SD D T D
Key.majorKey("G").secondaryDominants      → "" E7 F#7 G7 A7 B7 ""
Key.minorKey("A").harmonic:
  triads  Am Bdim Caug Dm E F G#dim
  chords  AmMaj7 Bm7b5 C+maj7 Dm7 E7 Fmaj7 G#o7
  chordScales  A harmonic minor, B locrian 6, C major augmented, D dorian #4,
               E phrygian dominant, F lydian #9, G# ultralocrian
  + secondaryDominants, substituteDominants (trítono)
Key.minorKey("A").natural.chords → Am7 Bm7b5 Cmaj7 Dm7 Em7 Fmaj7 G7

Progression.fromRomanNumerals("C", [I, vi, IV, V7, bVII]) → C Am F G7 Bb
Progression.toRomanNumerals("G", [G, Em, C, D7])         → I VIm IV V7   (note: "VIm", não "vi")
Note.transpose("C#4","3m") → E4;  Chord.transpose("Bb7","2M") → C7
Interval.distance("C","F#") → 4A;  Interval.get("5P").semitones → 7
Note.enharmonic: C# → Db, Fb → E;  Note.simplify("B##") → C#
Note.fromMidi(61) → Db4;  fromMidiSharps(61) → C#4;  midi("E2") → 40;  freq("A4") → 440
Chord.detect([E G# B D F##]) → E7#9;  detect([C E G B]) → Cmaj7, Emb6/C
Mode.names → ionian … locrian;  Scale.modeNames("C major") → os 7 modos com tônica
```

**O tonal cobre (não reinventar):**
- **Note**: nome, oitava, MIDI, frequência, transposição, enarmônicos, simplificação (`B##` → `C#`), MIDI → nome com bemol ou sustenido.
- **Interval**: distância, semitons, inversão, nomes (`3m`, `5P`, `9A`).
- **Chord / ChordType**: 115 tipos, incluindo todos os pedidos (m7b5, 7#9, add9, sus2, 13, 5, 6/9, m(maj7), dim7, aug); `Chord.detect` (notas → nome do acorde), útil num futuro "que acorde é esse?".
- **Scale / ScaleType / Mode**: 110 escalas, todos os modos gregos, menor harmônica e melódica, frígio dominante, blues maior/menor, pentatônicas e **escalas japonesas** (hirajoshi, in-sen, iwato, kumoijoshi), úteis para o J-rock.
- **Key**: campo harmônico maior e menor (natural, harmônica, melódica) com tétrades, **função harmônica (T/SD/D)**, dominantes secundárias, substitutos de trítono e escala de cada acorde (chord-scale).
- **Progression / RomanNumeral**: graus romanos ↔ acordes em qualquer tom.

**O que NÃO cobre e precisa ser camada própria (com testes, TDD):**
1. **Mapeamento no braço**: nota ↔ (corda, casa) para qualquer afinação. O tonal só dá a nota; o braço é nosso.
2. **Afinações com N cordas** (6, 7, Drop D, Eb, D standard, Drop C… muito comuns em metal e J-rock): lista de notas por corda + capotraste.
3. **Geração de digitações (voicings)**: escolher quais notas do acorde, em que corda, com que dedo; inversões; nota do baixo (`C/G`). **Nada disso existe no tonal.**
4. **Tocabilidade**: abertura máxima de dedos (~4 casas), pestana, cordas abafadas (x), cordas soltas, ordem de preferência ("a forma que todo mundo usa" primeiro). Na prática, combinar gerador + **lista curada das formas mais comuns** (dados no repositório) para os acordes do iniciante.
5. **Formas CAGED e 3 notas por corda (3NPS)**, desenhos de pentatônica (5 posições).
6. **Modo canhoto**: espelhar o braço (é só visual, no componente único de braço).
7. **Nomes em português**: Dó/Ré/Mi…, "Lá menor com sétima", "sétima maior", graus "5ª justa", "3ª menor". Traduzir `1P 3m 5P 7m` → "fundamental, 3ª menor, 5ª justa, 7ª menor".
8. **Cifra brasileira na entrada e na saída**: aceitar `C7M`, `C7+`, `Cm7(b5)`, `Cø7`, `C°`, `C4` (sus4), `C9` vs `Cadd9`; exibir no padrão brasileiro (`C7M`, `Cm7(♭5)`). Mapa próprio de aliases antes de chamar `Chord.get`.
9. **Unicode ♯/♭**: o tonal **não lê** `C♯`. Normalizar a entrada (`♯`→`#`, `♭`→`b`, `Dó`→`C`) e converter na saída para exibir `C♯m7(♭5)`.
10. **Grafia amigável**: `Fdim7` sai `F Ab Cb Ebb` (teoricamente certo, confuso para iniciante). Decidir quando mostrar a grafia "teórica" e quando simplificar (`Note.simplify`), com uma explicação.
11. **Graus em minúscula**: `toRomanNumerals` devolve `VIm` em vez de `vi`. Formatar nós mesmos.
12. Escalas ausentes que podemos querer: **"yo"** (pentatônica japonesa maior) e **"ryukyu"** (escala de Okinawa); confirmar se existem com outro nome e, senão, registrar com `ScaleType.add`.
13. **Ritmo/tempo, levadas e palhetada**: fora do escopo do tonal (fica com Tone.js + dados próprios).

---

### 3. Verificações rápidas

**Tone.js** (15.1.22, MIT)
- Peso real: ~62 KB gzip com Sampler + Transport (83 KB tudo). Carregar só nas ilhas com áudio, e só depois do primeiro toque (exigência do iOS).
- **Samples de guitarra:** `nbrosowsky/tonejs-instruments` tem `guitar-acoustic`, `guitar-electric` e `guitar-nylon`, com mp3/ogg/wav por nota (ex.: guitar-electric com A2…C6, intervalo de ~3 semitons; o `Tone.Sampler` interpola as notas que faltam).
  - Licença: **código MIT; samples CC-BY 3.0** (segundo o README). O GitHub mostra a licença do repositório como "NOASSERTION", então a declaração do README é a fonte. **CC-BY exige atribuição**: página de créditos.
  - Origem: violão aço = Univ. of Iowa (MIS, uso livre); guitarra elétrica = **Karoryfer**; nylon = Freesound (quartertone). **Não confirmei a licença original da Karoryfer** (o site redireciona para a loja). Verificar antes de publicar, ou gravar samples próprios.
  - Repositório parado desde 06/2023. Copiar só os arquivos necessários para o nosso repositório (mp3 + ogg, ~10–15 notas por instrumento) e servir localmente (PWA/offline).
  - Para guitarra limpa vs. distorcida: um único sample limpo + `Tone.Distortion`/`Chebyshev` dá um "drive" aceitável para power chords; avaliar de ouvido.
- Sincronizar animação com áudio: `Tone.getDraw().schedule()` (dispara o visual no momento exato da nota).

**wanakana** (5.3.1, MIT): ~4,8 KB gzip. Faz kana ↔ romaji. **Não converte kanji** (うっせぇわ funciona; 紅蓮華 não vira "gurenge"). Para kanji, o arquivo de cada música deve ter um campo `romaji` escrito à mão (o índice de busca usa título + romaji + título em português).

**Pagefind** (1.6.0, MIT)
- Indexa por idioma usando o `lang` do `<html>`. Japonês tem segmentação de palavras (sem stemming) **só em páginas marcadas como japonês**.
- O nosso site é `pt-BR`: os títulos japoneses dentro de páginas em português **provavelmente não serão segmentados** (a doc não garante). Por isso o PROMPT já prevê o **índice próprio de músicas com wanakana**, que deve ser a busca principal de títulos japoneses. Testar no build: buscar "紅蓮華" e "うっせぇわ" no Pagefind; se não achar, marcar o título com `<span lang="ja">` e testar de novo, ou deixar o Pagefind só para o conteúdo em português.
- Usar a versão "extended" (padrão do `npx pagefind`).

**nanostores** (1.5.5, MIT): ~1 KB gzip, `@nanostores/react` para as ilhas. Para tema/canhoto/progresso salvos, `@nanostores/persistent` (sincroniza com `localStorage` e entre abas). Funciona com ilhas de frameworks diferentes, que é o motivo de usá-lo.

**React Aria** (Apache-2.0): é sem estilo, como queremos. Mas não é leve: 6 componentes = ~58 KB gzip. Usar **só onde o HTML nativo não resolve** (Select com busca, Slider acessível de BPM, ToggleButton group). Para botões, links e `<details>`, usar HTML nativo. Importar componente por componente.

**Motion** (15.0.2, MIT)
- `motion/mini` (`animate` com WAAPI): **3,3 KB gzip**. Suficiente para ondas das notas, cordas vibrando e stagger das escalas.
- `motion/react` completo: ~56 KB gzip; com `LazyMotion` + `m` + `domAnimation`: ~37 KB.
- Recomendação: `motion/mini` + CSS por padrão; `motion/react` só se precisarmos de `layout`/`AnimatePresence` (ex.: troca de acorde com morph). Para o **morph das guitarras** (6 silhuetas SVG diferentes), nem o Motion nem o CSS interpolam paths com número diferente de pontos: ou redesenhar as 6 silhuetas com a **mesma quantidade e ordem de pontos** (morph nativo via `d` no CSS/WAAPI), ou usar `flubber` (~10 KB, MIT) para interpolar. Decidir no design dos SVGs.

**Astro View Transitions + morph de tema (pontos de atenção)**
1. **Duas transições não rodam ao mesmo tempo.** A troca de tema chama `document.startViewTransition()`; o `<ClientRouter />` também chama na navegação. Se o usuário navegar durante a troca de tema, a primeira é cancelada. Basta bloquear o botão de tema enquanto `transition.finished` não resolve.
2. **Círculo saindo do botão**: `startViewTransition` + animar `::view-transition-new(root)` com `clip-path: circle(r at x y)`. Desligar `animation` do `::view-transition-old(root)` para o efeito "tinta se espalhando". Com `prefers-reduced-motion` (ou o botão "reduzir animações"), trocar o tema sem transição.
3. **Tema sem piscar ao navegar com ClientRouter**: o script inline no `<head>` roda na primeira carga, mas na navegação SPA o `<html>` novo vem sem `data-theme`. Aplicar o tema no `astro:before-swap` em `event.newDocument.documentElement` (é o que a doc oficial recomenda).
4. **ClientRouter ou transições nativas entre documentos?** A doc do Astro hoje sugere que as nativas (`@view-transition { navigation: auto; }`) estão tornando o ClientRouter dispensável. Mas o **`transition:persist`** (manter o metrônomo/afinador tocando entre páginas) **só existe com o ClientRouter**. Recomendação: usar o ClientRouter, porque o "metrônomo que continua ao trocar de página" vale a pena. Lembrar: scripts de módulo rodam uma vez só; inicializações vão para `astro:page-load`.
5. **`view-transition-name` único por página**: se a guitarra do hero e o braço usarem nomes para morph, eles não podem se repetir (ex.: dois diagramas na mesma página). Gerar nomes por ID.
6. **Suporte**: View Transitions na mesma página funcionam no Chrome/Edge, no Safari 18+ e no Firefox recente. Onde não houver suporte, o tema troca sem animação (o ClientRouter já tem fallback). Testar no Safari iOS, que é o celular-alvo.
7. **Morph de cores do braço**: como o braço usa custom properties, o próprio snapshot da View Transition faz o crossfade. Para um morph "de verdade" (cores interpolando), registrar as variáveis com `@property` (tipo `<color>`) e usar `transition`, mais barato que snapshots no celular.

---

## Recomendações finais (para a proposta do MVP)

1. **Tab própria (texto mono/SVG) no MVP; alphaTab só na fase 2**, com import dinâmico e `fontDirectory` configurado. Licença MPL-2.0 é compatível com MIT desde que não se modifique o alphaTab.
2. **tonal para a teoria base** (verificado: cobre todos os acordes e escalas pedidos, inclusive escalas japonesas). Camada própria testada para braço, afinações N cordas, digitações, tocabilidade, CAGED/3NPS, canhoto, cifra brasileira (`7M`, `ø`), ♯/♭ unicode e nomes em português.
3. **Orçamento de JS por ilha (gzip)**: braço interativo ≈ tonal parcial 24 KB + motion/mini 3 KB + nanostores 1 KB; com som, + Tone ~62 KB (carregado no primeiro toque). Páginas de conteúdo: ~0 KB.
4. **Samples**: tonejs-instruments (CC-BY 3.0, com créditos), mas confirmar a licença da Karoryfer para a guitarra elétrica.
5. **Busca japonesa**: índice próprio com wanakana + campo `romaji` manual (wanakana não lê kanji). O Pagefind cobre o português.
6. **Design**: home em bento grid, tipografia de pôster com eyebrow + título gigante, grão SVG sobre os degradês, abertura em círculo na troca de tema, bottom sheets no celular. **Nenhum CTA de venda.**
