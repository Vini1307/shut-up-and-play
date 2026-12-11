# Pesquisa 01: sites de referência

> Etapa 1, item 1 do `PROMPT.md`. Análise de **all-guitar-chords.com** e **chord.rocks**.
> Data da coleta: 11/12/2026.

## Como a pesquisa foi feita (e seus limites)

- Baixei o HTML de **19 páginas** do all-guitar-chords e de **15 páginas** do chord.rocks (mais o `sitemap.xml` e os bundles JavaScript de cada um) e li o texto, os controles, os scripts e os dados embutidos.
- **Não consegui abrir os sites num navegador real.** A automação de navegador desta sessão estava ligada a dois Chromes e precisava que você escolhesse um, e eu não podia perguntar. Por isso **não vi** os diagramas desenhados, as animações, o som tocando nem o layout no celular. O que está escrito abaixo sobre interação vem de três fontes, sempre indicadas:
  - **[texto]**: o próprio site descreve (os dois têm instruções na página);
  - **[código]**: está no HTML ou no JS (nomes de controles, listas de afinações, arquivos de áudio);
  - **[não verificado]**: depende de JS rodando e não pude confirmar.
- O `robots.txt` do chord.rocks declara `Content-Signal: search=yes, ai-train=no, use=reference`. Usei o conteúdo só como referência de análise; nada foi copiado para o projeto.

### Correção de uma premissa do PROMPT.md

O PROMPT diz que os dois sites "não explicam como usar cada ferramenta". **Isso vale para o chord.rocks, mas não para o all-guitar-chords.** Hoje, toda ferramenta do all-guitar-chords tem uma seção "How to Use…" numerada (passos 1–6 com mini-botões ilustrando), um "Tip", uma explicação da teoria ("What Is a Chord Progression?", "What Is the Circle of Fifths?"), tabelas e um "Common mistake". O diferencial do Shut Up & Play então **não pode ser só "ter Como usar"**: precisa ser *português + trilha + contexto musical (músicas, estilos, afinações baixas) + pedagogia melhor*. Detalhes na seção 1.4.

---

## 1. all-guitar-chords.com

### 1.1 Inventário (páginas visitadas)

| Seção | URL | O que faz |
|---|---|---|
| Acordes (ferramenta principal) | `/` | Escolhe tônica + tipo, mostra no braço, variações numeradas |
| Página de cada acorde | `/chords/index/c/major`, `/chords/index/e/minor`… | Página estática por acorde: fórmula, notas, 1–13 variações com passo a passo em texto e amostra de áudio |
| Todos os acordes | `/chords/index` | 54 tipos × 12 notas = 648 acordes, com "Chords Table" por nota |
| Identificador de acorde | `/chords/identifier` | Você clica as notas no braço e ele dá o nome (chord namer) |
| Acordes no tom | `/chords/scales` | Escolhe tom/escala e vê quais acordes cabem (campo harmônico estendido) |
| Arpejos | `/chords/arpeggio` | Arpejo de qualquer acorde no braço, com tab e Play |
| Progressões | `/chords/progressions` | Escolhe tom e "conjunto" (tríades maiores, menor natural, menor harmônica, tétrades…), clica os graus em sequência |
| Escalas | `/scales` | Escala no braço inteiro, CAGED, 3 notas por corda, Tab |
| Página de cada escala | `/scales/a/pentatonic-minor`… | Fórmula, notas, 5 desenhos CAGED, acordes que cabem |
| Identificador de escala | `/scales/identifier` | Notas clicadas → escalas possíveis |
| Acordes → escalas | `/scales/chords` | Você adiciona os acordes da música e ele sugere escalas para solar |
| Metrônomo | `/metronome` | BPM, tap tempo, 4/4, 3/4, 2/4 ou sem acento |
| Ciclo das quintas | `/circle-of-fifths` | Tônica + modo (maior, menor, lídio, mixolídio…), setores coloridos com graus |
| Afinador | `/online-guitar-tuner` | Microfone, detecção automática da corda, modo Manual |
| Lições | `/lessons` | Lista de textos antigos de usuários (herança do fórum) |
| Cifras | `/songs` | ~19 músicas clássicas (Beatles, Nirvana "About a Girl", Metallica…) |
| Glossário | `/glossary` | Termos de A a Z com links cruzados |
| Licks | `/guitar-licks` | Lista longa de licks enviados por usuários |
| Fórum (arquivo) | `forum.all-guitar-chords.com` | Somente leitura |

