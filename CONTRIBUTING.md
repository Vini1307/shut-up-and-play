# Como contribuir

Obrigado por querer ajudar o Shut Up & Play. O site é todo em português do Brasil.

## Sugerir ou corrigir uma música

- Pelo formulário: abra uma issue em [Issues](https://github.com/Vini1307/shut-up-and-play/issues/new/choose) e escolha "Sugerir uma música", "Corrigir uma música" ou "Corrigir um acorde".
- Pelo código: abra um pull request com o arquivo YAML da música em `src/content/songs/`, seguindo o esquema de `src/content/schemas.ts`.

## Regras do conteúdo

- **Duas fontes escritas.** Uma música só aparece no site (`verified: true`) com pelo menos 2 fontes com URL, cada uma uma cifra, uma tab ou uma lição escrita (ex.: uma aula da Guitar World). Correção de ouvido não vale.
- **O Songsterr conta como uma fonte só.** A segunda precisa ser de outro site.
- **Sem letras.** Só título, artista, tom, afinação, trecho, acordes de um trecho e links de busca. Nada de letra nem áudio das músicas.
- Títulos japoneses seguem o padrão do YouTube Music: `título original - romaji`.

## Rodando os testes

```sh
npm install
npm test
npm run check
```

## Licenças

- Código: MIT.
- Conteúdo (textos e dados de músicas): CC BY-SA 4.0.
