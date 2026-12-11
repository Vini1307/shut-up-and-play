# Pesquisa 05: exemplos japoneses (J-rock, J-pop, city pop, anisong)

> Etapa 1, item 3 do `PROMPT.md`: verificar as linhas 🔎 japonesas da tabela "Exemplos baseados nas minhas playlists".
> Playlist usada: `data/playlists/jpop_jrock.csv`. Títulos no padrão de `04-titulos-japoneses.csv`.
> Data da coleta: 11/12/2026. Nenhuma letra foi copiada: só acordes, tom e estrutura.

## Como a pesquisa foi feita (e seus limites)

- **U-FRET (ufret.jp)**: baixei o JSON de cifra (`ufret_chord_datas`) de cada música e tirei a letra, ficando só com a sequência de acordes por bloco. Também rodei um script que procura dois padrões no tom de cada bloco:
  - **王道進行**: IV(maior)–V(maior)–iii(menor)–vi(menor), aceitando 7M, 7 e baixo invertido;
  - **início do 丸サ**: IV–III7–vi.

  O mesmo script compara blocos parecidos para achar **modulação** (um bloco igual a outro, só que transposto).
- **Tom original x capotraste**: o U-FRET guarda a cifra no **tom original** (Capo 0); a sugestão de capo (`kantan_key`) é só um botão da página. Conferi isso no J-Total, que mostra "Original Key / Capo / Play". Os tons bateram em todas as músicas que os dois sites têm: Gurenge, Lemon, Blue Bird e Hotarunohikari. **Todos os tons abaixo são os originais.** No J-Total, os acordes que aparecem na página estão no tom do "Play" e precisam ser transpostos pelo capo.
- **ChordWiki** bloqueia acesso automático (HTTP 403). Usei o que o buscador mostra da página (tom, BPM e acordes visíveis). Onde o ChordWiki é a 2ª fonte, isso está marcado como *(trecho via busca)*.
- **Hooktheory (TheoryTab)**: análise em graus feita pela comunidade, mas em geral cobre só uma ou duas seções.
- **Wikipedia JA (王道進行 / 丸サ進行)** e **nippon.com**: nenhuma das músicas da playlist aparece nas listas de exemplos desses artigos. Por isso a confirmação veio sempre da cifra, e não de uma lista pronta.
- **Regra "na dúvida, não use"**: só recebe ✅ o que tem **2 fontes independentes de acordes e tom** que concordam. Uma fonte só = ⚠️.
- Seções: Aメロ = verso, Bメロ = pré-refrão, サビ = refrão.

---

## 1. Royal Road / 王道進行 (IV–V–iii–vi; IVmaj7–V7–iiim7–vim7)

### 1.1 Linhas do PROMPT

| Música | Tom original | O que a cifra mostra | Seção | Fontes | Veredito |
|---|---|---|---|---|---|
| LiSA – 紅蓮華 - Gurenge | **Mi menor** (Sol maior), capo 0 | Refrão: **C–D–Em–Bm**, C–D–Em (= IV–V–vi–iii em Sol). A ordem é **vi–iii**, e não iii–vi. **Não é** 王道進行. | サビ (a música também abre com ele) | U-FRET #50903; J-Total LiSA/022 (Original Key G, Capo 0) | ❌ **descartar** para Royal Road. Reaproveitar: ver 7.1 (VI–VII–i em acordes abertos) |
| Ikimonogakari – ブルーバード - Blue Bird | **Fá♯ menor** (Lá maior) | Bメロ: U-FRET dá **Dmaj7–E/D–C♯m7–F♯m** (IVmaj7–V–iiim7–vim = 王道). O J-Total dá Dmaj7–(dim de passagem)–C♯m7–F♯m: **as fontes discordam no 2º acorde**. Refrão: **Dmaj7–C♯7–F♯m7–Bm7…** (IVmaj7–III7–vim7). Aqui as duas fontes concordam. | Bメロ (王道, incerto); サビ (IV–III7–vi, certo) | U-FRET #1367; J-Total ikimonogakari/027 (Original Key F♯m, Capo 2, Play Em) | ⚠️ **ajustar**: não usar como Royal Road. Usar o refrão como exemplo de **dominante secundária (III7 = V/vi)** e de "meio 丸サ" (IVmaj7–III7–vim7). Para Royal Road da Ikimonogakari, usar **Hotarunohikari** (1.2) |
| Kenshi Yonezu – Lemon | **Si maior** (Sol♯ menor) | Refrão: **E–B–F♯–G♯m** (IV–I–V–vi). Pré-refrão: ii–vi–V–I. Não há iii. Ponte em Lá♭ maior. | — | U-FRET #41824; J-Total yonezu_kenshi/005 (Original Key B, Capo 4, Play G); Hooktheory (diz explicitamente "No" para IV–V–iii–vi) | ❌ **descartar** (3 fontes) |