**Não existe:** treino de ouvido, página de intervalos, página dedicada a afinações, trilha de aprendizado, técnicas (palm mute, bend etc.).

### 1.2 Interações

- **Seleção de tom/tônica** [texto]: uma fileira de botões com as 12 notas, outra fileira com os tipos mais comuns, e "All chords ›" com busca por nome **ou por fórmula** (`m7b5`, `b9`). Trocar a nota mantém o tipo: C → D → E maior em um clique cada. O ciclo das quintas nomeia **só com sustenidos** (para Mi♭ você escolhe D#), e o site avisa isso num "Tip".
- **Diagramas** [texto]:
  - Na ferramenta: braço **horizontal**, lido como tablatura (Mi agudo em cima, pestana/nut à esquerda, números de traste embaixo).
  - Em "Diagrams" e nas páginas de cada acorde: diagramas **verticais** ("upright"), Mi grave à esquerda.
  - Pontos numerados com o **dedo** (1 indicador … 4 mínimo); **tônica em laranja**, demais notas em amarelo; X para corda abafada; ponto antes do nut = corda solta; barra para pestana.
  - Botão **Display** alterna o que o ponto mostra: **dedos → notas → graus**.
  - **Várias digitações**: botões numerados 1…n (a primeira é a mais comum; as outras sobem no braço). Página do C maior: 9 variações, cada uma com **passo a passo em texto** ("pressione a corda Si na 1ª casa com o indicador…").
- **Áudio** [texto + código]: botão **Play** toca o acorde; clicar num ponto toca a nota; **no celular, deslizar o dedo para cima/baixo sobre o braço "palheta" o acorde**. Configuração **Chord Auto Sound** toca cada acorde ao ser escolhido (útil em Progressões: clicar I–IV–V soa como a progressão). Arpejos tocam nota a nota, subindo e descendo. No código há **6 amostras reais de corda** (`/sounds/string_0.mp3` … `string_5.mp3`) usadas com Web Audio (há `playbackRate`, ou seja, provavelmente variam a altura da amostra). [não verificado] se há diferença entre palhetada para baixo e para cima.
- **Filtros** [texto]: em "Acordes no tom", **Common** (11 tipos) × **All** (54 tipos); acordes que não cabem ficam brancos e não clicáveis. Em Escalas: CAGED, 3-NPS e três vistas sem desenho.
- **Afinações** [código]: **16**: Standard, Standard D, Standard C, Drop D, Drop C, Drop B, Drop A, Double Drop D, DADGAD, Open G/D/E/A/C/Em/Gm. Ao escolher uma, **todos os acordes são recalculados** naquela afinação ("4.200 variações em afinação padrão e +36.000 nas outras 15"). **Faltam Mi♭ (meio tom abaixo) e Drop C♯**, justamente as mais comuns no grunge/metal das suas playlists. Sem 7 cordas.
- **Canhoto** [texto + código]: Settings → **Left Handed** espelha o braço (`leftHanded` aparece 37 vezes no bundle). [não verificado] se a preferência fica salva.
- **Celular** [texto]: viewport responsivo; em "Acordes no tom" o celular mostra **uma nota por vez** com uma fileira de seleção; gesto de deslizar para palhetar. Visual real [não verificado].
- **Metrônomo** [texto]: −10/−1/+1/+10, tap tempo (lê só as duas últimas batidas), compassos **4/4, 3/4, 2/4 ou nenhum**. **Sem 6/8, 7/4, 12/8 e sem swing.**
- **Afinador** [texto]: detecção automática + modo Manual; dicas boas ("afine subindo até a nota", "espere 1–3 s"). [não verificado] se aceita afinações alternativas; o texto só fala da padrão.
- **URLs/SEO** [código]: **uma página estática por acorde** (`/chords/index/{nota}/{tipo}`) e **por escala** (`/scales/{nota}/{escala}`), com título "C Guitar Chord (C Major)", texto próprio, links para os acordes da mesma tônica. A ferramenta interativa fica em URLs fixas (`/`, `/scales`).
- **Anúncios** [código]: **Google AdSense** em todas as páginas (até 5 blocos `adsbygoogle` nas ferramentas). Quantidade e posição na tela [não verificado].

### 1.3 Pontos fortes para aproveitar

1. **Estrutura fixa de página de ferramenta**: intro de 2 frases → "Como usar" numerado com mini-botões iguais aos reais → Dica → "O que é…" (teoria) → tabela de exemplos → "Erro comum" → "Veja também". É exatamente o formato que o PROMPT pede; vale copiar o *esqueleto*.
2. **Display dedos/notas/graus** num só botão, e **tônica com cor própria**.
3. **Afinação recalcula todo o dicionário**, não só mostra as cordas soltas.
4. **Ferramentas "ao contrário"**: identificador de acorde (com explicação de inversão, enarmonia e "um acorde, dois nomes"), identificador de escala, **acordes → escalas para solar**. A última é rara e muito útil para quem começa a improvisar.
5. **Áudio com amostra real de corda**, deslizar para palhetar no celular, auto-som em progressões.
6. **Página estática por acorde/escala** com instruções em texto (bom para SEO e para leitor de tela).
7. **Glossário com âncoras** linkado de dentro dos textos (`/glossary#root-note`).

### 1.4 O que falta ou confunde um iniciante

- **Só em inglês**, e o jargão aparece antes de ser explicado (diatonic, 3-NPS, CAGED, voicing): os links para o glossário ajudam, mas a pessoa precisa sair da página.
- **Sem trilha**: tudo é ferramenta de consulta. Não há "por onde começo", nível, nem critério de progresso. Lições e licks são listas antigas de usuários, sem ordem nem nível.
- **Mi♭ e Drop C♯ ausentes**, sem 7 cordas: fraco para grunge, nu metal e J-rock.
- **Notação só com sustenidos** no ciclo (D# em vez de E♭): o próprio site precisa avisar.
- **Nenhum contexto musical**: o "som" do acorde é descrito em uma frase genérica; as músicas de exemplo são poucas e clássicas (Beatles, Eagles), nada de metal moderno, J-rock ou city pop.
- **Metrônomo limitado** (sem compostos/irregulares, sem swing) e **sem treino de ouvido** nem intervalos.
- **Sem técnicas** (palm mute, bend, hammer-on…).
- **Anúncios AdSense** em todas as páginas de ferramenta.
- Dois sentidos de diagrama (horizontal na ferramenta, vertical nas páginas) podem confundir; o site explica, mas o iniciante tem que ler.

### 1.5 Ideias para o nosso site

1. Adotar o **esqueleto de página** (Como usar → Dica → Teoria → Tabela → Erro comum → Veja também), em português, com o glossário aparecendo **em balão na própria página** (sem sair).
2. **Afinações como cidadãs de primeira classe**: incluir Mi♭ e Drop C♯ (as que faltam aqui), explicar enarmonia, e mostrar "músicas nesta afinação".
3. Um **"Acordes → escalas"** em português ligado à trilha (nível 3: "qual pentatônica uso sobre este blues?").
4. **Botão Display dedos/notas/graus** + tônica marcada por cor **e** forma (o deles só usa cor).
5. Páginas estáticas por acorde/escala (`/acordes/do/maior`) geradas a partir dos dados, cada uma com "o som", "quando usar" e músicas das suas playlists, coisa que nenhum dos dois tem.

---

## 2. chord.rocks

### 2.1 Inventário (páginas visitadas)

| Seção | URL | O que faz |
|---|---|---|
| Home | `/` | Seletor "Instrumento + Página + Go" e lista de todas as combinações |
| Guitarra (hub) | `/guitar` | 4 links e um parágrafo |
| Acordes | `/guitar/chords` | Nota + tipo (37 tipos) → braço com todas as notas, posições, inversões |
| Página de acorde | `/guitar/chords/c-major` | Mesma ferramenta já com o acorde escolhido |
| Escalas | `/guitar/scales` | ~75 escalas (inclui árabes/maqam, indianas e **japonesas**) |
| Página de escala | `/guitar/scales/a-minor-pentatonic` | Notas, graus, passos, semitons, nomes alternativos, "Chords in Scale" |
| Identificar acorde | `/guitar/identify-chord` | Clica notas no braço → acordes |
| Identificar escala | `/guitar/identify-scale` | Clica notas → escalas |
| "Só notas" | `/chords`, `/scales` | Mesmas ferramentas sem instrumento |
| Variações de URL | `/guitar/drop-d-tuning/chords`, `/guitar/left-handed/capo/scales`… | Combinações de afinação/canhoto/capo, cada uma com URL |
| Outros instrumentos | `/piano`, `/bass-guitar`, `/7-string-guitar`, `/ukulele`, `/banjo`… (16) | Mesmas 4 ferramentas |
| Metrônomo | `/metronome` | 40–280 BPM, tap tempo (tecla T), acento a cada 2–16 tempos |
| Bateria eletrônica | `/drum-machine` | Sequenciador por passos, kits rock/eletrônico/hip-hop/jazz, presets, link compartilhável |
| Modo escuro | `/dark-mode` | Página para ligar o tema escuro |

**Não existe:** progressões, campo harmônico/acordes no tom (só a lista "Chords in Scale"), ciclo das quintas, afinador, treino de ouvido, intervalos, arpejos, lições, glossário, músicas.

### 2.2 Interações

- **Seleção** [texto]: `<select>` de nota (12, A a G♯) + lista de tipos + botão **Go**. Opção **Accidental: Sharp / Flat** (♯ ou ♭) em todas as ferramentas.
- **Diagrama** [texto + código]: **braço horizontal com todas as notas escritas** em cada casa (21 casas no desktop, **10 no tablet, 6 no celular**, segundo `num_frets_*` no código). Acorde mostrado como **posições em formato de tab** (`x-3-2-0-1-0`, `x-3-5-5-5-3`, `8-10-10-9-8-8`…): 5 para C maior. **Não encontrei número de dedo** no HTML nem no JS (só uma checagem de "fingering" para descartar formas impossíveis). Não há diagrama vertical clássico.
- **Inversões** [texto]: "Slash Chords" (C, C/E, C/G) clicáveis.
- **Informação teórica** [texto]: nome, nome completo, notas, "nomes próprios (teoria)" (grafia correta, ex.: E♭ e não D♯), graus (`1, ♭3, 4, 5, ♭7`), **passos (`1½, W, W, 1½, W`) e semitons (`3, 2, 2, 3, 2`)**, abreviação e nomes alternativos (a pentatônica menor aparece também como "Yu" e "Sen-Yo").
- **Áudio** [texto + código]: controles **Strum / Notes / Stop**, volume de 0 a "max". Amostras MP3 por instrumento (`/audio/instrument/…mp3`) com Web Audio. "Strum" toca junto, "Notes" toca uma nota por vez. [não verificado] para cima/para baixo.
- **Afinações** [código]: **~45 predefinidas** + **afinação personalizada** (modal "Custom Tuning"). Inclui **Half Step Down (Mi♭)**, **Full Step Down**, **Drop D, Drop C♯, Drop C**, Open C/D/G/A, DADGAD, muitas afinações "de autor" (Admiral, Buzzard…) e teóricas (All Fourths, Major Third). Afinações graves de 7 cordas ficam na página `/7-string-guitar`. **Não tem Drop B na guitarra de 6** (só via Custom).
- **Capo** [texto]: de 1 a 14, recalcula tudo.
- **Canhoto** [texto]: **Handed: Right / Left** em todas as páginas de instrumento; também existe como URL (`/guitar/left-handed/...`).
- **Estado na URL** [código]: `history.pushState` reescreve a URL ao escolher acorde/escala, então qualquer combinação pode ser **compartilhada ou favoritada**. A bateria também gera link compartilhável.
- **Celular** [código]: viewport responsivo; o braço encolhe para 6 casas. Layout real [não verificado].
- **URLs/SEO** [código]: SEO programático pesado: o sitemap tem **25.183 URLs** (instrumento × afinação × canhoto × capo × ferramenta × acorde/escala). Ex.: `/guitar/chords/c-major`, `/guitar/scales/a-dorian`, `/guitar/drop-c-sharp-tuning/chords`. Título por página ("C Major Chord (Cmaj) - Guitar"), mas o conteúdo é quase só a ferramenta: pouco texto único.
- **Anúncios** [código]: **nenhum script de anúncio** encontrado; só Google Analytics (gtag) e botão "Tweet".

### 2.3 Pontos fortes para aproveitar

1. **Afinações + capo + personalizada** recalculando tudo, com Mi♭ e Drop C♯ incluídos.
2. **Accidental ♯/♭** e "nomes próprios" (grafia teórica correta): resolve o problema de enarmonia que o all-guitar-chords tem.
3. **Graus + passos + semitons** lado a lado na ficha da escala: ótimo para ensinar "por que" a escala soa assim.
4. **Estado na URL** (pushState): "me manda o link do acorde" funciona. Combina com a ideia de favoritos e com a comunidade.
5. **Escalas japonesas** (Iwato, Kumoi, Hirajoshi, In-Sen, Yo) e frígio dominante já catalogados: confirmam que vale ter isso no nosso site, **com o contexto J-rock que eles não dão**.
6. Interface limpa, **sem anúncios**, modo escuro.
7. **Bateria eletrônica** com presets: base para "tocar junto" com algo além do clique.

### 2.4 O que falta ou confunde um iniciante

- **Nenhum "como usar" de verdade**: uma frase por ferramenta ("Select a note and chord to explore shapes…"). Só o metrônomo e a bateria explicam os controles.
- **Sem número de dedo** e diagrama só como braço cheio de notas: o iniciante vê dezenas de letras e não sabe onde pôr a mão. A forma `x-3-2-0-1-0` pressupõe que ele já saiba ler tab.
- **Jargão sem explicação**: "proper names (music theory)", "W", "1½", "Lydian Augmented", "Bebop Dominant". Não há glossário.
- **Excesso de opções** de saída: 45 afinações (muitas obscuras) e 37 tipos de acorde num `<select>`, sem marcar "comece por estes".
- **Sem teoria aplicada**: não há progressões, campo harmônico, ciclo das quintas, intervalos, ouvido.
- **Sem afinador** e metrônomo só com "acento a cada N" (dá para simular 7/4, mas não 6/8 nem swing).
- **Botão "Go"** obrigatório depois de escolher: um passo extra que confunde (a pessoa escolhe e nada acontece).
- Lista "Chords in Scale" no HTML traz todos os tipos de todas as notas; o filtro do que cabe é feito em JS [não verificado visualmente], então sem JS a lista é enganosa.

### 2.5 Ideias para o nosso site

1. **Estado na URL** (`/acordes/mi/menor?afinacao=drop-d&canhoto=1`) para compartilhar e para a trilha abrir a ferramenta já filtrada ("Power chords abre Acordes já filtrado").
2. **Seletor ♯/♭ e grafia correta** (Mi♭ em Mi♭ maior, não Ré♯), com um "Como usar" explicando enarmonia (Drop C♯ = Drop D♭).
3. **Ficha da escala** com graus + semitons + **desenho do padrão de passos** (T–T–ST…) e nomes em português, mais "onde você ouve" (ex.: Hirajoshi/Kumoi no J-rock).
4. **Afinações em camadas**: "as 8 que você vai usar" em destaque (padrão, Mi♭, Ré padrão, Drop D, Drop C♯, Drop C, Drop B, Open G/D/E) e "todas" escondidas atrás de "mais afinações" + personalizada.
5. **Capo** junto com afinação (o PROMPT já lista "guia de capotraste" como sugestão; os dois sites mostram que é barato de fazer se o motor de acordes já recalcula por afinação).

---

## 3. Tabela comparativa

Legenda: ✅ tem · ⚠️ parcial · ❌ não tem · ? não verificado · **Plano** = o que o `PROMPT.md` prevê.

| Recurso | all-guitar-chords | chord.rocks | Shut Up & Play (plano) |
|---|---|---|---|
| Idioma | Inglês | Inglês | **Português** |
| "Como usar" por ferramenta | ✅ completo (passos, dica, erro comum) | ❌ (só metrônomo/bateria) | ✅ obrigatório |
| Teoria explicada para iniciante | ✅ boa, mas em inglês e sem contexto de estilo | ❌ só dados (graus, semitons) | ✅ + "o som" e músicas das playlists |
| Dicionário de acordes | ✅ 54 tipos × 12 | ✅ 37 tipos × 12 | ✅ (tríades → extensões, por família) |
| Várias digitações | ✅ 1–13 por acorde | ✅ ~5 (em formato tab) | ✅ |
| Número dos dedos | ✅ | ❌ (não encontrado) | ✅ |
| Diagrama vertical / horizontal | ✅ ambos | ⚠️ só horizontal (braço com notas) | definir (sugestão: ambos) |
| Mostrar dedos / notas / graus | ✅ botão Display | ⚠️ notas e graus em texto | ✅ |
| Inversões / acordes com baixo | ⚠️ explicado no identificador | ✅ slash chords clicáveis | ? (sugerido) |
| Áudio do acorde | ✅ Play, deslizar no celular, auto-som | ✅ Strum / Notes | ✅ palhetada ↓ e ↑, sincronizada |
| Palhetada para cima e para baixo | ? | ? | ✅ |
| Escalas | ✅ ~ dezenas, CAGED e 3NPS, Tab | ✅ ~75 (inclui japonesas), sem desenhos | ✅ CAGED + 3NPS, frígio/frígio dominante |
| Arpejos | ✅ | ❌ | ⚠️ (não listado; sugerir) |
| Identificador de acorde | ✅ | ✅ | ❌ (não listado; sugerir) |
| Identificador de escala | ✅ | ✅ | ❌ (não listado) |
| Acordes → escalas para solar | ✅ | ❌ | ❌ (sugerir no nível 3) |
| Campo harmônico / acordes no tom | ✅ | ⚠️ lista "Chords in Scale" | ✅ com funções T/SD/D |
| Progressões | ✅ conjuntos genéricos + blues | ❌ | ✅ + Royal Road, 丸サ, andaluza |
| Ciclo das quintas | ✅ (só sustenidos) | ❌ | ✅ interativo |
| Intervalos | ❌ (só no glossário) | ⚠️ graus/semitons na ficha | ✅ com músicas de referência |
| Treino de ouvido | ❌ | ❌ | ✅ quiz |
| Afinações | ⚠️ 16, **sem Mi♭ e Drop C♯** | ✅ ~45 + personalizada (sem Drop B em 6 cordas) | ✅ foco em afinações graves |
| 7 cordas | ❌ | ✅ página própria | ✅ opcional |
| Capo | ❌ | ✅ 1–14 | ⚠️ sugestão (guia de capotraste) |
| Notação ♯/♭ | ⚠️ só ♯ no ciclo | ✅ seletor | ✅ (sugerido, com enarmonia) |
| Modo canhoto | ✅ Settings | ✅ Right/Left + URL | ✅ salvo em localStorage |
| Afinador | ✅ microfone, auto + manual | ❌ | ✅ |
| Metrônomo | ⚠️ 2/4, 3/4, 4/4, sem swing | ⚠️ acento a cada 2–16, sem swing | ✅ compostos, irregulares, swing |
| Bateria / acompanhamento | ❌ | ✅ drum machine | ❌ (avaliar) |
| Técnicas (palm mute, bend…) | ❌ | ❌ | ✅ |
| Trilha de aprendizado / progresso | ❌ | ❌ | ✅ níveis + treino de hoje + diário |
| Músicas de exemplo | ⚠️ ~19 cifras clássicas | ❌ | ✅ das playlists (metal ao J-rock) |
| Glossário | ✅ com âncoras | ❌ | ⚠️ sugestão |
| Estado na URL / link compartilhável | ⚠️ páginas estáticas, ferramenta não | ✅ pushState em tudo | sugerir |
| Página por acorde (SEO) | ✅ `/chords/index/c/major` | ✅ `/guitar/chords/c-major` (25 mil URLs) | sugerir (`/acordes/do/maior`) |
| Anúncios | ⚠️ AdSense em todas as páginas | ✅ nenhum | ✅ nenhum (presumido) |
| Modo escuro / temas | ? | ✅ escuro | ✅ 6 temas |
| Celular | ✅ responsivo, gesto de palhetar, 1 nota por vez | ✅ responsivo, braço de 6 casas | ✅ prioridade |

## 4. Conclusão para a proposta de funcionalidades

- O **all-guitar-chords é o concorrente pedagógico** (já explica bem, em inglês); o **chord.rocks é o concorrente técnico** (afinações, capo, ♯/♭, URL, sem anúncios). Nenhum dos dois tem **trilha, treino de ouvido, técnicas, músicas atuais ou português**: é aí que o Shut Up & Play se diferencia.
- Itens que o PROMPT não lista e que os dois mostram ser valiosos: **identificador de acorde**, **arpejos**, **acordes → escalas**, **capo**, **seletor ♯/♭**, **estado na URL**. Sugiro levá-los para a lista "Sugestões para avaliar".
- Para o MVP, o motor de acordes precisa **recalcular por afinação desde o início**, porque é o requisito mais forte do PROMPT e exatamente onde o all-guitar-chords falha (sem Mi♭/Drop C♯).
- Pendências para quando houver navegador: confirmar visualmente os diagramas do chord.rocks (número de dedo), a quantidade e a posição dos anúncios do all-guitar-chords, o comportamento real no celular e se o áudio diferencia palhetada para cima e para baixo.
