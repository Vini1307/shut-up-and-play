# Pesquisa 08: carga das primeiras músicas verificadas

> Tarefa 5 do plano "Músicas". Data da coleta: 12/12/2026.
> Regra: cada música com `verified: true` tem pelo menos 2 fontes, abertas e lidas nesta tarefa, que concordam em tom e afinação. Songsterr conta como uma fonte só. Na dúvida, a música foi descartada (nenhum arquivo) ou ficou fora da carga.
> Sem letras: das cifras só foram lidos tom, afinação e acordes.

## Como cada site foi lido

| Site | Como abri | O que a página mostra |
|---|---|---|
| Ultimate Guitar (UG) | Download da página (HTTP) e leitura do bloco de dados da própria página | Campos "Tuning", "Key" e "Capo" da tab/cifra, nota e votos, e os acordes |
| Cifra Club | Chrome do usuário (o site bloqueia acesso automático) | Linha "Tom:" (com "forma de" quando a afinação é baixa), linha "Afinação:" quando não é a padrão, e o painel "Afinação" da página (Padrão, 1/2 tom abaixo…) |
| Songsterr | Chrome do usuário, tab principal (primeira da busca) | Afinação desenhada na pauta e, às vezes, uma nota "Tuning/Key" do autor |
| U-FRET | Download da página (HTTP); a letra foi descartada e só a sequência de acordes foi lida | Cifra no **tom original** (Capo 0 por padrão). O U-FRET não escreve "Key": o tom sai dos acordes, e por isso ele sempre foi pareado com uma fonte que diz o tom por escrito |
| J-Total Music | Download da página (HTTP) | Linha "Original Key / Capo / Play". Os acordes estão no tom do "Play" e foram transpostos pelo capo para comparar |
| ChordWiki | Chrome do usuário (o Cloudflare passou sozinho) | Linha "Key:" e os acordes |
| Guitar World, JustinGuitar | Download (Guitar World) e Chrome (JustinGuitar) | Texto da lição |

Observação sobre o **painel de afinação do Cifra Club**: ele só distingue padrão, meio tom e um tom abaixo. Em afinação drop ele continua dizendo "Padrão", e a afinação certa aparece numa linha "Afinação: …" no topo da cifra (caso de Everlong). Por isso só aceitei o painel como prova de afinação padrão quando a cifra não tinha linha "Afinação:".

Observação sobre **afinação nas cifras japonesas**: U-FRET, J-Total e ChordWiki não têm campo de afinação; a cifra é escrita para afinação padrão, no tom original, sem indicação de afinação baixa ou drop. A afinação `padrao` das músicas japonesas vem disso (as duas fontes, sem exceção).

## Músicas publicadas (`verified: true`): 21

Legenda da coluna "Confirma": **T** = tom, **A** = afinação, **P** = acordes do trecho em `progression`. Nenhuma música tem `strum`: nenhuma das fontes lidas mostra a batida por escrito.

### Rock, grunge (8)

