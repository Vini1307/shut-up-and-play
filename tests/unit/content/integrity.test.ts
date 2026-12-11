import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { TUNING_IDS } from '../../../src/theory';
import { conceptSchema, levelSchema, songSchema } from '../../../src/content/schemas';

const root = join(process.cwd(), 'src/content');

function files(dir: string, ext: string): string[] {
  return readdirSync(join(root, dir)).filter((f) => f.endsWith(ext)).sort();
}

function readYaml(dir: string, file: string): unknown {
  return parseYaml(readFileSync(join(root, dir, file), 'utf8'));
}

function frontmatter(file: string): unknown {
  const text = readFileSync(join(root, 'concepts', file), 'utf8');
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) throw new Error(`${file}: sem frontmatter`);
  return parseYaml(m[1] ?? '');
}

const songs = files('songs', '.yaml').map((f) => ({ file: f, data: readYaml('songs', f) as Record<string, any> }));
const levels = files('levels', '.yaml').map((f) => ({ file: f, data: readYaml('levels', f) as Record<string, any> }));
const concepts = files('concepts', '.mdx').map((f) => ({ file: f, id: f.replace(/\.mdx$/, ''), data: frontmatter(f) }));
const conceptIds = new Set(concepts.map((c) => c.id));

describe('integridade do conteúdo', () => {
  it('há conteúdo para validar', () => {
    expect(songs.length).toBeGreaterThan(0);
    expect(levels.length).toBeGreaterThan(0);
    expect(concepts.length).toBeGreaterThan(0);
  });

  it.each(songs)('música $file passa no songSchema', ({ data }) => {
    expect(songSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it.each(levels)('nível $file passa no levelSchema', ({ data }) => {
    expect(levelSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it.each(concepts)('conceito $file passa no conceptSchema', ({ data }) => {
    expect(conceptSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('todo conceptId de música existe em concepts/', () => {
    const missing = songs.flatMap(({ file, data }) =>
      (data.examples ?? [])
        .filter((e: any) => !conceptIds.has(e.conceptId))
        .map((e: any) => `${file}: ${e.conceptId}`),
    );
    expect(missing).toEqual([]);
  });

  it('todo conceptId de nível existe em concepts/', () => {
    const missing = levels.flatMap(({ file, data }) =>
      Object.values<any>(data.tracks ?? {}).flatMap((t) =>
        (t.conceptIds ?? []).filter((id: string) => !conceptIds.has(id)).map((id: string) => `${file}: ${id}`),
      ),
    );
    expect(missing).toEqual([]);
  });

  it('related de conceito aponta para conceitos existentes', () => {
    const missing = concepts.flatMap(({ id, data }) =>
      ((data as any).related ?? []).filter((r: string) => !conceptIds.has(r)).map((r: string) => `${id}: ${r}`),
    );
    expect(missing).toEqual([]);
  });

  it('toda afinação de música existe', () => {
    const bad = songs.filter(({ data }) => !(TUNING_IDS as readonly string[]).includes(data.tuning));
    expect(bad.map((s) => s.file)).toEqual([]);
  });

  it('não há duas músicas com mesmo artista + título original', () => {
    const seen = new Map<string, string>();
    const dups: string[] = [];
    for (const { file, data } of songs) {
      const k = `${data.artist}|${data.titleOriginal}`.toLowerCase();
      const prev = seen.get(k);
      if (prev) dups.push(`${prev} = ${file}`);
      seen.set(k, file);
    }
    expect(dups).toEqual([]);
  });
});
