import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { TUNING_IDS, keyTonics, keySlug } from '../../../src/theory';
import { artistSlug } from '../../../src/lib/songs';
import { MVP_QUALITY_IDS } from '../../../src/theory/chords';
import {
  chordTypeSchema,
  conceptSchema,
  levelSchema,
  progressionSchema,
  songSchema,
  tuningTextSchema,
} from '../../../src/content/schemas';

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
const chordTypes = files('chordTypes', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('chordTypes', f) as Record<string, any>,
}));
const tuningTexts = files('tunings', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('tunings', f) as Record<string, any>,
}));
const progressions = files('progressions', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('progressions', f) as Record<string, any>,
}));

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

  it('artistas diferentes não geram o mesmo slug', () => {
    const bySlug = new Map<string, Set<string>>();
    for (const { data } of songs) {
      const slug = artistSlug(data.artist);
      bySlug.set(slug, (bySlug.get(slug) ?? new Set()).add(data.artist));
    }
    const clashes = [...bySlug].filter(([, names]) => names.size > 1).map(([slug, names]) => `${slug}: ${[...names].join(' / ')}`);
    expect(clashes).toEqual([]);
  });

  it('strum.source é o title de uma das sources da música', () => {
    const bad = songs
      .filter(({ data }) => data.strum)
      .filter(({ data }) => !(data.sources ?? []).some((s: any) => s.title === data.strum.source))
      .map((s) => s.file);
    expect(bad).toEqual([]);
  });

  it('há exatamente 1 texto para cada um dos 13 tipos do MVP, e nenhum outro', () => {
    expect(chordTypes.map((c) => c.id).sort()).toEqual([...MVP_QUALITY_IDS].sort());
  });

  it.each(chordTypes)('tipo de acorde $file passa no chordTypeSchema', ({ data }) => {
    expect(chordTypeSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('conceptIds e related dos tipos de acorde resolvem', () => {
    const ids = new Set<string>(MVP_QUALITY_IDS);
    const missing = chordTypes.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesmo`),
    ]);
    expect(missing).toEqual([]);
  });

  it('há exatamente 1 texto para cada uma das 15 afinações, e nenhum outro', () => {
    expect(tuningTexts.map((t) => t.id).sort()).toEqual([...TUNING_IDS].sort());
  });

  it.each(tuningTexts)('afinação $file passa no tuningTextSchema', ({ data }) => {
    expect(tuningTextSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('enharmonic aparece só em drop-c-sustenido', () => {
    expect(tuningTexts.filter(({ data }) => data.enharmonic !== undefined).map((t) => t.id)).toEqual([
      'drop-c-sustenido',
    ]);
  });

  it('conceptIds e related das afinações resolvem, sem apontar para si mesmas', () => {
    const ids = new Set<string>(TUNING_IDS);
    const missing = tuningTexts.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesma`),
    ]);
    expect(missing).toEqual([]);
  });

  it('existem as 9 progressões prontas, e nenhuma outra', () => {
    expect(progressions.map((p) => p.id).sort()).toEqual(
      ['andaluza', 'blues-12', 'dorico-i-vii-iv', 'ii-v-i', 'marusa', 'metal-i-vi-vii', 'pop-i-v-vi-iv', 'rock-i-iv-v', 'royal-road'],
    );
  });

  it.each(progressions)('progressão $file passa no progressionSchema', ({ data }) => {
    expect(progressionSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('todo defaultTonic de progressão está em keyTonics(mode)', () => {
    const bad = progressions
      .filter(({ data }) => !keyTonics(data.mode).some((t) => keySlug(t) === data.defaultTonic))
      .map((p) => p.id);
    expect(bad).toEqual([]);
  });

  it('royal-road e marusa citam os nomes japoneses', () => {
    const sum = (id: string) => progressions.find((p) => p.id === id)!.data.summary as string;
    expect(sum('royal-road')).toContain('王道進行');
    expect(sum('marusa')).toContain('丸サ進行');
    expect(sum('marusa')).toContain('Just the Two of Us');
  });
});