| Arquivo | Tom (desenhos) / afinação | Fonte | Confirma |
|---|---|---|---|
| `nirvana--come-as-you-are` | F♯m / `d-padrao` (estúdio) | https://tabs.ultimate-guitar.com/tab/nirvana/come-as-you-are-chords-77621 | T (Key F#m), A (D G C F A D) |
| | | https://www.songsterr.com/a/wsa/nirvana-come-as-you-are-tab-s14 | A (pauta D G C F A D; "Tuning: Whole Step Down, Key: E minor"), T (soa Em = desenhos F♯m um tom abaixo) |
| `foo-fighters--everlong` | D / `drop-d` | https://www.cifraclub.com.br/foo-fighters/everlong/ | T (Tom: D), A (Afinação: D A D G B E) |
| | | https://tabs.ultimate-guitar.com/tab/foo-fighters/everlong-chords-1500265 | A (Drop D), T (acordes D, Bm, G; o campo Key está vazio) |
| `nirvana--smells-like-teen-spirit` | Fm / `padrao` | https://www.cifraclub.com.br/nirvana/smells-like-teen-spirit/ | T (Tom: Fm), A (painel Padrão, sem linha de afinação), riff F5–B♭5–A♭5–D♭5 |
| | | https://tabs.ultimate-guitar.com/tab/nirvana/smells-like-teen-spirit-chords-807883 | T (Key Fm), A (Standard). Usa capo 1 com desenhos de Em; soa no mesmo tom |
| `alice-in-chains--nutshell` | Em / `meio-tom-abaixo` | https://tabs.ultimate-guitar.com/tab/alice-in-chains/nutshell-chords-127561 | T (Key Em), A (Half-Step Down), acordes abertos Em7 G D Cadd9 |
| | | https://www.cifraclub.com.br/alice-in-chains/nutshell/ | T (Ebm com forma de Em), A (1/2 tom abaixo), acordes Em7 D C9 |
| `creed--one-last-breath` | D / `padrao` | https://tabs.ultimate-guitar.com/tab/creed/one-last-breath-chords-26891 | T (Key D), A (Standard), P (intro D A Bm G) |
| | | https://www.cifraclub.com.br/creed/one-last-breath/ | T (Tom: D), A (Padrão), P (intro D A Bm G) |
| `dire-straits--sultans-of-swing` | Dm / `padrao` | https://tabs.ultimate-guitar.com/tab/dire-straits/sultans-of-swing-chords-267976 | T (Key Dm), A (Standard), P (Dm C B♭ A) |
| | | https://www.cifraclub.com.br/dire-straits/sultans-of-swing/ | T (Tom: Dm), A (Padrão), P (Dm C B♭ A) |
| `audioslave--i-am-the-highway` | C / `padrao` | https://www.cifraclub.com.br/audioslave/i-am-the-highway/ | T (Tom: C), A (Padrão), P (intro C G Dm Am) |
| | | https://tabs.ultimate-guitar.com/tab/audioslave/i-am-the-highway-chords-42445 | A (Standard), P (intro C G Dm Am), T pelos acordes (campo Key vazio) |
| `ac-dc--back-in-black` (fora da playlist) | E / `padrao` | https://tabs.ultimate-guitar.com/tab/acdc/back-in-black-tabs-212065 | T (Key E), A (Standard) |
| | | https://www.cifraclub.com.br/ac-dc/back-in-black/ | T (Tom: E), A (Padrão), riff E5 D5 A5 |

### Blues (2)

| Arquivo | Tom / afinação | Fonte | Confirma |
|---|---|---|---|
| `stevie-ray-vaughan--pride-and-joy` (fora da playlist) | E / `meio-tom-abaixo` | https://www.guitarworld.com/lessons/how-play-stevie-ray-vaughans-pride-and-joy-sliding-chords | T (a parte é tocada "in E"), A ("tuned down a half step") |
| | | https://tabs.ultimate-guitar.com/tab/stevie-ray-vaughan-double-trouble/pride-and-joy-chords-1245692 | A (Half-Step Down), forma de 12 compassos E–A–B7 (T pelos acordes) |
| | | https://www.songsterr.com/a/wsa/stevie-ray-vaughan-double-trouble-pride-and-joy-tab-s240 | A (pauta D♯ G♯ C♯ F♯ A♯ D♯) |
| | | https://www.guitarworld.com/lessons/blues-power-texas-boogie-stevie-ray-and-shuffle | Conceito: o groove é um shuffle; é o tom da gravação do *Texas Flood* |
| `freddie-king--hide-away` (fora da playlist) | E / `padrao` | https://guitarworld.com/lessons/freddie-king-lesson-texas-blues-video-tab-andy-aledort-in-deep | T e conceito ("12-bar shuffle in E"); não fala de afinação |
| | | https://www.cifraclub.com.br/freddie-king/hide-away/ | T (Tom: E), A (painel Padrão, sem linha de afinação) |
| | | https://tabs.ultimate-guitar.com/tab/freddie-king/hide-away-tabs-402096 | A ("Tuning: Standard") |

### Japonesas: J-rock, J-pop, city pop, anisong (11)

Nas japonesas com ChordWiki (IGNITE, Sign, unravel), só o ChordWiki escreve o tom; o U-FRET confirma pelos acordes, que resolvem no tom sem dúvida de relativa (G♯dim–Am e F–G–Am em IGNITE; D no começo e no fim das frases de Sign; E♭–Fsus4–F–Gm em unravel).


