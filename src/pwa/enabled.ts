/**
 * Saída de emergência: com `false`, o build publica o `sw-off.js` no lugar do `sw.js` (apaga os
 * caches do site e se desregistra em quem já o tem) e as páginas param de registrar. Veja
 * docs/arquitetura.md, seção 9.
 */
export const PWA_ENABLED: boolean = true;
