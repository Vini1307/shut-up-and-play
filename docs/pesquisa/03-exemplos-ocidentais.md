# Pesquisa 03: verificação dos exemplos ocidentais (playlists, blues e Prince)

> Etapa 1, item 3 do `PROMPT.md`, só a parte ocidental (os títulos japoneses estão em `04-titulos-japoneses.md`).
> Data da coleta: 11/12/2026. Documento de pesquisa: nada aqui foi implementado.
> Sem letras: as cifras foram lidas só para extrair acordes, tom e afinação.

## Como a verificação foi feita (e seus limites)

- **Ultimate Guitar (UG)**: li os metadados (afinação, tom, nota e votos) e o início das tabs/cifras mais votadas de cada música. O número entre parênteses é `nota/votos` (ex.: UG 4,87/438). Tab de usuário com poucos votos conta como fonte fraca.
- **Wikipedia (EN)**: usada para tom, compasso, afinação e história quando o verbete traz esses dados (muitos citam partituras da Musicnotes).
- **Revistas e cursos**: Guitar World, MusicRadar, Guitar Player, Lick Library, JustinGuitar, Fender, Guitar.com, Hooktheory.
- **Songsterr: não consegui ler.** O site recusa acesso automatizado e pede explicitamente que não se contorne o bloqueio. Respeitei. Onde escrevo "conferir no Songsterr", é você quem abre no navegador ou no app.
- **Cifra Club também bloqueou** o acesso automatizado (HTTP 403). Para o blues brasileiro usei **cifras.com.br** e UG, que são cifras de usuário: fonte fraca.
- **Regra aplicada: "na dúvida, não use"**. ✅ = pelo menos 2 fontes concordam em tom/afinação/conceito. ⚠️ = dá para usar depois de mudar o que está indicado (ou falta uma checagem auditiva rápida). ❌ = não usar como está.
- **Afinação "sonora" × "escrita"**: em música com afinação baixa, a cifra é escrita com os desenhos da afinação padrão. Ex.: *Pride and Joy* é tocada "em Mi", mas soa em Mi♭. No site, guardar `key` como **tom dos desenhos** e mostrar o tom real ao lado.
- **Níveis** seguem a trilha do PROMPT: 0 primeiros passos · 1 acordes abertos · 2 power chords/palm mute/Drop D · 3 pentatônica/blues · 4 pestana/campo harmônico · 5 tétrades e cor · 6 peso e escalas exóticas.

---

## 1. Resumo dos vereditos

| Linha do PROMPT | Veredito | Em uma frase |
|---|---|---|
| Frígio dominante: SOAD – Chop Suey!, Forest | ❌ | Nenhuma fonte liga essas músicas ao frígio dominante; Chop Suey! é Sol menor com um acorde de F♯ meio tom abaixo |
| Intro limpa → peso: Cemetery Gates | ✅ | F♯m7–Asus2–E5–D6/9 limpo → A5–F5 distorcido |
| Intro limpa → peso: This Love | ⚠️ | O conceito está confirmado, mas a afinação diverge entre as fontes |
| Intro limpa → peso: Staind – Outside | ✅ | Versão de estúdio, meio tom abaixo |
| Pinch harmonics: Pantera (Dimebag) | ⚠️ | Funciona, mas usando **Cowboys From Hell**, e não This Love (lá são harmônicos naturais com alavanca) |
| Pinch harmonics: Gojira – Satan Is a Lawyer | ❌ | Não há fonte para o pinch nem para a afinação |
| Tremolo picking: Sepultura – Dead Embryonic Cells | ❌ | A afinação é incerta e nenhuma fonte confirma o tremolo |
| Tremolo picking: Sepultura – Territory | ⚠️ | Mudar o conceito para "D padrão + palm mute"; o tremolo não foi confirmado |
| Doom/sludge: Crowbar | ⚠️ | ...And Suffer As One em Si padrão (fontes fracas) |
| Doom/sludge: Acid Bath | ⚠️ | Bleed Me an Ocean em Dó padrão: é grave, mas não "extremamente grave" |
| Doom/sludge: Electric Wizard (música "Electric Wizard") | ❌ | Não há tab nem fonte de afinação para essa faixa |
| Guitarra limpa no metal: Death – Voice of the Soul | ✅ | Instrumental de violão, em D padrão |
| Guitarra limpa no metal: Pantera – Planet Caravan | ⚠️ | O conceito está ok; a afinação tem uma fonte só |
| Robert Johnson – Sweet Home Chicago | ✅ | Shuffle/boogie de 12 compassos com desenho em Mi |
| SRV – Pride and Joy | ✅ | Shuffle texano em Mi, meio tom abaixo |
| Hendrix – Red House | ✅ | Blues lento em 12/8, desenhos em Si, meio tom abaixo |
| Freddie King – Hide Away | ✅ | Shuffle de 12 compassos em Mi, afinação padrão |
| T-Bone Walker – Stormy Monday | ✅ | Sol, 12/8, acordes de 9ª (versão de 1947) |
| Blues brasileiro (4 artistas) | ⚠️ | Há bons candidatos, mas só com cifra de usuário: conferir de ouvido |
| Prince – Purple Rain (solo) | ⚠️ | Si♭ maior, bends longos; as fontes do solo são fracas |
| Prince – Kiss | ⚠️ | "E9" e "E7sus2" são o mesmo voicing (sem terça); o 7♯9 não foi confirmado |
| Prince – WMGGW Rock Hall 2004 | ⚠️ | A progressão certa é Am–Am/G–**Am/F♯**–Fmaj7, e não D/F♯ |
| Prince – When Doves Cry | ⚠️ | "Sem baixo" está confirmado; o "oitavador" não |
| Prince – Let's Go Crazy | ✅ | F♯ mixolídio, solo rápido (nível 6) |
| Álbuns de "Snot" e "Electric Wizard" | ✅ | *Get Some* (1997) e *Electric Wizard* (1994/95) |