| Arquivo | Tom / afinação | Fonte | Confirma |
|---|---|---|---|
| `lisa--gurenge` | Em / `padrao` | https://www.ufret.jp/song.php?data=50903 | P (abertura C D Em Bm C D Em); T pelos acordes: as frases terminam em Em, o que decide o conflito abaixo |
| | | https://music.j-total.net/data/040ri/017_LiSA/022.html | **Não confirma T**: escreve "Original Key：G" (a relativa maior), em **conflito** com o ChordWiki. Confirma A (capo 0, sem afinação alterada) e P (abertura C D Em Bm C D Em) |
| | | https://ja.chordwiki.org/wiki/%E7%B4%85%E8%93%AE%E8%8F%AF | T ("Key: Em"); com os acordes do U-FRET terminando em Em, o conflito com o J-Total fica resolvido a favor de Em; escreve a abertura com outros voicings (C69, Dsus4, Em7), por isso não serviu para P |
| `eir-aoi--ignite` | Am / `padrao` | https://www.ufret.jp/song.php?data=17320 | P (intro Fmaj7 G Em7 Am), T pelos acordes |
| | | https://ja.chordwiki.org/wiki/IGNITE | T ("Key: Am"), P (FM7 G Em7 Am) |
| `flow--sign` | D / `padrao` | https://www.ufret.jp/song.php?data=10910 | P (intro D A Bm F♯m G A Bm) |
| | | https://ja.chordwiki.org/wiki/Sign%EF%BC%88FLOW%EF%BC%89 | T ("Key: D"), P (mesma intro) |
| `ikimonogakari--hotarunohikari` | Dm / `padrao` | https://www.ufret.jp/song.php?data=5528 | Refrão B♭maj7 C Am7 Dm7 |
| | | https://music.j-total.net/data/002i/064_ikimonogakari/041.html | T ("Original Key：Dm / Capo：5 / Play：Am"); FM7 G Em7 Am com capo 5 = B♭maj7 C Am7 Dm |
| `ikimonogakari--blue-bird` | F♯m / `padrao` | https://www.ufret.jp/song.php?data=1367 | P (refrão Dmaj7 C♯7 F♯m Bm7) |
| | | https://music.j-total.net/data/002i/064_ikimonogakari/027.html | T ("Original Key：F#m / Capo：2 / Play：Em"); CM7 B7 Em Am7 com capo 2 = P |
| `kenshi-yonezu--lemon` | B / `padrao` | https://www.ufret.jp/song.php?data=41824 | P (G♯m F♯ E B) |
| | | https://music.j-total.net/data/038yo/019_yonezu_kenshi/005.html | T ("Original Key：B / Capo：4 / Play：G"); Em D C G com capo 4 = P |
| `yoasobi--gunjo` | B♭ / `padrao` | https://www.ufret.jp/song.php?data=69002 | Abertura D♯(=E♭) D Gm |
| | | https://ja.chordwiki.org/wiki/%E7%BE%A4%E9%9D%92%EF%BC%88YOASOBI%EF%BC%89 | T ("Key: Bb", depois "Key: B" no fim), abertura EbM7 D7 Gm |
| | | https://www.hooktheory.com/theorytab/view/yoasobi/gunjou | T ("B♭ Major" em verso, pré-refrão e refrão). Segunda fonte que escreve o tom, lida com WebFetch na revisão |
| `tk-from-ling-tosite-sigure--unravel` | Gm / `padrao` | https://www.ufret.jp/song.php?data=14589 | E♭maj7 Fsus4 F Gm |
| | | https://ja.chordwiki.org/wiki/unravel | T ("Key: Gm"), EbM7 Fsus4 F Gm7 |
| `ikimonogakari--netsujo-no-spectrum` (revisão) | Bm / `padrao` | https://music.j-total.net/data/002i/064_ikimonogakari/097.html | T ("Original Key：Bm / Capo：2 / Play：Am"); Am Dm7 G7 C com capo 2 = Bm Em7 A7 D |
| | | https://www.ufret.jp/song.php?data=18414 | Bm Em A D, C♯m7-5 F♯/A♯ Bm, Em F♯ Bm: o F♯ maior resolve em Bm, sem dúvida com Ré maior |
| `ado--usseewa` (revisão) | Bm / `padrao` | https://music.j-total.net/data/001a/129_Ado/001.html | T ("Original Key：Bm / Capo：2 / Play：Am"); Am F E7 Am com capo 2 = Bm G F♯7 Bm |
| | | https://www.ufret.jp/song.php?data=73689 | Bm, F♯ Bm, G F♯ Bm: V maior resolvendo no i menor |
| `daoko-kenshi-yonezu--uchiagehanabi` (revisão) | F♯ / `padrao` | https://music.j-total.net/data/016ta/057_DAOKO/001.html | T ("Original Key：F# / Capo：4 / Play：D"); G A Bm D com capo 4 = P |
| | | https://www.ufret.jp/song.php?data=38923 | P (loop B C♯ D♯m F♯, IV–V–vi–I, sempre voltando ao F♯) |

