# Tétrades e extensões completas (V2 item 21) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar página própria aos acordes 9, 11, 13 e 7(♯9) em todas as raízes e mostrar, nas páginas de tétrade, sus/add e extensão, músicas que usam aquele acorde de verdade.

**Architecture:** O motor já tem os 17 tipos. A lista `MVP_QUALITY_IDS` (13) dá lugar a `QUALITY_IDS` (todos os do catálogo), e as rotas, o índice, o seletor e o popover passam a cobrir 204 páginas. As músicas de um tipo saem dos acordes do campo `progression`, não só do conceito.

**Tech Stack:** Astro 7, React 19, TypeScript strict, Zod (só no build), Vitest, Playwright. Nenhuma dependência nova.

**Spec:**
- `PROMPT.md`: "Acordes" (Extensões/tensões; "para cada tipo: o som, quando usar e músicas de exemplo") e Roadmap item 21.
- `docs/arquitetura.md` §3 e §5 (12 raízes × 17 tipos = 204 páginas).
- `docs/pesquisa/02-teoria-e-trilha.md` T19, T21, T30: 9ª e o desenho do 7♯9 no nível 5; 11ª, 13ª e a teoria do 7♯9 no nível 7.
- `docs/pesquisa/09-musicas-v2.md`: músicas aprovadas, com fontes (entra na Tarefa 2).

## Global Constraints

- Interface 100% em pt-BR, segunda pessoa, frases curtas, para iniciante. ♯/♭ em unicode na tela.
- Todo link interno usa `url()`. Sem rolagem lateral da página a 320 px. Toque ≥ 44×44 px. Contraste AA nos 6 temas.
- As 156 páginas e os endereços que já existem não mudam. Nenhum id salvo em `sup:*` muda.
- Música só com `verified: true` e 2 fontes escritas de sites diferentes, que concordem em tom e afinação. Sem letras. Nada depende de ouvido.
- Todo texto sobre desenho, nota ou fórmula confere com o que o motor gera.
- Link no texto: deixe o espaço na mesma linha do `<a>` (o build do Astro come a quebra).
- Zod não vai para o cliente. Ilhas leem preferências por `useSettings()`.
- Node 24 (`source ~/.nvm/nvm.sh && nvm use 24`). e2e com `PW_PORT=44xx`.
- Commits só com o autor do git config: sem `Co-Authored-By`, sem menção a IA. Não dar push.

## Review Focus

1. **E7(♯9), o "acorde Hendrix".** Quem abre a página espera ver o desenho famoso (x 7 6 7 8 x). Hoje ele é o 17º da lista e não aparece. Teste na Tarefa 1.
2. **Tabela do índice com 17 colunas.** Não pode criar rolagem lateral na página, nem esconder colunas sem aviso. Teste na Tarefa 1.
3. **Afinação trocada (Drop D, Open G, 7 cordas) numa página de extensão.** Há digitação e o texto não afirma um desenho que só existe na padrão. Teste na Tarefa 1.
4. **Música sem o acorde do tipo.** A página de m7(♭5) não pode listar uma música que só tem 7M. Teste na Tarefa 2.
5. **Cifra com 9 no texto do site** (`<Acorde s="E9" />`), que antes não tinha link. Agora leva à página. Teste na Tarefa 1.

---

### Task 1: Páginas de 9, 11, 13 e 7(♯9)

**Files:**
- Create: `src/content/chordTypes/9.yaml`, `11.yaml`, `13.yaml`, `7-sustenido-9.yaml`
- Modify: `src/theory/chords.ts`, `src/theory/voicings.ts`, `src/content/schemas.ts`, `src/lib/chordRoutes.ts`, `src/components/chord/ChordPicker.tsx`, `ChordPopover.tsx`, `Acorde.astro`, `src/pages/acordes/index.astro`, `src/pages/acordes/[raiz]/[tipo].astro`, `docs/arquitetura.md`
- Test: `tests/unit/theory/chords.test.ts`, `voicings.test.ts`, `tests/unit/lib/chordRoutes.test.ts`, `tests/unit/components/ChordPopover.test.tsx`, `ChordPicker.test.tsx`, `tests/unit/content/integrity.test.ts`, `tests/e2e/chords.spec.ts`, `tests/e2e/base-path.spec.ts`

**Interfaces:**
- Produces: `QUALITY_IDS: readonly ChordQualityId[]` em `src/theory/chords.ts`, derivada de `CHORD_QUALITIES` e na ordem dele. `MVP_QUALITY_IDS` some de `src` e `tests`.
- Produces: `ResolvedChord.href: string` (nunca `null`). O ramo sem link do popover e do `Acorde.astro` sai, porque não existe mais tipo sem página.
- Produces: o grupo `{ group: 'extensao', label: 'Extensões' }`, o último de `QUALITY_GROUPS`.

