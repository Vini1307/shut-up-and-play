# Prompt — Shut Up & Play: Aprenda Guitarra

> **Status (11/12/2026):** Etapa 1 (pesquisa) **concluída e aprovada**. Próximo passo: **Etapa 2, plano de arquitetura** (ver "Formato de entrega"). Os relatórios completos estão em `docs/pesquisa/` (comece pelo `00-RELATORIO.md`). Este arquivo já incorpora as decisões abaixo: não reabrir.
>
> **Decisões aprovadas:**
> 1. Trilha com **8 níveis (0–7)**: o antigo nível 6 virou "Peso" (6) + "Harmonia avançada e ritmo" (7).
> 2. **Escopo do MVP** como em "Roadmap". Escalas e Campo harmônico ficam no V1.
> 3. **alphaTab fora do MVP**: usar um componente `<Tab>` próprio.
> 4. Títulos japoneses: **o romaji do streaming (YouTube Music) conta como oficial**. Ex.: `お勉強しといてよ - Obenkyou Shitoiteyo`, não "STUDY ME".
> 5. A verificação no navegador (Songsterr, Cifra Club, ChordWiki) foi feita: `docs/pesquisa/07-verificacao-navegador.md`, **já incorporada nas tabelas abaixo**.
> 6. **Nada depende de ouvido humano** (sou iniciante e não sei tirar tom ou afinação de ouvido). O que só podia ser confirmado ouvindo foi **descartado (❌)**. O que continua ⚠️ entra com `verified: false` (não aparece no site) até alguém da comunidade trazer duas fontes escritas por PR.

## Contexto
Sou guitarrista iniciante e quero criar o **Shut Up & Play**, um site de estudo de guitarra todo em português.

**Por que ele existe:** para quem não quer ou não sabe pesquisar. O conteúdo de guitarra está espalhado, em inglês, e alguns estilos são muito nichados. Para tocar J-rock, por exemplo, hoje você precisa de muita experiência ou de muita pesquisa. O site junta e explica tudo isso num lugar só: **a pesquisa fica por conta do site, você só toca**. É daí que vem o nome.

**Para quem:** é um **site para a comunidade de guitarra** e para quem quer aprender. Qualquer iniciante que chegar deve entender o site sozinho. Precisa ser **escalável**: aguentar centenas de músicas, conceitos e páginas, e receber contribuições de outras pessoas sem virar bagunça (ver "Comunidade e escalabilidade").

**Nome e marca:**
- Nome: **Shut Up & Play**; subtítulo: **Aprenda Guitarra**
- Logo/título em Big Shoulders Display, caixa alta: `SHUT UP & PLAY`
- Slug do repositório e da URL: `shut-up-and-play`
- Frase de apoio sugerida: "Acordes, teoria e riffs, do metal ao J-rock. Em português."

**Referências e diferencial** (teardown em `docs/pesquisa/01-sites-referencia.md`):
- https://www.all-guitar-chords.com/ é o **concorrente pedagógico**: já tem "How to Use", teoria e "erro comum" em cada ferramenta, em inglês.
- https://chord.rocks/ é o **concorrente técnico**: afinações, capo, ♯/♭ e estado na URL, sem anúncios.
- Ter um "Como usar" **não basta** para diferenciar. O Shut Up & Play se diferencia por: **português**, **trilha de aprendizado**, **músicas das minhas playlists**, **afinações baixas** e **treino de ouvido**. Nenhum dos dois tem trilha, técnicas, exemplos de músicas ou ouvido.
- Lacunas deles que viram oportunidade: sem Mi♭ e Drop C♯ (all-guitar-chords), metrônomo sem swing e sem compassos irregulares, sem número de dedo (chord.rocks).

## Etapa 1 — Pesquisa (concluída)
| # | Arquivo | Tema |
|---|---|---|
| 00 | `docs/pesquisa/00-RELATORIO.md` | Resumo e proposta priorizada (aprovada) |
| 01 | `01-sites-referencia.md` | Teardown dos dois sites de referência |
| 02 | `02-teoria-e-trilha.md` | Teoria do básico ao avançado, trilha 0–7, critérios, "Treino de hoje" |
| 03 | `03-exemplos-ocidentais.md` | Verificação de rock, metal, blues e Prince (tom, afinação, acordes, fontes) |
| 04 | `04-titulos-japoneses.csv` / `.md` | 77 títulos japoneses no padrão YouTube Music (**fonte dos títulos**) |
| 05 | `05-exemplos-japoneses.md` | Verificação de J-rock, city pop e anisong |
| 06 | `06-design-e-stack.md` | Ideias de design e validação da stack (tonal, alphaTab, Tone.js…) |
| 07 | `07-verificacao-navegador.md` | Verificação no navegador: sites de referência, afinações (Songsterr), ChordWiki. **Corrige 01, 03 e 05** |

Ainda não visto nos sites de referência (não bloqueia): layout no celular e o áudio em si.

**Pendências que não bloqueiam o início:**
- **Licença dos samples de guitarra elétrica** (Karoryfer, usados pelo tonejs-instruments): não confirmada. **Bloqueia só a publicação do áudio com samples.** Até confirmar, usar o violão (CC-BY) ou síntese (Tone.js PluckSynth).
- **Tremolo picking**: falta um exemplo com fonte (fora da playlist). A seção Técnicas é do V1.
- **Títulos japoneses dos artistas mais conhecidos** vieram de conhecimento geral: conferir na carga das músicas, antes de `verified: true`.

## Funcionalidades

### Padrão de toda ferramenta
- Estrutura de página (inspirada no all-guitar-chords, sem copiar o visual): **Como usar → dica → teoria para iniciante → ferramenta/tabela → erro comum → veja também**.
- **Estado na URL**: todo acorde, escala ou tom vira um link compartilhável.
- **Seletor ♯/♭** com a grafia correta das notas para o tom.
- Botão para alternar o que aparece nas bolinhas do braço: **dedos, notas ou graus**.
- **Diagrama de acorde no formato do all-guitar-chords** (confirmado no navegador): vertical, ~4 casas, **número do dedo dentro da bolinha**, X/O das cordas em cima, botão de áudio por variação e **instrução em texto, dedo a dedo** ("Use o indicador na casa 1 da corda Si…"). O braço inteiro cheio de notas do chord.rocks assusta o iniciante: no nosso site ele aparece só nas Escalas e no modo "notas".

### Obrigatórias
- **Acordes**: dicionário com diagrama no braço, várias digitações, notas e fórmula, **recalculado para a afinação escolhida** (requisito mais forte do site, e onde o all-guitar-chords falha). Uma página por acorde (SEO). Organizado em:
  - **Tríades**: maior (1–3M–5J), menor (1–3m–5J), diminuto (1–3m–5º), aumentado (1–3M–5+)
  - **Power chords** (1–5): a base do rock e do metal
  - **Tétrades**: 7M, 7 (dominante), m7, m7(♭5), 7º (diminuta)
  - **Suspensos e add**: sus2, sus4, add9
  - **Extensões/tensões**: 9ª, 11ª, 13ª, 7♯9 ("acorde Hendrix"; exemplo de fora da playlist: Hendrix – Purple Haze)
  - Para cada tipo: o "som" do acorde, quando usar e **músicas de exemplo das minhas playlists** (ver seção abaixo)
- **Escalas**: maior, menor natural, menor harmônica, pentatônicas, blues, modos gregos (com destaque para o frígio) e frígio dominante (5º modo da menor harmônica; os dois muito usados no metal), no braço inteiro e por desenhos (CAGED / 3 notas por corda). Incluir as escalas japonesas que a tonal cobre e a escala "yo" (camada própria)
- **Intervalos**: nomes, semitons, como aparecem no braço, músicas de referência para reconhecer de ouvido
- **Ciclo das quintas**: interativo, com armaduras, relativos e como montar progressões
- **Campo harmônico**: escolho o tom e vejo os acordes de cada grau (graus em algarismo romano com caixa correta: `vi`, não `VIm`), funções (T/SD/D) e progressões comuns, incluindo:
  - I–V–vi–IV, ii–V–I, i–♭VII–♭VI–V (cadência andaluza)
  - **Royal Road / 王道進行**: IV–V–iii–vi na forma simples, IVmaj7–V7–iiim7–vim7 com tétrades. Muito comum em anisong e J-pop
  - **Progressão "Just the Two of Us" / 丸サ進行**: IVmaj7–III7–vim7–vm7–I7 (em Dó: Fmaj7–E7–Am7–Gm7–C7). Muito comum em city pop e J-pop
  - Modulação de meio tom/tom no último refrão e acordes emprestados
  - **Montador de progressão** (V1): escolho tom e modo, aparecem os 7 acordes do campo coloridos por função (T/SD/D), monto 4–8 compassos clicando nos acordes ou parto de uma progressão pronta (I–V–vi–IV, blues de 12 compassos, 丸サ…), toco em loop com o metrônomo, vejo o desenho de cada acorde embaixo e transponho com um botão. Estado na URL, para compartilhar a progressão