### 1.2 Substitutos da playlist (todos ✅)

| Música | Tom original | Progressão encontrada | Seção | Nível | Fontes |
|---|---|---|---|---|---|
| **Ikimonogakari – ホタルノヒカリ - Hotarunohikari** | **Ré menor** (Fá maior) | **B♭maj7–C–Am7–Dm7** = IVmaj7–V–iiim7–vim7. É a forma com tétrades do PROMPT, quase literal. | サビ (também na intro) | 5 (tétrades) | U-FRET #5528; J-Total ikimonogakari/041 (Original Key Dm, Capo 5, Play Am: Fmaj7–G–Em7–Am) |
| **Eir Aoi – IGNITE** | **Lá menor** (Dó maior) | **Fmaj7–G–Em7–Am** (o exemplo "em Dó" do próprio PROMPT), depois Fmaj7–G–Em7–G♯dim–Am | サビ e intro | 5 (ou 4 com tríades F–G–Em–Am) | U-FRET #17320; ChordWiki "IGNITE" (Key Am, 170 BPM, FM7 / G / Em7 / Am / G♯dim; trecho via busca) |
| **YOASOBI – 群青 - Gunjo** | **Si♭ maior** → **Si maior** no último refrão | **E♭–F–Dm–Gm** (Hooktheory: IV7–V7–iii7–vi) | サビ | 5 | U-FRET #69002; Hooktheory "GUNJOU" (refrão em B♭: IV7–V7–V4/2–iii7–vi…); ChordWiki (Key B♭ e depois Key B; trecho via busca) |
| **FLOW – Sign** | **Ré maior** | **G–A–F♯m–Bm**–Em–G–A (IV–V–iii–vi–ii–IV–V). Refrão: D–A–Bm–F♯m–G–D–A (progressão de Canon) | Bメロ (王道); サビ (Canon) | 4 (tríades com pestana em Bm e F♯m) | U-FRET #10910; ChordWiki "Sign（FLOW）" (Key D; trecho via busca). Há versões do Ultimate Guitar em Fá: são transposições, ignorar |

Candidato com só 1 fonte (⚠️, não usar ainda): **SHISHAMO – 忘れてやるもんか - Wasureteyarumonka**. No U-FRET #58371, o refrão é G–A–F♯m–Bm (王道 em Ré, tom de Si menor).

---

## 2. Just the Two of Us / 丸サ進行 (IVmaj7–III7–vim7–vm7–I7)