**Regra nova do gerador (só `group === 'extensao'`):** a lista devolvida por `generateVoicings` sempre inclui a melhor digitação **móvel** (sem corda solta) com baixo na 5ª corda mais aguda e a melhor com baixo na 6ª corda mais aguda (numa guitarra de 6 cordas, a 5 e a 6), se existirem. As que já estão entre as `limit` primeiras não mudam nada; as que faltam tomam o lugar das últimas da lista, e o resultado continua na ordem da pontuação. Com `limit: 1` ou `2`, vale só a pontuação. Os outros grupos não mudam.

**Textos dos 4 tipos** (campos de `chordTypeSchema`, até 400 caracteres cada; siga o tom de `7.yaml` e `add9.yaml`):

| id | title | O que o texto precisa dizer |
|---|---|---|
| `9` | Acorde com nona | É o 7 com a nona (14 casas acima da raiz, a segunda uma oitava acima). Fórmula 1, 3, 5, ♭7 e 9; a 5 pode faltar no desenho. Blues e funk. Começar por E9 aberto (o E7 com a corda 1 na casa 2) e comparar com E7. Erro: confundir com add9, que não tem sétima. related: `7`, `add9`, `13`, `7-sustenido-9` |
| `11` | Acorde com décima primeira | A 11 é a quarta uma oitava acima (17 casas). Na guitarra a terça costuma ficar de fora, porque briga com a 11: por isso a fórmula do site é 1, 5, ♭7, 9 e 11. Soa aberto, suspenso. Começar por A11 (corda 5 solta, 4, 3, 2 e 1 soltas). Erro: pôr a terça de volta. related: `sus4`, `9`, `7` |
| `13` | Acorde com décima terceira | A 13 é a sexta uma oitava acima (21 casas). Fórmula 1, 3, 5, ♭7, 9 e 13; a 11 fica de fora, e a 5 e a 9 podem faltar. Funk, blues, jazz e city pop, no lugar do 7. Começar por E13 aberto (o E7 com a corda 2 na casa 2). Erro: confundir com o acorde de 6, que não tem sétima. related: `9`, `7`, `11` |
| `7-sustenido-9` | Acorde com sétima e nona aumentada | Tem a terça maior e a ♯9, que soa como a terça menor (15 casas acima da raiz): maior e menor ao mesmo tempo. Conhecido como "acorde Hendrix". Fórmula 1, 3, 5, ♭7 e ♯9; a 5 costuma faltar. Desenho móvel na padrão: raiz na corda 5; em E7(♯9), casas 7, 6, 7 e 8 das cordas 5, 4, 3 e 2. Erro: tirar a terça maior, que faz sobrar um m7. related: `7`, `9`, `m7` |

Texto que cita um desenho diz que é na afinação padrão. Confira cada desenho citado contra `generateVoicings`.

**Índice `/acordes/`:** título e descrição passam a "17 tipos". A 1280 px, as 17 colunas cabem sem rolagem se der para apertar a largura mínima sem cortar o símbolo; se não couberem, a rolagem fica só dentro de `.grid-wrap`, com a coluna da raiz presa e um aviso visível em texto ("Role a tabela para o lado para ver as extensões").

- [ ] **Step 1: Testes do motor.** Em `chords.test.ts`: `QUALITY_IDS` são os 17 ids, na ordem de `CHORD_QUALITIES`. Em `voicings.test.ts`:
```ts
expect(find(generateVoicings(n('E'), '7-sustenido-9', padrao), [null, 7, 6, 7, 8, null])).toBeDefined();
// para as 12 raízes × 4 extensões, na padrão: há uma móvel com baixo na corda 5 e uma na corda 6
// (quando existe alguma com limit: 1000), no máximo 8 digitações e nenhuma repetida
// maior, menor, 7, m7 e 5: o resultado é idêntico ao de antes (as TOP já fixadas continuam)
```
- [ ] **Step 2: Rode e veja falhar.** `npx vitest run tests/unit/theory`
- [ ] **Step 3: Implemente o motor.** PASS.
- [ ] **Step 4: Testes das rotas e componentes.** 204 páginas e 17 tipos; `chordFromSlugs('la', '9')` resolve; `resolveChord('E9').href` é `chordPath('mi', '9')`; o seletor tem 17 links por raiz e a seção "Extensões"; integridade: 1 texto para cada um dos 17 tipos. Para as 15 afinações × 12 raízes × 4 extensões há ao menos 1 digitação.
- [ ] **Step 5: Implemente rotas, componentes, esquema e os 4 textos.** PASS em `npx vitest run` e `npx astro check`.
- [ ] **Step 6: e2e.** Atualize as contagens (156 → 204, 13 → 17). Novos: `/acordes/mi/7-sustenido-9/` mostra `E7(♯9)`, o diagrama e toca sem erro; a 1280 e a 320 px a página `/acordes/` não tem rolagem lateral (`document.documentElement.scrollWidth <= clientWidth`); o chip `E9` em `/conceitos/acordes-7-e-9/` leva à página. Rode `chords`, `base-path` e os que citam `/acordes/` nos 3 projetos.
- [ ] **Step 7: Atualize `docs/arquitetura.md`** (§5: 204 páginas publicadas; §3: a regra das digitações móveis) e faça o commit `feat(chords): pages for 9, 11, 13 and 7(♯9)`.

