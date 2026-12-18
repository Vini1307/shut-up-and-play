import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hasExif } from '../../../src/lib/images';
import { preparePhoto } from '../../../scripts/prepare-photo.mjs';

let dir: string;
let input: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'sup-photo-'));
  input = join(dir, 'original.jpg');
  await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#884422' } })
    .jpeg()
    .withExif({ IFD0: { Make: 'Teste' } })
    .toFile(input);
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('preparePhoto', () => {
  it('a entrada de teste realmente tem EXIF', () => {
    expect(hasExif(readFileSync(input))).toBe(true);
  });

  it('tira o EXIF e reduz para 1600 px de largura', async () => {
    const out = join(dir, 'saida.jpg');
    const r = await preparePhoto(input, out);
    expect(hasExif(readFileSync(out))).toBe(false);
    expect(r.width).toBe(1600);
    expect(r.height).toBe(1067);
    expect(r.bytes).toBe(readFileSync(out).length);
    expect((await sharp(out).metadata()).width).toBe(1600);
  });

  it('recorta antes de reduzir', async () => {
    const out = join(dir, 'recorte.jpg');
    const r = await preparePhoto(input, out, { x: 0, y: 0, w: 1000, h: 500 });
    expect(r.width / r.height).toBe(2);
    expect(hasExif(readFileSync(out))).toBe(false);
  });
});