---

## 2. Linhas 🔎 da tabela principal (playlist rock_geral)

| Conceito | Música – Artista | Tom (desenhos) | Afinação | Acordes / progressão | Trecho | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|---|---|
| Frígio dominante | Chop Suey! – System Of A Down | Sol menor | Drop C (C G C F A D) | Intro/refrão Gm–Am–F–E♭; verso **Gm ↔ F♯** | Verso (Gm–F♯) | — | UG tab 4,5/919 (Drop C); UG cifra 4,87/438; MusicRadar (história do *Toxicity*) | ❌ para frígio dominante. **Reaproveitar** como "acorde a meio tom abaixo da tônica" (Gm–F♯) no nível 6. O Drop C continua ✅ |
| Frígio dominante | Forest – System Of A Down | — | Drop C | Riff de power chords subindo cromaticamente | — | — | UG tab 4,78/45 (Gtr: C G C F A D); UG tab 4,29/12 | ❌. Não há fonte para a escala. O Drop C continua ✅ |
| Intro limpa em arpejo → peso | Cemetery Gates – Pantera | F♯ menor (eólio) | Padrão, ~¼ de tom abaixo (o disco *Cowboys From Hell* soa "baixo") | Intro/verso limpo **F♯m7–Asus2–E5–D6/9**; refrão **A5–F5**; pré-refrão F♯5–A5–E5–D5 | Intro e versos (limpo) → refrão (distorcido) | 4 | UG cifra 4,92/54; UG tab 3,96/120 ("tune 1/4 down"); UG tab 4,68/314 (mesmos desenhos de F♯m); Guitar World e Sweetwater (afinação de Dime "D♯ +40 cents") | ✅. A Lick Library diz "Mi menor natural" (provavelmente sobre o solo): divergência anotada |
| Intro limpa em arpejo → peso | This Love – Pantera | — (não confirmado) | **Diverge**: tabs dizem E♭ (meio tom abaixo); a Guitar World diz que, a partir do *Vulgar Display*, Dime tocava ~1 tom abaixo e ¼ abaixo disso | Arpejos limpos com flanger → refrão staccato pesado; MusicRadar: I–IV–V "emprestado do blues" | Intro/versos limpos → refrão | 4 | MusicRadar "5 songs" e "brilliance of This Love"; UG tab 4,53/84 (E♭); UG tab 4,36/15 (E♭) | ⚠️. Usar para o conceito, mas **sem afirmar a afinação** até conferir com afinador na gravação |
| Intro limpa em arpejo → peso | Outside – Staind (estúdio, *Break the Cycle*) | Mi (soa Mi♭) | Meio tom abaixo | Intro/verso limpo **E5–D5–G6–Asus2**; refrão distorcido E–G–D–A5 | Intro/verso limpo → refrão distorcido | 2 | UG cifra 4,84/1154 (meio tom abaixo); UG tab "Studio Version" 4,87/155 (indica Clean e Distortion por seção) | ✅. Avisar que a versão famosa ao vivo (com Fred Durst) é acústica |
| Pinch harmonics | Cowboys From Hell – Pantera (**substitui "Pantera (Dimebag)" genérico**) | Mi | Padrão, ~¼ de tom abaixo | Riff principal | Riff principal | 6 | Lick Library (usa o riff para treinar pinch harmonics); Guitar World "Riffer Madness" (o próprio Dime explica pinch harmonics); Sweetwater/Nick Bowcott (técnica) | ⚠️ → ✅ depois de trocar a música. **Não usar** This Love/Cemetery Gates como exemplo de pinch: os "gritos" ali são **harmônicos naturais + alavanca** (MusicRadar cita Dime). Alternativa: *Domination* (Lick Library cita os "squeals") |
| Pinch harmonics | Satan Is a Lawyer – Gojira | — | D padrão (1 tab, 6 votos) | — | — | — | UG tab 4,49/6 (álbum *Terra Incognita*, 2001); nenhuma revista fala da faixa | ❌. Substituir por Cowboys From Hell (acima) |
| Tremolo picking / thrash | Dead Embryonic Cells – Sepultura (*Arise*, 1991) | — | **Incerta**: o próprio autor da tab diz "uns dizem E♭, outros 1 tom abaixo"; a Invisible Oranges fala em "breakdown em Mi" | — | — | — | UG tab 4,58/15; Invisible Oranges; Wikipedia (*Arise*) | ❌. Sem fonte para o tremolo nem para a afinação. Conferir no Songsterr |
| Tremolo picking / thrash | Territory – Sepultura (*Chaos A.D.*, 1993) | Ré | **D padrão** (1 tom abaixo) | Intro em power chords deslizando; riff de corda solta com palm mute | Riff 3 (corda solta, palm mute) | 2 | UG tab 4,69/35 (D G C F A D); UG tab 4,3/5 (D); guitartabs.cc ("1 tom abaixo"); Wikipedia (*Chaos A.D.*: metade do disco em D padrão) | ⚠️. Ótimo para "D padrão + palm mute (groove/thrash)". O tremolo picking não foi confirmado |
| Afinação muito grave (doom/sludge) | ...And Suffer As One – Crowbar (*Odd Fellows Rest*, 1998) | Si | **Si padrão** (2½ tons abaixo) | Riff em power chords com corda solta | Intro/Riff A | 6 | UG tab 4,2/4 (B F♯ B E G♯ C♯); UG tab 0/0 ("tune to B"); Songsterr lista também uma versão de 7 cordas | ⚠️. As duas fontes concordam, mas são fracas. Confirmar com afinador |
| Afinação muito grave | Leave It Behind / REPULSIVE IN ITS SPLENDID BEAUTY – Crowbar | — | — | — | — | — | Sem tab no UG; o Songsterr lista uma "E standard" (provavelmente transposta) | ❌ |
| Afinação grave | Bleed Me an Ocean – Acid Bath | Si menor nos desenhos de uma cifra (não confirmado) | **Dó padrão** (C F B♭ E♭ G C) | Intro em power chords com cordas soltas | Intro e 1º verso | 6 | UG tab 4,78/27 (C padrão); discussão no Reddit r/AcidBath (Dó padrão, músicas usam cordas soltas); CustomsForge (C padrão) | ⚠️. Usar como **"Dó padrão"**, e não como "extremamente grave" (é a mesma altura do Drop C do SOAD) |
| Afinação grave | The Blue – Acid Bath | — | **Diverge**: Drop C × C padrão | — | — | — | UG (3 tabs discordam); Songsterr (títulos "Drop C") | ❌ |
| Afinação extremamente grave | Electric Wizard – Electric Wizard | — | Não encontrada | — | — | — | Sem tab no UG; Wikipedia só diz "detuned" | ❌. Fora da playlist há *Funeralopolis* (Si padrão segundo UG 4,88/45), mas é **uma fonte só** |
| Guitarra limpa/melódica no metal | Voice of the Soul – Death (*The Sound of Perseverance*, 1998) | Ré (corda D solta como pedal) | **D padrão** (1 tom abaixo) | Riff A limpo com hammer-ons sobre a corda solta + acordes | Música inteira (instrumental de violão + solo melódico) | 5 | UG tab 4,89/73 (D G C F A D); PaidTabs ("1 step down"); Wikipedia (instrumental "acoustic-driven") | ✅. Observação: o Songsterr tem uma versão em "Standard tuning" (provável adaptação) |
| Guitarra limpa/melódica no metal | Planet Caravan – Pantera (*Far Beyond Driven*, 1994; cover do Black Sabbath) | Mi menor (desenhos) | Não confirmada (uma tab diz meio tom abaixo) | **Em(9)** ↔ **Gmaj7/D**, limpo, repetido | Música inteira | 4 | UG tab 4,8/41; UG tab 4,38/38; Wikipedia/Loudwire (cover, violão e congas) | ⚠️. O conceito está confirmado; falta a 2ª fonte para a afinação |

