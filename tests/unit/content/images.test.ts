import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { LICENSE_LABELS, imageSchema } from '../../../src/content/schemas';
import { hasExif } from '../../../src/lib/images';

const valid = {
  file: 'tecnicas/palm-mute-certo.jpg',
  alt: 'Lateral da mão encostada nas cordas em cima da ponte',
  author: 'Vini1307',
  license: 'proprio',
  kind: 'foto',
};

describe('imageSchema', () => {
  it('aceita um registro mínimo', () => {
    expect(imageSchema.safeParse(valid).success).toBe(true);
  });

  it('aceita todas as licenças permitidas', () => {
    for (const license of ['proprio', 'cc0', 'dominio-publico', 'cc-by', 'cc-by-sa']) {
      expect(imageSchema.safeParse({ ...valid, license }).success).toBe(true);
      expect(LICENSE_LABELS[license as keyof typeof LICENSE_LABELS].name).toBeTruthy();
    }
  });

  it('rejeita licenças proibidas', () => {
    expect(imageSchema.safeParse({ ...valid, license: 'cc-by-nc' }).success).toBe(false);
    expect(imageSchema.safeParse({ ...valid, license: 'unsplash' }).success).toBe(false);
  });

  it('exige tool quando kind é gerada', () => {
    expect(imageSchema.safeParse({ ...valid, kind: 'gerada' }).success).toBe(false);
    expect(imageSchema.safeParse({ ...valid, kind: 'gerada', tool: 'Midjourney' }).success).toBe(true);
  });

  it('rejeita alt curto ou longo demais', () => {
    expect(imageSchema.safeParse({ ...valid, alt: 'mão' }).success).toBe(false);
    expect(imageSchema.safeParse({ ...valid, alt: 'a'.repeat(201) }).success).toBe(false);
  });

  it('exige source como URL quando existe', () => {
    expect(imageSchema.safeParse({ ...valid, source: 'não é url' }).success).toBe(false);
    expect(imageSchema.safeParse({ ...valid, source: 'https://example.org/foto' }).success).toBe(true);
  });
});

describe('hasExif', () => {
  const exif = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  const jpeg = (app1: number[]) =>
    new Uint8Array([0xff, 0xd8, ...app1, 0xff, 0xd9]);

  it('é true com segmento APP1 Exif', () => {
    expect(hasExif(jpeg([0xff, 0xe1, 0x00, 0x08, ...exif]))).toBe(true);
  });

  it('é false sem o marcador', () => {
    expect(hasExif(jpeg([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]))).toBe(false);
  });
});

const imgRoot = join(process.cwd(), 'src/assets/img');
const yamlRoot = join(process.cwd(), 'src/content/images');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const assets = walk(imgRoot)
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .map((f) => relative(imgRoot, f).split('\\').join('/'));
const records = readdirSync(yamlRoot)
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ f, data: parseYaml(readFileSync(join(yamlRoot, f), 'utf8')) }));

describe('integridade das imagens', () => {
  it('todo registro é válido', () => {
    for (const r of records) {
      const parsed = imageSchema.safeParse(r.data);
      expect(parsed.success, `${r.f}: ${parsed.success ? '' : parsed.error.message}`).toBe(true);
    }
  });

  it('todo arquivo em src/assets/img tem registro', () => {
    const registered = new Set(records.map((r) => r.data.file));
    for (const a of assets) expect(registered.has(a), `sem registro: ${a}`).toBe(true);
  });

  it('todo registro aponta para um arquivo que existe', () => {
    for (const r of records) {
      expect(existsSync(join(imgRoot, r.data.file)), `falta o arquivo de ${r.f}`).toBe(true);
    }
  });

  it('nenhum arquivo tem EXIF', () => {
    for (const a of assets) {
      expect(hasExif(new Uint8Array(readFileSync(join(imgRoot, a)))), `EXIF em ${a}`).toBe(false);
    }
  });
});
