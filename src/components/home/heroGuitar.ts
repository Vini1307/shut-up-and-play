import { THEME_IDS, type ThemeId } from '../../stores/settings';

/**
 * Desenho e movimento da guitarra da home, sem React: são SVGs prontos (scripts/guitarras) e
 * animações quadro a quadro.
 */

const loaders = import.meta.glob<string>('../../assets/guitarras/*.svg', { query: '?raw', import: 'default' });
const cache = new Map<ThemeId, Promise<string>>();

/** O SVG de um tema, baixado uma vez. Falha libera nova tentativa. */
export function loadGuitar(id: ThemeId): Promise<string> {
  let p = cache.get(id);
  if (!p) {
    p = loaders[`../../assets/guitarras/${id}.svg`]!();
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

/** Baixa as outras, para a troca de tema já sair em morph. Nunca rejeita. */
export const preloadGuitars = (): Promise<unknown> => Promise.allSettled(THEME_IDS.map(loadGuitar));

const NUMBER = /-?[\d.]+/g;
export const pathNumbers = (d: string): number[] => (d.match(NUMBER) ?? []).map(Number);
/** Escreve `values` no lugar dos números de `d`, mantendo os comandos. */
export function withNumbers(d: string, values: number[]): string {
  let i = 0;
  return d.replace(NUMBER, () => values[i++]!.toFixed(1));
}
export const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v + (b[i]! - v) * t);

const LAYERS = ['corpo', 'escudo', 'braco', 'headstock', 'captadores', 'ponte', 'ferragens', 'cordas', 'brilho'];
/**
 * A guitarra vira 3 SVGs empilhados: vibrar as cordas ou mover o brilho não obriga o navegador a
 * redesenhar o corpo, que tem os filtros.
 */
const SHEETS = [LAYERS.slice(0, 7), ['cordas'], ['brilho']];
/** Peças sem par na outra guitarra: somem logo no começo do morph. */
const LOOSE = ['pinos', 'escudo', 'captadores', 'ponte', 'ferragens'];

interface Guitar {
  id: ThemeId;
  box: HTMLElement;
  body: SVGPathElement[];
  head: SVGPathElement[];
  bodyD: string;
  headD: string;
  strings: SVGPathElement[];
  loose: SVGGElement[];
}

let serial = 0;

function build(id: ThemeId, svg: string): Guitar {
  const box = document.createElement('div');
  box.dataset.guitar = id;
  const find = <T extends Element>(name: string) => [...box.querySelectorAll<T & Element>(`[data-id="${name}"]`)];
  SHEETS.forEach((keep, i) => {
    // três cópias na mesma página: cada uma com os próprios ids
    const p = `g${++serial}-`;
    const holder = document.createElement('template');
    holder.innerHTML = svg
      .replace(/ id="([^"]+)"/g, ` id="${p}$1" data-id="$1"`)
      .replace(/url\(#/g, `url(#${p}`)
      .replace(/href="#/g, `href="#${p}`);
    const el = holder.content.firstElementChild!;
    for (const layer of LAYERS) if (!keep.includes(layer)) el.querySelector(`[data-id="${layer}"]`)?.remove();
    if (i > 0) {
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
      el.setAttribute('aria-hidden', 'true');
    }
    box.append(el);
  });
  const body = find<SVGPathElement>('contorno');
  const head = find<SVGPathElement>('contorno-headstock');
  return {
    id,
    box,
    body,
    head,
    bodyD: body[0]!.getAttribute('d')!,
    headD: head[0]!.getAttribute('d')!,
    strings: [...box.querySelectorAll<SVGPathElement>('.corda')],
    loose: LOOSE.flatMap((l) => find<SVGGElement>(l)),
  };
}

const MORPH_MS = 750;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Quanto (s) a corda leva para parar, e quanto fica acesa com o movimento reduzido. */
const RING_SECONDS = 2.6;
const LIT_SECONDS = 0.3;

export interface Stage {
  /** Mostra a guitarra do tema, em morph a partir da atual quando `animate`. */
  show(id: ThemeId, animate: boolean): Promise<void>;
  /** Vibra a corda (0 = mais grave); com `still`, só acende. */
  pluck(string: number, still: boolean): void;
}

/** `root` recebe `data-morphing` durante o morph. */
export function createStage(root: HTMLElement): Stage {
  let current: Guitar | null = null;
  let wanted: ThemeId | null = null;
  // contornos na tela agora, mesmo no meio de um morph: é dele que parte a próxima troca
  let shape: { body: number[]; head: number[] } | null = null;
  let morphFrame = 0;

  const ringing = new Map<number, { from: number; still: boolean }>();
  let stringFrame = 0;

  function resetStrings() {
    cancelAnimationFrame(stringFrame);
    stringFrame = 0;
    ringing.forEach((_, i) => restString(i));
    ringing.clear();
  }
  const rest = new WeakMap<SVGPathElement, string>();
  function restString(i: number) {
    const el = current?.strings[i];
    if (!el) return;
    const d = rest.get(el);
    if (d) el.setAttribute('d', d);
    el.style.stroke = '';
  }
  function ring(now: number) {
    stringFrame = 0;
    ringing.forEach(({ from, still }, i) => {
      const el = current?.strings[i];
      const t = Math.max(0, (now - from) / 1000);
      if (!el || t > (still ? LIT_SECONDS : RING_SECONDS)) {
        restString(i);
        ringing.delete(i);
        return;
      }
      el.style.stroke = t < LIT_SECONDS ? 'var(--string-lit)' : '';
      if (still) return;
      let d = rest.get(el);
      if (!d) rest.set(el, (d = el.getAttribute('d')!));
      // só o ponto de controle do trecho pestana–ponte se mexe; corda grave, mais larga e lenta
      const dx = Math.sin(t * (62 + i * 9)) * (11 - i * 1.1) * Math.exp(-t * 1.9);
      el.setAttribute('d', d.replace(/Q([\d.]+)/, (_, x: string) => `Q${(Number(x) + dx).toFixed(2)}`));
    });
    if (ringing.size) stringFrame = requestAnimationFrame(ring);
  }

  function draw(g: Guitar, s: { body: number[]; head: number[] }) {
    const body = withNumbers(g.bodyD, s.body);
    const head = withNumbers(g.headD, s.head);
    g.body.forEach((e) => e.setAttribute('d', body));
    g.head.forEach((e) => e.setAttribute('d', head));
  }

  return {
    async show(id, animate) {
      if (wanted === id) return;
      wanted = id;
      let svg: string;
      try {
        svg = await loadGuitar(id);
      } catch {
        // sem rede: fica a guitarra que já está na tela
        if (wanted === id) wanted = current?.id ?? null;
        return;
      }
      if (wanted !== id) return;

      cancelAnimationFrame(morphFrame);
      resetStrings();
      const leaving = current;
      const entering = build(id, svg);
      const target = { body: pathNumbers(entering.bodyD), head: pathNumbers(entering.headD) };
      const from = shape;
      current = entering;

      if (!leaving || !from || !animate) {
        root.replaceChildren(entering.box);
        delete root.dataset.morphing;
        shape = target;
        return;
      }

      root.replaceChildren(leaving.box, entering.box);
      leaving.box.style.opacity = '1';
      root.dataset.morphing = '';
      const start = performance.now();
      const step = (now: number) => {
        const t = clamp((now - start) / MORPH_MS);
        shape = { body: mix(from.body, target.body, ease(t)), head: mix(from.head, target.head, ease(t)) };
        if (t < 1) {
          draw(leaving, shape);
          draw(entering, shape);
          leaving.loose.forEach((e) => (e.style.opacity = String(1 - clamp(t / 0.4))));
          entering.box.style.opacity = String(clamp((t - 0.15) / 0.6));
          morphFrame = requestAnimationFrame(step);
          return;
        }
        entering.body.forEach((e) => e.setAttribute('d', entering.bodyD));
        entering.head.forEach((e) => e.setAttribute('d', entering.headD));
        entering.box.style.opacity = '';
        leaving.box.remove();
        delete root.dataset.morphing;
        shape = target;
      };
      step(start);
    },

    pluck(string, still) {
      if (!current?.strings[string]) return;
      ringing.set(string, { from: performance.now(), still });
      stringFrame ||= requestAnimationFrame(ring);
    },
  };
}

/**
 * Inclina a guitarra e move o brilho: seguindo o mouse em `area` no computador, num vaivém lento no
 * toque. Para fora da tela ou quando `still()`; `wake` retoma depois de mudar essa preferência.
 */
export function followPointer(area: HTMLElement, target: HTMLElement, still: () => boolean): { wake(): void } {
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const aim = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let visible = true;
  let frame = 0;
  let last = 0;

  function move(now: number) {
    frame = 0;
    if (still()) {
      at.x = at.y = 0;
      target.removeAttribute('style');
      return;
    }
    if (!visible) return;
    if (!mouse) {
      aim.x = Math.sin(now / 2600) * 0.8;
      aim.y = Math.sin(now / 3700) * 0.6;
    }
    // mesma velocidade em qualquer taxa de quadros
    const k = 1 - Math.exp(-Math.min(100, Math.max(0, now - last)) / 200);
    last = now;
    at.x += (aim.x - at.x) * k;
    at.y += (aim.y - at.y) * k;
    target.style.setProperty('--tilt-y', `${(at.x * 7).toFixed(2)}deg`);
    target.style.setProperty('--tilt-x', `${(-at.y * 7).toFixed(2)}deg`);
    target.style.setProperty('--shine-x', `${(at.x * 130).toFixed(1)}px`);
    target.style.setProperty('--shine-y', `${(at.y * 60).toFixed(1)}px`);
    if (!mouse || Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > 0.002) wake();
  }
  function wake() {
    if (frame) return;
    frame = requestAnimationFrame(move);
  }

  if (mouse) {
    area.addEventListener('pointermove', (e) => {
      const r = area.getBoundingClientRect();
      aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      wake();
    });
    area.addEventListener('pointerleave', () => {
      aim.x = aim.y = 0;
      wake();
    });
  }
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting;
    if (visible) wake();
  }).observe(area);
  return { wake };
}