| Música | Tom original | Progressão encontrada | Seção | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|
| **ZUTOMAYO – 勘冴えて悔しいわ - Kan Saete Kuyashiiwa** | **Fá maior** (Ré menor) | **B♭(maj7)–A7–Dm(7)–Cm7–F** = IVmaj7–III7–vim7–vm7–I. É o 丸サ completo. O loop B♭–A7–Dm–F aparece na música inteira. | サビ (o bloco com o título); o loop também está na intro, na Aメロ e na Bメロ | 5 | U-FRET #52174 (B♭ escrito como A♯); ChordWiki (Key F, BbM7(9) / A7 / Dm7 / Cm7; trecho via busca) | ✅ **confirmado**. É **o** exemplo do ZUTOMAYO |
| ZUTOMAYO – 秒針を噛む - Byoushinwo Kamu | **Dó♯ menor** (Mi maior), 130 BPM | Só pedaços do 丸サ: A–G♯–C♯m (IV–III–vi, sem as 7ªs na cifra) e, no refrão, A–B–C♯m–Bm–E (IV–V–vi–**vm–I**). Não aparece o ciclo completo IV–III7–vi–vm–I. | Aメロ (IV–III–vi); サビ (vi–vm–I) | 5 | U-FRET #45032; ChordWiki (Key C♯m, BPM 130, Aadd9 / B7 / C♯m7 / G♯m7; trecho via busca) | ⚠️ **ajustar**: não chamar de 丸サ. Usar no conceito "harmonia/tensões" (ver 4) |
| ZUTOMAYO – TAIDADA | **Mi♭ menor** (Sol♭ maior) | Intro: **B(maj7)–A♯7–…–D♯m** (IVmaj7–III7–vi). O refrão do U-FRET vai para Sol menor (E♭maj7–D7–Dm7–Gm), mas o trecho do ChordWiki não confirma isso. | Intro (certo); サビ (incerto) | 5–6 | U-FRET #166191; ChordWiki (Key Ebm, BM7 / Bb7 / Ebm7; trecho via busca) | ⚠️ só como exemplo extra de IVmaj7–III7–vi na intro |
| **Yasuha – フライディ・チャイナタウン - Fly-Day Chinatown** | **Lá maior** (Fá♯ menor) | **Dmaj7–C♯7–F♯m–Em7–A7** = IVmaj7–III7–vim–vm7–I7. Exatamente a fórmula do PROMPT, um tom e meio acima do exemplo em Dó. | サビ (o bloco do gancho "Fly-day Chinatown"; repete no fim) | 5 | U-FRET #32382; ChordWiki (Key A, DM7 / C♯m7 / CM7 / Bm7; trecho via busca, que não mostra o C♯7) | ✅ **confirmado**: a progressão é inequívoca no U-FRET e o tom bate no ChordWiki. É o melhor exemplo "de livro" |

Achados extras (comentário, não linha nova):
- **Taeko Onuki – 4:00 A.M.** (1978): o refrão tem **G♭maj7–F7–B♭m7** (IVmaj7–III7–vim7 em Ré♭). É o "meio 丸サ" no city pop. Fontes na seção 3.
- **Sheena Ringo – 正しい街**: a Aメロ (em Mi menor) tem Em–D–Cmaj7–B7 (i–♭VII–♭VImaj7–V7). Não é 丸サ, apesar do Cmaj7–B7.

---

## 3. City pop: 7M, m7, 9ª

| Música | Tom original | Acordes / progressão | Seção | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|
| **Anri – Remember Summer Days** | **Mi maior** | Intro: **F♯m9 ↔ Emaj9** (com C♯sus4). Verso: E–C♯m–**Emaj7**–C♯m–F♯m–Faug–A–D♯m7(♭5). Pré-refrão: **Amaj7**–F♯m–G♯m–C♯m. | Intro (9ªs); Aメロ/Bメロ (7M) | 5 | U-FRET #31143; GuitarTabsExplorer (mesma harmonia em Dó: Dm9, Cmaj9, Cmaj7, Gsus4, Bm7♭5 = transposição de uma 3ª maior) | ✅ **confirmado** (as duas fontes mostram as mesmas qualidades de acorde; o tom original vem do U-FRET) |
| **Taeko Onuki – 4:00 A.M.** | **Si♭ menor** (Ré♭ maior), 104 BPM | Verso: B♭m–E♭7–G♭m7–B–D♭maj7–**F7(♭9)**. Refrão: **G♭maj7–F7–B♭m7** (+ Gm7♭5). Ponte: B♭m/A♭–**D♭9**–**E♭m9**–A♭6. | Toda a música; as 9ªs ficam na ponte | 5–6 | U-FRET #120762; ChordWiki "4:00AM" (Key B♭m, BPM 104; trecho via busca); UtaTen (arranjo de Ryuichi Sakamoto) | ✅ **confirmado** |
| Junko Yagami – 黄昏のBAY CITY - Tasogare no BAY CITY | **Ré menor**, 115 BPM | Refrão: **Dm–C–B♭–Am–Gm–A** (i–♭VII–♭VI–v–iv–V). **Quase só tríades.** | サビ | 4 | U-FRET #77188; Hooktheory (refrão em Ré menor, i–VII–VI–v–iv–V) | ⚠️ **ajustar**: **não serve** para "7M/m7/9ª" (as duas fontes mostram tríades). Usar em **"progressão descendente em menor"** (parente da cadência andaluza, ver 7.4). Para modulação, ver 5 |