- **Transpositor de tom e guia de capotraste** (promovido de "sugestão" para obrigatório pela pesquisa)
- **Afinações**: prioridade alta, porque grande parte das minhas músicas usa afinação baixa.
  - Padrão, meio tom abaixo (E♭), D padrão (1 tom abaixo), Dó padrão, Drop D, Drop D♭ = Drop C♯ (mesmo som com outro nome: explicar enarmonia), Drop C, Drop B, Si padrão (doom/sludge)
  - **Afinações abertas** (Open G, Open D, Open E) para slide e blues, e também no grunge (Even Flow, Open D)
  - **Guitarra de 7 cordas como opção** (Korn usa Lá padrão de 7 cordas: A D G C F A D); a interface usa 6 cordas por padrão
  - Avisar que Drop B, Drop A e 7 cordas pedem **cordas mais grossas** (ajuste da guitarra)
  - Mostrar como cada afinação muda os acordes e em quais músicas aparece
- **Afinador** (usa o microfone, com pedido de permissão explicado) e **metrônomo** (com compassos irregulares e compostos, ex.: 6/4, 7/4, 7/8, 12/8, e com **swing/shuffle** ajustável, essencial para blues e funk). Os dois aparecem também embutidos no "Treino de hoje".
- **Áudio**: ouvir acordes (palhetada para baixo e para cima), escalas e intervalos, sincronizado com as animações.
- **Treino de ouvido**: quiz de intervalos e de tipos de acorde (maior, menor, 7…), usado também para avançar na trilha.
- **Técnicas**: palm mute, downpicking, palhetada alternada, bend, vibrato, hammer-on/pull-off, slide (deslizar o dedo), slide com bottleneck (blues), pinch harmonic, tremolo picking, dedilhado, batida funk em semicolcheias abafadas. Cada uma com explicação, diagrama/tab (componente `<Tab>` próprio) e música de exemplo. A trilha aponta para cá.
- **Desenho do acorde ao passar o mouse** (MVP): todo nome de acorde no texto (páginas de música, progressões, conceitos) mostra o diagrama vertical (X/O em cima, número do dedo dentro da bolinha) num popover. No computador abre com mouse ou foco do teclado; no celular abre com toque e fecha ao tocar fora ou com Esc. O desenho segue a afinação escolhida e o modo canhoto
- **Acessibilidade — Modo canhoto** (desligado por padrão):
  - Botão fácil de achar (no topo/configurações) que **espelha todos os diagramas**: braço, acordes, escalas, intervalos e afinações
  - Espelhar só o desenho: notas, fórmulas e nomes continuam iguais
  - Ordem das cordas e numeração dos dedos corretas para canhoto
  - Preferência salva em `localStorage`
  - Explicar no "Como usar" o que o modo faz
- **Acessibilidade geral**: navegação por teclado, contraste adequado (ver "Temas"), opção de reduzir animações, tamanho de fonte ajustável e cores que não dependam só de cor para diferenciar (ex.: tônica marcada com cor **e** forma)

### Ideias da pesquisa de sites em português (12/12/2026)
Vistas no Strino (strino.app), Cifras.com.br, Musicca, Super Partituras e Cifra Club (este só por fontes indiretas: o site bloqueou o acesso). Cada ideia já indica onde entra no roadmap.
- **Afinador** (item 8): tocar a nota de cada corda na tela para afinar de ouvido (sem microfone ou em lugar barulhento); Lá de referência 432/440/442/444 Hz; aviso "o som do microfone não sai do seu aparelho" junto do pedido de permissão.
- **Metrônomo** (item 8): clicar num tempo alterna acento/normal/mudo; subdivisões incluindo tercinas (shuffle); atalhos de teclado (espaço toca/para, setas mudam o BPM, T marca o tempo); dica "tocou limpo 3 vezes, suba 4–8 BPM".
- **Acordes** (complemento do item 6): ouvir nota por nota (arpejo) e tocar cada corda; função harmônica do acorde ("C é tônica em Dó maior e subdominante em Sol").
- **`<Batida>`** (item 9, usado também na Trilha 0–1): padrão de batida com setas ↓↑ que **toca junto com o metrônomo**. Os sites brasileiros só mostram a batida parada; aqui é diferencial. Alguns ritmos brasileiros de base (balada, pop-rock nacional, reggae) sem tirar o foco do site.
- **Versão fácil da música** (item 9): simplificar a progressão (C7M → C, pestana → forma aberta + capotraste) e selo de dificuldade 1–5 derivado do nível da trilha.
- **"Reportar erro"** (item 9) em cada música e acorde: link que abre uma issue no GitHub já preenchida (usa os modelos de issue de "Comunidade e escalabilidade").
- **Modo impressão** (item 9): CSS de impressão para a página da música.
- **Escalas** (item 12): "mesmas notas, outra tônica" (escalas e modos relativos); "acordes que nascem desta escala"; uma frase com a personalidade de cada escala.
- **Treinador de notas com a guitarra de verdade** (V1, junto do item 16): a nota aparece/cai na tela e a pessoa toca na guitarra; o microfone reconhece (qualquer oitava vale). Reaproveita a detecção de nota do afinador.

**Avaliado e descartado:** tirar acordes de link do YouTube/TikTok com IA (precisa de servidor e esbarra em direito autoral); letra com auto-rolagem e "criar minha versão" da cifra (o site não publica letras); cavaquinho, ukulele e site em vários idiomas (tiram o foco; no máximo citar o violão 7 cordas do choro, com o grave em Dó); login, embaixadores e videoaulas (precisam de servidor); jogo de teclado estilo "toque as notas que caem" e loops de percussão gravados.

### Sugestões para avaliar (depois do V2)
Gerador de riff (notas soltas da pentatônica/escala sobre power chord, com a tônica como âncora; **V2**, depois que a trilha ensinar escala), identificador de acorde (os dois concorrentes têm), arpejos, "acordes → escalas para solar", leitor de ritmo, backing track em loop no Campo harmônico, glossário, favoritos (acordes, escalas e músicas salvos em `localStorage`), alphaTab, Giscus.

## Trilha de aprendizado
Baseada em duas referências: https://www.guitarorb.com/learning-guitar-roadmap/ (ordem das habilidades) e https://www.fachords.com/guitar-practice-routine/ (estrutura do treino diário). A ideia é juntar o **mapa de habilidades** de uma com a **rotina de treino** da outra. Detalhes e justificativas: `docs/pesquisa/02-teoria-e-trilha.md` §2–3.

**Estrutura:**
- **Quatro trilhas paralelas desde o primeiro dia**, em vez de uma fila única: **Acordes & Ritmo**, **Riffs & Solo**, **Teoria** e **Ouvido**. Cada nível tem um pouco de cada.
- **Intervalos e ouvido em todos os níveis**, ligados ao que a mão está tocando naquele nível (5J/8ª com power chord, 3m/4J/7m com pentatônica).
- **8 níveis (aprovado):**

