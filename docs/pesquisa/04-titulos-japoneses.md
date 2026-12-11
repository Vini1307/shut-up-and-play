# 04 — Títulos japoneses da playlist jpop/jrock

Arquivo de dados: `docs/pesquisa/04-titulos-japoneses.csv` (uma linha por linha de `data/playlists/jpop_jrock.csv`, na mesma ordem).
Colunas: `csvOriginal, artist, titleOriginal, titleLatin, titleLatinOfficial, source, notes`.

> A playlist tem **77** faixas (e não 76): o cabeçalho não conta como faixa.

## Método

1. Separei cada linha do CSV em artista e título e normalizei o artista.
2. Busquei o lado que faltava: o kanji/kana para títulos só em romaji, e o romaji/inglês para títulos só em japonês. Fontes: Wikipedia JA/EN (discografias), Apple Music, Sony Music, j-lyric, UtaTen, Last.fm, LiveFans, KKBox, MusicBrainz e MyAnimeList.
3. **Romaji que já vinha no CSV** (exportado do streaming, com o romaji fornecido pela gravadora) foi tratado como oficial (`titleLatinOfficial = true`) quando o kanji correspondente foi confirmado.
4. **Romaji criado por mim** usa Hepburn simplificado **sem mácrons** (ex.: `Katsubo`, não `Katsubō`), no mesmo estilo dos exemplos do PROMPT (`Usseewa`, `Gunjo`), e fica marcado `titleLatinOfficial = false`. A forma com mácron aparece em `notes` quando ajuda.
5. Títulos ocidentais (ex.: Lemon, Sign, MIRROR, Remember Summer Days) ficam com `titleOriginal` vazio. Antes disso, conferi se o título oficial não era japonês. Exemplos que tinham original japonês: `炎 - homura`, `紅蓮華 - Gurenge`, `ポラリス - Polaris`, `ブルーバード - Blue Bird`, `フェイバリットボーイ - Favorite Boy`, `フライディ・チャイナタウン - Fly-Day Chinatown`.
6. Nenhum kanji foi inventado. Onde a fonte é secundária ou a leitura é dedutiva, isso está em `notes`.

## Decisões sobre nomes de artista

| No CSV | Decisão | Motivo |
|---|---|---|
| `C;ON` / `CiON` | **CiON** | O grupo mudou de nome de C;ON para CiON em 01/10/2024 (Wikipedia JA). Todas as 7 faixas foram unificadas. |
| `Junko Yagami · Junko Yagami · Junko Yagami` | **Junko Yagami** | Nome repetido por erro de exportação. |
| `【Ado】レディメイド` | **Ado** | Artista vinha embutido no título. |
| `YOASOBI · Ayase` | **YOASOBI** | Ayase é membro do YOASOBI, não um artista convidado. |
| `DAOKO · Kenshi Yonezu` | **DAOKO × Kenshi Yonezu** | Colaboração real; usei o `×` do lançamento oficial. |
| `miyuna` / `Miyuna` | **Miyuna** | Caixa unificada (estilização oficial em japonês: みゆな). |
| `ZUTOMAYO` | **ZUTOMAYO** | Segue o PROMPT (nome em JA: ずっと真夜中でいいのに。). |
| `Yui Nishio` | **Yui Nishio** | Estilização oficial em japonês: ゆいにしお. |
| `Yuna (CV:Sayaka Kanda)` | **Yuna (CV: Sayaka Kanda)** | Personagem de SAO Ordinal Scale; créditos em JA: ユナ(CV:神田沙也加). |
| `Sheena Ringo` | **Sheena Ringo** | Mantido como no streaming internacional (JA: 椎名林檎). |

## Contagem

- **59** confirmadas sem ressalva: kanji/kana e título latino verificados, ou título ocidental.
- **13** com romaji **não oficial** (Hepburn meu): 青い、濃い、橙色の日, 渇望, 黄昏のBAY CITY, 疑事無功, 微熱, セータカノッポさん, ペリカン号でどこまでも, 神様, 息を吸う ここで吸う 生きてく, ガムシャラ, ふわふわ, 奇術 e 跳ぶ、柔い緑光に乗って.
- **8** ainda incertas (três delas também estão na lista de romaji não oficial): ver a seção abaixo.

## Linhas ainda incertas (revisar antes de `verified: true`)

1. **Sheena Ringo – A Double Suicide**: o original seria 薄ら氷心中 (Usurai Shinjuu), mas só achei isso em fontes secundárias (Last.fm, site de tradução). Conferir no canal oficial.
2. **CiON – 疑事無功**: o título está confirmado, mas nenhuma fonte dá a leitura. Usei ぎじむこう (Giji Muko).
3. **Cö shu Nie – 跳ぶ、柔い緑光に乗って**: a leitura de 柔い (やわい?) e de 緑光 (りょっこう?) é incerta.
4. **Cö shu Nie – Maze -Begins-**: provavelmente é 迷路 ~序章~ (do 1º single 迷路, faixa 序章). A correspondência não está confirmada em fonte oficial.
5. **Phantom Siita – Meguru**: o kanji 輪廻る está confirmado. A leitura めぐる foi deduzida do romaji do streaming, sem furigana oficial.
6. **SIX LOUNGE – kitakaze**: a versão digital usa "kitakaze" e o CD usa "キタカゼ". Falta decidir qual é o título principal.
7. **the peggies – Love Trip (2019)**: o original "LOVE TRIP" é de 2016. Não achei fonte para a versão "(2019)".
8. **Yui Nishio – 息を吸う ここで吸う 生きてく**: há indícios de que tem relação com "Beautiful Day" (abertura de Shin no Nakama), mas nada confirmado.

Também precisam de escolha editorial, sem dúvida sobre os fatos:
- **ZUTOMAYO – お勉強しといてよ**: o streaming usa "Obenkyou Shitoiteyo" e o MV oficial usa "STUDY ME".
- **ZUTOMAYO – KUZURI**: o título japonês completo é クズリ念 (Kuzurinen); "KUZURI" é o título em inglês do MV.
