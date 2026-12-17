/*
 * Saída de emergência: publicado no lugar do `sw.js` (`PWA_ENABLED = false` em `enabled.ts`), apaga
 * os caches do site e se desregistra. Sem tratar `fetch`, tudo volta a vir direto da rede. As abas
 * abertas não são recarregadas, para não interromper um treino.
 */
self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (event) => {
  const clear = async () => {
    const names = (await caches.keys()).filter((n) => n.startsWith('sup-'));
    await Promise.all(names.map((n) => caches.delete(n)));
  };
  event.waitUntil(clear().catch(() => undefined).then(() => self.registration.unregister()));
});