---

## 4. Harmonia jazzística / tensões

| Música | Tom original | O que a cifra mostra | Seção | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|
| Sheena Ringo – 正しい街 - Tadashii Machi -Correct City- | **Mi maior** (com Aメロ em **Mi menor**), 90 BPM | Refrão: **E–G♯7–C♯m7–Cm7–Bm7–A–Am–B**: dominante secundária (G♯7 = V/vi), baixo cromático descendente (C♯m7–Cm7–Bm7) e **subdominante menor** (A → Am). Aメロ em Mi menor: Em–D–Cmaj7–B7 (troca de modo maior/menor paralelo). | サビ; Aメロ | 5 | U-FRET #1779; ChordWiki (Key E, BPM 90, com o Am depois do A; trecho via busca); artigo acadêmico de 石川伊織 (unii.repo.nii.ac.jp), que diz que a harmonia "é clássica: tríades principais e secundárias, com 6ª/7ª de passagem" | ⚠️ **ajustar o conceito**: **não é** harmonia jazzística nem de tensões. Usar em **"acordes emprestados (IVm) + dominante secundária + linha cromática no baixo"** |
| ZUTOMAYO – 秒針を噛む - Byoushinwo Kamu | **Dó♯ menor** (Mi maior) | **Aadd9**, B7, C♯m7, G♯m7 (ChordWiki). No refrão: **A–Am7–G♯m7–C♯m** (IV–**ivm7**–iiim7–vi, subdominante menor) e **Cdim** de passagem (A–Cdim–C♯m). | サビ (A–Am7–G♯m7) e Aメロ (A–Cdim–C♯m) | 5–6 | U-FRET #45032; ChordWiki (Key C♯m; trecho via busca) | ⚠️ **ajustar**: confirmado como **add9 + acorde emprestado (ivm7) + diminuto de passagem**. "Jazzístico" é exagero |

Melhores exemplos de **tensões reais** na playlist: **4:00 A.M.** (F7(♭9), D♭9, E♭m9) e **Remember Summer Days** (Emaj9, F♯m9). Os dois estão na seção 3 e confirmados.

---

## 5. Modulação no último refrão

