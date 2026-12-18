import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { LICENSE_LABELS, imageSchema, licenseHref } from '../../../src/content/schemas';
import { badImageExtensions, hasExif } from '../../../src/lib/images';

const valid = {
  file: 'tecnicas/palm-mute-certo.jpg',
  alt: 'Lateral da mão encostada nas cordas em cima da ponte',
  author: 'Vini1307',
  license: 'proprio',
  kind: 'foto',
};

describe('licenseHref', () => {
  it('o link segue a versão da licença', () => {
    expect(licenseHref('cc-by', '3.0')).toBe('https://creativecommons.org/licenses/by/3.0/');
    expect(licenseHref('cc-by-sa', '2.0')).toBe('https://creativecommons.org/licenses/by-sa/2.0/');
    expect(licenseHref('cc-by', '4.0')).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(licenseHref('cc-by-sa')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
  });

  it('é o mesmo link do som CC BY 3.0 já creditado em /creditos/', () => {
    const page = readFileSync('src/pages/creditos.astro', 'utf8');
    // a página monta o link do som (CC BY 3.0) pelo mesmo helper; o link continua o da licença 3.0
    expect(page).toMatch(/license: 'CC BY 3\.0',\s*href: licenseHref\('cc-by', '3\.0'\)/);
    expect(licenseHref('cc-by', '3.0')).toBe('https://creativecommons.org/licenses/by/3.0/');
  });

  it('licenças sem versão mantêm o link fixo', () => {
    expect(licenseHref('cc0', '3.0')).toBe(LICENSE_LABELS.cc0.href);
    expect(licenseHref('proprio')).toBe(LICENSE_LABELS.proprio.href);
  });
});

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

  it('só aceita source https', () => {
    expect(imageSchema.safeParse({ ...valid, source: 'http://example.org/foto' }).success).toBe(false);
    expect(imageSchema.safeParse({ ...valid, source: 'javascript:alert(1)' }).success).toBe(false);
  });
});

describe('badImageExtensions', () => {
  it('aceita as extensões da lista e ignora arquivos de ponto', () => {
    expect(badImageExtensions(['a/b.jpg', 'c.jpeg', 'd.png', 'e.webp', 'f.svg', '.gitkeep', 'x/.gitkeep'])).toEqual([]);
  });

  it('aponta extensão desconhecida', () => {
    expect(badImageExtensions(['a.gif', 'b.avif', 'c.txt', 'semext'])).toEqual(['a.gif', 'b.avif', 'c.txt', 'semext']);
  });

  it('aponta extensão em maiúsculas', () => {
    expect(badImageExtensions(['tecnicas/FOTO.JPG', 'ok.png'])).toEqual(['tecnicas/FOTO.JPG']);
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

const allFiles = walk(imgRoot).map((f) => relative(imgRoot, f).split('\\').join('/'));
const assets = allFiles.filter((f) => !(f.split('/').pop() ?? '').startsWith('.'));
const records = readdirSync(yamlRoot)
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ f, data: parseYaml(readFileSync(join(yamlRoot, f), 'utf8')) as unknown }));
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const recordFiles = new Set(records.map((r) => (isObject(r.data) ? r.data.file : undefined)));

describe('integridade das imagens', () => {
  it('todo arquivo tem extensão permitida em minúsculas', () => {
    expect(badImageExtensions(allFiles)).toEqual([]);
  });

  it('todo registro é um objeto', () => {
    for (const r of records) expect(isObject(r.data), `${r.f}: registro vazio ou não é um objeto`).toBe(true);
  });

  it('todo registro é válido', () => {
    for (const r of records) {
      const parsed = imageSchema.safeParse(r.data);
      expect(parsed.success, `${r.f}: ${parsed.success ? '' : parsed.error.message}`).toBe(true);
    }
  });

  it('todo arquivo em src/assets/img tem registro', () => {
    for (const a of assets) expect(recordFiles.has(a), `sem registro: ${a}`).toBe(true);
  });

  it('todo registro aponta para um arquivo que existe', () => {
    for (const r of records) {
      const file = isObject(r.data) ? r.data.file : undefined;
      expect(typeof file === 'string' && existsSync(join(imgRoot, file)), `falta o arquivo de ${r.f}`).toBe(true);
    }
  });

  it('nenhum arquivo tem EXIF', () => {
    for (const a of assets) {
      expect(hasExif(new Uint8Array(readFileSync(join(imgRoot, a)))), `EXIF em ${a}`).toBe(false);
    }
  });
});