| Nível | Nome | Acordes & Ritmo | Riffs & Solo | Teoria | Ouvido |
|---|---|---|---|---|---|
| 0 | Primeiros passos | Postura, palheta, batida em semínima e colcheia com metrônomo | Cromático 1-2-3-4 só para baixo | Partes da guitarra, cordas soltas, ler diagrama e tab, contar "1 e 2 e" | Usar o afinador; grave × agudo |
| 1 | Primeiros acordes e riffs | Em, Am, E, A, D, depois G e C (Dm opcional); one-minute changes; batida B–BC–CBC | Riffs em corda solta/grave; afinar 1 tom abaixo (Come As You Are) | Notas naturais, tom/semitom, ♯/♭ | Acorde maior × menor |
| 2 | Power chords, palm mute e shuffle | Power chords móveis (cordas 6 e 5), Drop D (**Drop C opcional**), **shuffle de 12 compassos com power chords (riff 5–6)** | Downpicking em colcheia, palm mute, **hammer-on, pull-off, slide** | Notas nas cordas 6 e 5; 5J e 8ª; o que é I–IV–V | 5J × 8ª × uníssono; "subiu ou desceu?" |
| 3 | Pentatônica, blues e primeiro solo | 12 compassos com A7/D7/E7 abertos, quick change, turnaround; F pequeno/Fmaj7 (prepara a pestana) | Pentatônica menor desenho 1, escala blues, **bend e vibrato**, improvisar no 12 compassos (pergunta e resposta) | Graus da pentatônica (1, ♭3, 4, 5, ♭7); 3m, 4J, 7m | 3m × 3M × 4J × 5J; "quando o blues vai para o IV?" |
| 4 | Pestana e campo harmônico | Pestana nos desenhos de E e A; I–V–vi–IV; 6/4 e 12/8; dedilhado simples | Escala maior em 1 posição; pentatônica maior; pentatônica menor em outros tons | **Escala maior → tríades → campo harmônico** (T/SD/D); armaduras e relativo no ciclo; transposição e capotraste | Tríades (maior/menor/dim/aum); I–V–vi–IV × I–IV–V |
| 5 | Tétrades e cor | 7M, m7, 7, m7(♭5), sus2/sus4/add9, 9ª (funk/Prince), 7♯9 como desenho; Royal Road; **semicolcheias abafadas (funk)** | 5 desenhos da pentatônica ligados; arpejos de tétrades | Fórmulas das tétrades; campo em tétrades; CAGED; ciclo como motor (ii–V–I, cadeia de dominantes) | Tipos de tétrade (7M/7/m7/m7♭5) |
| 6 | Peso e escalas exóticas | Afinações graves (Drop C/B, 7 cordas opcional); chug em semicolcheia com palm mute; cadência andaluza | Palhetada alternada rápida, tremolo picking, pinch harmonic; menor harmônica, frígio, frígio dominante | Menor natural × harmônica (por que o V é maior); frígio × frígio dominante | Menor natural/harmônica/frígio; 2m × 2M |
| 7 | Harmonia avançada e ritmo | Progressão 丸サ; acordes emprestados; modulação no último refrão; 11ª/13ª; 7/4 e 7/8 | Improviso modal (dórico, mixolídio); mirar notas do acorde nas trocas | 7 modos; dominantes secundárias; empréstimo modal; modulação | Modos × maior; "modulou meio tom ou um tom?" |

- **Cada passo aponta para a ferramenta do site** (ex.: "Power chords" abre Acordes já filtrado) e traz **músicas das minhas playlists** daquele nível (ver "Exemplos").
- **Critério para avançar** (tabela completa com BPMs em `02-teoria-e-trilha.md` §2.3: 32 critérios, um por trilha em cada nível):
  - Execução: objetivo concreto com metrônomo (ex.: "trocar Em → G 8 vezes sem parar a 60 BPM"). A pessoa marca quando consegue, e só vale se cumprir **em dois dias diferentes**.
  - Teoria e Ouvido: quiz automático. Avança com ≥ 80% em 2 rodadas seguidas de 10 perguntas (≥ 90% nos níveis 0–1).
  - Os BPMs são metas mínimas para avançar, não o andamento da música original.
- **"Treino de hoje"**: a pessoa escolhe 15, 30 ou 60 minutos e o site monta os blocos com base no nível atual (aquecimento → acordes → técnica → música → ouvido; no de 60 min, + 5 min de fechamento no Diário), com **timer e metrônomo embutidos**. Blocos e regras do gerador (rotação de foco entre trilhas, BPM automático +4 / −10%, um objetivo por bloco em letra grande): `02-teoria-e-trilha.md` §3.
- **Diário de treino** simples: o que treinei, BPM alcançado e anotações. Gráfico de BPM ao longo do tempo.
- Tudo salvo em `localStorage`, com **exportar/importar progresso** (JSON), para não perder ao trocar de navegador.
- Ideias para os textos de "Como usar": "**tocar não é treinar**" (treinar é trabalhar no que ainda não sai) e "difícil, mas não frustrante".

## Roadmap (aprovado)
Critério: o que um iniciante usa **na primeira semana** e o que **sustenta todo o resto** (motor de teoria e braço).

### MVP (marco 1): "dá para estudar de verdade"
**Fundação**
1. Projeto Astro + ilhas React + TS, Content Collections com Zod (músicas, conceitos e níveis), CI + deploy no GitHub Pages desde o dia 1.
2. **Motor de teoria** (tonal + camada própria) com testes primeiro: afinações com N cordas, geração de digitações, nomes em PT, ♯/♭.
3. **Componente único de braço** em SVG: vertical no celular, destro/canhoto, alternar dedos/notas/graus.
4. Temas (os 6 acabamentos, sem piscar na carga), tipografia, modo canhoto, reduzir animações e tamanho de fonte.
5. Áudio com Tone.js: acorde palhetado para baixo e para cima, sincronizado com a vibração das cordas, e aviso de "modo silencioso" no iPhone.

**Ferramentas**

6. **Acordes**: tríades, power chords, tétrades e sus/add, com várias digitações, fórmula, "som", "Como usar" e exemplos. Uma página por acorde, estado na URL, recalculado para a afinação escolhida. Inclui o componente `<Acorde>` inline: desenho do acorde num popover ao passar o mouse/tocar.
7. **Afinações**: padrão, E♭, D, Drop D/C♯/C/B, Open G/D/E e 7 cordas como opção. Explica a enarmonia e mostra as músicas de cada uma.
8. **Afinador** (microfone) e **metrônomo** (compassos irregulares e compostos, swing) com Wake Lock. Incluir as ideias de afinador e metrônomo da "pesquisa de sites em português".
9. **Músicas**: um arquivo por música (só `verified: true` aparece), páginas por música/artista e busca em kanji, kana ou romaji. Com `<Batida>`, versão fácil, "reportar erro" e modo impressão (ver "pesquisa de sites em português").
10. **Trilha níveis 0–2** com critérios e checkbox de progresso em `localStorage`.
11. **Home** com "Comece aqui" na primeira visita e painel simples nas seguintes.

### V1 (marco 2): teoria e solo
12. Escalas: braço inteiro + desenhos, pentatônica, blues, maior. Com escalas relativas, acordes da escala e a "personalidade" de cada uma.
13. Intervalos, com áudio.
14. Técnicas, com `<Tab>` própria.
15. Seção Blues.
16. Treino de ouvido (intervalos e maior/menor) e treinador de notas com a guitarra de verdade (microfone).
17. Trilha níveis 3–4.
18. Campo harmônico e ciclo das quintas, com o **montador de progressão** (loop + metrônomo + transpor).
19. Transpositor/capotraste.
20. "Treino de hoje" (15/30/60) e exportar/importar progresso.

### V2 (marco 3): cor e peso
21. Tétrades e extensões completas.
22. Royal Road e 丸サ進行 com exemplos.
22b. **Modo Maestro** no Campo harmônico: tocar a progressão com gestos das mãos pela webcam. Mão esquerda: nº de dedos = grau (🤘 = vi), inclinar = maior/menor. Mão direita: dedos = tríade/tétrade, altura = volume. Código próprio (inspirado no Maestro do Strino, sem copiar código), `@mediapipe/tasks-vision` (HandLandmarker) com modelo hospedado no site e carregado só ao ativar; desktop primeiro; o Campo harmônico segue funcionando por toque sem câmera. Lógica de gestos em funções puras testadas com landmarks gravados; e2e com câmera falsa do Chromium. Vem depois do 21 (tétrades) e do 22 (Royal Road/丸サ como exemplos de demonstração).
23. Modos, menor harmônica e frígio dominante.
24. Trilha níveis 5–7.
25. Diário com gráfico de BPM.
26. PWA offline.
27. Gerador de riff (pentatônica sobre power chord).
28. Home completa: acorde do dia e ilustrações com morph entre as 6 guitarras.

### Último (marco 4): imagens
Fica **para o fim de tudo**, depois da V2 inteira. Detalhes em "Imagens" (Identidade visual) e no plano `docs/superpowers/plans/2026-12-14-imagens.md`.

