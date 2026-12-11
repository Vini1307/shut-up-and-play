# Shut Up & Play: Relatório da Etapa 1 (Pesquisa)

> **Nota posterior:** as decisões da §6 foram aprovadas e as correções do `07` foram aplicadas. **A fonte da verdade agora é o `PROMPT.md`**: este relatório fica como registro da pesquisa e pode estar desatualizado em detalhes (ex.: Psychosocial, Would?, Blue Bird, blues brasileiro, frígio dominante).

Data: 11/12/2026. Este arquivo resume os 6 relatórios desta pasta e termina com a **proposta de funcionalidades priorizada**, que precisa da sua aprovação antes de qualquer código.

| # | Arquivo | Tema |
|---|---|---|
| 01 | `01-sites-referencia.md` | Teardown do all-guitar-chords e do chord.rocks |
| 02 | `02-teoria-e-trilha.md` | Teoria do básico ao avançado, trilha revisada, critérios e "Treino de hoje" |
| 03 | `03-exemplos-ocidentais.md` | Verificação dos exemplos de rock, metal, blues e Prince |
| 04 | `04-titulos-japoneses.csv` / `.md` | 77 títulos japoneses no padrão YouTube Music |
| 05 | `05-exemplos-japoneses.md` | Verificação dos exemplos de J-rock, city pop e anisong |
| 06 | `06-design-e-stack.md` | Referências de design, alphaTab, tonal e demais bibliotecas |
| 07 | `07-verificacao-navegador.md` | Verificação no navegador (complementa e **corrige** 01, 03 e 05; o PROMPT.md já incorpora) |

---

## 1. Sites de referência: o que muda no plano

- **O all-guitar-chords já tem "How to Use", teoria e "erro comum" em cada ferramenta.** Ter um "Como usar" não basta para diferenciar o site. O que o diferencia é: **português**, **trilha de aprendizado**, **músicas das suas playlists**, **afinações baixas** e **treino de ouvido**.
- **O que copiar como padrão (sem copiar visual):**
  - Estrutura de página do all-guitar-chords: como usar → dica → teoria → tabela → erro comum → veja também.
  - Botão para alternar o que aparece nas bolinhas: dedos, notas ou graus.
  - Estado na URL do chord.rocks: todo acorde vira um link compartilhável.
  - Seletor ♯/♭ com a grafia correta das notas.
- **Lacunas dos dois sites, que viram oportunidade:**
  - Sem E♭ e Drop C♯ no all-guitar-chords.
  - Metrônomo sem swing e sem compassos irregulares.
  - Nenhum dos dois tem trilha, técnicas, exemplos de músicas ou treino de ouvido.
  - O chord.rocks não mostra número do dedo.
- **Pendência:** diagramas, áudio e layout no celular não foram vistos rodando. Na hora da busca havia dois navegadores Chrome conectados e eu não podia escolher um sem perguntar. Dá para conferir depois.

## 2. Trilha revisada (0–7)

As mudanças em relação ao PROMPT.md:

1. **Entram a escala maior, as tríades e a leitura de ritmo.** Elas faltavam, e o campo harmônico depende delas.
2. **O blues de 12 compassos desce para o nível 2**, como shuffle com power chords (mesma ordem do JustinGuitar).
3. **Hammer-on, pull-off e slide descem para o nível 2.** Bend e vibrato ficam no 3.
4. **O nível 6 vira dois:** **6 Peso** e **7 Harmonia avançada e ritmo**. O nível 7 recebe modos, 丸サ進行, acordes emprestados, modulação, 7/4 e 7/8.
5. **Drop C fica opcional já no nível 2.** É o mesmo desenho do Drop D e motiva quem curte as playlists.
6. **Intervalos e ouvido entram em todos os níveis**, ligados ao que a mão está tocando naquele nível.
7. **Critério para avançar:** 32 critérios, um por trilha em cada nível. Cada um tem BPM ou nota de quiz e só vale se for cumprido **em dois dias diferentes**.
8. **"Treino de hoje" de 15, 30 ou 60 minutos**, com os blocos baseados no FaChords.

A tabela completa está em `02-teoria-e-trilha.md` §2.2.

**Ajuste meu sobre o 02:** o nível 5 cita Kiss para o 7♯9, mas o 03 derrubou essa informação. O 7♯9 fica como desenho, com exemplo de fora da playlist (Hendrix, Purple Haze).

## 3. Exemplos verificados

Regra aplicada: **na dúvida, não use**. ✅ = duas fontes concordam.