### Task 2: Conceitos de tétrades e extensões, e músicas pelo acorde

**Files:**
- Create: `src/content/concepts/tetrades.mdx`, `acorde-hendrix.mdx`, `extensoes.mdx`; os arquivos em `src/content/songs/` de Purple Haze, 4:00 A.M., What's Going On e Call It Stormy Monday (seção A de `docs/pesquisa/09-musicas-v2.md`), e o rascunho (`verified: false`) de Remember Summer Days
- Modify: `src/lib/songs.ts`, `src/pages/acordes/[raiz]/[tipo].astro`, `src/content/chordTypes/{7,7m,m7,m7b5,dim7,9,11,13,7-sustenido-9}.yaml`, `src/content/concepts/acordes-7-e-9.mdx`, `src/content/songs/ikimonogakari--blue-bird.yaml` (exemplo de `tetrades`, nível 5, no refrão) e `src/content/bluesSongs/t-bone-walker--call-it-stormy-monday.yaml` (`songId`)
- Test: `tests/unit/lib/songs.test.ts`, `tests/unit/content/integrity.test.ts`, `tests/e2e/chords.spec.ts`, `tests/e2e/songs.spec.ts`

**Interfaces:**
- Consumes: `QUALITY_IDS` e as páginas da Tarefa 1.
- Produces: `songsWithQuality(songs: { id: string; data: SongData }[], quality: ChordQualityId): { id: string; song: SongData; section: string }[]` em `src/lib/songs.ts`. Entra a música `verified` com algum acorde de `progression` cujo tipo, por `parseChordSymbol` (sem o baixo depois da barra), é `quality`. `section` é a da primeira parte que tem o acorde. Ordem: artista, em pt-BR.

**Regras:**
- Nas páginas dos grupos `tetrade`, `sus-add` e `extensao`, a lista de músicas vem de `songsWithQuality`. Nos grupos `triade` e `power`, continua pelo conceito, como hoje. Lista vazia: a seção não aparece.
- Cada música nova traz `progression` com os acordes do trecho, escritos como nas fontes, e `fromPlaylist` certo. Acorde que o site não sabe desenhar (`m9`, `7M9`) não entra em `progression`: escolha outro trecho da mesma música ou deixe a música de fora.
- `chordTypes`: `7`, `7m`, `m7`, `m7b5` e `dim7` ligam ao conceito `tetrades`; `9` liga a `acordes-7-e-9`; `11` e `13` a `extensoes`; `7-sustenido-9` a `acorde-hendrix`.

**Conceitos** (formato de `acordes-7-e-9.mdx`: O que é, Como fazer, Dica, Erro comum; com `<Acorde>`):
- `tetrades`, nível 5, `tool: acordes/do/7m`: tríade + sétima = 4 notas. As quatro mais usadas (7M, 7, m7, m7(♭5)) lado a lado, com a terça e a sétima de cada uma, e como sair de C para C7M, C7 e Cm7 mudando 1 ou 2 notas. O `°7` em uma frase.
- `acorde-hendrix`, nível 5, `tool: acordes/mi/7-sustenido-9`: o desenho e por que soa maior e menor ao mesmo tempo. Cita Purple Haze: E7(♯9)–G–A no verso.
- `extensoes`, nível 7, `tool: acordes/la/13`: continuar contando depois da oitava (9 = 2, 11 = 4, 13 = 6), o que fica de fora e por quê, e trocar o 7 por 9 ou 13 num blues.
- `acordes-7-e-9`: reveja a frase do segundo E9 e ligue `related` a `tetrades` e `extensoes`.

- [ ] **Step 1: Testes.** `songsWithQuality`: acha `Dmaj7` para `7m` e `C#7` para `7`; ignora rascunho e música sem `progression`; `D/F#` conta como `maior`; uma música aparece uma vez só. Integridade: todo tipo dos grupos `tetrade` e `extensao` tem conceito; todo acorde citado num conceito novo existe no motor.
- [ ] **Step 2: Implemente a função e a página.** PASS.
- [ ] **Step 3: Conceitos e músicas.** Os dados saem de `docs/pesquisa/09-musicas-v2.md`, sem acrescentar fato que não está lá. PASS em `npx vitest run` e `npx astro check`.
- [ ] **Step 4: e2e.** A página de `7M` lista uma música com esse acorde, e o link abre a música com o acorde no trecho; `/conceitos/tetrades/` abre sem erro no console e sem rolagem lateral a 320 px.
- [ ] **Step 5: Commit** `feat(chords): seventh and extended chord concepts and songs`.