29. **Imagens**: política e registro de licenças (com `/creditos/` gerada), favicon/ícone, imagens Open Graph geradas no build, ilustrações SVG do nível 0 e fotos das mãos nas técnicas (com loops curtos sem som em bend, slide, vibrato e hammer-on).

### Depois / avaliar
Ver "Sugestões para avaliar".

## Exemplos baseados nas minhas playlists
Gosto de **metal, nu metal, grunge, punk, J-rock, J-pop, city pop, anisong e Prince**, e quero uma seção de **blues** bem feita. As playlists completas estão em `data/playlists/rock_geral.csv` e `data/playlists/jpop_jrock.csv`. Use essas músicas como exemplos prioritários em todo o site.

Regras:
- **Verifique cada exemplo** em cifra ou tab confiável antes de usar (tom, acordes, afinação). **Na dúvida, não use.** ✅ = duas fontes concordam.
- Cada exemplo deve ter: música, artista, **qual trecho** mostra o conceito (ex.: "riff da intro", "refrão") e um link de busca no YouTube/Spotify. Sem áudio das músicas (direitos autorais).
- Se nenhuma música das playlists encaixar num conceito, use um clássico conhecido e diga que veio de fora da playlist.
- Quando a versão importa (estúdio × ao vivo × Unplugged), dizer qual.
- **Títulos em japonês: padrão YouTube Music**, `título original - nome romanizado/inglês`:
  - `罪と罰 - Crime And Punishment` · `阿修羅ちゃん - Ashura-chan` · `うっせぇわ - Usseewa`
  - **Fonte dos títulos: `docs/pesquisa/04-titulos-japoneses.csv`** (77 faixas: 59 confirmadas, 13 com romaji não oficial, 8 incertas, listadas no `.md`).
  - **O romaji que vem do streaming é oficial** (`titleLatinOfficial: true`), mesmo sem outra fonte. Romaji criado por nós: Hepburn simplificado sem mácrons (`Katsubo`), marcado `titleLatinOfficial: false`.
  - Alguns títulos que parecem ocidentais são japoneses: `紅蓮華 - Gurenge`, `炎 - homura`, `ブルーバード - Blue Bird`, `フライディ・チャイナタウン - Fly-Day Chinatown`. ZUTOMAYO – KUZURI = `クズリ念`.
  - Músicas sem título japonês (ocidentais) aparecem só com o título normal.
  - Artista: o nome que o próprio artista usa no canal oficial (ex.: "Ado", "ZUTOMAYO"). **C;ON agora é CiON** (mudou de nome em 01/10/2024).
  - A busca do site encontra a música digitando **kanji, kana ou romaji**. O wanakana não lê kanji, então cada música precisa de um campo `searchTerms` escrito à mão.
- **Modelo de dados de cada música**: `titleOriginal`, `titleLatin`, `titleLatinOfficial: boolean`, `artist`, `genre`, `key` (tom), `tuning`, `conceptIds[]`, `level` (nível da trilha), `section` (trecho), `version` (opcional: estúdio/ao vivo/Unplugged), `searchTerms[]` (romaji/kana para a busca), `searchLinks`, `sources[]` (cifras/tabs usadas na verificação) e `verified: boolean`. Só `verified: true` aparece no site; isso vale também para contribuições da comunidade.
- **Songsterr conta como uma fonte só**: vale apenas a tab principal (a primeira da busca), e mesmo ela é transcrição de usuário. Duas tabs de usuário contra uma fonte de imprensa = ⚠️.
- **Sem verificação de ouvido**: só valem fontes escritas (cifra, tab, lição, artigo). O que só daria para confirmar ouvindo a gravação foi descartado: afinação de Planet Caravan, Like a Stone e Plush (eles seguem só como conceito, sem citar afinação); as 4 candidatas de blues brasileiro; o tom do cover da Ado de 罪と罰; a modulação final de 黄昏のBAY CITY. Um item ⚠️ ou ❌ volta por PR se trouxer duas fontes escritas.

Legenda: ✅ confirmado (duas fontes) · ⚠️ usar só o que está indicado / `verified: false` até confirmar · ❌ removido. Detalhes, tom, acordes e fontes de cada linha: `03-exemplos-ocidentais.md` e `05-exemplos-japoneses.md`.

### Rock, metal, grunge e punk (playlist rock_geral)
| Conceito | Música(s) | Nível | Status |
|---|---|---|---|
| Power chords + dinâmica baixo/alto | Nirvana – Smells Like Teen Spirit (no nível 2, versão simplificada em colcheias) | 2 | ✅ |
| Riff simples nas cordas graves (iniciante) | Nirvana – Come As You Are (1 tom abaixo: D G C F A D) | 1 | ✅ |
| Acordes abertos E/A com variações sus | Pearl Jam – Black (verso) | 1 | ✅ |
| Acordes abertos + arpejo add9 | Audioslave – I Am the Highway (intro) | 1 | ✅ |
| i–♭VII–IV (som dórico), meio tom abaixo | Alice In Chains – Down In A Hole (dizer a versão: *Dirt* ou Unplugged) | 1 (acordes em batida) e 7 (dórico) | ✅ |
| Drop D com cordas soltas soando | Foo Fighters – Everlong | 2 | ✅ |
| Drop D♭ + power chords de uma corda | Nirvana – Heart-Shaped Box | 2 | ✅ |
| D padrão + palm mute (groove/thrash) | Sepultura – Territory (riff 3) | 2 | ⚠️ (tremolo não confirmado; usar só para palm mute) |
| Intro limpa com arpejos → refrão pesado | Pantera – Cemetery Gates; Staind – Outside (versão de estúdio) | 2–4 | ✅ |
| Intro limpa → peso (só o conceito) | Pantera – This Love | 4 | ⚠️ (microafinação do Dimebag: entre E padrão e E♭; não afirmar uma afinação exata) |
| Riff clássico de groove metal + **compasso 12/8** | Pantera – Walk | 3–4 | ⚠️ (Songsterr: **Drop D microafinado, A = 425 Hz**, ~60 cents abaixo do Drop D, quase Drop C♯. Explica o conflito das fontes: ensinar como "a afinação do Dimebag"; tocar em Drop D funciona) |
| Meio tom abaixo | Alice In Chains – Rooster, Would?, Nutshell | 2 | ✅ (Would? é E♭ padrão, **não** Drop D♭) |
| Compasso 6/4 | Soundgarden – Fell On Black Days | 4 | ✅ |
| Arpejo com cordas soltas (let ring), meio tom abaixo | The Killers – Mr. Brightside (intro) | 4 | ✅ |
| Baixo descendente "caminhando" | Stone Temple Pilots – Plush | 4 | ⚠️ (afinação diverge) |
| Tétrades + **ciclo das quintas** (Am7–Dm7–G7–Cmaj7–Fmaj7–Bm7(♭5)–E7) | Gary Moore – Still Got the Blues | 5 | ✅ |
| Afinação aberta fora do blues (Open D) | Pearl Jam – Even Flow (Gossard em Open D) | 5 | ✅ |
| Arpejo rápido com palhetada alternada | Red Hot Chili Peppers – Snow (Hey Oh) | 5 | ✅ |
| Guitarra limpa e melódica no metal | Death – Voice of the Soul (D padrão) | 5 | ✅ |
| Guitarra limpa no metal (só o conceito) | Pantera – Planet Caravan | 4 | ⚠️ (afinação com uma fonte só) |
| Drop D + timbre (Leslie) | Soundgarden – Black Hole Sun | 5 | ⚠️ (só afinação/timbre; **não** é exemplo de compasso irregular) |
| Cadência andaluza (Dm–C–B♭–A) + dedilhado sem palheta | Dire Straits – Sultans of Swing | 6 | ✅ |
| Drop C | System Of A Down – Chop Suey!, Toxicity, Aerials | 6 (opcional no 2) | ✅ |
| Acorde meio tom abaixo da tônica (Gm ↔ F♯) | System Of A Down – Chop Suey! (verso) | 6 | ✅ (como exemplo de frígio dominante, SOAD caiu ❌) |
| **Frígio dominante** (♭2 + terça maior sobre pedal de Ré: Ré, Mi♭, Fá♯, Sol, Lá, Si♭, Dó) + Drop D | **Fora da playlist**: Lamb of God – Laid to Rest (riff da intro; compasso 12/8 não confirmado) | 6 | ✅ (notas iguais em duas transcrições, Songsterr "Rhythm Guitar" e outra tab; Drop D em Songsterr, UG oficial e Line 6. Ver `07` §5) |
| Drop C♯ no nu metal + enarmonia C♯/D♭ | Deftones – My Own Summer (Shove It) | 6 | ✅ |
| Drop B | Slipknot – Duality | 6 | ✅ |
| Drop A (exige cordas grossas) | Slipknot – Psychosocial | 6 | ⚠️ (UG e Songsterr dizem Drop A, Guitar World/ESP dizem Drop B; **não usar como exemplo de Drop B**) |
| 7 cordas (Lá padrão: A D G C F A D) | Korn – Blind, Freak On a Leash | 6 | ✅ |
| Pinch harmonics | Pantera – Cowboys From Hell (riff principal) | 6 | ✅ (substitui Gojira ❌; em This Love/Cemetery Gates os "gritos" são harmônicos naturais + alavanca) |
| Downpicking / punk rápido | Sex Pistols – Anarchy In The UK; Dead Kennedys – Holiday in Cambodia | 2 | ✅ / ⚠️ (Holiday: afinação não verificada) |
| Dó padrão (grave, mesma altura do Drop C) | Acid Bath – Bleed Me an Ocean | 6 | ✅ (UG + Songsterr) |
| Si padrão (doom/sludge) | Crowbar – ...And Suffer As One | 6 | ✅ (UG + Songsterr, ambas de usuário) |
| Compasso 7/8 no peso | Crowbar – ...And Suffer As One | 7 | ⚠️ (só o Songsterr) |
| Efeitos: pedal Whammy no solo | Audioslave – Like a Stone | 6 | ⚠️ (não afirmar a afinação) |
| Tremolo picking / thrash | **Fora da playlist** (Sepultura – Dead Embryonic Cells caiu ❌: a intro é palm mute em colcheias, não tremolo, e a afinação é incerta) | 6 | escolher um clássico com fonte |
| Afinação extremamente grave | Electric Wizard (faixa 7 do álbum *Electric Wizard*) | — | ❌ (sem fonte de afinação) |