### Notas

- **Frígio dominante.** Fontes gerais dizem que o SOAD "sequestrou a menor harmônica" (Loudwire), mas nenhuma liga Chop Suey! ou Forest a uma escala específica. A tab mais votada de Chop Suey! mostra o verso em **Gm–F♯**, e o F♯ maior não pertence nem a Sol menor harmônica nem a Sol frígio dominante. Não encontrei música da playlist com frígio dominante documentado. Pela regra do PROMPT, use um clássico de fora da playlist (e diga que é de fora), depois de verificar. Não indico nenhum aqui porque não verifiquei.
- **Pantera e afinação.** O Dimebag afinava "uns 40 cents abaixo" do padrão (Guitar World, Sweetwater). No *Cowboys From Hell* isso dá "padrão um pouco baixo". Do *Vulgar Display* em diante, a Guitar World diz D padrão um quarto de tom abaixo, citando *Walk* e *A New Level*. As tabs de This Love dizem E♭. Até alguém conferir com afinador, o site deve dizer "afinação grave, conferir com afinador" e nunca dar um valor exato.
- **Pinch × harmônico natural.** A MusicRadar cita o Dimebag dizendo que, nos "gritos" do solo de This Love, ele usa "só a alavanca e harmônicos naturais". Então This Love vai para a seção de alavanca/harmônicos naturais, e não para a de pinch.

