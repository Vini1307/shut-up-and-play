# Shut Up & Play

Site: https://vini1307.github.io/shut-up-and-play/

Site estático em pt-BR para estudo de guitarra (Astro + React islands), publicado no GitHub Pages
em `/shut-up-and-play/`.

## Como rodar

```sh
nvm use 24
npm ci
npm run dev
```

O site abre em `http://localhost:4321/shut-up-and-play/`.

Outros scripts:

- `npm run build`: gera o site em `dist/`.
- `npm run preview`: serve o `dist/` como no GitHub Pages (com o base path).
- `npm run check`: checagem de tipos (Astro + TypeScript).
- `npm test`: testes unitários (Vitest).
- `npm run test:e2e`: testes de ponta a ponta (Playwright) em Chromium, iPhone 15 e Pixel 8.
  Na primeira vez, instale os navegadores com `npx playwright install chromium webkit`.
  O Playwright faz o build e sobe o `astro preview` sozinho.

## Modo Maestro

Em `/campo-harmonico/`, dá para tocar a progressão com gestos pela câmera. O reconhecimento das mãos
roda no navegador (MediaPipe) e a imagem não sai do aparelho. A câmera só funciona em `localhost` ou
`https`. O `@mediapipe/tasks-vision` fica em 0.10.21 de propósito: veja a seção 8.1 de
`docs/arquitetura.md` antes de atualizar.

## Gerador de riff

Em `/gerador-de-riff/`, o site sorteia riffs com tab e som. As regras ficam em `src/riff/generate.ts`.
Tom, opções e número do riff vão na URL, e a mesma URL dá sempre o mesmo riff. Mudar as regras muda os
riffs de links já compartilhados. O "Riff do dia" da home usa o mesmo gerador, com as opções escolhidas
pela data em `src/lib/homePanel.ts`.

## Instalar e usar sem internet

O site é um PWA: dá para instalar, e afinador, metrônomo, trilha, treino, diário e gerador de riff
funcionam sem internet depois da primeira visita. O service worker só existe no site construído: teste com
`npm run build` e `npm run preview`. Regras, tamanho do download e como desligar em caso de problema:
seção 9 de `docs/arquitetura.md`. Os ícones saem de `node scripts/make-icons.mjs`.

## Publicar no GitHub Pages

1. Crie o repositório `shut-up-and-play` no GitHub e ajuste `site` em `astro.config.mjs` para
   `https://<seu-usuario>.github.io`.
2. No repositório, abra **Settings → Pages** e, em **Build and deployment → Source**, escolha
   **GitHub Actions**.
3. Faça push na branch `main`. O workflow `.github/workflows/deploy.yml` gera o site e publica
   em `https://<seu-usuario>.github.io/shut-up-and-play/`. Também dá para rodar o deploy à mão
   em **Actions → Deploy no GitHub Pages → Run workflow**.

O workflow `.github/workflows/ci.yml` roda em todo push e pull request: `check`, testes
unitários, build e os testes de ponta a ponta no Chromium.

## Licenças

Código: MIT (`LICENSE`). Conteúdo: CC BY-SA 4.0 (`LICENSE-CONTENT`). Fontes e bibliotecas:
veja a página `/creditos/` do site.
