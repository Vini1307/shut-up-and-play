# PWA offline — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** instalar o site como aplicativo e usar afinador, metrônomo, trilha e treino sem internet.

**Architecture:** uma integração própria do Astro gera, no fim do build, `sw.js` (com a lista e a versão calculadas do `dist/`) e o site traz um manifesto. Sem biblioteca: o service worker tem poucas regras e todas são testadas.

**Tech Stack:** Astro (hook `astro:build:done`), Service Worker e Cache API, Playwright.

**Spec:** `PROMPT.md` linhas "Offline" e "PWA instalável", item 26; `docs/arquitetura.md` (nota do Modo Maestro).

## Global Constraints

- Escopo, `start_url` e caminhos com a base `/shut-up-and-play/`. Só caches com o prefixo `sup-` são lidos ou apagados: outros projetos do mesmo usuário dividem a origem `vini1307.github.io`.
- **Versão nova nunca presa:** página HTML sempre tenta a rede primeiro. O que está em cache só entra sem rede, ou se ela passar de 4 s.
- Nada de wasm, modelo ou `vision_wasm_internal*.js` no pré-carregamento; entram em cache depois do primeiro uso.
- `localStorage` não é tocado. Nada novo em `sup:*`.

## Regras do service worker

| Pedido | Estratégia |
|---|---|
| Navegação (HTML) | rede primeiro, 4 s; depois cache; depois a página `/offline/` |
| `_astro/*` (nome com hash) | cache primeiro |
| `samples/*` | cache primeiro; pré-carregadas, porque treino e afinador tocam som |
| Maestro (wasm, modelo) | cache primeiro, só depois do primeiro uso |
| Outros do mesmo escopo | rede primeiro, depois cache |
| Outra origem, `POST`, `Range` | não intercepta |

- Pré-carrega: `/`, `/offline/`, `/afinador/`, `/metronomo/`, `/treino/`, `/diario/`, `/trilha/`, os 8 níveis e os conceitos que eles citam (cerca de 0,5 MB comprimidos: sem eles, a trilha offline teria só links mortos), com todo CSS, JS (inclusive `import()` dinâmicos do Tone.js) e fonte que usam. Página visitada também fica guardada. Meta: até 3 MB de download; medir e registrar. O registro espera a página carregar e ficar ociosa, e não acontece com `navigator.connection.saveData`.
- A busca com `?bpm=70` acha a página guardada sem a busca.
- Versão = hash da lista e do conteúdo. Na instalação, baixa tudo ou falha inteira; arquivo que não mudou (mesmo hash de conteúdo) é copiado do cache anterior, sem baixar de novo. Ativa na hora (`skipWaiting` + `clients.claim`) e guarda também o cache da versão anterior, para uma aba aberta antes do deploy ainda achar os arquivos dela; caches mais velhos saem.
- Saída de emergência documentada: como publicar um `sw.js` que limpa os caches `sup-` e se desregistra.

## Review Focus

- Deploy novo com aba antiga aberta, online e offline.
- Rede ruim, que responde depois de 20 s, e captive portal que devolve HTML no lugar do JS (só guardar resposta 200 do mesmo domínio e do tipo certo).
- Primeira visita sem terminar de instalar e depois sem rede.
- Página nunca aberta, sem internet: mensagem clara e links para o que funciona.
- Testes e2e atuais: o service worker não pode interferir neles.

---

### Task 1: service worker, manifesto e página offline
**Files:** Create `src/pwa/sw.ts` ou `.js` (código), `src/pwa/integration.ts`, `src/pwa/precache.ts` (puro: HTML → arquivos), `src/pages/offline/index.astro`, `src/pages/manifest.webmanifest.ts`, ícones 192, 512 e maskable em `public/icones/`, `tests/unit/pwa/*.test.ts`, `tests/e2e/pwa.spec.ts`; Modify `astro.config.mjs`, `BaseLayout.astro` (manifesto, `theme-color`, ícones, registro só em produção), `playwright.config.ts` (`serviceWorkers: 'block'` por padrão, liberado em `pwa.spec.ts`), `docs/arquitetura.md`, `README.md`.

- Ícone provisório: o "&" do logotipo sobre a cor do tema padrão. O definitivo é do item 29.
- Convite de instalação: um botão discreto em Ajustes ou no pé da home quando o navegador oferece; no iPhone, uma linha de texto ("Compartilhar → Adicionar à Tela de Início"). Nunca um pop-up.

- [ ] **Step 1: testes de unidade que falham:** lista de arquivos a partir de HTML e chunks, incluindo dinâmicos; exclusões do Maestro; versão muda quando o conteúdo muda; cada estratégia com `fetch` e `caches` falsos; resposta de erro ou de tipo errado não é guardada; só apaga caches `sup-` velhos.
- [ ] **Step 2: e2e que falha (Chromium, e WebKit se o Playwright permitir offline com service worker):** visita a home, espera instalar, corta a rede e abre afinador, metrônomo (e inicia), trilha, nível, treino (e começa um); página nunca vista mostra `/offline/`; versão nova: servir um `sw.js` e um HTML alterados e ver o HTML novo no primeiro recarregamento.
- [ ] **Step 3:** implementar, medir o tamanho e registrar em `docs/arquitetura.md`.
- [ ] **Step 4:** vitest, astro check, build, e2e completo. Commit `feat(pwa): install and use offline`.