---

## 3. Spot-check das linhas ✅ (tom/afinação)

| Linha | O que conferi | Resultado |
|---|---|---|
| Smells Like Teen Spirit | UG cifra 4364 votos e tab 3357 votos: afinação padrão, riff F–B♭–A♭–D♭ (Fá menor) | ✅ |
| Come As You Are | 3 tabs UG (2832/2014/1376 votos): **D G C F A D** (1 tom abaixo) | ✅ |
| Walk | UG tab 302 votos diz Drop D; Guitar World: D padrão ¼ de tom abaixo; MusicRadar: "logo abaixo de Ré", shuffle em 12/8 | ⚠️ O conceito (groove metal) está ok, mas **não afirmar a afinação** (as fontes divergem). Vale citar o 12/8 |
| Still Got the Blues | UG 860 votos: Lá menor, padrão | ✅ |
| Sultans of Swing | UG 5020 e 1441 votos: Ré menor, padrão | ✅ |
| Everlong | UG tab 1931 votos: Drop D | ✅ |
| Chop Suey!, Toxicity, Aerials (Drop C) | UG: C G C F A D em todas | ✅ |
| Duality (Drop B) | UG 291 e 241 votos: B F♯ B E G♯ C♯ | ✅ |
| Psychosocial (Drop B) | UG tab mais votada (229): **Drop A**; Guitar World/ESP: Drop B | ⚠️ As fontes divergem: usar só Duality como exemplo de Drop B |
| Korn (7 cordas, Lá padrão) | Tab de Blind: A D G C F A D; Freak On a Leash: tabs de 6 cordas "1 tom abaixo" (adaptação) | ✅ (citar A D G C F A D) |
| Rooster, Would?, Nutshell | UG: meio tom abaixo (E♭) nas três; Would? aparece como E♭ padrão, **não Drop D♭** | ✅ meio tom abaixo; ⚠️ não chamar Would? de Drop D♭ sem conferir |
| Fell On Black Days (6/4) | Wikipedia cita Cornell: "o riff é em seis"; UG: afinação padrão | ✅ |
| Snow (Hey Oh) | UG 1348 votos: padrão, Mi♭ menor | ✅ |
| Anarchy In The UK | UG: padrão | ✅ |
| Holiday in Cambodia | UG não informa a afinação | não verificado; conferir |

---

## 4. Blues (fora das playlists)