| Artista do PROMPT | Músicas da playlist verificadas | Resultado | Veredito |
|---|---|---|---|
| Ikimonogakari | ブルーバード, ホタルノヒカリ, うるわしきひと, 熱情のスペクトラム | Nenhuma muda de tom no último refrão (U-FRET; o script não achou nenhum bloco transposto). 熱情のスペクトラム tem uma ponte com C–D–Bm–Em–F–B, mas o refrão final volta a Si menor. | ❌ descartar para este conceito |
| Aimer | 残響散歌 - Zankyosanka (Sol♯ menor, 171 BPM) | O último refrão está no mesmo tom dos outros (U-FRET #101685; ChordWiki Key G♯m sem "移調" — sem mudança de tom). | ❌ descartar |
| LiSA | 紅蓮華, ADAMAS, 炎 - homura | Gurenge e ADAMAS não modulam. Em 炎, o U-FRET mostra o verso em Si menor e o refrão um tom acima (Dó♯ menor/Mi), mas o ChordWiki só confirma "Key Bm". Fica com 1 fonte, e mesmo assim não é "último refrão". | ❌ descartar como exemplo de último refrão (炎 fica como candidato ⚠️ para "modulação entre verso e refrão") |

Substitutos da playlist:

| Música | Modulação | Seção | Nível | Fontes | Veredito |
|---|---|---|---|---|---|
| **YOASOBI – 群青 - Gunjo** | **Si♭ maior → Si maior** (+1 semitom). O refrão final (E–F♯–D♯m–G♯m…) é o refrão anterior meio tom acima. | Último refrão | 5 | U-FRET #69002 (o script achou o bloco transposto +1); ChordWiki (Key B♭ e depois uma seção "Key: B"; trecho via busca) | ✅ **confirmado**. Bônus: o mesmo refrão é Royal Road (1.2) |
| Junko Yagami – 黄昏のBAY CITY | **Ré menor → Mi menor** (+1 tom): os refrões finais (Em–D–C–Bm–Am–B) repetem o refrão em Dm um tom acima | Refrões finais/fade-out | 5 | U-FRET #77188 (script: bloco transposto +2). O Hooktheory só analisa o refrão em Dm e não cobre o final | ⚠️ 1 fonte. Conferir de ouvido antes de usar |
| Ado – 罪と罰 - Crime And Punishment (cover de Sheena Ringo) | Na versão original da Sheena, o U-FRET #7883 mostra a última parte **um tom acima** (Fm → Gm). **A playlist tem a versão da Ado**, cujo tom não achei em nenhuma fonte. | Final | 5 | Só U-FRET (versão Sheena) | ⚠️ não usar até confirmar o tom do cover da Ado |

---

## 6. Rock de banda com acordes simples (iniciante)

O nível 1 da trilha usa **acordes abertos** (Em, Am, E, A, D, G, C). Medi quantos acordes diferentes cada cifra usa e se precisa de pestana.

| Música | Tom original | O que a cifra mostra | Nível real | Fontes | Veredito |
|---|---|---|---|---|---|
| SHISHAMO – 明日も - Ashitamo | Ré♭ maior, 179 BPM | **29 acordes diferentes**, várias tétrades, e a ponte muda para Sol maior | 5 | U-FRET #36431; ChordWiki (Key D♭, BPM 179; trecho via busca) | ❌ descartar como "iniciante" |
| SHISHAMO – 僕に彼女ができたんだ - Bokuni Kanojyoga Dekitanda | Si♭ maior | Cromatismo B♭–B–Cm, 21 acordes | 4–5 | U-FRET #9550 (1 fonte) | ❌ descartar como "iniciante" |
| SHISHAMO – 忘れてやるもんか - Wasureteyarumonka | Si menor | Aメロ em loop **Em–F♯m–Bm**; 13 acordes no total | **4** (pestana) | U-FRET #58371 (1 fonte) | ⚠️ bom candidato de nível 4 (loop simples + Royal Road no refrão); falta a 2ª fonte |
| the peggies – センチメートル - Centimeter | Ré maior | D–F♯–Bm–Am…, com **Gm (iv), C (♭VII) e A♯/B♭ (♭VI)**: muito acorde emprestado | 5 | U-FRET #66312 (1 fonte) | ❌ descartar como "iniciante". ⚠️ candidato para "acordes emprestados" (1 fonte) |
| the peggies – 足跡 - Ashiato -Footprints- | Fá♯ menor (Lá maior) | Loop F♯m–E–D–A (vi–V–IV–I), mas com G♯m7♭5, D♯dim e C♯ | 4 | U-FRET #88228 (1 fonte) | ⚠️ o loop do verso é simples; o resto não é |
| FLOW – Sign | Ré maior | Só **9 acordes** (D, A, Bm, F♯m, G, Em + passagem cromática G♯–A–A♯–Bm) | **4** (Bm e F♯m com pestana) | U-FRET #10910; ChordWiki (Key D; trecho via busca) | ⚠️ **ajustar o nível**: ótimo, mas para o nível 4, não para iniciante absoluto |

Melhor substituto para **nível 1** na playlist: **LiSA – 紅蓮華 - Gurenge**. Ver 7.1.

---

## 7. Mudanças de andamento e ritmo complexo

| Música | O que as fontes dizem | Fontes | Veredito |
|---|---|---|---|
| TK from Ling tosite sigure – unravel | Sol menor, **4/4, 135 BPM**. Abertura **a cappella** e um interlúdio instrumental. **Nenhuma fonte documenta mudança de compasso ou de andamento.** (O Musicnotes lista um arranjo de piano em Mi♭ menor: é uma transposição.) | Wikipedia EN "Unravel (TK song)"; U-FRET #14589 (Gm: E♭maj7–F–Gm); KeyTune (135 BPM) | ⚠️ **ajustar o conceito**: descartar como "mudança de andamento/compasso" (na dúvida). Reaproveitar como **♭VI–♭VII–i em menor** (E♭maj7–Fsus4–F–Gm; Aメロ e refrão), nível 5 |
| Cö shu Nie – asphyxia | Hooktheory marca o refrão em **6/8** (a "300 BPM", ou seja, contando colcheias). Nenhuma outra fonte fala de compasso. | Hooktheory (6/8 só no refrão); KeyTune/AcousticBrainz (BPM 166/153, automático) | ⚠️ 6/8 com 1 fonte só. **Confirmado em outro conceito**: refrão **B♭(maj7)–C–C♯dim–Dm** (IV–V–♯V°–vi, **diminuto de passagem**), tom Fá maior/Ré menor. Duas fontes: U-FRET #42535 e Hooktheory. Nível 5 |
| **FLOW – Sign** (substituto) | **Introdução lenta e a cappella (BPM 74) → banda a 178 BPM** | ChordWiki (duas marcações: BPM=74 e BPM=178; trecho via busca); Karaoke-Version (tempo "variável", ~178 BPM, Ré maior, começa a cappella) | ✅ **confirmado** para "mudança de andamento". Ótimo para o metrônomo do site. Nível 4 |

---

## 8. Até 8 músicas extras da playlist, ligadas a conceitos do site

Só entram aqui as que têm 2 fontes. As de 1 fonte ficaram como ⚠️ nas seções acima.

| # | Conceito do site | Música | Tom | Trecho | Nível | Fontes | Status |
|---|---|---|---|---|---|---|---|
| 7.1 | **Primeiros acordes abertos / VI–VII–i em menor** | LiSA – 紅蓮華 - Gurenge | Mi menor | Refrão e abertura: **C–D–Em** (+ Bm). Verso: Em–D–C–D | 1 (C–D–Em); 4 com o Bm | U-FRET #50903; J-Total LiSA/022 | ✅ |
| 7.2 | **Royal Road com tétrades** | Ikimonogakari – ホタルノヒカリ - Hotarunohikari | Ré menor | Refrão: B♭maj7–C–Am7–Dm7 | 5 | U-FRET #5528; J-Total /041 | ✅ |
| 7.3 | **Royal Road (exemplo em Dó do PROMPT)** | Eir Aoi – IGNITE | Lá menor | Refrão: Fmaj7–G–Em7–Am | 4–5 | U-FRET #17320; ChordWiki | ✅ |
| 7.4 | **Progressão descendente em menor** (parente da andaluza) | Junko Yagami – 黄昏のBAY CITY | Ré menor | Refrão: Dm–C–B♭–Am–Gm–A | 4 | U-FRET #77188; Hooktheory | ✅ |
| 7.5 | **Modulação de meio tom no último refrão** + Royal Road | YOASOBI – 群青 - Gunjo | Si♭ → Si | Refrões; último refrão +1 semitom | 5 | U-FRET #69002; Hooktheory; ChordWiki | ✅ |
| 7.6 | **Mudança de andamento** + Royal Road na Bメロ + progressão de Canon | FLOW – Sign | Ré maior | Intro a cappella lenta → banda; Bメロ G–A–F♯m–Bm | 4 | U-FRET #10910; ChordWiki; Karaoke-Version | ✅ |
| 7.7 | **♭VI–♭VII–i** (som "épico" de anisong em menor) | TK from Ling tosite sigure – unravel | Sol menor | E♭maj7–Fsus4–F–Gm (verso/refrão) | 5 | U-FRET #14589; Wikipedia EN (tom Sol menor) | ✅ |
| 7.8 | **Diminuto de passagem** | Cö shu Nie – asphyxia | Fá maior / Ré menor | Refrão: B♭–C–C♯dim–Dm | 5 | U-FRET #42535; Hooktheory | ✅ |

Pedidos do briefing que **não** consegui cobrir com segurança:
- **Afinação baixa / drop / power chords**: nenhuma fonte de cifra japonesa consultada informa a afinação (o U-FRET só tem os botões "半音下げ" e "1音下げ", que são da ferramenta, não da música). Candidatos óbvios, como Ado – うっせぇわ e Cö shu Nie, ficam **sem verificação**. Para esses conceitos, usar os exemplos ocidentais (doc 03).
- **Solos de pentatônica**: cifras não mostram solo. Ficaria para tablaturas (Songsterr/UG), que não pesquisei aqui.

---

## 9. Resumo das linhas 🔎 (para atualizar a tabela do PROMPT)

| Linha do PROMPT | Decisão |
|---|---|
| Royal Road: Gurenge / Blue Bird / Lemon | ❌ Gurenge, ⚠️ Blue Bird, ❌ Lemon → **Hotarunohikari, IGNITE, 群青, Sign** |
| 丸サ: ZUTOMAYO / Fly-Day Chinatown | ✅ **勘冴えて悔しいわ** (ZUTOMAYO) e ✅ **Fly-Day Chinatown**; 秒針を噛む ⚠️ (só pedaços) |
| City pop 7M/m7/9ª | ✅ Remember Summer Days, ✅ 4:00 A.M., ⚠️ 黄昏のBAY CITY (trocar de conceito) |
| Jazz/tensões: Tadashii Machi / Byoushinwo Kamu | ⚠️ as duas mudam de conceito ("acordes emprestados / subdominante menor / diminuto de passagem"); para tensões, usar 4:00 A.M. e Remember Summer Days |
| Modulação no último refrão: Ikimonogakari, Aimer, LiSA | ❌ nenhuma música da playlist desses artistas modula no último refrão → ✅ **群青** (+1 semitom); ⚠️ 黄昏のBAY CITY (+1 tom, 1 fonte) |
| Rock simples p/ iniciante: SHISHAMO / the peggies / Sign | ❌/⚠️ nenhuma é de nível 1. Sign e 忘れてやるもんか são nível 4. Para nível 1: **Gurenge (C–D–Em)** |
| Andamento/ritmo: unravel / Cö shu Nie | ⚠️ não documentado → ✅ **Sign** (74 → 178 BPM); unravel e asphyxia mudam de conceito (7.7, 7.8) |

## Fontes (URLs)

- U-FRET (cifra no tom original): `https://www.ufret.jp/song.php?data=<id>` com os ids citados em cada linha (50903, 1367, 41824, 5528, 17320, 69002, 10910, 58371, 52174, 45032, 166191, 32382, 31143, 120762, 77188, 1779, 101685, 45544, 71531, 5180, 18414, 7883, 36431, 9550, 66312, 88228, 14589, 42535)
- J-Total Music: https://music.j-total.net/data/040ri/017_LiSA/022.html · https://music.j-total.net/data/038yo/019_yonezu_kenshi/005.html · https://music.j-total.net/data/002i/064_ikimonogakari/027.html · https://music.j-total.net/data/002i/064_ikimonogakari/041.html
- ChordWiki (trechos via busca): https://ja.chordwiki.org/wiki/勘冴えて悔しいわ · /wiki/秒針を噛む · /wiki/TAIDADA · /wiki/IGNITE · /wiki/Sign（FLOW） · /wiki/群青（YOASOBI） · /wiki/4:00AM · /wiki/正しい街 · /wiki/残響散歌 · /wiki/炎 · /wiki/明日も (SHISHAMO) · /wiki/フライディ・チャイナタウン
- Hooktheory: https://www.hooktheory.com/theorytab/view/yoasobi/gunjou · …/kenshi-yonezu/lemon · …/junko-yagami/tasogare-no-bay-city · …/co-shu-nie/asphyxia
- Wikipedia JA: https://ja.wikipedia.org/wiki/王道進行 · https://ja.wikipedia.org/wiki/丸サ進行 (definições; nenhuma música da playlist listada)
- nippon.com, "J-POPを席巻する「Just The Two of Us」コード進行を読み解く" (2021): https://www.nippon.com/ja/japan-topics/g01096/ (definição; sem músicas da playlist)
- Wikipedia EN, Unravel (TK song): https://en.wikipedia.org/wiki/Unravel_(TK_song)
- Karaoke-Version, Sign: https://www.karaoke-version.com/custombackingtrack/flow/sign.html
- GuitarTabsExplorer, Remember Summer Days: https://www.guitartabsexplorer.com/anri/remember-summer-days-chords
- 石川伊織 (artigo sobre Sheena Ringo): https://unii.repo.nii.ac.jp/record/436/files/09_41_0018.pdf
