# Pesquisa 07: Verificação no navegador (Chrome do usuário)

Data: 11/12/2026. Esta etapa resolve pendências dos relatórios 01, 03 e 05 que dependiam de sites que bloqueiam acesso automático. **Este arquivo é um complemento: os arquivos 00 a 06 não foram alterados.** As correções abaixo precisam ser levadas para eles.

## Acesso
| Site | Resultado |
|---|---|
| chord.rocks, all-guitar-chords | Abrem normalmente |
| Cifra Club | Abre. Mostra um pop-up de divulgação da "Cifragem" (dá para fechar) |
| Songsterr | Abre. A tab principal mostra a afinação na pauta |
| ChordWiki | Mostrou uma checagem do Cloudflare, que **passou sozinha**. Depois abre normalmente |

## 1. Sites de referência (o que o 01 marcou como "não verificado")
- **chord.rocks** (`/guitar/chords/a-minor`):
  - O braço é **horizontal**, com as 21 casas na tela, e as bolinhas mostram o **nome da nota** (não o dedo).
  - Seletores no topo: Tuning, Capo, Handed, Accidental e Volume, além dos botões Strum / Notes / Stop.
  - As digitações aparecem como botões no formato `x-0-2-2-1-0`.
  - O painel lateral mostra notas, "proper names", graus e abreviações.
  - **Confirma o 01**: sem número de dedo, e o braço inteiro cheio de notas assusta um iniciante.
- **all-guitar-chords** (`/chords/index/a/minor`):
  - O diagrama é **vertical**, de 4 casas, com o **número do dedo dentro da bolinha** e as cordas soltas/abafadas (X) em cima.
  - Cada variação traz um botão ▷ de áudio e **instruções em texto, dedo a dedo** ("Use your index finger…").
  - Tem 8 variações para Am.
  - **Esse é o formato a seguir no celular**: diagrama vertical, dedo na bolinha e instrução textual.
- **Ainda não verificado:** layout no celular (precisaria redimensionar a janela) e o áudio em si (o áudio não é capturável pela ferramenta).

## 2. Afinações (Songsterr, tab principal = a mais votada/oficial)
| Música | O que o Songsterr mostra | Resultado |
|---|---|---|
| Alice In Chains – Would? | **E♭ padrão** ("Tune down 1/2 step"), 92 BPM | ✅ **E♭ padrão**. Corrige o PROMPT, que dizia Drop D♭ |
| Slipknot – Psychosocial | **Drop A** (A E A D F♯ B), 135 BPM | ✅ **Drop A**, não Drop B. Corrigir o exemplo de "Drop B" no PROMPT |
| Pantera – Walk | **Drop D microafinado em A = 425 Hz** (fica entre Drop D e Drop C♯), compasso **12/8** | ⚠️ Explica o conflito das fontes. Ensinar como "afinação do Dimebag: entre E♭ e D". Ótimo exemplo de **12/8** |
| Pantera – This Love | E♭ padrão, com a nota "Tune between D♯ and E" | ⚠️ Mesmo caso: microafinação do Dimebag. Usar como "aprox. E♭" |
| Crowbar – …And Suffer As One | **B padrão** (B E A D F♯ B), 75 BPM, **compasso 7/8** | ✅ B padrão (2ª fonte). **Bônus**: exemplo de compasso irregular 7/8 no nível 7 |
| Acid Bath – Bleed Me an Ocean | **C padrão** (C F A♯ D♯ G C) | ✅ C padrão (2ª fonte) |
| Audioslave – Like a Stone | E padrão, intro limpa com pedal de vibrato | ⚠️ Só o Songsterr. Conflito com outras fontes; não usar para "afinação" |
| Stone Temple Pilots – Plush | E padrão | ⚠️ Só o Songsterr |
| Sepultura – Dead Embryonic Cells | Tab principal em **E padrão**, intro em palm mute a 210 BPM. Há várias versões de usuário (D, Drop C, B, E♭) | ❌ Afinação continua incerta e **a intro não é tremolo picking** (é palhetada em colcheias com palm mute). Manter a decisão: tremolo picking com exemplo de fora da playlist |

**Atenção:** o Songsterr tem dezenas de versões de usuário por música, com afinações diferentes. Só vale a tab principal (a primeira da busca), e mesmo ela é transcrição de usuário. Ela conta como **uma** fonte.