| Conceito | Música – Artista | Tom (desenhos) | Afinação | Acordes / progressão | Trecho | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|---|---|
| Shuffle de 12 compassos em Mi | Sweet Home Chicago – Robert Johnson (1936) | Mi | Padrão | E–A7–B7, turnaround nos compassos 11–12 | Introdução + 1º chorus | 3 | JustinGuitar (lição: versão fácil e original); UG cifra 4,58/209 (E5/A7/B7); Wikipedia (gravada em 23/11/1936, base de boogie) | ✅. Nota: as gravações de Robert Johnson podem soar mais agudas (a Guitar World diz que algumas foram aceleradas); ensinar "no desenho de Mi" |
| Shuffle texano, meio tom abaixo | Pride and Joy – Stevie Ray Vaughan (*Texas Flood*, 1983) | Mi (soa Mi♭) | Meio tom abaixo | E7–A7–B7, 12 compassos | Riff da intro + ritmo do verso | 3 (versão simplificada) / 5 (original) | Wikipedia ("Texas shuffle", 12 compassos, Mi escrito / Mi♭ soando); UG cifra 4,8/1215 e tab 4,78/481 (E♭) | ✅ |
| Blues lento (12/8) | Red House – Jimi Hendrix (1966/67) | Si (soa Si♭) | Meio tom abaixo | B7–E9–F♯9; começa com acorde diminuto | Intro de 4 compassos + 1º solo | 3–5 | Wikipedia (12/8, ~66 BPM, 12 compassos, desenhos em Si, Hendrix meio tom abaixo); UG cifra 4,74/189 (B7/E9/F♯9, E♭) | ✅ (também serve de exemplo de acorde de 9ª) |
| Instrumental clássico | Hide Away – Freddie King (gravada em 1960) | Mi | Padrão | 12 compassos em Mi, com seção de acorde diminuto e citação de *Peter Gunn* | Tema principal (cordas Si e Mi, hammer-ons na corda solta) | 4 | Guitar World/Andy Aledort ("shuffle de 12 compassos em Mi"); UG tab "Slowhand" 4,7/9 (padrão, shuffle ♩=134); Wikipedia (seções e influências) | ✅ |
| Acordes de 9ª no blues | Call It Stormy Monday – T-Bone Walker (**versão de 1947**) | Sol | Padrão | I–IV–V em 12 compassos com **acordes de 9ª** na guitarra | Acompanhamento dos versos | 5 | Wikipedia (Sol, 12/8, 66 BPM, "acordes de 9ª proeminentes", citando Duke Robillard); UG cifra 4,76/24 (Sol, mas grafada só com 7) | ✅. Avisar que a versão famosa da Allman Brothers usa outras substituições (♭III7, IVm7) |

### Blues brasileiro (pedido: 2–4 músicas)

Todas ⚠️: são boas candidatas, mas cada uma tem **só uma cifra de usuário** (cifras.com.br; a do UG para André Christovam é cópia da mesma cifra, com metadado de capo inconsistente). O Cifra Club bloqueou o acesso automatizado. **Ouvir e conferir o tom com afinador antes de marcar `verified: true`.**

| Conceito | Música – Artista | Tom provável | Afinação | Progressão | Nível | Fonte | Veredito |
|---|---|---|---|---|---|---|---|
| 12 compassos "de livro" | Back to Memphis – Nuno Mindelis | Lá | Padrão (não confirmado) | A7 ×4 · D7 ×2 · A7 ×2 · E7–D7–A7–E7 | 3 | cifras.com.br | ⚠️ Melhor candidata: forma clássica com turnaround no V |
| 12 compassos em Mi | Never Sell Your Soul – Nuno Mindelis | Mi | Padrão (não confirmado) | E7 ×4 · A7 ×2 · E7 ×2 · B7–A7–E7–B7 | 3 | cifras.com.br | ⚠️ |
| Blues menor (♭VI7–V7) | Genuíno Pedaço do Cristo – André Christovam | Sol menor | Padrão (não confirmado) | Gm7–E♭7–D7–Gm; Cm–Gm | 3–4 | cifras.com.br; UG (cópia) | ⚠️ Ótima para "blues menor" ao lado de The Thrill Is Gone |
| Rock com ♭VII (mixolídio) | Aumenta Que Isso Aí É Rock And Roll – Celso Blues Boy | Lá | Padrão (UG) | A–G–D (I–♭VII–IV); D7–A no refrão | 2 | cifras.com.br; UG 4,73/3 | ⚠️ Não é forma de blues: usar como "rock brasileiro com ♭VII". Para riff de pentatônica, *Mississipi* (G–B♭–C, uma cifra só) |

Blues Etílicos: só achei cifras fracas (*Cerveja*: E7–A; *Misty Mountain*: D–C). ❌ por enquanto.

---

## 5. Prince

