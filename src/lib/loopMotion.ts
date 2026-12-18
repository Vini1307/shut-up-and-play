/** Loops mudos: tocam só visíveis e sem "reduzir animações"; reagem à troca da preferência em tempo real. */

const reduced = (doc: Document) => doc.documentElement.getAttribute('data-reduced-motion') === 'true';

export function watchLoops(
  doc: Document,
  videos: Iterable<HTMLVideoElement>,
  IO: typeof IntersectionObserver = IntersectionObserver,
): () => void {
  const list = [...videos];
  const visible = new Set<HTMLVideoElement>();

  const sync = (v: HTMLVideoElement) => {
    if (reduced(doc)) {
      v.controls = true;
      v.pause();
    } else {
      v.controls = false;
      if (visible.has(v)) void v.play()?.catch(() => {});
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

  for (const v of list) {
    v.controls = reduced(doc);
    io.observe(v);
  }
  return () => {
    io.disconnect();
    mo.disconnect();
  };
}