### Contagem

| Grupo | Músicas |
|---|---|
| Japonesas (J-rock/J-pop/city pop/anisong) | 11 |
| Rock/metal/grunge/punk/nu metal | 8 |
| Blues | 2 |
| **Total `verified: true`** | **21** |

## Rascunhos antigos corrigidos

- **Everlong**: ganhou Cifra Club + Ultimate Guitar (Drop D nas duas, Ré maior). Agora `verified: true`.
- **Come As You Are**: ganhou Ultimate Guitar + Songsterr (um tom abaixo nas duas). Agora `verified: true`, com `version: estudio`. **Correção do tom**: o rascunho dizia `Em` como "tom dos desenhos", mas Em é o tom que **soa**; o desenho é F♯m (o Ultimate Guitar diz Key F#m com D G C F A D, e o Songsterr diz Key E minor tocando um tom abaixo). A cifra do Cifra Club diz "1/2 tom abaixo" com outro arranjo (F♯m7(11)/E, A9); não usei como fonte. O próprio Songsterr lista o Unplugged em E♭ separado, o que explica a diferença: por isso a versão está marcada.
- **Gurenge**: as duas URLs foram reabertas e ganhou o ChordWiki (Key: Em) como terceira fonte, porque o J-Total escreve o tom como G (a relativa maior); a seção do exemplo passou de "refrão" para "frase de abertura", porque o C–D–Em–Bm / C–D–Em é a abertura da música nas duas fontes. O refrão de verdade tem um D♯dim de passagem.

## Candidatas descartadas e por quê

| Candidata | Motivo |
|---|---|
| Pearl Jam – Black | Tom diverge: UG diz E, Cifra Club diz Em |
| Nirvana – Heart-Shaped Box | Tom diverge: Cifra Club diz D, UG diz G♯m (cifra) e A♭ (tab) para os mesmos desenhos A5–F5–D5 |
| Alice In Chains – Down In A Hole | Tom diverge: UG diz A♭m (desenhos Am), Cifra Club diz B (forma de C) |
| Alice In Chains – Rooster | Arranjos diferentes: UG cifra com capo 1 em afinação padrão, Cifra Club meio tom abaixo em A |
| Alice In Chains – Would? | Tom diverge: UG B♭m, Cifra Club A♭ (forma de A) |
| Staind – Outside | Tom diverge: Cifra Club D♭ (forma de D), cifra do UG começa em E5 sem tom |
| Staind – It's Been Awhile | Tom diverge (UG Am, Cifra Club G) e a tab do UG diz Drop D♭ |
| Sex Pistols – Anarchy In The UK | Só o Cifra Club diz o tom (G); a cifra do UG não diz e começa em outra ordem |
| System Of A Down – Chop Suey!, Toxicity, Aerials | Drop C confirmado (UG + Cifra Club), mas o tom diverge entre as fontes em todas |
| System Of A Down – Lonely Day | Afinação diverge: Cifra Club e tab do UG dizem Drop D♭, a cifra do UG diz meio tom abaixo |
| Slipknot – Duality | Tab do UG diz Drop B, mas o Cifra Club não mostra afinação e os acordes não batem |
| Sepultura – Territory | UG diz D padrão; Cifra Club diz Tom C sem afinação |
| Deftones – My Own Summer | Drop D♭ confirmado, mas o tom diverge (UG D♭, Cifra Club E) |
| The Killers – Mr. Brightside | Tom e afinação batem (D♭, meio tom abaixo), mas nenhum conceito dos níveis 0–2 cabe: a intro é arpejo nas casas 15–19 |
| Creed – Higher | Afinação diverge: tab do UG Drop D, cifra do UG padrão |
| Creed – My Own Prison, Godsmack – I Stand Alone, Nickelback – How You Remind Me, Paramore – Decode, Evanescence – Going Under, Staind – So Far Away, RHCP – Snow (Hey Oh), RHCP – Dark Necessities, Arctic Monkeys – A Certain Romance, Disturbed – Down With The Sickness, Three Days Grace – Pain | Tom ou afinação divergem entre UG e Cifra Club, ou uma das páginas não mostra o dado |
| Pearl Jam – Even Flow | Pesquisa 03: o Gossard usa Open D; as cifras dizem padrão |
| Soundgarden – Fell On Black Days, Death – Voice of the Soul, Audioslave – Show Me How To Live | Faltou a segunda fonte com o mesmo tom (o Cifra Club mostra tom diferente ou nenhum acorde) |
| Black Sabbath – Paranoid, Iron Man (fora da playlist) | Tom diverge entre UG e Cifra Club |
| Robert Johnson – Sweet Home Chicago | JustinGuitar diz "12-bar Blues in the key of E" com shuffle, e a cifra do UG é padrão em Mi, mas a lição não fala da afinação e o Songsterr só tem a versão dos Blues Brothers. Uma tab do UG ainda cita capo 1 na gravação. Na dúvida, fora |
| Jimi Hendrix – Red House | UG e Songsterr dizem meio tom abaixo, mas o Cifra Club (Tom B) mostra afinação padrão |
| B.B. King – The Thrill Is Gone, Muddy Waters – Hoochie Coochie Man | Tom diverge (Cifra Club D × cifra do UG em Bm; Cifra Club A × cifra do UG em E) |
| LiSA – ADAMAS, 炎 | O ChordWiki marca várias mudanças de tom; fiquei sem trecho simples com duas fontes |
| SHISHAMO, the peggies, 秒針を噛む, TAIDADA | Uma fonte só (pesquisa 05) ou conceito acima do nível 2 |
| 廻廻奇譚, 麗しき人 | Sem página no ChordWiki nem no J-Total; sem segunda fonte achada |
| ZUTOMAYO – 勘冴えて悔しいわ (era `verified: true`, agora rascunho `verified: false`) | Só o ChordWiki escreve o tom (F). O loop B♭–A7–Dm–F do U-FRET cabe também em Ré menor (A7–Dm é V–i). Não está no J-Total; o Hooktheory não tem a música (404 em hooktheory.com/theorytab/view/zutomayo/kan-saete-kuyashiiwa) |
| Yasuha – フライディ・チャイナタウン (era `verified: true`, agora rascunho `verified: false`) | As fontes escritas discordam: o ChordWiki diz Key A e o Hooktheory (https://hooktheory.com/theorytab/view/yasuha/flyday-chinatown) diz F♯ Minor em todas as seções. Não está no J-Total |
| Taeko Onuki – 4:00 A.M. (arquivo removido na revisão) | Tom confirmado (U-FRET + ChordWiki Key: B♭m, https://ja.chordwiki.org/wiki/4%3A00AM), mas o único exemplo usava "Acorde maior e menor" para um trecho de tétrades (G♭maj7–F7–B♭m7). Nenhum conceito dos níveis 0–2 cabe |
| Gary Moore – Still Got The Blues (arquivo removido na revisão) | Tom e afinação confirmados (UG + Cifra Club: Am, padrão), mas o trecho é de tétrades (Cmaj7, Fmaj7, Bm7♭5): "Acorde maior e menor" não serve e nenhum outro conceito dos níveis 0–2 cabe |

## Limites e pendências

- O **tom no U-FRET** não vem escrito; vem dos acordes no tom original. Em toda música japonesa publicada há uma fonte que escreve o tom (J-Total, ChordWiki ou Hooktheory); quando é só uma, os acordes do U-FRET precisam resolver no tom sem dúvida de relativa. Gurenge é o único caso de conflito entre fontes escritas (J-Total G × ChordWiki Em), resolvido pelos acordes.
- Em três músicas ocidentais (Everlong, I Am the Highway, Pride and Joy) uma das fontes não preenche o campo de tom; o tom vem dos acordes daquela página e do texto da outra fonte. Está anotado na linha.
- Várias músicas (11 arquivos publicados) usam o conceito **Acorde maior e menor** (nível 1): o trecho escolhido mistura acordes maiores e menores na mesma frase. Os conceitos de Royal Road, 丸サ e modulação ainda não existem no site.
- **Batida (`strum`)**: nenhuma fonte lida mostra a batida por escrito, então nenhuma música tem esse campo.