| Conceito | Música | Tom | Afinação | Acordes / progressão | Trecho | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|---|---|
| Solo melódico com bends longos | Purple Rain (solo final) | Si♭ maior (solo na pentatônica de Sol menor = relativa) | Padrão | Sobre B♭sus2–Gm7–F–E♭ | Solo final | 5 | UG cifra 4,72/1272 (B♭); UG tab do solo 3,7/22 (bends nas casas 17–20); Lick Library (bends no solo, lição paga); fontes divergem sobre como descrever a escala | ⚠️. Progressão e tom estão ✅; a transcrição do solo é fraca. Conferir na lição da Lick Library ou num vídeo |
| Funk: semicolcheias + 9ª | Kiss (1986) | Lá (blues de 12 compassos) | Padrão | Abertura **E9 sem terça** (♭7–9–5) = o mesmo voicing que o UG chama de **E7sus2**; versos A7/D7 | Acorde da intro + ritmo do verso | 5 | MusicRadar ("E9", intervalos ♭7–9–5); UG cifra 4,75/647 (tom Lá, "E7sus2" xx-12-11-12-12); lições citadas no Google (12 compassos em Lá); Wikipedia (diz "Lá menor dórico", 112 BPM) | ⚠️. (1) Mostrar como "E9 (sem 3ª)" e explicar por que também se chama E7sus2. (2) **Tirar o 7♯9**: nenhuma fonte o confirma em Kiss. (3) Curiosidade confirmada pela Wikipedia: o "chop" que parece teclado é um violão com noise gate, e a música não tem baixo |
| Baixo descendente (clichê) + solo na pentatônica | While My Guitar Gently Weeps – Rock Hall 2004 (Petty, Lynne, Winwood, Dhani Harrison, Prince; 15/03/2004) | Lá menor | Padrão | **Am – Am/G – Am/F♯ – Fmaj7** (baixo A–G–F♯–F); depois Am–G–D–E | Solo final do Prince | 5 (progressão) / 6 (solo) | UG cifra "Prince" da versão de 2004, 4,84/275; UG cifra dos Beatles 4,87/9121 (o mesmo acorde grafado F♯m7(♭5)); UG tab do solo 4,82/84 (região da pentatônica de Lá menor, casas 12–17); Rolling Stone/Guitar Player (data e formação) | ⚠️. **Corrigir D/F♯ → Am/F♯** (= F♯m7(♭5)): D/F♯ tem Ré, e o acorde real tem Dó. Linha do CSV: "2021 Remaster …" é o vídeo reeditado dessa apresentação |
| Arranjo sem baixo / timbre | When Doves Cry (1984) | Lá menor | Padrão | Tabs divergem: Am–G–Em–F–G (UG 1113 votos) × Am–Dm/A–G–E7/G♯ (UG 193) | Intro com solo de guitarra | curiosidade | Wikipedia (sem baixo, Lá menor via Musicnotes, intro de guitarra solo); UG | ⚠️. Usar para "música sem baixo". **Tirar "oitavador"**: nenhuma fonte cita esse efeito. Não mostrar progressão |
| Solo rápido de rock | Let's Go Crazy (1984) | F♯ (mixolídio); o solo puxa para Si | Padrão | F♯–B (e C♯) | Solo final | 6 | Hooktheory (F♯ mixolídio); Guitar.com (riff em F♯, solo vai para Si maior); UG cifra 4,48/48 (F♯) | ✅ |

---

## 6. Linhas do CSV sem " - " (confirmação de álbum)

| Linha | Música | Álbum | Ano / selo | Posição | Fontes |
|---|---|---|---|---|---|
| `Snot` | "Snot" (Snot) | ***Get Some*** | 1997, Geffen (13 ou 27/05/1997: as fontes divergem) | Faixa 1 (3:23) | Wikipedia (*Get Some*); Spirit of Metal; Qobuz |
| `Electric Wizard` | "Electric Wizard" (Electric Wizard) | ***Electric Wizard*** (estreia) | 1994 (infobox) / 1995 (1º CD/LP), Rise Above | Faixa 7 (9:40) | Wikipedia (*Electric Wizard (album)*) |

---

## 7. Sugestões extras da playlist (até 10)

