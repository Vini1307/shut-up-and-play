/**
 * Loops mudos: tocam só visíveis e sem "reduzir animações"; reagem à troca da preferência em tempo real.
 * Toque/clique no vídeo pausa e retoma (WCAG 2.2.2). O que a pessoa pausou fica pausado ao voltar para a tela.
 * Com "reduzir animações" os controles nativos ficam e o toque não é tratado aqui.
 */

const reduced = (doc: Document) => doc.documentElement.getAttribute('data-reduced-motion') === 'true';

export function watchLoops(
  doc: Document,
  videos: Iterable<HTMLVideoElement>,
  IO: typeof IntersectionObserver = IntersectionObserver,
): () => void {
  const list = [...videos];
  const visible = new Set<HTMLVideoElement>();
  const userPaused = new Set<HTMLVideoElement>();

  const sync = (v: HTMLVideoElement) => {
    if (reduced(doc)) {
      userPaused.delete(v);
      v.controls = true;
      v.pause();
    } else {
      v.controls = false;
      if (visible.has(v) && !userPaused.has(v)) void v.play()?.catch(() => {});
      else v.pause();
    }
  };

  const io = new IO((entries) => {
    for (const e of entries) {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) visible.add(v);
      else visible.delete(v);
      sync(v);
    }
  });
  const mo = new MutationObserver(() => list.forEach(sync));
  mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-reduced-motion'] });

  const onClick = (e: Event) => {
    if (reduced(doc)) return;
    const v = e.currentTarget as HTMLVideoElement;
    if (v.paused) {
      userPaused.delete(v);
      void v.play()?.catch(() => {});
    } else {
      userPaused.add(v);
      v.pause();
    }
  };

  for (const v of list) {
    v.controls = reduced(doc);
    v.addEventListener('click', onClick);
    io.observe(v);
  }
  return () => {
    for (const v of list) v.removeEventListener('click', onClick);
    io.disconnect();
    mo.disconnect();
  };
}
