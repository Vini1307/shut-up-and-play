/** Troca só a query da URL (sem recarregar). `search` vazio remove a query. */
export function replaceSearch(search: string): void {
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search + hash);
}

/** Grava (ou apaga, com `null`) um parâmetro da query, mantendo os outros. */
export function writeParam(name: string, value: string | null): void {
  const params = new URLSearchParams(window.location.search);
  if (value === null) params.delete(name);
  else params.set(name, value);
  const qs = params.toString();
  replaceSearch(qs ? `?${qs}` : '');
}