### 3.1 Ocidentais: o que caiu ou mudou
| Item do PROMPT | Resultado |
|---|---|
| SOAD como frígio dominante | ❌ Sem fonte. Chop Suey! fica para Drop C (✅) |
| Pinch harmonic (Pantera/Gojira) | Trocar por **Cowboys From Hell** (Gojira ❌) |
| Tremolo picking (Sepultura) | ❌ Nenhuma música da playlist confirmou. Usar exemplo de fora da playlist. Territory serve para palm mute |
| Psychosocial = Drop B | ⚠️ Pode ser Drop A |
| Would? = Drop D♭ | ⚠️ Fontes dizem E♭ padrão |
| Kiss: E9 / 7♯9 | E9 = E7sus2 (mesmo desenho). 7♯9 sai |
| WMGGW: D/F♯ | Corrigir para **Am/F♯** |
| Electric Wizard / Crowbar / Acid Bath | ⚠️/❌: afinação mal documentada |

**Confirmados (✅):**
- **Blues:** Sweet Home Chicago, Pride and Joy, Red House, Hide Away, Stormy Monday.
- **Intro limpa → peso:** Cemetery Gates, Outside.
- **Clean no metal:** Voice of the Soul.
- **Prince:** Let's Go Crazy.
- **Extras da playlist:** Even Flow (Open D), Heart-Shaped Box (Drop D♭), My Own Summer (Drop C♯), Black, I Am the Highway, Down In A Hole, Mr. Brightside.

**Blues brasileiro:** são 4 candidatas, todas ⚠️ porque cada uma tem só uma cifra. As mais promissoras são Nuno Mindelis – *Back to Memphis* e André Christovam – *Genuíno Pedaço do Cristo*.

**Dados dos CSVs:**
- "Snot" é a faixa 1 de *Get Some* (1997).
- "Electric Wizard" é a faixa 7 de *Electric Wizard* (1994/95).

### 3.2 Japoneses: quase todos os candidatos originais caíram, e há substitutos
| Conceito | Era | Fica |
|---|---|---|
| Royal Road | Gurenge ❌, Lemon ❌, Blue Bird ⚠️ | **ホタルノヒカリ**, **IGNITE**, **群青**, **Sign** (pré-refrão) ✅ |
| 丸サ進行 | ZUTOMAYO, Fly-day Chinatown | **勘冴えて悔しいわ** ✅, **フライディ・チャイナタウン** ✅ (fórmula exata no refrão) |
| City pop 7M/9ª | 3 músicas | **Remember Summer Days** ✅, **4:00 A.M.** ✅. 黄昏のBAY CITY → "menor descendente" |
| Modulação no último refrão | Ikimonogakari/Aimer/LiSA ❌ | **群青** (B♭ → B) ✅ |
| Rock simples para iniciante | SHISHAMO/the peggies ❌ | **紅蓮華** (C–D–Em abertos) no nível 1; Sign no nível 4 |
| Mudança de andamento | unravel ❌ | **Sign** (74 → 178 BPM) ✅ |

**Observação:** nenhum exemplo japonês confirmou afinação drop ou solo pentatônico, porque os sites de cifra não registram isso. Esses conceitos usam os exemplos ocidentais.

### 3.3 Títulos japoneses (77 faixas)
| Resultado | Faixas |
|---|---|
| Confirmados | 59 |
| Romaji não oficial | 13 |
| Incertos (listados no 04) | 8 |

Correções principais:
- **C;ON → CiON:** o grupo mudou de nome em outubro de 2024.
- **Títulos que pareciam ocidentais são japoneses:** 紅蓮華, 炎, ブルーバード, フライディ・チャイナタウン.
- **KUZURI = クズリ念.**
- **Atenção:** os títulos dos artistas mais conhecidos vieram de conhecimento geral, sem busca nova. Conferir antes de `verified: true`.

## 4. Stack: o que se confirmou

| Item | Resultado |
|---|---|
| **tonal** 6.19 | ✅ Testado localmente. Cobre todos os acordes e escalas pedidos (incluindo frígio dominante e escalas japonesas) e o campo harmônico com T/SD/D. Pesa 24–46 KB gzip |
| Camada própria | Braço com N cordas, afinações, digitações/jogabilidade, CAGED/3NPS, canhoto, nomes PT (C7M, Dó), exibição ♯/♭, entrada brasileira de cifra. O tonal também mostra `VIm` onde deveria ser `vi`, e falta a escala "yo" |
| **alphaTab** | MPL-2.0, compatível com MIT sem modificar os arquivos dele. Pesa cerca de 1,6 MB com fonte e banco de sons. **Fora do MVP**: usar um `<Tab>` próprio (texto monoespaçado/SVG gerado no build, tocado pelo Tone.js) com formato próximo do alphaTex |
| Tone.js | Cerca de 62 KB. Samples tonejs-instruments em CC-BY (precisa de página de créditos). **A licença original da guitarra elétrica (Karoryfer) não foi confirmada**: conferir antes de publicar |
| wanakana | Não converte kanji. Cada música precisa de um campo `romaji`/`searchTerms` escrito à mão. A busca de músicas usa índice próprio; o Pagefind fica para as páginas |
| Motion | Usar `motion/mini` (3 KB) em vez do `motion/react` completo (56 KB) |
| React Aria | Cerca de 58 KB: usar só onde o HTML nativo não basta |
| View Transitions | Travar o botão de tema durante a transição. Reaplicar o tema em `astro:before-swap`. `transition:persist` mantém o metrônomo tocando entre páginas |

