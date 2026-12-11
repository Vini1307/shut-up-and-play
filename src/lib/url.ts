/** Junta `import.meta.env.BASE_URL` ao caminho, sem barra dupla; query e hash são preservados. */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
}
