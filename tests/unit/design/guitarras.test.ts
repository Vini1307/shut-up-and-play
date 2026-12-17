import { describe, expect, it } from 'vitest';
import { loadGuitar, mix, pathNumbers, withNumbers } from '../../../src/components/home/heroGuitar';
import { THEME_IDS } from '../../../src/stores/settings';

const outline = (svg: string, id: string) => svg.match(new RegExp(`<path[^>]*id="${id}"[^>]*>`))![0].match(/ d="([^"]+)"/)![1]!;
const commands = (d: string) => d.replace(/[^A-Za-z]/g, '');

describe('guitarras da home', () => {
  it.each(THEME_IDS)('%s: SVG puro, leve e com 6 cordas', async (id) => {
    const svg = await loadGuitar(id);
    expect(svg.length).toBeLessThan(40_000);
    expect(svg).toContain('viewBox="0 0 480 900"');
    expect(svg).not.toMatch(/<image|<text|data:|<script/);
    expect(svg.match(/id="corda-\d"/g)).toHaveLength(6);
  });

  // o morph interpola número a número: contornos com outra receita virariam um rabisco
  it.each(['contorno', 'contorno-headstock'])('%s tem os mesmos comandos nas 6', async (part) => {
    const all = await Promise.all(THEME_IDS.map(async (id) => outline(await loadGuitar(id), part)));
    expect(new Set(all.map(commands)).size).toBe(1);
    expect(new Set(all.map((d) => pathNumbers(d).length)).size).toBe(1);
  });

  it('interpola só os números do contorno', () => {
    const a = 'M0 10C-2 4 6 8 10 20Z';
    const b = [10, 20, 2, 4, 6, 8, 20, 40];
    expect(withNumbers(a, mix(pathNumbers(a), b, 0.5))).toBe('M5.0 15.0C0.0 4.0 6.0 8.0 15.0 30.0Z');
    expect(mix(pathNumbers(a), b, 1)).toEqual(b);
  });
});