**Design, ideias aplicáveis:**
- Grade "bento" no painel da home.
- Rótulo pequeno sobre um título enorme e condensado (estilo pôster).
- Troca de tema em íris a partir do clique.
- Notas do braço acendendo em sequência.
- Granulado nos degradês sunburst com `feTurbulence` em SVG (cerca de 1 KB, sem o Grainient pago).

---

## 5. Proposta de funcionalidades priorizada

Critério de prioridade: o que um iniciante usa **na primeira semana** e o que **sustenta todo o resto** (motor de teoria e braço).

### MVP (marco 1): "dá para estudar de verdade"
**Fundação**
1. Projeto Astro + ilhas React + TS, Content Collections com Zod (músicas, conceitos e níveis), CI + deploy no GitHub Pages desde o dia 1.
2. **Motor de teoria** (tonal + camada própria) com testes primeiro: afinações com N cordas, geração de digitações, nomes em PT, ♯/♭.
3. **Componente único de braço** em SVG: vertical no celular, destro/canhoto, alternar dedos/notas/graus.
4. Temas (os 6 acabamentos, sem piscar na carga), tipografia própria, modo canhoto, reduzir animações e tamanho de fonte.
5. Áudio com Tone.js: acorde palhetado para baixo e para cima, sincronizado com a vibração das cordas, e aviso de "modo silencioso" no iPhone.

**Ferramentas**

6. **Acordes**: tríades, power chords, tétrades e sus/add, com várias digitações, fórmula, "som", "Como usar" e exemplos. Uma página por acorde (SEO), estado na URL e **recalculado para a afinação escolhida**.
7. **Afinações**: padrão, E♭, D, Drop D/C♯/C/B, Open G/D/E e 7 cordas como opção. Explica a enarmonia e mostra as músicas de cada uma.
8. **Afinador** (microfone) e **metrônomo** (compassos irregulares e compostos, swing) com Wake Lock.
9. **Músicas**: um arquivo por música (`verified: true`), páginas por música/artista e busca em kanji, kana ou romaji.
10. **Trilha níveis 0–2** com critérios e checkbox de progresso em `localStorage`.
11. **Home** com "Comece aqui" na primeira visita e painel simples nas seguintes.

### V1 (marco 2): teoria e solo
12. Escalas: braço inteiro + desenhos, pentatônica, blues, maior.
13. Intervalos, com áudio.
14. Técnicas, com `<Tab>` própria.
15. Seção Blues.
16. Treino de ouvido (intervalos e maior/menor).
17. Trilha níveis 3–4.
18. Campo harmônico e ciclo das quintas.
19. Transpositor/capotraste. O 02 recomenda tornar obrigatório.
20. "Treino de hoje" (15/30/60) e exportar/importar progresso.

### V2 (marco 3): cor e peso
21. Tétrades e extensões completas.
22. Royal Road e 丸サ進行 com exemplos.
23. Modos, menor harmônica e frígio dominante.
24. Trilha níveis 5–7.
25. Diário com gráfico de BPM.
26. PWA offline.
27. Home completa: acorde do dia e ilustrações com morph entre as 6 guitarras.

### Depois / avaliar
- Identificador de acorde (os dois concorrentes têm).
- Arpejos.
- "Acordes → escalas para solar".
- Treinador de notas no braço.
- Leitor de ritmo.
- Backing track em loop no campo harmônico.
- Glossário e favoritos.
- alphaTab.
- Giscus.

---

## 6. Decisões que preciso de você

1. **Aprova a trilha 0–7** (6 dividido em Peso + Harmonia avançada)?
2. **Aprova o escopo do MVP** acima (itens 1–11)? Em especial: Escalas e Campo harmônico ficam para o V1.
3. **alphaTab fora do MVP**, com `<Tab>` própria. Ok?
4. **Romaji "oficial":** trato como oficial o romaji que já vem do seu export do YouTube Music, mesmo sem outra fonte?
5. **お勉強しといてよ:** mostrar "Obenkyou Shitoiteyo" (streaming) ou "STUDY ME" (clipe oficial)?
6. **Pendências de verificação manual** (sites que bloqueiam acesso automático: Songsterr, Cifra Club, ChordWiki). Prefere que eu confira no seu Chrome (é só deixar um navegador conectado) ou deixa como `verified: false` por enquanto?