### Blues (fora das playlists)
O blues é a base do rock, do grunge e do metal das playlists, por isso tem seção própria. Na trilha: **shuffle de 12 compassos com power chords no nível 2**, 12 compassos com acordes 7, pentatônica e improviso no nível 3.

**Conceitos que o site precisa cobrir:** blues de 12 compassos (I7–IV7–V7), quick change, turnaround, ritmo shuffle/swing, acordes 7 e 9, escala blues (a "blue note" ♭5), mistura de pentatônica maior e menor, pergunta e resposta, bends e vibrato expressivos, blues lento em 12/8, blues menor, slide e afinações abertas.

| Conceito | Música | Nível | Status |
|---|---|---|---|
| Shuffle de 12 compassos em Mi (E–A7–B7, turnaround) | Robert Johnson – Sweet Home Chicago (ensinar "no desenho de Mi": gravações podem soar mais agudas) | 3 | ✅ |
| Shuffle texano, meio tom abaixo | Stevie Ray Vaughan – Pride and Joy | 3 (simplificada) / 5 | ✅ |
| Blues lento em 12/8 + acordes de 9ª (B7–E9–F♯9) | Jimi Hendrix – Red House | 3–5 | ✅ |
| Instrumental clássico (12 compassos em Mi) | Freddie King – Hide Away | 4 | ✅ |
| Acordes de 9ª no blues | T-Bone Walker – Call It Stormy Monday (**versão de 1947**; a dos Allman Brothers usa outras substituições) | 5 | ✅ |
| Blues menor + vibrato e bends (B.B. King) | B.B. King – The Thrill Is Gone | 3 | ✅ |
| Estrutura do 12 compassos | B.B. King – Every Day I Have the Blues | 3 | ✅ |
| Riff com paradas ("stop-time") | Muddy Waters – Hoochie Coochie Man | 3 | ✅ |
| Delta blues acústico | Robert Johnson – Cross Road Blues | 3 | ✅ |
| Riff de um acorde só + palhetada alternada | Howlin' Wolf – Smokestack Lightning | 3 | ✅ |
| Slide e ritmo com nota grave | Bo Diddley – Who Do You Love | 3 | ✅ |
| Blues moderno (já está na playlist) | Gary Moore – Still Got the Blues | 5 | ✅ |
| **Blues brasileiro** | Nuno Mindelis, André Christovam, Celso Blues Boy, Blues Etílicos | — | ❌ por ora (cada candidata tinha só uma cifra de usuário e o tom dependia de ouvido). A seção fica sem exemplo brasileiro até chegar um com duas fontes |

