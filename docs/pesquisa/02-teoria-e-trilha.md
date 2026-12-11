# Pesquisa 02 — Teoria aplicada à guitarra e revisão da trilha de aprendizado

Etapa 1, itens 2 e "Treino de hoje" do `PROMPT.md`. Documento de pesquisa: nada aqui foi implementado.

## 0. Fontes consultadas

| Fonte | O que foi usado | Observação |
|---|---|---|
| [GuitarOrb — Learning Guitar Roadmap](https://www.guitarorb.com/learning-guitar-roadmap/) | Mapa de habilidades: duas correntes paralelas (notas soltas e acordes), ordem aberto → power chord → pestana → acordes de cor; habilidades transversais (ritmo, notas no braço, leitura, ouvido) | Lido na íntegra. **Não traz BPM, tempo nem critério de avanço**: só "coordenação razoável" antes de solar |
| [FaChords — Guitar Practice Routine](https://www.fachords.com/guitar-practice-routine/) | Estrutura das rotinas de 15/30/60/120 min, princípios ("tocar não é treinar", flow, metrônomo em todo bloco, diário e gravação) | Lido na íntegra |
| JustinGuitar: [One Minute Changes, Stage 1](https://justinguitar.com/guitar-lessons/stage-1-one-minute-changes-bc-115), [Stage 1 Practice Schedule](https://justinguitar.com/guitar-lessons/stage-1-practice-schedule-bc-119), [Módulo de blues e improvisação](https://justinguitar.com/modules/blues-guitar-easy-improvisation), [fórum Grade 2](https://community.justinguitar.com/c/beginner-guitar-course-grade-two/41), [fórum Grade 3, módulo 22](https://community.justinguitar.com/c/beginner-guitar-course-grade-three/vibrato-explorer-framing-visualization/286), [E Shape Barre Chord Grips (intermediário)](https://justinguitar.com/guitar-lessons/IM-111) | Ordem do curso iniciante e meta de trocas de acordes | O site bloqueia leitura automática (HTTP 403); a ordem abaixo vem dos títulos das páginas e do fórum. Grade 2: **F no módulo 9**, **power chords + palm mute no 12**, **blues de 12 compassos + improvisação fácil no 13**. **Pestana só no fim do Grade 3 (módulo 22)**; desenhos E/A completos no curso intermediário. Meta: ≥ 40 trocas/min no início, **60 trocas/min** para encerrar o exercício |
| Hal Leonard Guitar Method, Livros 1–3 ([editora](https://www.halleonard.com/product/699040), [sinopse Livro 3](https://www.powells.com/book/hal-leonard-guitar-method-book-3-9780793511563)) | Ordem de método tradicional | Livro 1: afinação, notas na 1ª posição, C/G/G7/D/D7/A7/Em, ritmo até colcheias. Livro 2: **power chords, palm mute, pentatônica**. Livro 3: **pestana, Drop D, semicolcheias, escalas móveis** |
| Fender Play ([estrutura do currículo](https://lausd-instructor.fender.com/hc/en-us/articles/360043858892), [review Guitar World](https://guitarworld.com/reviews/fender-play-review)) | Modelo Caminho > Nível > Curso > Lição; aulas de habilidade intercaladas com músicas | Níveis 1–2: acordes simplificados e riffs; 3–5: acordes do estilo. A solo de rock começa pela pentatônica de Mi menor. Página de habilidades bloqueada (403) |

**Consenso entre as fontes**
1. Acordes abertos → power chords → pestana (todas as fontes). Power chord vem **junto ou logo depois** dos abertos. Pestana vem **bem depois**: fim do iniciante no Justin, Livro 3 na Hal Leonard.
2. O blues de 12 compassos entra **logo depois dos power chords**, como ritmo (Justin, módulos 12 → 13), e é o primeiro lugar para improvisar com a pentatônica.
3. Notas no braço começam pelas **cordas 6 e 5**, que são as tônicas dos power chords (GuitarOrb).
4. Ritmo, leitura, notas no braço e ouvido são **transversais**, não um nível. O GuitarOrb diz que ouvido é "da maior importância".

---

## 1. Teoria aplicada à guitarra, do básico ao avançado

Legenda das ferramentas do site: **Braço** (componente de braço/notas), **Acordes**, **Escalas**, **Intervalos**, **Ciclo** (ciclo das quintas), **Campo** (campo harmônico), **Afinações**, **Afinador**, **Metrônomo**, **Ouvido** (treino de ouvido), **Técnicas**, **Áudio**.
⚠️ = a ferramenta ainda não existe no `PROMPT.md` (ver §1.2).

| # | Tópico | Pré-requisitos | Ferramenta que ensina | Nível sugerido |
|---|---|---|---|---|
| T1 | Cordas soltas, casas, ler diagrama de acorde e tablatura | — | Braço (modo "o que é isso?"), Acordes | 0 |
| T2 | Pulso, compasso 4/4, semínima e colcheia ("1 e 2 e") | — | Metrônomo + ⚠️ Leitor rítmico | 0 |
| T3 | Notas naturais, tom e semitom, ♯/♭ e enarmonia (C♯ = D♭) | T1 | Braço, Afinações (Drop C♯ = Drop D♭) | 1 |
| T4 | Acorde maior × menor (som e desenho) | T1 | Acordes, Ouvido | 1 |
| T5 | Notas nas cordas 6 e 5 | T3 | ⚠️ Treinador de notas, Braço | 2 |
| T6 | Intervalo de 5ª justa e 8ª: o power chord (1–5–8) | T3, T5 | Intervalos, Acordes (filtro Power chords) | 2 |
| T7 | Afinações drop e graves: o que muda no desenho | T5, T6 | Afinações, Afinador | 2 (Drop D), 2–6 (mais graves) |
| T8 | Swing/shuffle e tercina | T2 | Metrônomo (swing) | 2–3 |
| T9 | Estrutura do blues de 12 compassos (I–IV–V) e acorde 7 como cor | T6, T8 | Campo (modo blues) ou ⚠️ Backing loop, Acordes | 2 (ritmo), 3 (com 7) |
| T10 | Pentatônica menor (desenho 1) e escala blues (♭5) | T3 | Escalas, Áudio | 3 |
| T11 | Intervalos da pentatônica (3m, 4J, 5J, 7m) e o nome de cada nota em graus | T6, T10 | Intervalos, Escalas (mostrar graus) | 3 |
| T12 | Escala maior: fórmula T–T–S–T–T–T–S | T3 | Escalas, Braço | 4 |
| T13 | Tríades: maior, menor, diminuta, aumentada (fórmulas) | T11, T12 | Acordes (aba Tríades), Intervalos | 4 |
| T14 | Pestana: desenhos de E e A como acordes móveis | T5, T13 | Acordes (filtro Pestana) | 4 |
| T15 | Campo harmônico maior, graus em romano, funções T/SD/D | T12, T13 | Campo | 4 |
| T16 | Tonalidade, armadura, relativo menor, ciclo das quintas | T12, T15 | Ciclo, Campo | 4 |
| T17 | Pentatônica maior e relativa (Sol maior = Mi menor) | T10, T16 | Escalas | 4 |
| T18 | Transposição e capotraste | T15, T16 | ⚠️ Transpositor / guia de capotraste (hoje "sugestão") | 4 |
| T19 | Tétrades: 7M, 7, m7, m7(♭5), 7º | T13, T15 | Acordes (aba Tétrades), Intervalos (7M × 7m) | 5 |
| T20 | Campo harmônico em tétrades; Royal Road (IV7M–V7–iii7–vi7) | T15, T19 | Campo | 5 |
| T21 | Sus2, sus4, add9 e acordes de 9ª | T13, T19 | Acordes (aba Suspensos/add, Extensões) | 5 |
| T22 | Semicolcheias e batida funk abafada | T2 | Metrônomo, Técnicas | 5 |
| T23 | CAGED: 5 desenhos de acorde ↔ 5 desenhos da pentatônica | T14, T17 | Escalas (filtro CAGED), Acordes | 5 |
| T24 | Arpejos de tríades e tétrades | T19, T23 | Escalas/Acordes (modo arpejo), Áudio | 5 |
| T25 | Menor natural, menor harmônica e por que o V vira maior (cadência andaluza) | T15, T16 | Escalas, Campo (modo menor) | 6 |
| T26 | Frígio e frígio dominante (5º modo da menor harmônica) | T25 | Escalas | 6 |
| T27 | Modos gregos a partir da escala maior e nota característica | T12, T15, T25 | Escalas (modo "comparar com a maior") | 7 |
| T28 | Dominantes secundárias (o III7 da progressão 丸サ / Just the Two of Us) | T19, T20 | Campo | 7 |
| T29 | Acordes emprestados e modulação (meio tom/tom no último refrão) | T16, T20 | Campo, Ciclo | 7 |
| T30 | Extensões 11ª e 13ª; 7♯9 ("acorde Hendrix") | T19, T21 | Acordes (aba Extensões) | 5 (7♯9 como desenho) / 7 (teoria) |
| T31 | Compassos irregulares e compostos (6/4, 7/4, 12/8) | T2, T8 | Metrônomo | 4 (6/4, 12/8) / 7 (7/4, 7/8) |

### 1.1 Observações sobre a ordem da teoria

- **Graus antes de tom.** Nomear notas por grau (1, ♭3, 5, ♭7) já no nível 3, na pentatônica, deixa as tríades e o campo harmônico do nível 4 quase automáticos. A pessoa já viu ♭3 e 5 dentro de uma escala que toca todo dia.
- **A escala maior não aparece em nenhum nível do `PROMPT.md`**, mas é pré-requisito do campo harmônico (nível 4). Ela precisa entrar explicitamente no nível 4, antes do campo.
- **Tríades também não aparecem na trilha**: estão só no dicionário de Acordes. Precisam vir antes do campo harmônico.
- **Ciclo das quintas**: no nível 4, só como mapa de armaduras e relativos. Como "motor de progressões" (ii–V–I, cadeia de dominantes de Still Got the Blues) ele faz mais sentido no nível 5, com tétrades.
- **Cadência andaluza** (i–♭VII–♭VI–V) está listada junto do campo maior, mas o V maior vem da menor harmônica. Ela deve ser ensinada no nível 6 (ou apresentada no 4 só como "receita", explicando o porquê no 6).
- **Just the Two of Us / 丸サ** (IV7M–III7–vi7–v7–I7) usa duas dominantes secundárias (III7 e I7) e um v menor emprestado. É tema avançado (nível 7), apesar de ser muito pedido.

### 1.2 Lacunas de ferramenta encontradas

1. **Treinador de notas no braço**: o GuitarOrb trata notas no braço como habilidade contínua, e os critérios dos níveis 2 e 4 dependem dela. Sugiro um quiz no componente de braço ("toque/clique Fá na corda 5"), cronometrado.
2. **Leitura rítmica**: o `PROMPT.md` cobre tab e diagrama, mas não figuras rítmicas. Tab sem ritmo é o motivo nº 1 de iniciante tocar riff "certo mas estranho". Sugiro um bloco simples (semínima, colcheia, pausa, tercina, semicolcheia) tocado pelo Metrônomo, sem partitura completa.
3. **Backing loop**: o Campo harmônico pode tocar a progressão escolhida em loop, com o Metrônomo e o swing. Isso vira a base para improvisar (GuitarOrb: "backing tracks"; FaChords: bloco de improvisação) sem precisar de áudio com direitos autorais.
4. **Transpositor/capotraste**: hoje está em "Sugestões para avaliar", mas entra naturalmente no nível 4. Recomendo promover para obrigatório (é barato depois que o Campo existe).
5. **Gravar-se** (opcional, MediaRecorder): o FaChords recomenda gravar para comparar progresso. Pode entrar no Diário numa fase posterior.

---

## 2. Revisão crítica da ordem 0–6 do `PROMPT.md`

### 2.1 Problemas encontrados

| # | Problema | Onde | Evidência |
|---|---|---|---|
| P1 | **Nível 3 está sobrecarregado**: pentatônica, escala blues, 12 compassos, acordes 7, shuffle, bend, vibrato, hammer-on/pull-off, slide e intervalos. São ~10 habilidades novas; os outros níveis têm 3–5 | Nível 3 | Justin divide isso em dois módulos (12 e 13) |
| P2 | **Blues de 12 compassos x pentatônica**: o `PROMPT.md` põe os dois juntos. A ordem certa é o **12 compassos como ritmo primeiro** (shuffle com power chords, riff 5–6) e a pentatônica **depois**, para improvisar por cima de algo que a pessoa já sente | Níveis 2–3 | Justin: módulo 12 (power chords) → 13 (blues + improvisação); Hal Leonard põe power chords e pentatônica no mesmo livro |
| P3 | **Pestana no nível 4 está no lugar certo**, depois dos power chords. Todas as fontes concordam. Falta um degrau intermediário: o **F "pequeno"/Fmaj7** (mini-pestana) no fim do nível 3, para a mão ir se acostumando | Nível 4 | Justin: F no Grade 2, módulo 9; pestana completa no fim do Grade 3 |
| P4 | **Intervalos só no nível 3 é tarde para o Ouvido e cedo demais para a Teoria em bloco.** Melhor espalhar: maior/menor (nível 1), 5J e 8ª (nível 2, que é o power chord), 3m/4J/7m (nível 3, que é a pentatônica), todos os simples (nível 4) | Todos | GuitarOrb: intervalos são a base da teoria de acordes; ouvido é transversal |
| P5 | **Leitura de ritmo não aparece**; tab só no nível 0. Semicolcheias (Teen Spirit, funk do Kiss) aparecem sem preparo | Níveis 0, 2, 5 | Hal Leonard: colcheia no Livro 1, semicolcheia no Livro 3 |
| P6 | **Escala maior e tríades ausentes** antes do campo harmônico | Nível 4 | Pré-requisito lógico (§1.1) |
| P7 | **Nível 6 é grande demais e mistura duas coisas**: "peso" (Drop C/B, palhetada rápida, menor harmônica, frígio) e, implicitamente, toda a harmonia avançada que o `PROMPT.md` lista em Campo harmônico/Acordes mas não põe em nenhum nível (modos, dominantes secundárias, 丸サ, empréstimo, modulação, 11ª/13ª, compassos irregulares) | Nível 6 | Sem lugar na trilha hoje |
| P8 | **Drop C/B no nível 6 é tarde demais** para quem ouve SOAD, Slipknot e Korn. Tecnicamente, Drop C é Drop D um tom abaixo: mesmo desenho de um dedo. Pode ser apresentado no nível 2 como "variação opcional". Ressalva: Drop B/A pede cordas mais grossas (ajuste da guitarra), então fica como opcional com aviso | Níveis 2/6 | Motivação do usuário (playlists) |
| P9 | **Exemplos do nível 1–2 com pegadinhas**: Come As You Are está em afinação 1 tom abaixo (o nível 1 precisa ensinar a afinar 1 tom abaixo no Afinador, ou aceitar tocar em afinação padrão sabendo que soa mais agudo). Teen Spirit tem batidas abafadas em semicolcheia entre os acordes: no nível 2, usar versão simplificada em colcheias. Walk tem levada com swing: encaixa melhor depois que o shuffle foi apresentado | Níveis 1–2 | A confirmar na verificação das músicas (outro documento) |
| P10 | **Dedilhado, técnica de mão direita sem palheta, não tem nível**, e Sultans of Swing (cadência andaluza + dedos) aparece como exemplo | — | Sugiro dedilhado simples no nível 4 (arpejos de acordes abertos) e a técnica completa no 6 |
| P11 | **Hammer-on/pull-off e slide** aparecem em riffs de nível 1–2, mas só são ensinados no nível 3. Podem subir para o nível 2 (são mais fáceis que bend) | Nível 3 | GuitarOrb trata essas técnicas como transversais às notas soltas |

### 2.2 Trilha revisada (0–7)

Resumo das mudanças: o nível 3 foi dividido (12 compassos como ritmo desce para o 2; técnicas de legato descem para o 2), a escala maior e as tríades entram no 4, e o antigo 6 vira **6 (Peso)** e **7 (Harmonia avançada e ritmo)**. Afinações graves aparecem cedo como opção.

| Nível | Nome | Acordes & Ritmo | Riffs & Solo | Teoria | Ouvido |
|---|---|---|---|---|---|
| 0 | Primeiros passos | Postura, segurar a palheta, batida em semínima e colcheia com metrônomo | Cromático 1-2-3-4 só para baixo | Partes da guitarra, cordas soltas, ler diagrama e tab, contar "1 e 2 e" | Usar o afinador; grave × agudo |
| 1 | Primeiros acordes e riffs | Em, Am, E, A, D, depois G e C (Dm opcional); one-minute changes; batida B–BC–CBC | Riffs em corda solta/grave; afinar 1 tom abaixo (Come As You Are) | Notas naturais, tom/semitom, ♯/♭ | Acorde maior × menor |
| 2 | Power chords, palm mute e shuffle | Power chords móveis (cordas 6 e 5), Drop D (Drop C opcional), **shuffle de 12 compassos com power chords (riff 5–6)** | Downpicking em colcheia, palm mute, **hammer-on, pull-off, slide** | Notas nas cordas 6 e 5; 5J e 8ª; o que é I–IV–V | 5J × 8ª × uníssono; "subiu ou desceu?" |
| 3 | Pentatônica, blues e primeiro solo | 12 compassos com A7/D7/E7 abertos, quick change, turnaround; F pequeno/Fmaj7 (prepara pestana) | Pentatônica menor desenho 1, escala blues, **bend e vibrato**, improvisar no 12 compassos (pergunta e resposta) | Graus da pentatônica (1, ♭3, 4, 5, ♭7); 3m, 4J, 7m | 3m × 3M × 4J × 5J; "quando o blues vai para o IV?" |
| 4 | Pestana e campo harmônico | Pestana desenhos E e A (maior/menor); I–V–vi–IV; 6/4 e 12/8 (Fell On Black Days, blues lento); dedilhado simples | Escala maior em 1 posição; pentatônica maior; pentatônica menor em outros tons | **Escala maior → tríades → campo harmônico** (funções T/SD/D); armaduras e relativo no ciclo; transposição e capotraste | Tríades (maior/menor/dim/aum); I–V–vi–IV × I–IV–V |
| 5 | Tétrades e cor | 7M, m7, 7, m7(♭5), sus2/sus4/add9, 9ª (funk/Prince), 7♯9 como desenho; Royal Road; **semicolcheias abafadas (funk)** | 5 desenhos da pentatônica ligados; arpejos de tétrades | Fórmulas das tétrades; campo em tétrades; CAGED; ciclo como motor (ii–V–I, cadeia de dominantes) | Tipos de tétrade (7M/7/m7/m7♭5) |
| 6 | Peso e escalas exóticas | Afinações graves (Drop C/B, 7 cordas opcional); chug em semicolcheia com palm mute; cadência andaluza | Palhetada alternada rápida, tremolo picking, pinch harmonic; menor harmônica, frígio, frígio dominante | Menor natural × harmônica (por que o V é maior); frígio × frígio dominante | Reconhecer menor natural/harmônica/frígio; 2m × 2M |
| 7 | Harmonia avançada e ritmo | Progressão 丸サ; acordes emprestados; modulação no último refrão; 11ª/13ª; 7/4 e 7/8 | Improviso modal (dórico, mixolídio); mirar notas do acorde nas trocas | 7 modos; dominantes secundárias; empréstimo modal; modulação | Modos × maior; "modulou meio tom ou um tom?" |

**Justificativa de cada mudança**

1. **Nível 0 ganha "contar colcheias"**: ritmo é transversal (GuitarOrb) e toda tab depois depende de saber contar (P5).
2. **Nível 1 introduz os acordes em dois blocos** (E/A/D/Em/Am, depois G/C), como o Justin, porque G e C são os desenhos mais abertos e difíceis. Também entra afinar 1 tom abaixo, para o riff de Come As You Are funcionar sem frustração (P9).
3. **12 compassos (como ritmo) desce para o nível 2**: é o uso mais natural do power chord e ensina shuffle antes da pentatônica (P2). Segue a ordem do Justin (módulos 12 → 13).
4. **Hammer-on, pull-off e slide descem para o 2**: aparecem nos riffs desse nível e são mais fáceis que bend/vibrato (P11). O nível 3 fica com bend e vibrato, que pedem ouvido para afinar.
5. **Drop C opcional no nível 2**: mesmo desenho do Drop D e alta motivação pelas playlists (P8). Drop B e 7 cordas ficam no 6 por exigirem troca de cordas.
6. **F pequeno/Fmaj7 no fim do 3**: degrau para a pestana, como o F no Grade 2 do Justin (P3).
7. **Escala maior e tríades antes do campo, no 4** (P6). Pentatônica maior entra aqui porque depende de entender relativo maior/menor.
8. **6/4 e 12/8 no nível 4**: só exigem contar, e o blues lento em 12/8 já foi ouvido no 3. 7/4 e 7/8, que exigem sentir agrupamentos irregulares, ficam no 7.
9. **Semicolcheias no 5**, junto do funk do Prince, que é onde elas são obrigatórias (P5).
10. **7♯9 como desenho no 5** (Kiss/Hendrix são do repertório), mas a teoria da extensão fica no 7.
11. **Antigo nível 6 dividido em 6 e 7** (P7): o 6 continua sendo "metal" (técnica de mão direita + escalas menores), e o 7 junta toda a harmonia que hoje não tem lugar. Cadência andaluza vai para o 6 porque depende da menor harmônica (§1.1).
12. **Intervalos e ouvido distribuídos em todos os níveis** (P4): cada nível treina de ouvido exatamente os intervalos que a mão está tocando.

### 2.3 Critério para avançar (um por trilha, por nível)

**Regras gerais (para todos os critérios)**
- Metrônomo ligado, no BPM indicado. "Sem parar" = sem pausa para olhar a mão nem recomeçar.
- Para valer, o critério de execução precisa ser cumprido **em dois dias diferentes**. Isso evita "passei por sorte" e segue a ideia do FaChords de só avançar quando sai "a tempo".
- Quiz de Teoria e Ouvido: avança automaticamente com ≥ 80% em 2 rodadas seguidas de 10 perguntas (≥ 90% no nível 0–1, que tem perguntas simples).
- BPM das músicas: usar % do andamento original quando a música for o critério; o número exato vem da verificação de cada música (outro documento da pesquisa).

| Nível | Acordes & Ritmo | Riffs & Solo | Teoria (quiz) | Ouvido (quiz) |
|---|---|---|---|---|
| 0 | Abafar as cordas e bater 4 compassos de colcheias para baixo, contando "1 e 2 e", **a 60 BPM** sem perder o tempo | Cromático 1-2-3-4 da corda 6 à 1 e de volta, 1 nota por clique, só palhetada para baixo, **a 60 BPM** sem parar | Nomear as 6 cordas soltas e ler 10 posições de tab (corda + casa): 9/10 | Afinar as 6 cordas com o Afinador em menos de 2 min; "a 2ª nota é mais aguda ou mais grave?": 9/10 |
| 1 | **Trocar Em → G 8 vezes sem parar a 60 BPM** (1 batida por tempo); one-minute changes com qualquer par do nível ≥ 30 trocas/min (meta do Justin: 60) | Riff em cordas graves (ex.: Come As You Are, simplificado) 4 vezes seguidas em colcheias **a 60 BPM** | "Quantos semitons de Mi a Sol?", "qual nota fica 1 tom acima de Si?": 9/10 | Acorde maior ou menor: 9/10 |
| 2 | Shuffle de 12 compassos em Lá com power chords (riff 5–6), 2 voltas sem parar **a 80 BPM** com swing do Metrônomo ligado | 1 minuto de colcheias só para baixo com palm mute na corda 6 solta **a 100 BPM**; trocar power chord entre corda 6 e 5 (ex.: E5 → A5 → G5 → D5) 4 voltas a 80 BPM | Notas das cordas 6 e 5 até a casa 12: 9/10, com no máximo 5 s por pergunta; "onde está a 5ª de Lá?" | Uníssono × 5J × 8ª: 8/10 |
| 3 | 12 compassos em Lá com A7/D7/E7 abertos, quick change e turnaround, 2 voltas em shuffle **a 70 BPM** | Pentatônica menor de Lá (desenho 1), subindo e descendo em colcheias com palhetada alternada **a 80 BPM**; bend de 1 tom afinado (conferido contra a nota-alvo no Áudio) 8 de 10; improvisar 2 voltas sobre o 12 compassos do backing loop **a 80 BPM** | "Qual o ♭7 de Mi?", "qual o IV7 de Lá?", graus da pentatônica: 8/10 | 3m × 3M × 4J × 5J: 8/10; "em qual compasso entrou o IV?": 8/10 |
| 4 | I–V–vi–IV com pestanas (ex.: G–D–Em–C nas formas de E e A), 1 acorde por compasso, 4 voltas **a 70 BPM**, todas as cordas soando (checagem corda a corda antes) | Escala maior de Sol em 1 posição, colcheias, subindo e descendo **a 80 BPM**; pentatônica menor em 3 tons diferentes a 80 BPM | Montar a escala maior de qualquer tom; "qual o V grau de Sol?", "qual acorde é o vi em Ré?", armaduras até 3♯/3♭: 8/10 | Tríade maior/menor/dim/aum: 8/10; I–V–vi–IV × I–IV–V: 8/10 |
| 5 | Royal Road em Ré com tétrades (G7M–A7–F♯m7–Bm7), 4 voltas **a 70 BPM**; 1 minuto de semicolcheias abafadas (funk) **a 80 BPM** | Ligar os 5 desenhos da pentatônica de Lá, da casa 5 à 17, em colcheias **a 70 BPM**; arpejos de 7M, m7 e 7 em 1 posição a 70 BPM | "Quais notas formam Cmaj7?", campo em tétrades, "qual desenho CAGED está na casa 3 para Dó?": 8/10 | 7M × 7 × m7 × m7(♭5): 8/10 |
| 6 | Chug em semicolcheias com palm mute numa afinação drop, alternando com power chord de um dedo, 4 compassos **a 100 BPM**; cadência andaluza (Am–G–F–E) 4 voltas a 80 BPM | Tremolo picking (palhetada alternada) em uma nota, 30 s em semicolcheias **a 120 BPM**; menor harmônica e frígio dominante em 1 posição, colcheias **a 90 BPM** | "Que nota muda da menor natural para a harmônica?", "frígio dominante de Mi começa em qual modo de qual escala?": 8/10 | Menor natural × harmônica × frígio: 8/10; 2m × 2M: 8/10 |
| 7 | Progressão 丸サ em Dó (Fmaj7–E7–Am7–Gm7–C7) 4 voltas **a 80 BPM**; padrão rítmico em 7/4 contando, 4 compassos a 80 BPM com acento no 1 | Improvisar 2 min sobre vamp dórico ou mixolídio do backing loop **a 90 BPM**, mirando a nota característica (6M no dórico, ♭7 no mixolídio) em cada compasso | Modos, dominantes secundárias, "de qual tom é emprestado o ♭VI?": 8/10 | Maior × mixolídio × dórico: 8/10; "modulou meio tom ou um tom?": 8/10 |

> Nota sobre os BPMs: são metas mínimas para avançar de nível, não a velocidade da música original. A ideia é "difícil, mas não frustrante": no nível seguinte a pessoa continua subindo o BPM do mesmo item no Treino de hoje, com o Diário registrando o progresso.

---

## 3. "Treino de hoje": estrutura dos blocos

### 3.1 Base (FaChords) e adaptação

O FaChords divide o treino em blocos cronometrados, cada um com **um único objetivo e metrônomo**:
- 15 min: aquecimento 5 / acordes 5 / mistura 5.
- 30 min: aquecimento 5 / escalas e acordes 15 / estilo e técnica 5 / música 5.
- 60 min: aquecimento 10 / acordes e teoria 10 / técnica 10 / música 15 / ouvido 15.

O `PROMPT.md` pede a ordem **aquecimento → acordes → técnica → música → ouvido**. Ela é a mesma do treino de 60 min do FaChords, então só os de 15 e 30 precisam de ajuste. O ouvido entra em todos porque o quiz é curto e é a trilha que mais se abandona. Para caber no tempo, a música alterna com a técnica nos treinos de 15 min.

### 3.2 Blocos propostos

**15 minutos** (padrão para nível 0–1)
| Tempo | Bloco | Conteúdo |
|---|---|---|
| 0:00–3:00 | Aquecimento | Cromático ou escala do nível, BPM confortável − 10% |
| 3:00–8:00 | Acordes & Ritmo | O item da trilha em foco (ex.: trocas Em → G), metrônomo no último BPM do Diário |
| 8:00–13:00 | Técnica **ou** Música (alterna por dia) | Dias ímpares: técnica/riff do nível; dias pares: trecho da música do nível |
| 13:00–15:00 | Ouvido | Quiz de 10 perguntas do nível |

**30 minutos**
| Tempo | Bloco | Conteúdo |
|---|---|---|
| 0:00–5:00 | Aquecimento | Escala do nível subindo e descendo |
| 5:00–13:00 | Acordes & Teoria aplicada | **Um tom por sessão** (FaChords): os acordes do campo/progressão daquele tom; quiz de teoria rápido no fim |
| 13:00–20:00 | Técnica / Riffs & Solo | Técnica do nível (palm mute, bend, alternada…) ou improviso no backing loop |
| 20:00–27:00 | Música | Trecho da música do nível (ou continuar a da sessão anterior) |
| 27:00–30:00 | Ouvido | Quiz do nível |

**60 minutos**
| Tempo | Bloco | Conteúdo |
|---|---|---|
| 0:00–10:00 | Aquecimento | Escalas com BPM subindo, em posições diferentes; últimos 2 min **sem olhar a mão** (FaChords) |
| 10:00–20:00 | Acordes & Teoria | Analisar as notas de cada acorde, inversões/desenhos novos; revisar os acordes que ainda travam |
| 20:00–30:00 | Técnica | Técnica do estilo: batidas (iniciante), downpicking/palm mute (metal), semicolcheias abafadas (funk) |
| 30:00–45:00 | Música | Repertório; nível ≥ 3: incluir improviso no backing loop |
| 45:00–55:00 | Ouvido | Quiz + tirar de ouvido um trecho curto (riff ou progressão) |
| 55:00–60:00 | Fechamento | Registrar no Diário o BPM alcançado e anotações; marcar critério cumprido |

> Desvio do FaChords no treino de 60 min: o ouvido passa de 15 para 10 min, e os 5 min restantes vão para o fechamento. Sem registro, o gráfico de BPM do Diário fica vazio, e o próprio FaChords recomenda o diário.

### 3.3 Regras de montagem (para o gerador)

1. **Conteúdo vem do nível atual** em cada trilha. Itens de nível anterior com critério já cumprido entram só no aquecimento, como revisão.
2. **Rotação de foco**: o bloco de técnica/música prioriza a trilha que está há mais dias sem treino ou que está mais atrasada em relação às outras. Isso mantém as quatro trilhas paralelas, como pede o `PROMPT.md`.
3. **BPM automático**: o bloco começa no último BPM limpo registrado no Diário. Sugestão na tela: depois de 3 repetições limpas, +4 BPM; depois de 2 erros seguidos, −10%. É o "comece devagar, aumente aos poucos, com o mínimo de erros" do FaChords.
4. **Um objetivo por bloco**, mostrado em letra grande ("Trocar Em → G a 64 BPM"), com timer e metrônomo embutidos e aviso sonoro na troca de bloco.
5. **Texto de "Como usar"**: "tocar não é treinar". O bloco de música é para trabalhar o trecho que ainda não sai, não para tocar a música inteira que já sai.

---

## 4. Resumo das recomendações

1. Trilha passa de 7 para **8 níveis (0–7)**: o antigo nível 6 vira "Peso" (6) + "Harmonia avançada e ritmo" (7).
2. **12 compassos como ritmo no nível 2**, antes da pentatônica; improvisação no 3.
3. **Pestana continua no 4** (consenso das fontes), com degrau no fim do 3 (F pequeno/Fmaj7).
4. **Escala maior e tríades** entram explicitamente no nível 4, antes do campo harmônico.
5. **Intervalos e ouvido em todos os níveis**, ligados ao que a mão toca (5J/8ª com power chord, 3m/4J/7m com pentatônica).
6. **Leitura rítmica** desde o nível 0; semicolcheias no 5.
7. **Drop C opcional no nível 2**; afinações que pedem troca de cordas ficam no 6.
8. Novas ferramentas: **treinador de notas no braço**, **leitor rítmico**, **backing loop no Campo**; promover **transpositor/capotraste** para obrigatório.
9. Critérios com BPM mínimo, cumpridos em 2 dias diferentes; quizzes com ≥ 80% em 2 rodadas.
10. Treino de hoje: 15/30/60 min seguindo o FaChords, com ouvido em todos os treinos e fechamento no Diário no de 60.
