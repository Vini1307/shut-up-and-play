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

## Imagens

- **Aceitas:** foto ou desenho seu, CC0, domínio público, CC BY e CC BY-SA.
- **Proibidas:** CC BY-NC, CC BY-ND, licenças próprias de bancos (Unsplash, Pexels, Pixabay), capa de disco, foto de artista e print de vídeo. Sem logos de marcas.
- **Como registrar:** ponha o arquivo (JPG, PNG ou WebP, sem EXIF) em `src/assets/img/` e crie um YAML em `src/content/images/` com `file`, `alt` (10 a 200 caracteres, em português, dizendo o que a mão ou a peça faz), `author`, `license`, `kind` e, se for de terceiros, `source` e `changes`. O teste falha se faltar o registro. A página /creditos/ sai desses registros.
- **IA:** só decorativa (`kind: gerada`, com `tool`). Nunca em técnica nem em conceito.
- **Fotos:** mande a foto original, sem filtro. A gente corta, reduz e tira os metadados.
- **Preparar uma foto:** `node scripts/prepare-photo.mjs original.jpg src/assets/img/nome.jpg [--crop x,y,w,h]`. Gira pela orientação, recorta se pedir, reduz para até 1600 px de largura e grava JPEG sem nenhum metadado (GPS inclusive).
- **Preparar um loop:** `scripts/prepare-loop.sh video.mov saida-sem-extensao [inicio] [duracao]` (precisa do `ffmpeg`). Gera `.webm`, `.mp4` (sem áudio, 960 px) e `-poster.jpg`. Cada formato deve ficar com até 400 KB. Ponha só o `.webm` e o `.mp4` em `public/loops/`; o poster vai em `src/assets/img/tecnicas/` com um registro `kind: loop` em `src/content/images/`, nunca em `public/loops/` (lá ele seria publicado sem registro nem crédito).

## Rodando os testes

```sh
npm install
npm test
npm run check
```

## Licenças

- Código: MIT.
- Conteúdo (textos e dados de músicas): CC BY-SA 4.0.
