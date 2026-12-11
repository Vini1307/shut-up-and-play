// Imports só de efeito colateral (CSS @font-face) dos pacotes Fontsource. Alguns pacotes
// exportam os arquivos sem extensão ("./*" → "./*.css"), então o TS não acha um tipo para eles.
declare module '@fontsource/*';
