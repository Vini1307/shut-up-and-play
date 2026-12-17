// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme } from '../../../src/components/settings/actions';
import { THEMES } from '../../../src/design/themes';
import { THEME_IDS } from '../../../src/stores/settings';
import { blockStorage } from '../fixtures/storage';

const source = readFileSync(resolve(process.cwd(), 'src/components/layout/ThemeScript.astro'), 'utf8');
const code = /<script is:inline>([\s\S]*?)<\/script>/.exec(source)?.[1] ?? '';

function run() {
  new Function(code)();
}

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') && matches, media: q }));
}

const html = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  for (const a of ['data-theme', 'data-lefty', 'data-reduced-motion', 'style']) html().removeAttribute(a);
  mockReducedMotion(false);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ThemeScript (inline)', () => {
  it('a lista de temas inline é igual a THEME_IDS', () => {
    const list = /var IDS = \[([^\]]*)\]/.exec(code)?.[1] ?? '';
    const ids = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(ids).toEqual([...THEME_IDS]);
  });

  it('o código inline é só ASCII (comentários incluídos)', () => {
    expect(code.length).toBeGreaterThan(0);
    expect(code).toMatch(/^[\x00-\x7F]*$/);
  });

  it('no BaseLayout, vem logo depois do <meta charset> e antes de qualquer CSS', () => {
    const layout = readFileSync(
      resolve(process.cwd(), 'src/components/layout/BaseLayout.astro'),
      'utf8',
    );
    const head = /<head>([\s\S]*?)<\/head>/.exec(layout)?.[1] ?? '';
    const tags = [...head.matchAll(/<([A-Za-z][\w]*)/g)].map((m) => m[1]);
    // a <meta name="theme-color"> vem antes: o script troca a cor dela
    expect(tags.slice(0, 3)).toEqual(['meta', 'meta', 'ThemeScript']);
    expect(head.indexOf('name="theme-color"')).toBeLessThan(head.indexOf('<ThemeScript'));
    expect(head.indexOf('<ThemeScript')).toBeLessThan(head.indexOf('<ThemeStyles'));
  });

  it('sem nada salvo: SG Cherry, sem canhoto, escala 1, movimento do sistema', () => {
    run();
    expect(html().getAttribute('data-theme')).toBe('sg-cherry');
    expect(html().hasAttribute('data-lefty')).toBe(false);
    expect(html().getAttribute('data-reduced-motion')).toBe('false');
    expect(html().style.getPropertyValue('--font-scale')).toBe('1');
  });

  it('aplica tema (string crua) e preferências salvas', () => {
    localStorage.setItem('sup:theme', 'seafoam');
    localStorage.setItem(
      'sup:settings:v1',
      JSON.stringify({ leftHanded: true, reducedMotion: 'on', fontScale: 1.25 }),
    );
    run();
    expect(html().getAttribute('data-theme')).toBe('seafoam');
    expect(html().getAttribute('data-lefty')).toBe('true');
    expect(html().getAttribute('data-reduced-motion')).toBe('true');
    expect(html().style.getPropertyValue('--font-scale')).toBe('1.25');
  });

  it("'system' segue prefers-reduced-motion; 'off' ignora", () => {
    mockReducedMotion(true);
    localStorage.setItem('sup:settings:v1', JSON.stringify({ reducedMotion: 'system' }));
    run();
    expect(html().getAttribute('data-reduced-motion')).toBe('true');
    localStorage.setItem('sup:settings:v1', JSON.stringify({ reducedMotion: 'off' }));
    run();
    expect(html().getAttribute('data-reduced-motion')).toBe('false');
  });

  it('a cor da barra do navegador (theme-color) acompanha o tema salvo, com o bg dele', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
    const color = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
    for (const id of THEME_IDS) {
      localStorage.setItem('sup:theme', id);
      run();
      expect(color(), id).toBe(THEMES[id].bg);
    }
    localStorage.setItem('sup:theme', 'nenhum');
    run();
    expect(color()).toBe(THEMES['sg-cherry'].bg);
    applyTheme('seafoam');
    expect(color()).toBe(THEMES.seafoam.bg);
    document.head.innerHTML = '';
  });

  it('tema desconhecido e valores inválidos caem nos padrões', () => {
    localStorage.setItem('sup:theme', '"seafoam"');
    localStorage.setItem(
      'sup:settings:v1',
      JSON.stringify({ leftHanded: 'sim', reducedMotion: 'talvez', fontScale: 3 }),
    );
    run();
    expect(html().getAttribute('data-theme')).toBe('sg-cherry');
    expect(html().hasAttribute('data-lefty')).toBe(false);
    expect(html().getAttribute('data-reduced-motion')).toBe('false');
    expect(html().style.getPropertyValue('--font-scale')).toBe('1');
  });

  it('JSON corrompido não quebra o script', () => {
    localStorage.setItem('sup:theme', 'sunburst');
    localStorage.setItem('sup:settings:v1', '{nao é json');
    expect(run).not.toThrow();
    expect(html().getAttribute('data-theme')).toBe('sunburst');
    expect(html().getAttribute('data-reduced-motion')).toBe('false');
  });

  it('localStorage bloqueado (Safari anônimo): padrões, sem erro', () => {
    mockReducedMotion(true);
    html().setAttribute('data-lefty', 'true');
    const blocked = blockStorage();
    const err = vi.spyOn(console, 'error');
    expect(run).not.toThrow();
    expect(blocked.getItem).toHaveBeenCalled();
    expect(html().getAttribute('data-theme')).toBe('sg-cherry');
    expect(html().getAttribute('data-reduced-motion')).toBe('true');
    expect(html().hasAttribute('data-lefty')).toBe(false);
    expect(err).not.toHaveBeenCalled();
  });

  it('reaplica no documento novo em astro:before-swap', () => {
    localStorage.setItem('sup:theme', 'black-beauty');
    run();
    const newDocument = document.implementation.createHTMLDocument('nova');
    document.dispatchEvent(Object.assign(new Event('astro:before-swap'), { newDocument }));
    expect(newDocument.documentElement.getAttribute('data-theme')).toBe('black-beauty');
    expect(newDocument.documentElement.getAttribute('data-reduced-motion')).toBe('false');
  });

  it('reaplica quando outra aba muda tema ou ajustes e quando a página volta do cache do Voltar', () => {
    delete (window as unknown as Record<string, unknown>)['__supThemeSwap'];
    run();
    localStorage.setItem('sup:theme', 'seafoam');
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:progress:v1' }));
    expect(html().getAttribute('data-theme')).toBe('sg-cherry');
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:theme' }));
    expect(html().getAttribute('data-theme')).toBe('seafoam');
    localStorage.setItem('sup:settings:v1', JSON.stringify({ leftHanded: true }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:settings:v1' }));
    expect(html().getAttribute('data-lefty')).toBe('true');

    localStorage.clear();
    window.dispatchEvent(new Event('pageshow'));
    expect(html().getAttribute('data-theme')).toBe('seafoam');
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(html().getAttribute('data-theme')).toBe('sg-cherry');
  });

  it('registra o ouvinte de astro:before-swap uma vez só', () => {
    delete (window as unknown as Record<string, unknown>)['__supThemeSwap'];
    const add = vi.spyOn(document, 'addEventListener');
    run();
    run();
    run();
    expect(add.mock.calls.filter((c) => c[0] === 'astro:before-swap')).toHaveLength(1);
  });
});