| Conceito | Música – Artista | Tom (desenhos) | Afinação | Acordes / progressão | Trecho | Nível | Fontes | Veredito |
|---|---|---|---|---|---|---|---|---|
| Afinação aberta (Open D) fora do blues | Even Flow – Pearl Jam | Ré maior | **Gossard em Open D (D A D F♯ A D)**, McCready em afinação padrão | Riff em Ré | Riff da intro | 5 | Wikipedia ("open D tuning" para Gossard; padrão para McCready; o disco soa ~¼ de tom acima); UG tab 4,68/111 (Gtr 1 em Open D) | ✅. Liga a seção de afinações abertas ao grunge |
| Drop D♭ + power chords de uma corda | Heart-Shaped Box – Nirvana | Lá (soa Lá♭) | **Drop D♭** (D♭ A♭ D♭ G♭ B♭ E♭) | A5–F5–D5 (e D7) | Riff da intro/verso | 2 | UG cifra 4,81/2064 e tab 4,7/1408 (Drop D♭); Fender (drop D, power chords, D7) | ✅. Bom par com Everlong (Drop D) para explicar "meio tom abaixo + drop" |
| Drop C♯ no nu metal | My Own Summer (Shove It) – Deftones | Ré♭ | **Drop C♯** (= Drop D♭) | Riff de power chords com slides | Riff da intro | 6 | UG tab 4,87/421; UG tab 4,81/32 ("drop D 1/2 step down"); guia de guitarras PMT (*Around the Fur* em Drop C♯) | ✅. Ótimo para a aula de enarmonia C♯/D♭ |
| Acordes abertos E e A com variações sus | Black – Pearl Jam | Mi | Padrão | E–Asus2 / E–A no verso; C–Em–D na parte B | Verso | 1 | UG cifra 4,88/7355; UG 4,87/1595; UG 4,78/900 | ✅ |
| Acordes abertos + arpejo add9 | I Am the Highway – Audioslave | Dó maior / Lá menor | Padrão | Intro C–G–Dm–Am; verso F–C–G–Am; arpejo Am(add9) | Intro | 1 | UG cifra 4,86/3330; UG 4,88/400; UG tab 4,69/98 (padrão) | ✅ |
| i–♭VII–IV (som dórico) | Down In A Hole – Alice In Chains | Lá menor (soa Lá♭ menor) | Meio tom abaixo | Am–G–D (repetido) | Intro/verso | 2 | UG cifra 4,89/2010 (versão Unplugged); UG 4,69/497 | ✅. Dizer qual versão: estúdio (*Dirt*) ou Unplugged |
| Arpejo com cordas soltas (let ring) | Mr. Brightside – The Killers | Ré (soa Ré♭) | Meio tom abaixo | Dsus2–Dmaj7sus2–G/A… (desenhos de Ré) | Riff da intro | 4 | UG tab 4,81/394 (meio tom abaixo, baseada na transcrição da Guitar World de abril/2005); UG cifra 4,88/9301 (capo 1, soa igual) | ✅ |
| Drop D + efeito Leslie | Black Hole Sun – Soundgarden | — | Drop D "um pouco acima" | Cifras discordam muito (efeito da afinação incomum) | Arpejos do verso (Leslie) | 5 | Wikipedia (drop D levemente acima; Leslie modelo 16; solo de Thayil na lista da Guitar World); UG tab 4,66/187 ("ligeiramente acima do drop D") | ⚠️. Usar só para afinação e timbre. **Compasso irregular não confirmado** (as fontes não falam disso); para 6/4 use Fell On Black Days |
| Pedal Whammy no solo | Like a Stone – Audioslave | Lá menor | **Diverge**: UG 4,82/305 diz meio tom abaixo; outra cifra diz padrão | Am–G–E(m7)–F… | Solo (~3:50) | 6 (timbre) | MusicRadar (solo com Whammy em ~3:50); UG cifras | ⚠️. Usar para efeitos; não afirmar a afinação |
| Acordes com baixo "caminhando" | Plush – Stone Temple Pilots | Sol maior | **Diverge**: cifra mais votada (4,83/1607) diz 1 tom abaixo; outras dizem padrão | G–D/F♯–F–C/E–E♭maj7–F… | Verso | 4 | Wikipedia (Sol maior pela Musicnotes, 116 BPM, acordes "ragtime"); UG cifras | ⚠️. A progressão é ótima para baixo descendente; confirmar a afinação |

---

## 8. Pendências para você (manual, no navegador)

1. **Songsterr** (o acesso automático é proibido pelo site): conferir a afinação de *Dead Embryonic Cells*, *...And Suffer As One*, *Bleed Me an Ocean* e *This Love*.
2. **Afinador na gravação** (10 segundos por música): This Love, Walk, Planet Caravan, Like a Stone, Plush, Psychosocial.
3. **Blues brasileiro**: ouvir as 4 candidatas da seção 4 e confirmar o tom.
4. **Frígio dominante**: escolher um exemplo de fora da playlist e verificar antes de usar.
5. **Tremolo picking**: nenhuma música da playlist ficou confirmada. Procurar um clássico de fora ou conferir Dead Embryonic Cells no Songsterr.

---

## 9. Fontes principais