## 3. Exemplos japoneses (ChordWiki)
| Música | Resultado |
|---|---|
| いきものがかり – ブルーバード - Blue Bird | ChordWiki: Key F♯m, 152 BPM. Na **Bメロ** ("高鳴る鼓動に…"): **DM7–E/D–C♯m7–F♯m7** (IVmaj7–V/IV–iiim7–vim7). O interlúdio repete DM7–E/D–C♯m7–F♯m. **Concorda com o U-FRET** (E/D) e discorda do J-Total. → **2 fontes contra 1: ✅ Royal Road na Bメロ e no interlúdio.** O refrão (DM7–C♯7–F♯m7–Bm7) continua bom para "dominante secundária" |
| SHISHAMO – 忘れてやるもんか | Não existe no ChordWiki. Continua ⚠️ (1 fonte) |
| Junko Yagami – 黄昏のBAY CITY | Não existe no ChordWiki. A modulação continua ⚠️ (1 fonte) |

## 4. Decisão do usuário: descartar o que depende de ouvido

O usuário é iniciante e não consegue confirmar afinação ou tom de ouvido. Por isso tudo que dependia disso foi **descartado** (regra "na dúvida, não use"). Uma pessoa da comunidade pode reabrir qualquer item depois, por PR, se trouxer duas fontes.

| Item | Decisão |
|---|---|
| Planet Caravan, Like a Stone, Plush | ❌ Não usar como exemplo de **afinação**. Planet Caravan pode seguir como exemplo de "guitarra limpa no metal" sem citar a afinação |
| Blues brasileiro (Nuno Mindelis, André Christovam, Celso Blues Boy, Blues Etílicos) | ❌ Todas descartadas por ora. A seção Blues fica sem exemplo brasileiro até aparecer um com duas fontes |
| Ado – 罪と罰 (modulação) | ❌ Descartado |
| 黄昏のBAY CITY (modulação) | ❌ Descartado como modulação. **Continua ✅** como "progressão descendente em menor" (2 fontes) |
| 忘れてやるもんか (Royal Road) | ❌ Descartado (1 fonte) |
| Walk / This Love | Mantidos com afinação "aprox. E♭ (microafinação do Dimebag)". Isso não depende de ouvido: está escrito na tab |

## 5. Sugestão do usuário: Lamb of God – Laid to Rest (frígio dominante)

**Correção:** na primeira checagem olhei a faixa errada do Songsterr ("Extra Guitars", melodia da estrofe). O usuário mandou a faixa **Mark Morton (R), Rhythm Guitar**, que tem o **riff principal da intro**. Ela bate com outra transcrição que ele achou.

**Análise das notas do riff da intro** (Drop D, compassos 1 a 4 da tab principal do Songsterr):

| Corda/casa | Nota | Grau sobre Ré |
|---|---|---|
| 6ª solta (pedal) | Ré | 1 |
| 5ª casa 6 | Mi♭ | **♭2** |
| 6ª casa 4 / 4ª casa 4 | Fá♯ | **3 (maior)** |
| 6ª casa 5 / 4ª casa 5 | Sol | 4 |
| 6ª casa 7 / 4ª casa 7 | Lá | 5 |
| 6ª casa 8 / 4ª casa 8 | Si♭ | **♭6** |
| 5ª casa 3 / 6ª casa 10 | Dó | ♭7 |
| 5ª casa 8 (uma vez) | Fá | nota de passagem cromática |

O resultado é **Ré, Mi♭, Fá♯, Sol, Lá, Si♭, Dó** sobre o pedal de Ré solto. Esse é exatamente o **Ré frígio dominante** (5º modo de Sol menor harmônica). A assinatura do modo é o **♭2 junto com a terça maior** (Mi♭ e Fá♯), e os dois aparecem o tempo todo no riff.

| Ponto | Resultado | Fontes |
|---|---|---|
| Afinação | ✅ **Drop D** | Songsterr, Ultimate Guitar (oficial), Line 6 |
| Notas do riff | ✅ Duas transcrições batem | Songsterr (Rhythm Guitar, Mark Morton) e a tab enviada pelo usuário |
| Escala | ✅ **Ré frígio dominante**, por análise das notas, com o Fá como passagem | Análise própria sobre as transcrições. O estilo do Morton com essa escala é citado pela MusicRadar |
| Compasso | 12/8, cerca de 208 BPM | Songsterr |

**Decisão:** ✅ **usar como exemplo de frígio dominante** (riff da intro), **fora da playlist**. Nível 6. O texto do site deve dizer "riff da intro" e explicar o par Mi♭ + Fá♯. Também é ✅ para Drop D.