Fontes da pesquisa original: [Fender – 10 easy blues songs](https://www.fender.com/articles/how-to/10-easy-blues-songs-to-learn-on-guitar), [JustinGuitar – blues songs for beginners](https://justinguitar.com/guitar-lessons/blues-songs-for-beginners-bg-1307), [Blues Guitar Institute](https://www.bluesguitarinstitute.com/5-great-blues-songs-to-learn-while-getting-started), [MasterClass – blues guitar](https://www.masterclass.com/articles/learn-about-blues-guitar-playing-techniques-and-history).

### Prince (pedido especial)
| Conceito | Música | Detalhe | Nível | Status |
|---|---|---|---|---|
| **Campo harmônico I–vi–V–IV** + acordes com cor (sus2, add9, m7(add11), maj9) | **Purple Rain** | Em Si♭ maior: B♭sus2 – Gm7(add11) – F – E♭maj9. Mostra como as tensões mudam o "clima" de um I–vi–V–IV comum | 5 | ✅ |
| Solo melódico com bends longos | Purple Rain (solo final) | Pentatônica de Sol menor (relativa) sobre a progressão; transcrições do solo são fracas | 5 | ⚠️ |
| **Funk: semicolcheias abafadas + acorde de 9ª** | Kiss | Blues de 12 compassos em Lá. Abertura em **E9 sem terça** (♭7–9–5): explicar por que o mesmo desenho também se chama E7sus2. **Sem 7♯9** (não confirmado). Curiosidade: o "chop" é um violão com noise gate, e a música não tem baixo | 5 | ⚠️ |
| Baixo descendente (clichê) + solo na pentatônica | While My Guitar Gently Weeps (Rock Hall 2004) | **Am – Am/G – Am/F♯ – Fmaj7** (não D/F♯). Está na playlist como "2021 Remaster" | 5 / 6 (solo) | ⚠️ |
| Música sem baixo / timbre | When Doves Cry | Só como curiosidade; **sem "oitavador"** e sem mostrar progressão (tabs divergem) | — | ⚠️ |
| Solo rápido de rock | Let's Go Crazy | F♯ mixolídio; o solo puxa para Si | 6 | ✅ |

Fontes: [Ultimate Guitar – Purple Rain](https://tabs.ultimate-guitar.com/tab/prince/purple-rain-chords-2065765), [Musicnotes – Purple Rain (tom original Si♭)](https://www.musicnotes.com/sheetmusic/prince/purple-rain/MN0306783), [MusicRadar – riff de Kiss](https://www.musicradar.com/news/12-days-of-riffmas-learn-the-riff-to-kiss-by-prince), [MusicRadar – acordes do Prince](https://www.musicradar.com/how-to/learn-4-prince-guitar-chords), [Premier Guitar – funk](https://www.premierguitar.com/lessons/digging-deeper-developing-a-funk-guitar-orchestra).

### J-rock, J-pop, city pop e anisong (playlist jpop_jrock)
Quase todos os candidatos originais caíram na verificação. Os substitutos abaixo vieram da própria playlist. Nenhum exemplo japonês confirmou afinação drop ou solo pentatônico (os sites de cifra japoneses não registram isso): esses conceitos usam os exemplos ocidentais.

| Conceito | Música(s) | Nível | Status |
|---|---|---|---|
| Rock simples com acordes abertos (C–D–Em) | LiSA – 紅蓮華 - Gurenge | 1 | ✅ (SHISHAMO/the peggies não são de nível 1) |
| Royal Road (IV–V–iii–vi) | Ikimonogakari – ホタルノヒカリ - Hotarunohikari; Eir Aoi – IGNITE; YOASOBI – 群青 - Gunjo; FLOW – Sign (pré-refrão); Ikimonogakari – ブルーバード - Blue Bird (**Bメロ** e interlúdio: DM7–E/D–C♯m7–F♯m7, tom F♯m) | 5 | ✅ (Gurenge ❌, Lemon ❌; Blue Bird confirmada por ChordWiki + U-FRET) |
| Dominante secundária | Ikimonogakari – ブルーバード - Blue Bird (refrão: DM7–C♯7–F♯m7–Bm7, o C♯7 é o V/vi) | 7 | ✅ |
| Rock de banda, nível intermediário | FLOW – Sign | 4 | ✅ |
| Acordes 7M, m7, 9ª (city pop) e tensões | Anri – Remember Summer Days; Taeko Onuki – 4:00 A.M. | 5 | ✅ |
| Progressão menor descendente | Junko Yagami – 黄昏のBAY CITY - Tasogare no BAY CITY | 5 | ⚠️ (troca de conceito) |
| Acordes emprestados / subdominante menor / diminuto de passagem | Sheena Ringo – 正しい街 - Tadashii Machi -Correct City-; ZUTOMAYO – 秒針を噛む - Byoushinwo Kamu | 7 | ⚠️ (troca de conceito: não usar para "tensões") |
| 丸サ進行 (fórmula exata no refrão) | ZUTOMAYO – 勘冴えて悔しいわ - Kan Saete Kuyashiiwa; Yasuha – フライディ・チャイナタウン - Fly-Day Chinatown | 7 | ✅ |
| Modulação no último refrão (+1 semitom, B♭ → B) | YOASOBI – 群青 - Gunjo | 7 | ✅ (Ikimonogakari/Aimer/LiSA ❌) |
| Mudança de andamento (74 → 178 BPM) | FLOW – Sign | 7 | ✅ (unravel e asphyxia mudam de conceito: ver `05` §7) |

Observação sobre os CSVs: o campo "Track name" vem no formato `Artista - Música`. As linhas sem ` - ` são música com o nome do artista: "Snot" é a faixa 1 de *Get Some* (Snot, 1997), e "Electric Wizard" é a faixa 7 de *Electric Wizard* (Electric Wizard, 1994/95). A linha "While My Guitar Gently Weeps – Rock Hall 2004" é a apresentação com o **solo do Prince**, que entra na seção do Prince.

### Direitos autorais (site público)
- Sem letras de música e sem áudio das gravações.
- Sem transcrições completas: só **progressões de acordes** (não são protegidas) e **trechos curtos** de riff em tab, com fim educativo, sempre com link para a fonte completa (cifra/tab oficial ou vídeo).

## Identidade visual

### Temas: acabamentos de guitarra (3 escuros + 3 claros)
Nada de "claro/escuro" genérico: cada tema é o acabamento de uma guitarra famosa e tem **nome de acabamento, não de modelo** (os nomes de modelo são marcas registradas). Padrão: **SG Cherry**. Prévia funcional: `docs/paletas.html`.

| Tema | Tipo | bg | surface | text | muted | primary | on-primary | accent | braço |
|---|---|---|---|---|---|---|---|---|---|
| **SG Cherry** (padrão) | escuro | `#150B0C` | `#241315` | `#F3E7E4` | `#BFA6A3` | `#B3263A` | `#FFFFFF` | `#C8CCD2` | `#3B2418` |
| **Sunburst** | escuro | `#140C06` | `#24150B` | `#F6EAD7` | `#C9B08F` | `#E8A23A` | `#1A0F05` | `#B5421B` | `#3B2418` |
| **Black Beauty** | escuro | `#0D0D0E` | `#18181A` | `#EEE9DF` | `#A8A398` | `#D4AF55` | `#141210` | `#F1E8D0` | `#1A1512` |
| **Butterscotch** | claro | `#F6ECD6` | `#FFF8EA` | `#2A2016` | `#6E5B42` | `#1E1B18` | `#F6ECD6` | `#B8741E` | `#E9C98F` |
| **Silverburst** | claro | `#E7E8EB` | `#F5F6F8` | `#131417` | `#50545C` | `#1F2125` | `#F5F6F8` | `#C9CCD2` | `#1A1614` |
| **Seafoam** | claro | `#EAF4EF` | `#F7FCF9` | `#17261F` | `#4E6159` | `#2C7A64` | `#FFFFFF` | `#8A4A24` | `#4A2C1D` |

- Sunburst e Silverburst usam o **degradê radial do acabamento** nos destaques (hero, cabeçalhos), com **granulado em SVG** (`feTurbulence`, ~1 KB) por cima.
- O braço do diagrama muda junto com o tema (rosewood, maple, ebony; trastes dourados no Black Beauty).
- Todos os pares texto/fundo e botão passam em **WCAG AA** (já medido; manter ≥ 4,5:1 em qualquer ajuste).
- Temas implementados como CSS custom properties (`[data-theme="…"]`), escolha salva em `localStorage`. Na primeira visita: SG Cherry. Aplicar o tema salvo com um script inline no `<head>`, antes da página aparecer, para não piscar o tema padrão ao carregar (problema comum em site estático). Reaplicar o tema em `astro:before-swap` (View Transitions).

### Tipografia: "Pôster de show"
Prévia: `docs/tipografia.html` (opção A).

| Uso | Fonte | Detalhes |
|---|---|---|
| Títulos e nomes de acordes | **Big Shoulders Display** 800 | Caixa alta nos títulos; nomes de acordes grandes nos diagramas |
| Texto e interface | **IBM Plex Sans** 400/600 | Legível em tamanhos pequenos |
| Japonês | **IBM Plex Sans JP** | Mesma família, mesma identidade |
| Fórmulas, tablaturas e cifras | **IBM Plex Mono** | Monoespaçada, obrigatória para a tab alinhar |
| Símbolos ♯ ♭ ♮ | **Noto Music** (fallback) | Só entra se a fonte principal não tiver o símbolo |

- Fontes **hospedadas no próprio projeto** (Fontsource), sem depender do Google Fonts.
- Plex Sans JP com **subset** (só os caracteres usados nos títulos), porque fontes japonesas completas pesam vários MB.
- Usar os símbolos reais ♯/♭ na tela (C♯m7(♭5)), mas aceitar `#`/`b` na busca.
- Padrão de título "pôster": **rótulo pequeno (eyebrow) sobre um título enorme e condensado**.

### Animações: usar sem medo
- **Troca de tema**: o novo acabamento se espalha num círculo (íris) a partir do botão clicado (View Transitions API), com as cores do braço/diagramas fazendo morph. Travar o botão de tema durante a transição.
- **Tocar acorde**: as cordas vibram na ordem da palhetada (grave → agudo, ou o contrário na palhetada para cima), as notas "pulam" com uma onda saindo de cada uma, sincronizadas com o áudio.
- **Escalas/intervalos**: notas acendendo em sequência no braço enquanto tocam.
- **Ciclo das quintas**: rotação suave ao trocar de tom.
- **Navegação**: transições entre páginas e entrada de elementos em cascata. `transition:persist` mantém o metrônomo tocando ao trocar de página.
- Bibliotecas: ver "Stack" (`motion/mini` + View Transitions do Astro).
- **Obrigatório**: respeitar `prefers-reduced-motion` e ter um botão "reduzir animações" nas configurações de acessibilidade.

### Home: hub de estudo, não landing page
A home não deve vender nada (sem cara de landing page e **nenhum CTA de venda**), mas precisa receber bem quem chega pela primeira vez.

**Primeira visita** (nada salvo em `localStorage`): bloco curto "O que é o Shut Up & Play" + botão **"Comece aqui"** (nível 0 da trilha) + atalho "Já toco, quero ir direto para as ferramentas".

**Visitas seguintes**: um **painel de estudo** em **grade "bento"**:
- Hero com a guitarra do tema atual (a ilustração muda junto com o tema)
- "Continuar de onde parei" (salvo em `localStorage`)
- **Acorde/riff do dia** com uma música das minhas playlists
- Atalhos grandes para as ferramentas
- Próximo passo da trilha de aprendizado + botão "Treino de hoje"
- Seletor de tema e modo canhoto à vista

No celular, painéis e opções abrem como **bottom sheets**.

### Ilustrações: uma guitarra por tema
| Tema | Guitarra | Por quê |
|---|---|---|
| **SG Cherry** | **SG vinho** (obrigatória) | Favorita; é o tema padrão |
| **Sunburst** | **Strat sunburst 3 tons** (obrigatória) | Favorita |
| **Black Beauty** | Explorer preta com ferragens douradas | Silhueta "metal", diferente das outras |
| **Butterscotch** | Telecaster butterscotch com escudo preto | O acabamento clássico dela |
| **Silverburst** | Les Paul Custom silverburst | A combinação mais famosa desse acabamento (Adam Jones, Tool) |
| **Seafoam** | Jazzmaster seafoam green com escudo tartaruga | Muito usada no J-rock e no shoegaze |

- **6 silhuetas diferentes**, para a troca de tema ter uma animação de **morph** de uma guitarra para outra.
- **Desenhos originais em SVG**, estilizados: **sem logos** e sem copiar o headstock exato das marcas (são marcas registradas).
- A ilustração é viva: ao tocar um acorde na home, as cordas da guitarra vibram.
- No modo canhoto, a ilustração também espelha.
- Prévia das seis: `docs/guitarras.html`.

Ideias de design anotadas por site de referência: `docs/pesquisa/06-design-e-stack.md`, Parte A.

### Imagens (por último: item 29 do roadmap)
O texto já explica bem; a imagem entra **onde ensina**, não para enfeitar. "Sem copyright" não existe na prática: quase tudo tem dono, o que importa é a **licença**.

**Onde entra**

| Onde | Para quê | Origem |
|---|---|---|
| Técnicas | Mostrar a posição da mão (o mais difícil de explicar em texto) | **Fotos das minhas mãos** + loops curtos sem som |
| Trilha nível 0 (partes da guitarra, números das cordas e dos dedos, segurar a palheta) | Primeira dúvida de quem começa | **SVG próprio**, muda com o tema e espelha no canhoto |
| Open Graph (prévia do link no WhatsApp/Discord) | Compartilhar | **Gerada no build**: pôster da música, nome do acorde |
| Favicon e ícone | Identidade | SVG próprio (silhueta da SG vinho sobre preto) |
| Artistas e músicas | — | **Nenhuma foto**: capa de disco tem direitos autorais e foto de artista tem direito de imagem |

**Licenças**
- **Aceitas:** feitas por nós (entram no CC BY-SA 4.0 do site), CC0, domínio público, CC BY e CC BY-SA.
- **Proibidas:** qualquer licença NC (não comercial) ou ND (sem derivações; proíbe até recortar), as licenças próprias de Unsplash/Pexels/Pixabay (não deixam relicenciar no CC BY-SA), Google Imagens, Pinterest, print de vídeo, capa de disco e foto de artista.
- **Gerada por IA:** só decorativa, nunca para ensinar posição de mão (a IA erra dedos, cordas e casas). Registrar a ferramenta e conferir os termos dela.
- Cada imagem tem um **registro** (arquivo, texto alternativo, autor, fonte, licença, o que foi modificado). A página `/creditos/` é gerada desses registros e um teste falha se faltar registro, se a licença não estiver na lista ou se uma foto tiver metadados EXIF.
- `LICENSE-CONTENT` avisa que imagens de terceiros mantêm a licença delas. O modelo de PR pede: "a imagem é minha ou tem licença aceita, com link da fonte".

**Fotos das minhas mãos**
- **Na guitarra**, enquadramento fechado só na região da técnica (2–4 cordas e ~4 casas, ou ponte + mão da palheta). Sem rosto e sem a logo da guitarra.
- Dois ângulos: **visão de quem toca** (celular por cima do ombro, olhando para baixo) para a mão que aperta as casas; **de frente ou de lado** (celular num apoio na altura da guitarra) para a mão da palheta.
- Luz do dia de uma janela ao lado, sem flash. Fundo liso e escuro. Celular parado. Sempre na horizontal, todas com o mesmo enquadramento.
- Mandar o arquivo original. Antes de entrar no repositório, o script tira **GPS e todos os metadados**, recorta e comprime.
- Fotografar como destro: o site espelha no modo canhoto (só a foto, nunca a legenda).
- Cada foto é conferida contra o texto da técnica ("Como fazer" e "Erro comum") antes de publicar. Se não bater, refazer só aquela.

| Técnica | O que mostrar | Ângulo | Fotos |
|---|---|---|---|
| Palm mute | Lateral da mão da palheta encostada nas cordas, em cima da ponte | De lado, perto | 1 certa + 1 errada (mão longe demais da ponte) |
| Pinch harmonic | Palheta presa curta, polegar quase passando dela | De frente, perto | 1 |
| Bend | Dedo na casa; corda empurrada com os dedos de apoio atrás | Visão de quem toca | Antes + depois, ou loop |
| Vibrato | Dedo na casa e o punho girando | Visão de quem toca | Loop |
| Slide | Dedo na casa de saída e na de chegada | Visão de quem toca | Saída + chegada, ou loop |
| Slide com bottleneck | Dedo do tubo; tubo em cima do traste, não entre trastes | Visão de quem toca | 1–2 |
| Hammer-on / pull-off | Dedo levantado antes de martelar; no pull-off, puxando a corda para o lado | Visão de quem toca | Antes + depois, ou loop |
| Palhetada alternada | Como segurar a palheta; movimento pequeno | De frente | 1–2 |
| Downpicking | Palheta e punho no movimento para baixo | De frente | 1 |
| Tremolo picking | Movimento curto do punho, palheta perto da corda | De frente | 1 |
| Dedilhado | Polegar e dedos, cada um na sua corda | De frente, um pouco de cima | 1 |
| Batida funk | Mão abafando as cordas (o "chuck") e mão solta | De frente | 2 |

Loops: 2–3 segundos, sem som, WebM + MP4, até ~400 KB. Param sozinhos quando "reduzir animações" está ligado.

## Skills e agentes a usar (em ordem)
| Etapa | Skill / agente | Para quê |
|---|---|---|
| ~~Pesquisa~~ | ~~competitive-teardown, deep-research~~ | Concluída (`docs/pesquisa/`) |
| ~~Verificação no navegador~~ | Concluída (`07`) | O que dependia de ouvido foi descartado |
| Plano | `superpowers:writing-plans` | Plano de arquitetura e de implementação em tarefas pequenas |
| UX para iniciante | `product-skills:ux-researcher-designer` | Fluxos e textos de "Como usar" |
| Visual | `frontend-design:frontend-design` | Interface com identidade própria (nada de template genérico) |
| Código Astro/React/TS | `engineering-skills:senior-frontend` | Estrutura, ilhas, componentes e boas práticas |
| Motor de teoria (fórmulas → notas/acordes/escalas) | `superpowers:test-driven-development` | Testes primeiro, para garantir que a teoria gerada está certa |
| Testes de interface | `pw:pw-init` + `pw:generate` | Playwright para fluxos principais e regressão visual dos 6 temas |
| Execução | `superpowers:subagent-driven-development` | Implementar o plano tarefa por tarefa |
| Deploy | `engineering-advanced-skills:ci-cd-pipeline-builder` | GitHub Actions → GitHub Pages |
| SEO | `marketing-skills:seo-audit` + `marketing-skills:schema-markup` | Conferir indexação, títulos e dados estruturados das páginas |
| Revisão final | `product-skills:design-qa` + `superpowers:verification-before-completion` | Conferir visual, mobile e se tudo funciona antes de dizer que terminou |

## Stack
Avaliada para um site **público, de comunidade, com muito conteúdo e que precisa aparecer no Google**. Um React SPA puro (Vite) entrega um HTML vazio que o JavaScript preenche depois. Para uma ferramenta pessoal isso funciona, mas para um site que precisa ser encontrado em buscas como "acorde Am7 guitarra" é fraco em SEO e no carregamento inicial.

**Decisão: Astro + ilhas React + TypeScript.** O React continua, mas só onde há interação. Validação completa: `docs/pesquisa/06-design-e-stack.md`, Parte B.

| Peça | Escolha | Por quê / observações da pesquisa |
|---|---|---|
| Framework | **Astro** (geração estática) | Cada acorde/escala/música vira uma página HTML pronta: SEO, link compartilhável e carregamento rápido. Publica no GitHub Pages com a action oficial |
| Interatividade | **Ilhas React + TypeScript** | Braço, player, afinador, metrônomo e quiz em React; o resto da página é HTML estático |
| Conteúdo | **Content Collections** (MDX + esquemas Zod) | Músicas, conceitos, lições e níveis da trilha como arquivos validados. Uma contribuição com campo errado quebra o build, não o site |
| Teoria musical | **tonal** 6.x (testado: cobre todos os acordes e escalas pedidos, inclusive frígio dominante, escalas japonesas e campo com T/SD/D; 24–46 KB gzip) + **camada própria** testada | Camada própria: braço com N cordas, afinações, digitações e tocabilidade, CAGED/3NPS, canhoto, nomes em PT (C7M, Dó, `ø`), exibição ♯/♭ unicode, entrada de cifra brasileira, graus em caixa correta (`vi`, não `VIm`) e escala "yo" |
| Áudio | **Tone.js** (~62 KB, carregado no primeiro toque) | Samples tonejs-instruments (CC-BY 3.0: precisa de página de créditos). **Conferir a licença original da guitarra elétrica (Karoryfer) antes de publicar** |
| Tablatura | **Componente `<Tab>` próprio** (texto monoespaçado/SVG gerado no build, tocado pelo Tone.js), com formato de entrada próximo do alphaTex | alphaTab (MPL-2.0, compatível com MIT sem modificar os arquivos dele, ~1,6 MB) fica para depois do V2, com import dinâmico |
| Animação | **`motion/mini`** (~3 KB) + **View Transitions do Astro** | Não usar o `motion/react` completo (56 KB) |
| Estilo | **CSS próprio com design tokens** (custom properties + CSS Modules) | **Nada de kit de UI pronto** (MUI, Bootstrap, visual padrão do shadcn): é isso que deixa os sites com cara genérica |
| Componentes acessíveis | **React Aria** (headless), **só onde o HTML nativo não basta** | ~58 KB: evitar em toda parte |
| Estado entre ilhas | **nanostores** (~1 KB) | Tema, modo canhoto e progresso compartilhados entre os componentes |
| Busca | **Pagefind** (páginas em português) + **índice próprio de músicas** com **wanakana** | O wanakana converte kana ↔ romaji, mas não lê kanji: por isso o campo `searchTerms` manual em cada música |
| Offline | **PWA** (V2) | Afinador, metrônomo e trilha funcionando sem internet durante o treino |
| Testes | **Vitest** (motor de teoria) + **Playwright** (fluxos e visual) | Garantir teoria correta e que nada quebra com contribuições |
| Hospedagem | **GitHub Pages** + GitHub Actions | Gratuito; a saída do Astro é estática e pode migrar para outro host sem reescrever nada |

**Orçamento de JS (gzip):** páginas de conteúdo ≈ 0 KB; ilha do braço interativo ≈ tonal parcial 24 KB + motion/mini 3 KB + nanostores 1 KB; com som, + Tone.js ~62 KB carregado no primeiro toque. Fontes japonesas carregadas só onde forem usadas.

## Mobile (prioridade, não adaptação)
Quem estuda guitarra quase sempre está com o **celular apoiado na estante ou no colo**, com as duas mãos ocupadas. O site é pensado **mobile-first**.

- **Braço da guitarra no celular**:
  - Diagramas de acorde **na vertical** (como nas revistas de cifra), que cabem na tela em pé.
  - Braço inteiro (escalas): mostra uma região de ~5 casas com navegação por arraste, ou ocupa a tela toda ao **virar o celular na horizontal**.
- **Áreas de toque grandes** (mínimo 44×44 px), pensando em quem toca com a mão ainda meio na guitarra.
- **Navegação inferior** (barra fixa embaixo) com as ferramentas principais, ao alcance do polegar.
- **Tela sempre ligada** durante o treino, metrônomo e afinador (Screen Wake Lock API).
- **Controles grandes no "Treino de hoje"**: iniciar/pausar e BPM ±, legíveis a 1 metro de distância.
- **Áudio no iPhone**: o áudio só começa depois de um toque do usuário, e o botão de silencioso do iPhone pode deixar o site mudo. Detectar e mostrar um aviso ("tire do silencioso").
- **Afinador**: testar o microfone no Safari iOS e no Chrome Android.
- **PWA instalável**: ícone na tela inicial, abre em tela cheia e funciona offline.
- **Vibração** no tempo forte do metrônomo como opção (só funciona no Android; esconder no iPhone).
- **Animações leves no celular**: os morphs e as ondas precisam rodar a 60 fps num aparelho intermediário; senão, versão simplificada.
- **Testes**: Playwright com viewports de celular (iPhone e Android) e teste manual num aparelho real antes de cada entrega.

## Comunidade e escalabilidade
- **Sem backend e sem banco**: conteúdo versionado no repositório; progresso do usuário em `localStorage` (com exportar/importar).
- **Contribuição por Pull Request**: `CONTRIBUTING.md` em português, modelos de issue ("sugerir música", "corrigir acorde") e um arquivo de exemplo para adicionar música. O CI valida o esquema, roda os testes e faz o build antes de qualquer merge.
- **Cada música é um arquivo** em `src/content/songs/`, ligado aos conceitos por ID. Adicionar música não exige mexer em código. A carga inicial vem dos relatórios `03`, `04` e `05` da pesquisa.
- **Páginas geradas automaticamente** a partir dos dados: por acorde, escala, conceito, música e artista.
- **Preparado para outros idiomas** (rotas de i18n do Astro), mas só PT-BR por enquanto.
- **Comentários/discussão (fase futura)**: Giscus (usa GitHub Discussions, sem servidor).
- **Contas e sincronização de progresso ficam para depois**: a arquitetura não pode impedir, mas não entram agora.
- **Licenças (decidido)**: código **MIT** (`LICENSE`); conteúdo escrito (lições, explicações, dados das músicas) **CC BY-SA 4.0** (`LICENSE-CONTENT`). O `CONTRIBUTING.md` deve avisar que quem contribui aceita essas licenças. Elas cobrem só o que o site produz; músicas, letras e gravações continuam dos seus autores (ver "Direitos autorais"). Página de **créditos** para os samples (CC-BY).
- **SEO**: título e descrição por página, Open Graph com imagem gerada (ex.: diagrama do acorde no tema SG Cherry), sitemap.

## Requisitos técnicos
- Acordes e escalas **gerados por código a partir de fórmulas**, para valerem em qualquer tom e afinação. O motor aceita qualquer número de cordas (6 por padrão, 7 como opção)
- Diagramas em SVG, responsivos (uso no celular), com um **único componente de braço** que recebe a orientação (destro/canhoto). Assim o modo canhoto funciona em todo o site sem duplicar código.
- Áudio com Tone.js (ver "Stack"); afinador com `getUserMedia` + detecção de frequência (o GitHub Pages já é HTTPS, que é exigido para usar o microfone)
- Interface 100% em português, com nomes em português e cifra (Dó/C, Ré/D…). Exceções que ficam no original: nomes próprios (temas como "SG Cherry", títulos de músicas, artistas) e termos consagrados de guitarra (palm mute, bend, Drop D), sempre com explicação em português na primeira vez que aparecem

## Formato de entrega
1. ~~Relatório da pesquisa + funcionalidades priorizadas~~ ✅ concluído e aprovado (11/12/2026)
2. ~~Plano de arquitetura~~ ✅ aprovado (11/12/2026): `docs/arquitetura.md` + `docs/superpowers/plans/2026-12-11-fundacao.md`. Execução: um agente por tarefa, com revisão entre tarefas
3. Implementação seguindo o "Roadmap", MVP primeiro:
   1. **Fundação**: projeto Astro + Content Collections, CI e deploy no GitHub Pages **desde o primeiro dia**, motor de teoria (com testes), temas, tipografia, componente de braço (com modo canhoto), áudio e home simples
   2. Acordes (com `<Acorde>` em popover) → Afinações → Afinador e metrônomo → Músicas → Trilha 0–2 → Home com "Comece aqui" (fim do MVP)
   3. V1: Escalas → Intervalos → Técnicas → Blues → Treino de ouvido → Trilha 3–4 → Campo harmônico, ciclo e montador de progressão → Transpositor/capotraste → Treino de hoje
   4. V2: Tétrades/extensões → Royal Road e 丸サ → Modo Maestro (gestos pela webcam) → Modos e escalas exóticas → Trilha 5–7 → Diário → PWA → Gerador de riff → Home completa
   5. **Por último**: Imagens (item 29). Não começar antes de a V2 terminar
4. README explicando como rodar localmente e publicar no GitHub Pages, e `CONTRIBUTING.md` explicando como sugerir ou adicionar músicas e correções