- Ultimate Guitar: páginas de tab/cifra citadas pelo número de votos em cada linha (ex.: [Chop Suey! tab](https://tabs.ultimate-guitar.com/tab/system-of-a-down/chop-suey-tabs-2930), [Cemetery Gates chords](https://tabs.ultimate-guitar.com/tab/pantera/cemetery-gates-chords-1017502), [Outside tab](https://tabs.ultimate-guitar.com/tab/staind/outside-tabs-3060), [Kiss chords](https://tabs.ultimate-guitar.com/tab/prince/kiss-chords-322671), [WMGGW (Prince, 2004)](https://tabs.ultimate-guitar.com/tab/prince/while-my-guitar-gently-weeps-chords-2197839), [Territory](https://tabs.ultimate-guitar.com/tab/sepultura/territory-tabs-82576), [Voice of the Soul](https://tabs.ultimate-guitar.com/tab/death/voice-of-the-soul-tabs-51476), [Bleed Me an Ocean](https://tabs.ultimate-guitar.com/tab/acid-bath/bleed-me-an-ocean-tabs-469263), [...And Suffer As One](https://tabs.ultimate-guitar.com/tab/crowbar/and-suffer-as-one-tabs-744855))
- MusicRadar: [5 Dimebag songs](https://www.musicradar.com/news/5-songs-guitarists-need-to-hear-by-dimebag-darrell) · [This Love](https://www.musicradar.com/news/dimebag-darrell-pantera-this-love-guitar-song-story) · [Toxicity/Chop Suey!](https://www.musicradar.com/artists/its-radical-its-like-magic-i-get-chills-how-rick-rubins-philosophy-of-chance-led-system-of-a-down-to-the-first-metal-masterpiece-of-the-21st-century) · [4 Prince chords](https://www.musicradar.com/how-to/learn-4-prince-guitar-chords) · [5 Tom Morello songs](https://www.musicradar.com/news/5-songs-guitarists-need-to-hear-by-tom-morello)
- Guitar World: [Riffer Madness – harmônicos](https://www.guitarworld.com/lessons/riffer-madness-dimebag-darrell-harmonics-part-1) · [10 Commandments Dimebag pt. 2](https://guitarworld.com/lessons/guitar-strength-10-commandments-playing-guitar-style-dimebag-darrell-part-2) · [Freddie King in deep](https://guitarworld.com/lessons/freddie-king-lesson-texas-blues-video-tab-andy-aledort-in-deep)
- Lick Library: [Cowboys From Hell](https://www.licklibrary.com/learn/lessons/pantera/pantera-cowboys-from-hell) · [Domination](https://licklibrary.com/learn/lessons/pantera/domination) · [Cemetery Gates](https://www.licklibrary.com/learn/lessons/pantera/cemetery-gates) · [Purple Rain](https://licklibrary.com/learn/lessons/prince/purple-rain)
- Sweetwater: [3 Pantera riffs](https://www.sweetwater.com/insync/how-to-play-3-famous-pantera-riffs-the-dimebag-way/) · [Pinch harmonics](https://www.sweetwater.com/insync/pinch-harmonics-with-nick-bowcott/)
- Wikipedia (EN): Pride and Joy · Red House (song) · Hide Away (instrumental) · Stormy Monday · Sweet Home Chicago · Kiss (Prince song) · When Doves Cry · Let's Go Crazy · Fell on Black Days · Black Hole Sun · Even Flow · Plush (song) · Territory (song) · Arise (Sepultura album) · Chaos A.D. · Get Some (album) · Electric Wizard (album)
- JustinGuitar: [Sweet Home Chicago](https://justinguitar.com/songs/robert-johnson-sweet-home-chicago-chords-tabs-guitar-lesson-sg-228)
- Fender: [Learn Nirvana songs](https://www.fender.com/articles/artists/learn-nirvana-songs-on-guitar)
- Hooktheory: [Let's Go Crazy](https://hooktheory.com/theorytab/view/prince/lets-go-crazy) · Guitar.com: [Prince's greatest guitar moments](https://guitar.com/guides/essential-guide/princes-greatest-guitar-moments-ranked/)
- Rolling Stone / Guitar Player: WMGGW no Rock Hall 2004 ([RS](https://www.rollingstone.com/music/music-news/watch-princes-incredible-while-my-guitar-gently-weeps-solo-178144/), [GP](https://www.guitarplayer.com/players/watch-prince-rip-one-of-the-greatest-guitar-solos-in-music-history-during-this-all-star-rendition-of-while-my-guitar-gently-weeps))
- cifras.com.br: Celso Blues Boy, Nuno Mindelis, André Christovam, Blues Etílicos (cifras de usuário)
- Outras: Invisible Oranges (*Arise*), Loudwire (SOAD/harmônica menor), PMT (guia Deftones), Reddit r/AcidBath e CustomsForge (só como apoio, fonte fraca)
