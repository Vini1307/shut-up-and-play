import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  INTERVALS,
  ROOTS,
  SCALE_TYPES,
  TUNING_IDS,
  chordNotes,
  chordSymbol,
  degreeToChord,
  diatonicChords,
  generateVoicings,
  keyTonics,
  keySlug,
  midiToNote,
  parseKeySlug,
  neckPositions,
  notePt,
  noteSymbol,
  parseNote,
  relativeKey,
  scaleNotes,
  scaleShapes,
  scaleTonic,
  toPitchClass,
  type ScaleTypeId,
  type SpelledNote,
} from '../../../src/theory';
import { INTERVAL_IDS, intervalStaticPaths } from '../../../src/lib/intervalRoutes';
import { artistSlug, songsWithQuality, type SongData } from '../../../src/lib/songs';
import { chordStaticPaths } from '../../../src/lib/chordRoutes';
import { DAY_CHORDS, songForChord } from '../../../src/lib/homePanel';
import { panelSongs } from '../../../src/lib/panelSongs';
import { tuningStaticPaths } from '../../../src/lib/tuningRoutes';
import { readProgressionState } from '../../../src/lib/progressionState';
import { bluesBuilderHref, bluesSearch, bluesView, readBluesParams } from '../../../src/lib/bluesForm';
import { circleSearch, readCircleParams } from '../../../src/lib/circleParams';
import { earSearch, readEarParams } from '../../../src/lib/earTraining';
import { noteTrainerSearch, readNoteTrainerParams } from '../../../src/lib/noteTrainerParams';
import { scaleStaticPaths, scaleTitle } from '../../../src/lib/scaleRoutes';
import { parseParams, toSearch } from '../../../src/audio/metronome/params';
import { QUALITY_IDS, getQuality, parseChordSymbol } from '../../../src/theory/chords';
import { TECHNIQUES, TECHNIQUE_IDS, techniqueStaticPaths } from '../../../src/lib/techniques';
import { QUIZ_IDS } from '../../../src/quiz/generators';
import { toolPath } from '../../../src/lib/trail';
import { PUBLISHED_LEVELS } from '../../../src/lib/trailProgress';
import { url } from '../../../src/lib/url';
import { parseTab } from '../../../src/tab';
import { getTuning } from '../../../src/theory';
import { trainingLevels } from '../fixtures/trainingLevels';
import {
  bluesSongSchema,
  chordTypeSchema,
  conceptSchema,
  intervalSchema,
  levelSchema,
  progressionSchema,
  scaleTypeSchema,
  songSchema,
  techniqueSchema,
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
const conceptBodies = concepts.map((c) => ({
  ...c,
  body: readFileSync(join(root, 'concepts', c.file), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''),
}));

/** Palavras do corpo MDX: sem imports, `<Acorde s="X"/>` vira X, demais tags somem. */
function wordCount(body: string): number {
  const text = body
    .replace(/^import .*$/gm, '')
    .replace(/<Acorde\s+s="([^"]*)"[^>]*\/>/g, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#+ .*$/gm, '');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const pagesDir = join(process.cwd(), 'src/pages');
const dynamicRoutes = new Set([
  ...chordStaticPaths().map((p) => `acordes/${p.params.raiz}/${p.params.tipo}`),
  ...tuningStaticPaths().map((p) => `afinacoes/${p.params.id}`),
  ...intervalStaticPaths().map((p) => `intervalos/${p.params.intervalo}`),
  ...techniqueStaticPaths().map((p) => `tecnicas/${p.params.tecnica}`),
  ...scaleStaticPaths().map((p) => `escalas/${p.params.raiz}/${p.params.tipo}`),
]);

const progressionFallback = { tonic: parseKeySlug('do')!, mode: 'maior' as const, bars: [['I']] as [string][], bpm: 80 };

/**
 * Só bpm, sub, swing e compasso, e cada valor é lido sem ajuste (80 BPM pode vir explícito,
 * mesmo sendo o padrão; `compasso=12-8` precisa ser um compasso que o metrônomo conhece).
 */
function metronomeQueryOk(search: string): boolean {
  const q = new URLSearchParams(search);
  const { params } = parseParams(search);
  const read: Record<string, string> = {
    bpm: String(params.bpm),
    sub: String(params.subdivision),
    swing: String(params.swing),
    compasso: params.meter.replace('/', '-'),
  };
  return [...q.keys()].every((k) => {
    const v = q.get(k) ?? '';
    return k in read && (k === 'compasso' ? v === read[k] : Number(v) === Number(read[k]));
  });
}

/** Ferramentas cuja query só vale na forma que a própria página escreve. */
const canonicalQuery: Record<string, (search: string) => string> = {
  blues: (s) => bluesSearch(readBluesParams(s).options),
  'ciclo-das-quintas': (s) => circleSearch(readCircleParams(s).key),
  ouvido: (s) => earSearch(readEarParams(s).options),
  'treinador-de-notas': (s) => noteTrainerSearch(readNoteTrainerParams(s).options),
};

/** `tool` aponta para uma rota gerada; nas ferramentas que leem a query, ela já é canônica. */
function toolProblem(tool: string): string | null {
  if (tool.startsWith('/')) return 'começa com barra';
  const [path = '', query] = tool.split('?');
  const p = path.replace(/\/+$/, '');
  const exists =
    existsSync(join(pagesDir, p, 'index.astro')) || existsSync(join(pagesDir, `${p}.astro`)) || dynamicRoutes.has(p);
  if (!exists) return `rota ${p} não existe`;
  if (query !== undefined) {
    const search = `?${query}`;
    if (p === 'metronomo' && !metronomeQueryOk(search)) return `query inválida: ${search}`;
    if (p === 'campo-harmonico' && readProgressionState(search, progressionFallback).canonicalSearch !== null)
      return `query inválida: ${search}`;
    const canonical = canonicalQuery[p];
    if (canonical && canonical(search) !== search) return `query inválida: ${search}`;
    if (p !== 'metronomo' && p !== 'campo-harmonico' && !canonical) return `${p} não lê query`;
  }
  return null;
}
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
const scaleTypes = files('scaleTypes', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('scaleTypes', f) as Record<string, any>,
}));
const intervals = files('intervals', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('intervals', f) as Record<string, any>,
}));
const techniques = files('techniques', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('techniques', f) as Record<string, any>,
}));
const bluesSongs = files('bluesSongs', '.yaml').map((f) => ({
  file: f,
  id: f.replace(/\.yaml$/, ''),
  data: readYaml('bluesSongs', f) as Record<string, any>,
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

  it('todo tool de critério de nível é uma ferramenta válida', () => {
    const bad = levels.flatMap(({ file, data }) =>
      Object.values<any>(data.tracks ?? {}).flatMap((t) =>
        ((t.criterion?.tools ?? []) as { tool: string }[]).flatMap(({ tool }) => {
          const problem = toolProblem(tool);
          return problem ? [`${file}: ${tool}: ${problem}`] : [];
        }),
      ),
    );
    expect(bad).toEqual([]);
  });

  const drillGroups = ['warmup', 'chords', 'technique'] as const;
  const drills = levels.flatMap(({ data }) =>
    drillGroups.flatMap((group) =>
      ((data.training?.[group] ?? []) as Record<string, any>[]).map((drill) => ({ level: data.level as number, group, drill })),
    ),
  );

  it('todo nível publicado tem exercício de aquecimento, de acordes e de técnica', () => {
    const missing = PUBLISHED_LEVELS.flatMap((level) =>
      drillGroups.filter((group) => !drills.some((d) => d.level === level && d.group === group)).map((g) => `${level}: ${g}`),
    );
    expect(missing).toEqual([]);
  });

  it('exercício: id único, objetivo curto e sem BPM, conceito que existe e não é de nível mais alto', () => {
    const ids = drills.map(({ drill }) => drill.id);
    expect(new Set(ids).size).toBe(ids.length);
    const levelOf = new Map(concepts.map((c) => [c.id, (c.data as any).level as number]));
    const bad = drills.flatMap(({ level, drill }) => [
      ...([...drill.goal].length > 60 ? [`${drill.id}: objetivo longo`] : []),
      ...(/bpm/i.test(drill.goal) ? [`${drill.id}: BPM no objetivo`] : []),
      ...((levelOf.get(drill.conceptId) ?? Infinity) > level ? [`${drill.id}: conceito ${drill.conceptId}`] : []),
    ]);
    expect(bad).toEqual([]);
  });

  it('exercício: metrônomo com bpm explícito e na ordem do site, e ferramenta válida', () => {
    /** Como `toSearch`, mas com `bpm` sempre presente (80 é o padrão e `toSearch` o omite). */
    const canonical = (query: string) => {
      const { params } = parseParams(query);
      return [`bpm=${params.bpm}`, toSearch({ ...params, bpm: 80 }).slice(1)].filter(Boolean).join('&');
    };
    const bad = drills.flatMap(({ drill }) => {
      const problem = drill.tool ? toolProblem(drill.tool.tool) : null;
      return [
        ...(drill.metronome !== undefined && canonical(drill.metronome) !== drill.metronome ? [`${drill.id}: ${drill.metronome}`] : []),
        ...(problem ? [`${drill.id}: ${problem}`] : []),
      ];
    });
    expect(bad).toEqual([]);
  });

  it('exercício com meta: o BPM está no texto de um critério do mesmo nível, e só exercício com metrônomo tem meta', () => {
    const bad = drills.flatMap(({ level, drill }) => {
      if (drill.targetBpm === undefined) return [];
      const { tracks } = levels.find((l) => l.data.level === level)!.data as Record<string, any>;
      const texts = [tracks['acordes-ritmo'].criterion.text, tracks['riffs-solo'].criterion.text];
      return drill.metronome && texts.some((t) => t.includes(`${drill.targetBpm} BPM`)) ? [] : [drill.id];
    });
    expect(bad).toEqual([]);
    // a lista é curada: só o exercício que é o próprio pedido do critério
    expect(Object.fromEntries(drills.flatMap(({ drill }) => (drill.targetBpm ? [[drill.id, drill.targetBpm]] : [])))).toEqual({
      'n0-acordes-colcheias': 60,
      'n0-tecnica-cromatico-ida-e-volta': 60,
      'n1-acordes-em-g': 60,
      'n1-tecnica-riff-graves': 60,
      'n2-acordes-shuffle': 80,
      'n2-acordes-power-chords': 80,
      'n2-tecnica-palm-mute': 100,
      'n3-aquecimento-pentatonica': 80,
      'n3-acordes-blues': 70,
      'n4-aquecimento-escala-maior': 80,
      'n4-acordes-pestanas': 70,
      'n4-tecnica-pentatonica-tres-tons': 80,
      'n5-acordes-royal-road': 70,
      'n5-acordes-funk': 80,
      'n5-tecnica-cinco-desenhos': 70,
      'n5-tecnica-arpejos': 70,
      'n6-aquecimento-menor-harmonica': 90,
      'n6-acordes-andaluza': 80,
      'n6-acordes-chug': 100,
      'n6-tecnica-tremolo': 120,
      'n6-tecnica-frigio-dominante': 90,
      'n7-acordes-marusa': 80,
      'n7-acordes-sete': 80,
    });
  });

  it('exercício: as sequências e as casas do texto são as da forma e da escala citadas', () => {
    const how = (id: string) => drills.find((d) => d.drill.id === id)?.drill.how as string;
    const bars = (search: string) => bluesView(readBluesParams(search).options).map((b) => b.symbol);
    expect(how('n3-acordes-blues')).toContain(bars('?tom=la&quick=1').join(', '));
    expect(bars('?tom=la&acordes=power').join(' ')).toBe('A5 A5 A5 A5 D5 D5 A5 A5 E5 D5 A5 E5');
    expect(how('n2-acordes-shuffle')).toContain('A5 (compassos 1 a 4), D5 (5 e 6), A5 (7 e 8), E5, D5, A5 e E5');
    // o riff 5–6 sai da corda solta e da casa 2 ao lado, como no power chord aberto
    const riff = { A5: [5, 4], D5: [4, 3], E5: [6, 5] };
    for (const [symbol, [low, high]] of Object.entries(riff)) {
      const shape = Array.from({ length: 6 }, (_, i) => (6 - i === low ? 0 : 6 - i === high ? 2 : null));
      const open = generateVoicings(parseNote(symbol[0]!)!, '5', getTuning('padrao')!).map((v) => v.frets);
      expect(open).toContainEqual(shape);
    }
    expect(how('n2-acordes-shuffle')).toContain('a corda 5 solta junto com a corda 4, duas colcheias na casa 2 e duas na casa 4');
    expect(how('n2-acordes-shuffle')).toContain('em D5 com as cordas 4 e 3, e em E5 com as cordas 6 e 5');
    // o palm mute começa no BPM da página da técnica e sobe até o do critério
    const palmMute = techniques.find((t) => t.id === 'palm-mute')!.data.metronome;
    expect(drills.find((d) => d.drill.id === 'n2-tecnica-palm-mute')?.drill.metronome).toBe(
      `bpm=${palmMute.bpm}&sub=${palmMute.sub}`,
    );
    const span = (key: string, type: ScaleTypeId) => {
      const frets = scaleShapes(getTuning('padrao')!, parseNote(key)!, type)[0]!.positions.map((p) => p.fret);
      return `entre as casas ${Math.min(...frets)} e ${Math.max(...frets)}`;
    };
    expect(how('n3-aquecimento-pentatonica')).toContain(span('A', 'pentatonica-menor'));
    expect(how('n4-aquecimento-escala-maior')).toContain(span('G', 'maior'));
    expect(how('n4-tecnica-pentatonica-maior')).toContain(span('G', 'pentatonica-maior'));
  });

  it('música do treino: em todo nível publicado, o exemplo é de Acordes & Ritmo ou Riffs & Solo dele', () => {
    const bad = trainingLevels.flatMap(({ level, songs: list }) => {
      const { tracks } = levels.find((l) => l.data.level === level)!.data;
      const playable = [...tracks['acordes-ritmo'].conceptIds, ...tracks['riffs-solo'].conceptIds];
      return list
        .filter(({ id, section }) => {
          const { examples } = parseYaml(readFileSync(join(root, 'songs', `${id}.yaml`), 'utf8'));
          return !examples.some(
            (e: any) => e.level === level && playable.includes(e.conceptId) && (e.training ?? e.section) === section,
          );
        })
        .map((s) => `${level}: ${s.id}`);
    });
    expect(bad).toEqual([]);
  });

  it('música do treino: a lista conferida à mão, uma a uma, com o que cada nível ensina', () => {
    // mudou aqui? confira se dá para tocar o trecho só com este nível e os anteriores
    const list = trainingLevels.map((l) => l.songs.map((s) => [s.id, s.section, s.tuning?.name ?? 'Padrão']));
    expect(list).toEqual([
      [],
      [
        ['nirvana--come-as-you-are', 'riff da intro', 'Um tom abaixo (D padrão)'],
        ['alice-in-chains--down-in-a-hole', 'acordes do verso em batida (Am–G–D)', 'Meio tom abaixo (E♭)'],
        ['ac-dc--highway-to-hell', 'acordes da intro em batida (A, D e G)', 'Padrão'],
        ['audioslave--i-am-the-highway', 'intro (C–G–Dm–Am)', 'Padrão'],
        ['alice-in-chains--nutshell', 'intro e verso (Em7, G, D e C)', 'Meio tom abaixo (E♭)'],
        ['lisa--gurenge', 'frase de abertura, só C–D–Em', 'Padrão'],
      ],
      [
        ['ac-dc--back-in-black', 'riff principal (E5–D5–A5)', 'Padrão'],
        ['foo-fighters--everlong', 'riff da intro', 'Drop D'],
        ['nirvana--smells-like-teen-spirit', 'riff da intro (F5–B♭5–A♭5–D♭5)', 'Padrão'],
      ],
      [['stevie-ray-vaughan--pride-and-joy', 'ritmo do verso, simplificado', 'Meio tom abaixo (E♭)']],
      [
        ['kenshi-yonezu--lemon', 'início do verso (G♯m–F♯–E–B)', 'Padrão'],
        ['creed--one-last-breath', 'intro (D–A–Bm–G)', 'Padrão'],
        ['flow--sign', 'intro (Bm e F♯m)', 'Padrão'],
      ],
      [
        ['taeko-onuki--4-00-am', 'acordes do trecho G♭7M–F7–B♭m7, em batida', 'Padrão'],
        ['t-bone-walker--call-it-stormy-monday', 'troca entre os três acordes da base (G9, C9 e D9)', 'Padrão'],
        ['eir-aoi--ignite', 'acordes do refrão em batida (F–G–Em–Am)', 'Padrão'],
        ['alice-in-chains--nutshell', 'acordes do verso em batida (Cadd9, Em7, G e D)', 'Meio tom abaixo (E♭)'],
        ['jimi-hendrix--purple-haze', 'acordes do verso em batida (E7(♯9)–G–A)', 'Padrão'],
        ['flow--sign', 'acordes do pré-refrão em batida (G–A–F♯m–Bm)', 'Padrão'],
        ['red-hot-chili-peppers--snow-hey-oh', 'riff da intro, bem devagar (arpejos de G♯m, E, B e F♯)', 'Padrão'],
        ['gary-moore--still-got-the-blues', 'só os acordes C7M, F7M e Bm7(♭5) da intro, em batida', 'Padrão'],
        ['tk-from-ling-tosite-sigure--unravel', 'acordes do refrão em batida, devagar (E♭7M–Fsus4–F–Gm)', 'Padrão'],
        ['marvin-gaye--whats-going-on', 'acordes do começo do verso em batida (E7M–C♯m7)', 'Padrão'],
        ['ikimonogakari--blue-bird', 'acordes do refrão em batida, devagar (D7M–C♯7–F♯m–Bm7)', 'Padrão'],
        ['ikimonogakari--hotarunohikari', 'acordes do refrão em batida (B♭7M–C–Am7–Dm7)', 'Padrão'],
        ['yoasobi--gunjo', 'primeira frase do refrão em batida, só E♭–F–Dm–Gm', 'Padrão'],
      ],
      [
        ['pantera--cowboys-from-hell', 'riff da intro, bem devagar e com palhetada alternada', 'Padrão'],
        ['lamb-of-god--laid-to-rest', 'riff da intro, bem devagar (Ré frígio dominante)', 'Drop D'],
        ['dick-dale--misirlou', 'tema da intro na corda 6, bem devagar', 'Padrão'],
        ['dire-straits--sultans-of-swing', 'acordes do verso em batida (Dm–C–B♭–A)', 'Padrão'],
        ['megadeth--symphony-of-destruction', 'riff do verso, com power chords (F5–E5)', 'Padrão'],
      ],
      [
        ['radiohead--creep', 'intro e verso em batida (G–B–C–Cm), um acorde por vez', 'Padrão'],
        ['alice-in-chains--down-in-a-hole', 'solo em Lá dórico sobre o verso (Am–G–D)', 'Meio tom abaixo (E♭)'],
        ['grover-washington-jr--just-the-two-of-us', 'introdução e verso em batida (D♭7M–C7–Fm7–E♭m7–A♭7)', 'Padrão'],
        ['anri--last-summer-whisper', 'acordes do verso em batida (F♯m9, A/B, B7 e E7M(9))', 'Padrão'],
        ['the-temptations--my-girl', 'refrão em batida, em Dó (C–Dm7–F–G) e depois em Ré (D–Em7–G–A)', 'Padrão'],
        ['gary-moore--parisienne-walkways', 'acordes da intro em batida (Am, Dm7, G11 e C7M)', 'Padrão'],
        ['alice-in-chains--them-bones', 'riff do verso, contando até 7: soltas no 1 e no 2, casa 1 no 3, casa 2 no 5, casa 3 logo depois do 6', 'Drop C♯ (= Drop D♭)'],
        ['marvin-gaye--whats-going-on', 'fim do verso, só F♯m7 e B13', 'Padrão'],
      ],
    ]);
  });

  it('níveis 5 a 7: todo exemplo de Acordes & Ritmo ou Riffs & Solo diz o que treinar, ou `false`', () => {
    const missing = [5, 6, 7].flatMap((level) => {
      const { tracks } = levels.find((l) => l.data.level === level)!.data;
      const playable = [...tracks['acordes-ritmo'].conceptIds, ...tracks['riffs-solo'].conceptIds];
      return songs
        .filter((s) => (s.data as any).verified)
        .flatMap((s) =>
          ((s.data as any).examples as any[])
            .filter((e) => e.level === level && playable.includes(e.conceptId) && e.training === undefined)
            .map((e) => `${level}: ${s.file} (${e.conceptId})`),
        );
    });
    expect(missing).toEqual([]);
  });

  it('exercício que troca a afinação manda voltar no fim: a música do treino vem depois', () => {
    const retuned = drills.filter(({ drill }) => /afine|drop/i.test(`${drill.goal} ${drill.how}`));
    expect(retuned.map(({ drill }) => drill.id)).toEqual(['n6-acordes-chug']);
    for (const { drill } of retuned) expect(drill.how, drill.id).toMatch(/No fim, volte a corda 6 para Mi\.$/);
  });

  it('campo em tétrades: o texto dá as notas com acidente dos dois tons de 4 acidentes do quiz', () => {
    const text = readFileSync(join(root, 'concepts/campo-em-tetrades.mdx'), 'utf8');
    for (const [tonic, name] of [['E', 'Mi maior'], ['Ab', 'Lá♭ maior']] as const) {
      const accidentals = scaleNotes(parseNote(tonic)!, 'maior').filter((x) => x.alt !== 0).map(notePt);
      expect(accidentals).toHaveLength(4);
      const cited = text.match(new RegExp(`${name} \\(([^)]+)\\)`))![1]!.split(/, | e /);
      expect(cited.sort()).toEqual(accidentals.sort());
    }
  });

  it('nível 0: as semínimas vêm antes das colcheias, como no conceito', () => {
    const chords = drills.filter((d) => d.level === 0 && d.group === 'chords').map((d) => d.drill.id);
    expect(chords).toEqual(['n0-acordes-seminimas', 'n0-acordes-colcheias']);
  });

  it('conceito citado num nível não é de um nível mais alto', () => {
    const levelOf = new Map(concepts.map((c) => [c.id, (c.data as any).level as number]));
    const bad = levels.flatMap(({ file, data }) =>
      Object.values<any>(data.tracks).flatMap((t) =>
        (t.conceptIds as string[]).filter((id) => levelOf.get(id)! > data.level).map((id) => `${file}: ${id}`),
      ),
    );
    expect(bad).toEqual([]);
  });

  it('todo critério de quiz tem perguntas em QUIZ_IDS', () => {
    const bad = levels.flatMap(({ data }) =>
      Object.values<any>(data.tracks)
        .filter((t) => t.criterion.kind === 'quiz' && !(QUIZ_IDS as readonly string[]).includes(t.criterion.id))
        .map((t) => t.criterion.id),
    );
    expect(bad).toEqual([]);
  });

  it.each([
    ['pestana', 'acordes/fa/maior'],
    ['i-v-vi-iv', 'campo-harmonico?tom=sol&modo=maior&p=I-V-vi-IV&bpm=70'],
    ['compasso-6-4', 'metronomo?bpm=70&compasso=6-4'],
    ['dedilhado-simples', 'tecnicas/dedilhado'],
    ['escala-maior', 'escalas/sol/maior'],
    ['pentatonica-maior', 'escalas/sol/pentatonica-maior'],
    ['pentatonica-em-outros-tons', 'escalas/mi/pentatonica-menor'],
    ['triades', 'acordes/do/maior'],
    ['campo-harmonico', 'campo-harmonico'],
    ['armaduras-e-relativo', 'ciclo-das-quintas'],
    ['transposicao-e-capotraste', 'transpositor'],
    ['ouvir-triades', 'ouvido?modo=acordes&itens=maior,menor,dim,aum'],
    ['ouvir-progressoes', 'campo-harmonico?tom=do&modo=maior&p=I-V-vi-IV&bpm=70'],
  ])('conceito %s é do nível 4, está no nível e abre %s', (id, tool) => {
    const data = concepts.find((c) => c.id === id)?.data as any;
    expect(data).toMatchObject({ level: 4, tool });
    expect(toolProblem(tool)).toBeNull();
    const cited = Object.values<any>(levels.find((l) => l.data.level === 4)?.data.tracks ?? {}).flatMap((t) => t.conceptIds);
    expect(cited).toContain(id);
  });

  it('nível 4: metrônomo no andamento do texto, I–V–vi–IV em Sol e a escala maior de Sol', () => {
    const tracks = levels.find((l) => l.data.level === 4)?.data.tracks;
    const tools = (track: string) => tracks?.[track].criterion.tools.map((t: any) => t.tool);
    expect(tools('acordes-ritmo')).toEqual([
      'metronomo?bpm=70',
      'campo-harmonico?tom=sol&modo=maior&p=I-V-vi-IV&bpm=70',
    ]);
    expect(tools('riffs-solo')).toEqual(['metronomo?bpm=80&sub=2', 'escalas/sol/maior']);
  });

  it.each([
    ['fa-pequeno', 'acordes/fa/7m'],
    ['pentatonica-menor', 'escalas/la/pentatonica-menor'],
    ['escala-blues', 'escalas/la/blues'],
    ['bend-e-vibrato', 'tecnicas/bend'],
    ['graus-da-pentatonica', 'intervalos/setima-menor'],
    ['tercas-quarta-e-quinta', 'ouvido?itens=terca-menor,terca-maior,quarta-justa,quinta-justa'],
    ['ouvir-o-iv', 'blues?tom=la'],
  ])('conceito %s é do nível 3, está no nível e abre %s', (id, tool) => {
    const data = concepts.find((c) => c.id === id)?.data as any;
    expect(data).toMatchObject({ level: 3, tool });
    expect(toolProblem(tool)).toBeNull();
    const cited = Object.values<any>(levels.find((l) => l.data.level === 3)?.data.tracks ?? {}).flatMap((t) => t.conceptIds);
    expect(cited).toContain(id);
  });

  it('nível 3: metrônomo no andamento do texto, com swing no shuffle, e a base de 12 compassos', () => {
    const tracks = levels.find((l) => l.data.level === 3)?.data.tracks;
    const tools = (track: string) => tracks?.[track].criterion.tools.map((t: any) => t.tool);
    expect(tools('acordes-ritmo')).toEqual(['metronomo?bpm=70&sub=2&swing=67', 'blues?tom=la&quick=1']);
    const [metronome, tuner, backing] = tools('riffs-solo');
    expect([metronome, tuner]).toEqual(['metronomo?bpm=80&sub=2', 'afinador']);
    expect(url(toolPath(backing))).toBe(
      bluesBuilderHref({ tonic: 'la', chords: 'setima', quick: true, ending: 'turnaround' }, 80),
    );
  });

  /** `src` de cada `<Tab>` do corpo MDX. */
  const tabsOf = (body: string) => [...body.matchAll(/<Tab\b[^>]*?\bsrc="([^"]*)"/g)].map((m) => m[1]!);

  it('toda <Tab> de conceito tem src legível pelo teste e passa no parseTab', () => {
    const bad = conceptBodies.flatMap(({ id, body }) => {
      const tabs = tabsOf(body);
      if (tabs.length !== (body.match(/<Tab\b/g) ?? []).length) return [`${id}: <Tab> sem src="..."`];
      return tabs.flatMap((src) => {
        try {
          parseTab(src, 6);
          return [];
        } catch (e) {
          return [`${id}: ${(e as Error).message}`];
        }
      });
    });
    expect(bad).toEqual([]);
  });

  it('a <Tab> de conceito de escala não fala em música de exemplo da técnica', () => {
    const bad = conceptBodies.flatMap(({ id, data, body }) =>
      (data as any).kind === 'escala'
        ? [...body.matchAll(/<Tab\b[^>]*>/g)]
            .filter(([tag]) => !tag.includes('note="O som mostra as notas e o ritmo."'))
            .map(() => id)
        : [],
    );
    expect(bad).toEqual([]);
  });

  it.each([
    ['pentatonica-menor', 'pentatonica-menor', 'A'],
    ['escala-blues', 'blues', 'A'],
    ['escala-maior', 'maior', 'G'],
    ['pentatonica-maior', 'pentatonica-maior', 'G'],
    ['menor-harmonica', 'menor-harmonica', 'A'],
    ['escalas-japonesas', 'hirajoshi', 'A'],
  ] as [string, ScaleTypeId, string][])('a tab de %s é o desenho 1 de %s em %s, subindo e descendo', (id, type, key) => {
    const tuning = getTuning('padrao')!;
    const tonic = parseNote(key)!;
    const [src, ...rest] = tabsOf(conceptBodies.find((c) => c.id === id)?.body ?? '');
    expect(src).toBeDefined();
    expect(rest).toEqual([]);
    const played = parseTab(src!, 6).flatMap((c) =>
      c.kind === 'beat' ? c.notes.map((n) => ({ string: 6 - n.string, fret: n.fret as number })) : [],
    );
    const allowed = new Set(scaleNotes(tonic, type).map(toPitchClass));
    expect(played.filter((p) => !allowed.has(((tuning.strings[p.string]! + p.fret) % 12) as any))).toEqual([]);
    const up = scaleShapes(tuning, tonic, type)[0]!.positions.map(({ string, fret }) => ({ string, fret }));
    const down = [...up].reverse();
    // a nota do topo pode soar uma vez só ou abrir a descida
    expect([
      [...up, ...down],
      [...up, ...down.slice(1)],
    ]).toContainEqual(played);
  });

  it('os desenhos citados em fa-pequeno são a digitação 4 de F e de F7M', () => {
    const fourth = (q: 'maior' | '7m') => generateVoicings(parseNote('F')!, q, getTuning('padrao')!)[3];
    expect(fourth('maior')).toMatchObject({ frets: [null, null, 3, 2, 1, 1], fingers: [null, null, 4, 3, 1, 2] });
    expect(fourth('7m')).toMatchObject({ frets: [null, null, 3, 2, 1, 0], fingers: [null, null, 3, 2, 1, 0] });
    // o texto, item por item: um dedo, casa ou corda trocado falha aqui
    const body = conceptBodies.find((c) => c.id === 'fa-pequeno')!.body;
    expect(body).toContain('**digitação 4**, na afinação padrão');
    expect(body).toContain(
      '**F7M:** dedo 3 na casa 3 da corda 4, dedo 2 na casa 2 da corda 3 e dedo 1 na casa 1 da corda 2. A corda 1 fica solta.',
    );
    expect(body).toContain(
      '**F pequeno:** dedo 4 na casa 3 da corda 4, dedo 3 na casa 2 da corda 3, dedo 1 na casa 1 da corda 2 e dedo 2 na casa 1 da corda 1.',
    );
  });

  it('pestana: os 4 desenhos são a digitação 1 de F, Fm, B♭ e B♭m, e as de Sol, Ré e Dó são as citadas', () => {
    const voicing = (root: string, q: 'maior' | 'menor', n: number) =>
      generateVoicings(parseNote(root)!, q, getTuning('padrao')!)[n - 1];
    expect(voicing('F', 'maior', 1)).toMatchObject({ frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1] });
    expect(voicing('F', 'menor', 1)).toMatchObject({ frets: [1, 3, 3, 1, 1, 1], fingers: [1, 2, 3, 1, 1, 1] });
    expect(voicing('Bb', 'maior', 1)).toMatchObject({ frets: [null, 1, 3, 3, 3, 1], fingers: [null, 1, 2, 3, 4, 1] });
    expect(voicing('Bb', 'menor', 1)).toMatchObject({ frets: [null, 1, 3, 3, 2, 1], fingers: [null, 1, 3, 4, 2, 1] });
    // i-v-vi-iv: G, D e C com pestana; o Em sai do Bm da casa 2, cinco casas acima
    expect(voicing('G', 'maior', 7)?.frets).toEqual([3, 5, 5, 4, 3, 3]);
    expect(voicing('D', 'maior', 3)?.frets).toEqual([null, 5, 7, 7, 7, 5]);
    expect(voicing('C', 'maior', 5)?.frets).toEqual([null, 3, 5, 5, 5, 3]);
    expect(voicing('B', 'menor', 1)?.frets).toEqual([null, 2, 4, 4, 3, 2]);
    // o texto diz que o site não mostra o Em com pestana na casa 7
    const em = generateVoicings(parseNote('E')!, 'menor', getTuning('padrao')!).map((v) => v.frets);
    expect(em).not.toContainEqual([null, 7, 9, 9, 8, 7]);
  });

  it('related de conceito aponta para conceitos existentes', () => {
    const missing = concepts.flatMap(({ id, data }) =>
      ((data as any).related ?? []).filter((r: string) => !conceptIds.has(r)).map((r: string) => `${id}: ${r}`),
    );
    expect(missing).toEqual([]);
  });

  it.each(conceptBodies)('conceito $id tem o texto final', ({ body }) => {
    expect(body).not.toContain('O texto completo vem');
    const headings = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1]!.trim());
    expect(headings).toEqual(['O que é', 'Como fazer', 'Dica', 'Erro comum']);
    const n = wordCount(body);
    expect(n).toBeGreaterThanOrEqual(120);
    expect(n).toBeLessThanOrEqual(300);
    expect(body).not.toMatch(/confira de ouvido/i);
  });

  it('tool de conceito aponta para uma rota existente', () => {
    const bad = concepts.flatMap(({ id, data }) => {
      const tool = (data as any).tool as string | undefined;
      const problem = tool === undefined ? null : toolProblem(tool);
      return problem ? [`${id}: ${problem}`] : [];
    });
    expect(bad).toEqual([]);
  });

  it('o verificador de tool recusa rotas inexistentes', () => {
    expect(toolProblem('acordes?tipo=5')).toBe('acordes não lê query');
    expect(toolProblem('acordes/mi/15')).toMatch(/não existe/);
    expect(toolProblem('nada')).toMatch(/não existe/);
    expect(toolProblem('metronomo?bpm=999')).toMatch(/query inválida/);
    expect(toolProblem('acordes/mi/5')).toBeNull();
    expect(toolProblem('afinacoes/drop-d')).toBeNull();
    expect(toolProblem('metronomo?bpm=60')).toBeNull();
    expect(toolProblem('metronomo?bpm=80&sub=2&swing=67')).toBeNull();
    expect(toolProblem('metronomo?tempo=80')).toMatch(/query inválida/);
    expect(toolProblem('campo-harmonico?tom=xx')).toMatch(/query inválida/);
    expect(toolProblem('intervalos')).toBeNull();
    expect(toolProblem('intervalos/quinta-justa')).toBeNull();
    expect(toolProblem('intervalos/nona')).toMatch(/não existe/);
    expect(toolProblem('tecnicas')).toBeNull();
    expect(toolProblem('tecnicas/palm-mute')).toBeNull();
    expect(toolProblem('tecnicas/sweep')).toMatch(/não existe/);
    expect(toolProblem('tecnicas/palm-mute?bpm=70')).toBe('tecnicas/palm-mute não lê query');
    expect(toolProblem('metronomo?bpm=60&compasso=12-8')).toBeNull();
    expect(toolProblem('metronomo?bpm=60&compasso=13-8')).toMatch(/query inválida/);
    expect(toolProblem('escalas/la/pentatonica-menor')).toBeNull();
    expect(toolProblem('escalas/la/jonio')).toMatch(/não existe/);
    expect(toolProblem('blues')).toBeNull();
    expect(toolProblem('blues?acordes=menor')).toBeNull();
    expect(toolProblem('blues?tom=la&acordes=power&quick=1&final=resolve')).toBeNull();
    expect(toolProblem('blues?acordes=setima')).toMatch(/query inválida/);
    expect(toolProblem('blues?tom=xx')).toMatch(/query inválida/);
    expect(toolProblem('blues?quick=1&tom=la')).toMatch(/query inválida/);
    expect(toolProblem('ciclo-das-quintas')).toBeNull();
    expect(toolProblem('ciclo-das-quintas?tom=la&modo=menor')).toBeNull();
    expect(toolProblem('ciclo-das-quintas?tom=xx')).toMatch(/query inválida/);
    expect(toolProblem('ciclo-das-quintas?tom=do')).toMatch(/query inválida/);
    expect(toolProblem('ouvido')).toBeNull();
    expect(toolProblem('ouvido?modo=acordes&itens=maior,menor,7')).toBeNull();
    expect(toolProblem('ouvido?itens=terca-menor,terca-maior&som=juntas')).toBeNull();
    expect(toolProblem('ouvido?itens=quinta-justa,oitava')).toMatch(/query inválida/);
    expect(toolProblem('ouvido?itens=nona,oitava')).toMatch(/query inválida/);
    expect(toolProblem('ouvido?bpm=60')).toMatch(/query inválida/);
    expect(toolProblem('treinador-de-notas')).toBeNull();
    expect(toolProblem('treinador-de-notas?notas=todas&tempo=6')).toBeNull();
    expect(toolProblem('treinador-de-notas?tempo=0')).toMatch(/query inválida/);
    expect(toolProblem('treinador-de-notas?tempo=5')).toMatch(/query inválida/);
  });

  it('os conceitos de blues e o shuffle têm blues-12-compassos no related', () => {
    const ids = ['shuffle-12-compassos', 'acordes-7-e-9', 'mistura-de-pentatonicas', 'pergunta-e-resposta', 'blues-lento-12-8', 'blues-menor'];
    const missing = ids.filter((id) => !((concepts.find((c) => c.id === id)?.data as any)?.related ?? []).includes('blues-12-compassos'));
    expect(missing).toEqual([]);
  });

  it('os 6 conceitos de blues existem, com tool válido', () => {
    const ids = ['blues-12-compassos', 'acordes-7-e-9', 'mistura-de-pentatonicas', 'pergunta-e-resposta', 'blues-lento-12-8', 'blues-menor'];
    for (const id of ids) {
      const c = concepts.find((x) => x.id === id);
      expect(c, id).toBeDefined();
      const tool = (c!.data as any).tool as string | undefined;
      expect(tool, id).toBeDefined();
      expect(toolProblem(tool!), id).toBeNull();
    }
  });

  it('há músicas de blues, e cada uma passa no bluesSongSchema', () => {
    expect(bluesSongs.length).toBeGreaterThan(0);
    for (const { file, data } of bluesSongs) {
      expect(bluesSongSchema.safeParse(data).error?.issues, file).toBeUndefined();
    }
  });

  it('conceptIds e songId das músicas de blues resolvem; os order são únicos', () => {
    const songIds = new Set(songs.map((s) => s.file.replace(/\.yaml$/, '')));
    const missing = bluesSongs.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.songId !== undefined && !songIds.has(data.songId) ? [`${id}: songId ${data.songId}`] : []),
    ]);
    expect(missing).toEqual([]);
    const orders = bluesSongs.map(({ data }) => data.order);
    expect(new Set(orders).size).toBe(orders.length);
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

  it('há exatamente 1 texto para cada um dos 20 tipos, e nenhum outro', () => {
    expect(chordTypes.map((c) => c.id).sort()).toEqual([...QUALITY_IDS].sort());
  });

  it.each(chordTypes)('tipo de acorde $file passa no chordTypeSchema', ({ data }) => {
    expect(chordTypeSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('conceptIds e related dos tipos de acorde resolvem', () => {
    const ids = new Set<string>(QUALITY_IDS);
    const missing = chordTypes.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesmo`),
    ]);
    expect(missing).toEqual([]);
  });

  it('todo tipo de tétrade e de extensão liga a um conceito', () => {
    const conceptsOf = (id: string) => chordTypes.find((c) => c.id === id)?.data.conceptIds;
    const missing = QUALITY_IDS.filter((id) => ['tetrade', 'extensao'].includes(getQuality(id).group) && !conceptsOf(id)?.length);
    expect(missing).toEqual([]);
    for (const id of ['7', '7m', 'm7', 'm7b5', 'dim7']) expect(conceptsOf(id), id).toEqual(['tetrades']);
    expect(conceptsOf('9')).toEqual(['acordes-7-e-9']);
    for (const id of ['11', '13']) expect(conceptsOf(id), id).toEqual(['extensoes']);
    expect(conceptsOf('7-sustenido-9')).toEqual(['acorde-hendrix']);
  });

  it.each([
    ['tetrades', 5, 'acordes/do/7m'],
    ['acorde-hendrix', 5, 'acordes/mi/7-sustenido-9'],
    ['extensoes', 7, 'acordes/la/13'],
  ])('conceito %s é do nível %i e abre %s', (id, level, tool) => {
    expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ level, tool });
  });

  it('todo <Acorde> de conceito existe no motor', () => {
    const bad = conceptBodies.flatMap(({ id, body }) =>
      [...body.matchAll(/<Acorde\b[^>]*?\bs="([^"]*)"/g)].filter((m) => !parseChordSymbol(m[1]!)).map((m) => `${id}: ${m[1]}`),
    );
    expect(bad).toEqual([]);
  });

  it('os desenhos citados nos conceitos de tétrades e extensões são os que o site mostra', () => {
    const bodyOf = (id: string) => conceptBodies.find((c) => c.id === id)!.body;
    const frets = (symbol: string) => {
      const { root: r, quality } = parseChordSymbol(symbol)!;
      return generateVoicings(r, quality, getTuning('padrao')!).map((v) => v.frets.map((f) => f ?? 'x').join(' '));
    };
    // [conceito, acorde, desenho, texto que o descreve, nº da digitação quando o texto a cita]
    const cited: [string, string, string, string, number?][] = [
      ['tetrades', 'C', 'x 3 2 0 1 0', 'Comece no <Acorde s="C"/> aberto'],
      ['tetrades', 'C7M', 'x 3 2 0 0 0', 'solte a corda 2'],
      ['tetrades', 'C7', 'x 3 2 3 1 0', 'ponha o dedo 4 na casa 3 da corda 3'],
      ['tetrades', 'Cm7', 'x 3 1 3 1 x', 'corda 5 na casa 3, corda 4 na casa 1, corda 3 na casa 3 e corda 2 na casa 1', 2],
      ['acorde-hendrix', 'E7#9', 'x 7 6 7 8 x', 'casa 8', 7],
      ['acorde-hendrix', 'D7#9', 'x 5 4 5 6 x', 'duas casas para trás'],
      ['acorde-hendrix', 'E9', 'x 7 6 7 7 x', 'a corda 2 desce da casa 8 para a 7'],
      ['acordes-7-e-9', 'E9', 'x 7 6 7 7 x', 'corda 5 na casa 7 (dedo 2), corda 4 na casa 6 (dedo 1), corda 3 na casa 7 (dedo 3) e corda 2 na casa 7 (dedo 4)', 7],
      ['acordes-7-e-9', 'B9', 'x 2 1 2 2 x', 'com a corda 5 na casa 2, vira B9'],
      ['extensoes', 'A7', 'x 0 2 0 2 0', 'de <Acorde s="A7"/> para <Acorde s="A13"/>'],
      ['extensoes', 'A13', 'x 0 2 0 2 2', 'ponha a corda 1 na casa 2'],
      ['extensoes', 'D9', 'x 5 4 5 5 x', 'corda 5 na casa 5, corda 4 na casa 4 e cordas 3 e 2 na casa 5', 2],
      ['extensoes', 'E13', '0 2 0 1 2 0', 'ponha a corda 2 na casa 2'],
    ];
    // o texto do tipo (aparece em todas as raízes) cita a digitação 7 de E7(♯9), só de Mi
    const hendrix = chordTypes.find((c) => c.id === '7-sustenido-9')!.data as { howTo: string; tip: string };
    expect(frets('E7#9')[6]).toBe('x 7 6 7 8 x');
    expect(hendrix.howTo).toContain('digitação 7 na página de E7(♯9)');
    expect(hendrix.howTo).toContain('vale só para Mi');
    expect(hendrix.tip).toContain('cordas 5 a 2');
    for (const f of [hendrix.howTo, hendrix.tip]) expect(f.length).toBeLessThanOrEqual(400);
    for (const [id, symbol, shape, words, n] of cited) {
      const list = frets(symbol);
      expect(list, `${id}: ${symbol}`).toContain(shape);
      expect(bodyOf(id), `${id}: ${symbol}`).toContain(words);
      if (n !== undefined) {
        expect(list[n - 1], `${id}: ${symbol}`).toBe(shape);
        expect(bodyOf(id), `${id}: ${symbol}`).toContain(`digitação ${n}`);
      }
    }
  });

  it('howTo e tip das extensões que citam casa ou corda dizem "afinação padrão"', () => {
    for (const id of ['9', '11', '13', '7-sustenido-9']) {
      const data = chordTypes.find((c) => c.id === id)!.data as { howTo: string; tip: string };
      for (const [k, text] of [['howTo', data.howTo], ['tip', data.tip]] as const) {
        if (/\bcasas?\b|\bcordas?\b/i.test(text)) expect(text, `${id}.${k}`).toContain('afinação padrão');
      }
    }
  });

  it('as músicas de cada tipo: só a que tem o acorde, e nenhum exemplo reprovado na pesquisa', () => {
    const entries = songs.map(({ file, data }) => ({ id: file.replace(/\.yaml$/, ''), data: songSchema.parse(data) as SongData }));
    const ids = (q: (typeof QUALITY_IDS)[number]) => songsWithQuality(entries, q).map((s) => s.id);
    expect(ids('7m')).toEqual(expect.arrayContaining(['ikimonogakari--blue-bird', 'taeko-onuki--4-00-am', 'marvin-gaye--whats-going-on']));
    expect(ids('7m')).not.toContain('anri--remember-summer-days');
    expect(ids('9')).toEqual(['t-bone-walker--call-it-stormy-monday']);
    expect(ids('13')).toEqual(['marvin-gaye--whats-going-on']);
    expect(ids('7-sustenido-9')).toEqual(['jimi-hendrix--purple-haze']);
    expect(ids('m7b5')).toEqual(['gary-moore--still-got-the-blues']);
    expect(ids('11')).toEqual(['gary-moore--parisienne-walkways']);
    expect(ids('m9')).toEqual(['anri--last-summer-whisper', 'mariya-takeuchi--plastic-love']);
    expect(ids('7m9')).toEqual(['anri--last-summer-whisper']);
    expect(ids('6')).toEqual(['the-beatles--let-it-be']);
    expect(ids('dim7')).toEqual([]);
  });

  it('cada acorde do dia da home tem música verificada no tom, na afinação padrão e sem capotraste', () => {
    const entries = songs.map(({ file, data }) => ({ id: file.replace(/\.yaml$/, ''), data: songSchema.parse(data) as SongData }));
    const panel = panelSongs(entries);
    const missing = DAY_CHORDS.filter((c) => !songForChord(panel, c.symbol, new Date(2026, 11, 18, 12))).map((c) => c.symbol);
    expect(missing).toEqual([]);
  });

  it('nome de trecho em progression não cita acorde menor: o título sai em caixa-alta e B♭m7 viraria B♭M7', () => {
    const bad = songs.flatMap(({ file, data }) =>
      (data.progression ?? []).filter((p: any) => /[A-G][♯♭#b]?m/.test(p.section)).map((p: any) => `${file}: ${p.section}`),
    );
    expect(bad).toEqual([]);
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

  it('há exatamente 1 texto para cada tipo de escala, e nenhum outro', () => {
    expect(scaleTypes.map((t) => t.id).sort()).toEqual(SCALE_TYPES.map((t) => t.id).sort());
  });

  it.each(scaleTypes)('tipo de escala $file passa no scaleTypeSchema', ({ data }) => {
    expect(scaleTypeSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('conceptIds e related dos tipos de escala resolvem, sem apontar para si mesmos', () => {
    const ids = new Set<string>(SCALE_TYPES.map((t) => t.id));
    const missing = scaleTypes.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesmo`),
    ]);
    expect(missing).toEqual([]);
  });

  describe('textos das escalas conferidos contra a teoria', () => {
    const FIELDS = ['personality', 'sound', 'whenToUse', 'howTo', 'tip', 'theory', 'commonMistake', 'relativeText'];
    const textOf = (data: Record<string, any>) => FIELDS.map((f) => data[f]).join('\n');
    const fresh = scaleTypes.filter(({ id }) => SCALE_TYPES.find((t) => t.id === id)?.group !== 'primeiras');
    const symbols = (tonic: SpelledNote, type: ScaleTypeId) => scaleNotes(tonic, type).map(noteSymbol).join(' ');
    const std = getTuning('padrao')!;

    it('toda lista "Nome (notas)" é a da escala com esse nome', () => {
      const byTitle = new Map(
        ROOTS.flatMap((r) =>
          SCALE_TYPES.map((t) => [scaleTitle(r.note, t.id), symbols(scaleTonic(r.note, t.id), t.id)] as const),
        ),
      );
      const found = new Map<string, number>();
      for (const { id, data } of scaleTypes) {
        // "Lá menor" quer dizer menor natural
        for (const [, name, notes] of textOf(data).matchAll(/([A-ZÀ-Ú][^().,:]*?) \(([A-G][♯♭]?(?: [A-G][♯♭]?)+)\)/gu)) {
          const title = [...byTitle.keys()]
            .filter((k) => name!.endsWith(k) || `${name} natural`.endsWith(k))
            .sort((a, b) => b.length - a.length)[0];
          expect(title, `${id}: ${name}`).toBeDefined();
          expect(notes, `${id}: ${name}`).toBe(byTitle.get(title!));
          found.set(id, (found.get(id) ?? 0) + 1);
        }
      }
      // sem isto, uma regex que parasse de casar passaria vazia
      expect(fresh.map((t) => t.id).filter((id) => !found.get(id))).toEqual([]);
    });

    it.each(fresh)('$id: graus, notas do exemplo, comparação e casas do desenho 1', ({ id, data }) => {
      const type = SCALE_TYPES.find((t) => t.id === id)!;
      const [, degrees, root, notes] = /^Tem \d notas: ([^.]+)\. Em (\S+), são ([A-G♯♭ ]+)[.,]/u.exec(data.theory)!;
      expect(degrees).toBe(type.degrees.join(' '));
      expect(notes).toBe(symbols(parseNote(root!)!, type.id));

      const [, from, to] = /Em Lá, na afinação padrão, ele fica entre as casas (\d+) e (\d+)\./.exec(data.howTo)!;
      const shape = scaleShapes(std, parseNote('A')!, type.id)[0]!;
      expect(shape.frets).toEqual({ from: Number(from), to: Number(to) });
      expect(data.howTo).toContain(`${type.notesPerString} notas por corda`);
      const wide = std.strings.filter((_, s) => {
        const frets = shape.positions.filter((p) => p.string === s).map((p) => p.fret);
        return Math.max(...frets) - Math.min(...frets) === 4;
      }).length;
      // quantas cordas abrem 5 casas: as japonesas sempre dizem
      const phrases = ['um dedo por casa dá conta', 'A corda Sol pede abertura de 5 casas', 'Duas cordas pedem abertura de 5 casas'];
      const said = phrases.filter((p) => (data.howTo as string).includes(p));
      expect(said).toEqual(type.group === 'japonesas' ? [phrases[wide]] : []);
    });

    it.each([
      ['menor-harmonica', 'A', ['E'], ['Em', 'G']],
      ['frigio-dominante', 'E', ['E', 'F', 'E5', 'E7'], []],
      ['frigio', 'E', ['Em', 'E5', 'F', 'F5'], []],
      ['dorico', 'D', ['Dm', 'G', 'C'], ['Bb']],
      ['lidio', 'F', ['F', 'G', 'C'], []],
      ['mixolidio', 'G', ['G', 'F', 'C', 'G7'], []],
      ['locrio', 'B', ['Bdim'], ['B5']],
      ['hirajoshi', 'E', ['Em', 'C', 'E5'], []],
      ['in-sen', 'A', ['A5', 'D5', 'Gm'], []],
      ['iwato', 'B', ['F', 'Am'], ['B5']],
      ['kumoijoshi', 'E', ['E5', 'F', 'Am'], []],
      ['yo', 'C', ['C5', 'F', 'Dm'], []],
    ] as [ScaleTypeId, string, string[], string[]][])(
      '%s em %s: os acordes indicados cabem na escala, e os contraexemplos não',
      (type, root, inside, outside) => {
        const pcs = new Set(scaleNotes(parseNote(root)!, type).map(toPitchClass));
        const fits = (symbol: string) => {
          const chord = parseChordSymbol(symbol)!;
          return chordNotes(chord.root, chord.quality).every((x) => pcs.has(toPitchClass(x)));
        };
        expect(inside.filter((c) => !fits(c))).toEqual([]);
        expect(outside.filter(fits)).toEqual([]);
        const text = textOf(scaleTypes.find((t) => t.id === type)!.data);
        for (const c of [...inside, ...outside]) expect(text).toContain(c.replace('Bb', 'B♭'));
      },
    );

    it('as casas citadas nos textos de frígio e frígio dominante', () => {
      const low = (type: ScaleTypeId, root: string) =>
        scaleShapes(std, parseNote(root)!, type)[0]!.positions.filter((p) => p.string === 0).map((p) => p.fret);
      const text = (id: string) => textOf(scaleTypes.find((t) => t.id === id)!.data);
      expect(low('frigio-dominante', 'A')).toEqual([5, 6, 9]);
      expect(text('frigio-dominante')).toContain('5, 6 e 9');
      expect(low('frigio-dominante', 'E')).toEqual([0, 1, 4]);
      expect(text('frigio-dominante')).toContain('as casas 0, 1 e 4');
      expect(low('frigio', 'E').slice(0, 2)).toEqual([0, 1]);
      const gString = scaleShapes(std, parseNote('A')!, 'in-sen')[0]!.positions.filter((p) => p.string === 3);
      expect(gString.map((p) => p.fret)).toEqual([3, 7]);
    });

    it('"casa" é só o traste, nunca a tônica', () => {
      const tonicAsHome = /(é a|outra|do Ré a|até a|d?a mesma|perde a|colada na|acorde da|como|volta para|para|[Aa]) casa(?= continua|[:.,]|$)/mu;
      const texts = [
        ...scaleTypes.map(({ id, data }) => [id, textOf(data)]),
        ...['modos-gregos', 'frigio-e-frigio-dominante', 'menor-harmonica', 'escalas-japonesas'].map((id) => {
          const { data } = concepts.find((c) => c.id === id)!;
          return [id, `${(data as any).summary}\n${conceptBodies.find((c) => c.id === id)!.body}`];
        }),
      ];
      expect(texts.flatMap(([id, text]) => (tonicAsHome.test(text!) ? [`${id}: ${tonicAsHome.exec(text!)![0]}`] : []))).toEqual([]);
    });

    it('a menor e a maior contam os nomes gregos, e nenhum texto novo cita música', () => {
      const theory = (id: string) => scaleTypes.find((t) => t.id === id)!.data.theory as string;
      expect(theory('maior')).toContain('jônio');
      expect(theory('menor')).toContain('eólio');
      const titles = songs.map((s) => s.data.titleOriginal as string).filter((t) => t.length > 4);
      for (const { id, data } of fresh) {
        expect(titles.filter((t) => textOf(data).includes(t)), id).toEqual([]);
      }
    });
  });

  it('há exatamente 1 texto para cada intervalo, e nenhum outro', () => {
    expect(intervals.map((i) => i.id).sort()).toEqual([...INTERVAL_IDS].sort());
  });

  it.each(intervals)('intervalo $file passa no intervalSchema', ({ data }) => {
    expect(intervalSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('o título de cada intervalo é o nome da tabela', () => {
    for (const { id, data } of intervals) expect(data.title, id).toBe(INTERVALS.find((i) => i.id === id)?.name);
  });

  it('conceptIds, related e songId dos intervalos resolvem, e related não aponta para si', () => {
    const ids = new Set<string>(INTERVAL_IDS);
    const songIds = new Set(songs.map((s) => s.file.replace(/\.yaml$/, '')));
    const missing = intervals.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesmo`),
      ...(data.references ?? [])
        .filter((r: any) => r.songId !== undefined && !songIds.has(r.songId))
        .map((r: any) => `${id}: songId ${r.songId}`),
      ...(data.references ?? [])
        .filter((r: any) => typeof r.source !== 'string' || !r.source.startsWith('https://'))
        .map((r: any) => `${id}: source ${r.song}`),
    ]);
    expect(missing).toEqual([]);
  });

  it('há exatamente 1 texto para cada técnica, e nenhum outro', () => {
    expect(techniques.map((t) => t.id).sort()).toEqual([...TECHNIQUE_IDS].sort());
  });

  it.each(techniques)('técnica $file passa no techniqueSchema', ({ data }) => {
    expect(techniqueSchema.safeParse(data).error?.issues).toBeUndefined();
  });

  it('title e hand de cada técnica batem com TECHNIQUES', () => {
    for (const { id, data } of techniques) {
      const t = TECHNIQUES.find((x) => x.id === id);
      expect(data.title, id).toBe(t?.title);
      expect(data.hand, id).toBe(t?.hand);
    }
  });

  it('toda tab de exercício passa no parseTab com a afinação do exercício', () => {
    const bad = techniques.flatMap(({ id, data }) =>
      (data.exercises ?? []).flatMap((ex: any, i: number) => {
        const tuning = getTuning(ex.tuning ?? 'padrao');
        if (!tuning) return [`${id}#${i}: afinação ${ex.tuning}`];
        try {
          parseTab(ex.tab, tuning.strings.length);
          return [];
        } catch (e) {
          return [`${id}#${i}: ${(e as Error).message}`];
        }
      }),
    );
    expect(bad).toEqual([]);
  });

  it('conceptIds, related e songId das técnicas resolvem; fontes são https', () => {
    const ids = new Set<string>(TECHNIQUE_IDS);
    const songIds = new Set(songs.map((s) => s.file.replace(/\.yaml$/, '')));
    const missing = techniques.flatMap(({ id, data }) => [
      ...(data.conceptIds ?? []).filter((c: string) => !conceptIds.has(c)).map((c: string) => `${id}: concept ${c}`),
      ...(data.related ?? []).filter((r: string) => !ids.has(r)).map((r: string) => `${id}: related ${r}`),
      ...(data.related ?? []).filter((r: string) => r === id).map(() => `${id}: related a si mesma`),
      ...(data.examples ?? [])
        .filter((e: any) => e.songId !== undefined && !songIds.has(e.songId))
        .map((e: any) => `${id}: songId ${e.songId}`),
      ...(data.examples ?? []).flatMap((e: any) =>
        (e.sources ?? [])
          .filter((s: any) => typeof s.url !== 'string' || !s.url.startsWith('https://'))
          .map((s: any) => `${id}: fonte ${s.title}`),
      ),
    ]);
    expect(missing).toEqual([]);
  });

  it('media das técnicas: imagem existe na coleção images, não é gerada, e o loop tem webm e mp4 até 400 KB', () => {
    const imageRecords = new Map(
      files('images', '.yaml').map((f) => [f.replace(/\.yaml$/, ''), readYaml('images', f) as Record<string, any>]),
    );
    const bad = techniques.flatMap(({ id, data }) =>
      (data.media ?? []).flatMap((m: any, i: number) => {
        const where = `${id}#media${i}`;
        const rec = imageRecords.get(m.image);
        const problems: string[] = [];
        if (!rec) problems.push(`${where}: imagem ${m.image} não existe em src/content/images`);
        else if (rec.kind === 'gerada') problems.push(`${where}: imagem gerada por IA não vale em técnica`);
        else if (m.loop !== undefined && rec.kind !== 'loop') problems.push(`${where}: com loop, a imagem precisa ser kind: loop`);
        else if (m.loop === undefined && rec.kind !== 'foto') problems.push(`${where}: sem loop, a imagem precisa ser kind: foto`);
        if (m.loop !== undefined) {
          for (const ext of ['webm', 'mp4']) {
            const file = join(process.cwd(), 'public/loops', `${m.loop}.${ext}`);
            if (!existsSync(file)) problems.push(`${where}: falta public/loops/${m.loop}.${ext}`);
            else if (statSync(file).size > 400 * 1024) problems.push(`${where}: ${m.loop}.${ext} passa de 400 KB`);
          }
        }
        return problems;
      }),
    );
    expect(bad).toEqual([]);
  });

  it('o metrônomo de cada técnica gera uma query canônica', () => {
    const bad = techniques
      .filter(({ data }) => toolProblem(`metronomo?bpm=${data.metronome.bpm}&sub=${data.metronome.sub}`) !== null)
      .map((t) => t.id);
    expect(bad).toEqual([]);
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

  it('conceptId de progressão existe e não é de nível mais alto que o dela', () => {
    const linked = Object.fromEntries(progressions.flatMap(({ id, data }) => (data.conceptId ? [[id, data.conceptId]] : [])));
    expect(linked).toEqual({
      'blues-12': 'blues-12-compassos',
      marusa: 'marusa',
      'pop-i-v-vi-iv': 'i-v-vi-iv',
      'rock-i-iv-v': 'i-iv-v',
      'royal-road': 'royal-road',
    });
    const levelOf = new Map(concepts.map((c) => [c.id, (c.data as any).level as number]));
    const bad = progressions.filter(({ data }) => data.conceptId && (levelOf.get(data.conceptId) ?? Infinity) > data.level);
    expect(bad.map((p) => p.id)).toEqual([]);
  });

  it.each([
    ['royal-road', 5, 'campo-harmonico?tom=do&modo=maior&p=IV7M-V7-iii7-vi7&bpm=70'],
    ['marusa', 7, 'campo-harmonico?tom=do&modo=maior&p=IV7M-III7-vi7_v7-I7&bpm=80'],
  ])('conceito %s é do nível %i e abre a mesma progressão do cartão', (id, level, tool) => {
    expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ kind: 'progressao', level, tool });
    const card = progressions.find((p) => p.id === id)!.data;
    expect(card.level).toBe(level);
    expect(new URLSearchParams(tool.split('?')[1]).get('p')).toBe(card.bars.join('-'));
  });

  /** Os acordes são esses graus no tom maior da música (ou na relativa maior), com a grafia certa? */
  const matchesDegrees = (key: string, chords: string[], degrees: string[][]) => {
    const minor = key.endsWith('m');
    const tonic = parseNote(minor ? key.slice(0, -1) : key)!;
    const major = minor ? relativeKey({ tonic, mode: 'menor' }).tonic : tonic;
    return (
      chords.length === degrees.length &&
      chords.every((c, i) => degrees[i]!.some((d) => JSON.stringify(degreeToChord(d, major, 'maior')) === JSON.stringify(parseChordSymbol(c))))
    );
  };
  const songsTeaching = (conceptId: string) =>
    songs
      .filter(({ data }) => data.examples.some((e: any) => e.conceptId === conceptId))
      .map(({ file, data }) => ({
        id: file.replace(/\.yaml$/, ''),
        key: data.key as string,
        parts: (data.progression ?? []).map((p: any) => p.chords) as string[][],
      }));

  it('Royal Road: cada música tem um trecho IV–V–iii–vi no próprio tom', () => {
    const list = songsTeaching('royal-road');
    expect(list.map((s) => s.id)).toEqual(['eir-aoi--ignite', 'flow--sign', 'ikimonogakari--hotarunohikari', 'yoasobi--gunjo']);
    const royal = [['IV', 'IV7M'], ['V', 'V7'], ['iii', 'iii7'], ['vi', 'vi7']];
    const bad = list.filter(({ key, parts }) => !parts.some((p) => matchesDegrees(key, p, royal)));
    expect(bad.map((s) => s.id)).toEqual([]);
  });

  it('丸サ: cada música tem um trecho IV7M–III7–vi, e Just the Two of Us tem os 5 acordes', () => {
    const list = songsTeaching('marusa');
    expect(list.map((s) => s.id)).toEqual([
      'grover-washington-jr--just-the-two-of-us',
      'ikimonogakari--blue-bird',
      'taeko-onuki--4-00-am',
    ]);
    const half = [['IV7M'], ['III7'], ['vi', 'vi7']];
    const bad = list.filter(({ key, parts }) => !parts.some((p) => matchesDegrees(key, p.slice(0, 3), half)));
    expect(bad.map((s) => s.id)).toEqual([]);
    const { key, parts } = list[0]!;
    expect(matchesDegrees(key, parts[0]!, [['IV7M'], ['III7'], ['vi7'], ['v7'], ['I7']])).toBe(true);
  });

  it('os acordes dos textos de Royal Road e 丸サ são os graus nos tons citados', () => {
    const inTone = (key: string, degrees: string[]) =>
      degrees.map((d) => {
        const { root, quality } = degreeToChord(d, parseNote(key)!, 'maior')!;
        return chordSymbol(root, quality);
      });
    const cited = (id: string) =>
      new Set(
        [...conceptBodies.find((c) => c.id === id)!.body.matchAll(/<Acorde s="([^"]*)"/g)].map((m) => {
          const { root, quality } = parseChordSymbol(m[1]!)!;
          return chordSymbol(root, quality);
        }),
      );
    const royal = ['IV7M', 'V7', 'iii7', 'vi7'];
    expect([...cited('royal-road')]).toEqual(
      expect.arrayContaining([...inTone('C', ['I', 'IV', 'V', 'iii', 'vi', ...royal]), ...inTone('D', royal)]),
    );
    const marusa = ['IV7M', 'III7', 'vi7', 'v7', 'I7'];
    expect([...cited('marusa')]).toEqual(
      expect.arrayContaining([...inTone('C', [...marusa, 'iii7']), ...inTone('Ab', marusa)]),
    );
  });

  describe('nível 5', () => {
    const std = getTuning('padrao')!;
    const level = levels.find((l) => l.data.level === 5)?.data;
    const body = (id: string) => conceptBodies.find((c) => c.id === id)?.body ?? '';
    const plain = (id: string) =>
      body(id).replace(/<Acorde\s+s="([^"]*)"[^>]*\/>/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
    const chord = (symbol: string) => parseChordSymbol(symbol)!;
    const notes = (symbol: string) => chordNotes(chord(symbol).root, chord(symbol).quality).map(notePt);
    const voicings = (symbol: string) =>
      generateVoicings(chord(symbol).root, chord(symbol).quality, std).map((v) => v.frets.map((f) => f ?? 'x').join(' '));
    /** Nota de uma corda (6 = grave) e casa, como altura MIDI. */
    const midi = (string: number, fret: number) => std.strings[6 - string]! + fret;
    const pcsOf = (symbol: string) => new Set<number>(chordNotes(chord(symbol).root, chord(symbol).quality).map(toPitchClass));
    /** As notas de uma tab de notas soltas, por ordem. */
    const played = (src: string) =>
      parseTab(src, 6).flatMap((c) => (c.kind === 'beat' ? c.notes.map((n) => [n.string, n.fret as number] as const) : []));
    const shapes = scaleShapes(std, parseNote('A')!, 'pentatonica-menor');

    it.each([
      ['tetrades', 'acordes/do/7m'],
      ['royal-road', 'campo-harmonico?tom=do&modo=maior&p=IV7M-V7-iii7-vi7&bpm=70'],
      ['acorde-hendrix', 'acordes/mi/7-sustenido-9'],
      ['acordes-7-e-9', 'acordes/mi/7'],
      ['sus-e-add9', 'acordes/re/sus4'],
      ['semicolcheias-funk', 'tecnicas/batida-funk'],
      ['ligar-a-pentatonica', 'escalas/la/pentatonica-menor'],
      ['arpejos-de-tetrades', 'acordes/la/7m'],
      ['campo-em-tetrades', 'campo-harmonico?tom=do&modo=maior&p=I7M-ii7-iii7-IV7M-V7-vi7-vii7b5-I7M&bpm=70'],
      ['ii-v-i', 'campo-harmonico?tom=do&modo=maior&p=ii7-V7-I7M-I7M&bpm=70'],
      ['ouvir-tetrades', 'ouvido?modo=acordes&itens=7,7m,m7,m7b5'],
    ])('conceito %s é do nível 5, está no nível e abre %s', (id, tool) => {
      expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ level: 5, tool });
      expect(toolProblem(tool)).toBeNull();
      expect(Object.values<any>(level?.tracks ?? {}).flatMap((t) => t.conceptIds)).toContain(id);
    });

    it('ids, BPM e ferramentas dos critérios, e a Royal Road em Ré que o link abre', () => {
      const criteria = Object.values<any>(level!.tracks).map((t) => t.criterion);
      expect(criteria.map((c) => c.id)).toEqual(['n5-acordes-ritmo', 'n5-riffs-solo', 'n5-teoria', 'n5-ouvido']);
      expect(criteria.slice(0, 2).map((c) => c.bpm)).toEqual([70, 70]);
      for (const quiz of criteria.slice(2)) expect(quiz).toMatchObject({ minScore: 0.8, rounds: 2, questions: 10 });
      const tools = (i: number) => criteria[i].tools.map((t: any) => t.tool);
      const royal = 'campo-harmonico?tom=re&modo=maior&p=IV7M-V7-iii7-vi7&bpm=70';
      expect(tools(0)).toEqual([royal, 'metronomo?bpm=70', 'metronomo?bpm=80&sub=4']);
      expect(tools(1)).toEqual(['metronomo?bpm=70&sub=2', 'escalas/la/pentatonica-menor']);
      const { state } = readProgressionState(`?${royal.split('?')[1]}`, progressionFallback);
      const symbols = state.bars.map(([d]) => {
        const { root: r, quality } = degreeToChord(d, state.tonic, state.mode)!;
        return chordSymbol(r, quality);
      });
      expect(state.bpm).toBe(70);
      expect(criteria[0].text).toContain(symbols.join('–'));
      expect(level!.training.chords[0].goal).toContain(symbols.join(' – '));
    });

    it('treino: as casas do texto são as dos acordes e dos desenhos', () => {
      const how = (id: string) => drills.find((d) => d.drill.id === id)?.drill.how as string;
      const [one, two] = shapes;
      expect(how('n5-aquecimento-desenhos-1-e-2')).toContain(`desenho 1, entre as casas ${one!.frets.from} e ${one!.frets.to}`);
      expect(how('n5-aquecimento-desenhos-1-e-2')).toContain(`desenho 2, entre as casas ${two!.frets.from} e ${two!.frets.to}`);
      expect(one!.positions.at(-1)!.fret).toBe(8);
      expect(two!.positions.at(-1)!.fret).toBe(10);
      expect(voicings('F#m7')[0]).toBe('2 4 2 2 2 2');
      expect([voicings('G7M')[0], voicings('A7')[0], voicings('Bm7')[0]].every((v) => v!.includes('0'))).toBe(true);
      expect(how('n5-acordes-royal-road')).toContain('pestana na casa 2 e ponha outro dedo na casa 4 da corda 5');
      expect(how('n5-acordes-sus')).toContain('casa 2 no D, casa 3 no Dsus4 e solta no Dsus2');
    });

    it('sus e add9: as notas, as casas e a digitação do Cadd9', () => {
      for (const s of ['D', 'Dsus2', 'Dsus4']) expect(body('sus-e-add9')).toContain(`| <Acorde s="${s}"/> | ${notes(s).join(', ')} |`);
      expect(notes('Cadd9')).toEqual(['Dó', 'Mi', 'Sol', 'Ré']);
      expect(['D', 'Dsus4', 'Dsus2'].map((s) => voicings(s)[0])).toEqual(['x x 0 2 3 2', 'x x 0 2 3 3', 'x x 0 2 3 0']);
      expect([voicings('C')[0], voicings('Cadd9')[1]]).toEqual(['x 3 2 0 1 0', 'x 3 2 0 3 0']);
      expect([notes('Csus2').includes('Mi'), notes('C9').includes('Si♭'), notes('Cadd9').includes('Si♭')]).toEqual([false, true, false]);
      expect(['Csus2', 'Cadd9', 'C9'].every((s) => notes(s).includes('Ré'))).toBe(true);
    });

    it('funk: o E9 da casa 7, a tab de um compasso e o D9 da dica', () => {
      expect(voicings('E9')[6]).toBe('x 7 6 7 7 x');
      expect(plain('semicolcheias-funk')).toContain('corda 5 na casa 7, corda 4 na casa 6 e cordas 3 e 2 na casa 7');
      const beats = parseTab(tabsOf(body('semicolcheias-funk'))[0]!, 6).flatMap((c) => (c.kind === 'beat' ? [c.notes] : []));
      expect(beats).toHaveLength(16);
      beats.forEach((b, i) =>
        expect(b.map((n) => n.fret)).toEqual(i % 4 === 0 ? [7, 6, 7, 7] : ['x', 'x', 'x', 'x']),
      );
      // dica: o mesmo desenho, 2 casas abaixo
      expect(voicings('D9')).toContain('x 5 4 5 5 x');
      expect(plain('semicolcheias-funk')).toContain('Com a corda 5 na casa 5, ele vira D9');
    });

    it('CAGED: casas dos 5 desenhos e o acorde de Dó dentro de cada um, pela casa da pestana', () => {
      const open: Record<string, [string, (number | null)[]]> = {
        Sol: ['G', [3, 2, 0, 0, 0, 3]],
        Mi: ['E', [0, 2, 2, 1, 0, 0]],
        Ré: ['D', [null, null, 0, 2, 3, 2]],
        Dó: ['C', [null, 3, 2, 0, 1, 0]],
        Lá: ['A', [null, 0, 2, 2, 2, 0]],
      };
      const rows: [string, number, string][] = [['Sol', 5, '5'], ['Mi', 8, '8'], ['Ré', 10, '10'], ['Dó', 12, '12'], ['Lá', 15, '15 ou 3']];
      rows.forEach(([form, barre, label], i) => {
        const shape = shapes[i]!;
        expect(body('ligar-a-pentatonica')).toContain(`| ${i + 1} | ${shape.frets.from} a ${shape.frets.to} | ${form} | ${label} |`);
        const [symbol, frets] = open[form]!;
        expect(voicings(symbol)).toContain(frets.map((f) => f ?? 'x').join(' '));
        expect((toPitchClass(parseNote(symbol)!) + barre) % 12, form).toBe(0);
        const at = new Set(shape.positions.map((p) => `${p.string}:${p.fret}`));
        const moved = frets.flatMap((f, s) => (f === null ? [] : [`${s}:${f + barre}`]));
        expect(moved.filter((m) => !at.has(m)), form).toEqual([]);
      });
      expect([shapes[0]!.frets.from, shapes[4]!.frets.to]).toEqual([5, 17]);
      const pcs = (root: string, type: ScaleTypeId) => scaleNotes(parseNote(root)!, type).map(notePt).sort();
      expect(pcs('A', 'pentatonica-menor')).toEqual(pcs('C', 'pentatonica-maior'));
      // dica: na casa 3, a forma de Mi é Sol
      expect((toPitchClass(parseNote('E')!) + 3) % 12).toBe(toPitchClass(parseNote('G')!));
    });

    it('a tab dos 5 desenhos sobe o 1, desce o 2, sobe o 3, desce o 4 e sobe o 5', () => {
      const path = shapes.flatMap((s, i) => {
        const up = s.positions.map((p) => [6 - p.string, p.fret]);
        return i % 2 ? up.reverse() : up;
      });
      expect(tabsOf(body('ligar-a-pentatonica')).map(played)).toEqual([path]);
    });

    it('arpejos: as casas da tabela são todas as notas do acorde na posição, e a tab segue a tabela', () => {
      const table = body('arpejos-de-tetrades')
        .split('\n')
        .filter((l) => /^\| [1-6] \|/.test(l))
        .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
      expect(table.map((r) => r[0])).toEqual(['6', '5', '4', '3', '2', '1']);
      const paths = ['A7M', 'A7', 'Am7'].map((symbol, col) => {
        const up = table.flatMap((r) => r[col + 1]!.split(' e ').map((f) => [Number(r[0]), Number(f)] as const));
        const pitches = up.map(([s, f]) => midi(s, f));
        // sobe por todas as notas do acorde, sem pular nenhuma, em duas oitavas
        const all = Array.from({ length: 25 }, (_, i) => midi(6, 5) + i).filter((m) => pcsOf(symbol).has(m % 12));
        expect(pitches, symbol).toEqual(all);
        expect(up.every(([, f]) => f >= 4 && f <= 8), symbol).toBe(true);
        return [...up, ...up.slice(1, -1).reverse()];
      });
      expect(tabsOf(body('arpejos-de-tetrades')).map(played)).toEqual([[...paths.flat(), [6, 5]]]);
      // Am7 = desenho 1 da pentatônica sem o Ré
      const box = shapes[0]!.positions.filter((p) => p.degree !== '4').map((p) => p.midi);
      const am7 = [...new Set(paths[2]!.map(([s, f]) => midi(s, f)))].sort((a, b) => a - b);
      expect(box.filter((m) => m <= midi(1, 5))).toEqual(am7);
    });

    it('campo em tétrades: a tabela em Dó e os acordes de Ré são os do motor', () => {
      const field = (tonic: string) => diatonicChords(parseNote(tonic)!, 'maior', 'tetrades');
      const type = (q: string) => getQuality(q as any).symbol;
      for (const [i, c] of field('C').entries()) {
        const roman = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'][i];
        expect(body('campo-em-tetrades')).toContain(`| ${roman} | ${type(c.quality)} | <Acorde s="${chordSymbol(c.root, c.quality)}"/> |`);
      }
      const d = field('D').map((c) => chordSymbol(c.root, c.quality));
      expect([d[3], d[4], d[2], d[5]]).toEqual(['G7M', 'A7', 'F♯m7', 'Bm7']);
      expect(plain('campo-em-tetrades')).toContain('G7M, A7, F♯m7 e Bm7');
      expect(field('G')[4]!.root.letter).toBe('D');
      expect(notes('G7')).toContain('Fá');
    });

    it('ii–V–I: em Dó e em Sol, e a cadeia desce uma quinta a cada passo dentro do campo', () => {
      const cadence = (tonic: string) =>
        ['ii7', 'V7', 'I7M'].map((d) => degreeToChord(d, parseNote(tonic)!, 'maior')!).map((c) => chordSymbol(c.root, c.quality));
      expect(cadence('C')).toEqual(['Dm7', 'G7', 'C7M']);
      expect(cadence('G')).toEqual(['Am7', 'D7', 'G7M']);
      expect(plain('ii-v-i')).toContain('Am7, D7 e G7M');
      const chain = ['Em7', 'Am7', 'Dm7', 'G7', 'C7M'];
      expect(plain('ii-v-i')).toContain(`${chain.slice(0, -1).join(', ')} e C7M`);
      const fifthDown = (list: string[]) =>
        list.slice(1).every((s, i) => (toPitchClass(chord(list[i]!).root) - toPitchClass(chord(s).root) + 12) % 12 === 7);
      expect(fifthDown(chain)).toBe(true);
      const field = diatonicChords(parseNote('C')!, 'maior', 'tetrades').map((c) => chordSymbol(c.root, c.quality));
      expect(chain.filter((c) => !field.includes(c))).toEqual([]);
      expect([fifthDown(['C7M', 'F7M']), fifthDown(['Bm7(♭5)', 'E', 'Am'])]).toEqual([true, true]);
      // dominante secundária só entra no nível 7
      expect(body('ii-v-i')).not.toMatch(/secund[áa]ri/i);
    });

    it('ouvir tétrades: o que muda de um acorde para o outro em Dó', () => {
      const four = ['C7M', 'C7', 'Cm7', 'Cm7(♭5)'].map(notes);
      const changes = four.slice(1).map((n, i) => n.flatMap((x, k) => (x === four[i]![k] ? [] : [`${four[i]![k]} vira ${x}`])));
      expect(changes).toEqual([['Si vira Si♭'], ['Mi vira Mi♭'], ['Sol vira Sol♭']]);
      for (const [c] of changes) expect(plain('ouvir-tetrades')).toContain(c!);
      for (const s of ['C7M', 'C7', 'Cm7', 'Cm7(♭5)']) expect(voicings(s)[0]).toMatch(/^x 3 /);
    });

    it('as frases do texto, e não só o motor', () => {
      const says = (id: string, parts: string[]) => parts.forEach((p) => expect(plain(id), id).toContain(p));
      const how = (id: string) => drills.find((d) => d.drill.id === id)!.drill;
      says('tetrades', ['a tríade é Lá, Dó♯ e Mi. Com Sol♯ é A7M; com Sol, A7.']);
      expect([notes('A7M'), notes('A7')]).toEqual([['Lá', 'Dó♯', 'Mi', 'Sol♯'], ['Lá', 'Dó♯', 'Mi', 'Sol']]);
      says('sus-e-add9', [
        'ponha o dedo 4 na casa 3 da corda 1',
        'mude a corda 2 da casa 1 para a casa 3',
        'O Csus2 não tem o Mi. O C9 tem também o Si♭',
      ]);
      says('ligar-a-pentatonica', ['é Lá mais 3 semitons, ou seja, Dó', 'Na casa 3, a forma de Mi é Sol e a de Lá é Dó']);
      says('arpejos-de-tetrades', ['Sol♯ vira Sol. ', 'Dó♯ vira Dó.', 'Pule o Ré e pare no Lá da corda 1']);
      says('campo-em-tetrades', ['Ré, Dó, Si, Lá, Sol. O D7 aponta para Sol', 'a sétima do G é Fá, e não Fá♯']);
      says('ii-v-i', ['a nota desce uma quinta', 'no sentido anti-horário', 'De C7M para F7M', 'de Bm7(♭5) para E e Am']);
      const [chords, riffs] = Object.values<any>(level!.tracks).map((t) => t.criterion.text);
      expect(chords).toMatch(/4 voltas a 70 BPM; 1 minuto .* a 80 BPM\.$/);
      expect(riffs).toMatch(/da casa 5 à 17, em colcheias a 70 BPM; .* a 70 BPM\.$/);
      expect(how('n5-acordes-funk').metronome).toBe('bpm=80&sub=4');
      expect(how('n5-tecnica-arpejos').how).toContain('casas 4 a 8');
      const song = (f: string) => songs.find((s) => s.file === f)!.data;
      expect(song('gary-moore--still-got-the-blues.yaml')).toMatchObject({ key: 'Am', tuning: 'padrao' });
      expect(song('red-hot-chili-peppers--snow-hey-oh.yaml')).toMatchObject({ key: 'G#m', tuning: 'padrao' });
      expect(song('red-hot-chili-peppers--snow-hey-oh.yaml').progression[0].chords).toEqual(['G#m', 'E', 'B', 'F#']);
    });

    it('as músicas novas do nível: 2 sites ou mais, e os acordes que o conceito cita', () => {
      const teaching = (id: string) => songsTeaching(id).map((s) => s.id);
      expect(teaching('sus-e-add9')).toEqual(['alice-in-chains--nutshell', 'tk-from-ling-tosite-sigure--unravel']);
      expect(teaching('semicolcheias-funk')).toEqual([]);
      expect(teaching('arpejos-de-tetrades')).toEqual(['red-hot-chili-peppers--snow-hey-oh']);
      expect(teaching('ii-v-i')).toEqual(['gary-moore--still-got-the-blues']);
      for (const id of ['red-hot-chili-peppers--snow-hey-oh', 'gary-moore--still-got-the-blues']) {
        const { data } = songs.find((s) => s.file === `${id}.yaml`)!;
        expect(data.verified, id).toBe(true);
        expect(new Set(data.sources.map((s: any) => new URL(s.url).hostname)).size, id).toBeGreaterThanOrEqual(2);
      }
      const snow = songs.find((s) => s.file.startsWith('red-hot'))!.data.progression[0].chords as string[];
      for (const c of snow) expect(body('arpejos-de-tetrades')).toContain(`<Acorde s="${c}"/>`);
    });
  });

  describe('nível 6', () => {
    const std = getTuning('padrao')!;
    const dropD = getTuning('drop-d')!;
    const level = levels.find((l) => l.data.level === 6)?.data;
    const body = (id: string) => conceptBodies.find((c) => c.id === id)?.body ?? '';
    const plain = (id: string) =>
      body(id).replace(/<Acorde\s+s="([^"]*)"[^>]*\/>/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
    const note = (n: string) => parseNote(n)!;
    const names = (tonic: string, type: ScaleTypeId) => scaleNotes(note(tonic), type).map(notePt);
    const how = (id: string) => drills.find((d) => d.drill.id === id)?.drill.how as string;
    const beats = (src: string) => parseTab(src, 6).flatMap((c) => (c.kind === 'beat' ? [c] : []));
    /** As notas de uma tab, por compasso, como "corda:casa". */
    const played = (src: string) => beats(src).map((b) => b.notes.map((n) => `${n.string}:${n.fret}`).join(' '));
    const frets = (symbol: string, tuning = std) => {
      const { root: r, quality } = parseChordSymbol(symbol)!;
      return generateVoicings(r, quality, tuning)[0]!;
    };
    /** Os acordes que um link do Campo harmônico abre. */
    const opened = (tool: string) => {
      const { state, canonicalSearch } = readProgressionState(`?${tool.split('?')[1]}`, progressionFallback);
      expect(canonicalSearch).toBeNull();
      return {
        bpm: state.bpm,
        chords: state.bars.map(([d]) => {
          const { root: r, quality } = degreeToChord(d, state.tonic, state.mode)!;
          return chordSymbol(r, quality);
        }),
      };
    };
    const andalusian = 'campo-harmonico?tom=la&modo=menor&p=i-VII-VI-V&bpm=80';

    it.each([
      ['afinacoes-graves', 'afinacao', 'afinacoes'],
      ['chug-em-semicolcheias', 'tecnica', 'metronomo?bpm=60&sub=4'],
      ['cadencia-andaluza', 'progressao', andalusian],
      ['palhetada-alternada-rapida', 'tecnica', 'tecnicas/tremolo-picking'],
      ['pinch-harmonic', 'tecnica', 'tecnicas/pinch-harmonic'],
      ['menor-harmonica', 'escala', 'escalas/la/menor-harmonica'],
      ['frigio-e-frigio-dominante', 'escala', 'escalas/mi/frigio-dominante'],
      ['ouvir-escalas-menores', 'ouvido', 'ouvido?itens=segunda-menor,segunda-maior'],
    ])('conceito %s (%s) é do nível 6, está no nível e abre %s', (id, kind, tool) => {
      expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ level: 6, kind, tool });
      expect(toolProblem(tool)).toBeNull();
      expect(Object.values<any>(level?.tracks ?? {}).flatMap((t) => t.conceptIds)).toContain(id);
    });

    it('ids, BPM e ferramentas dos critérios, e a andaluza em Lá menor com o E maior', () => {
      const criteria = Object.values<any>(level!.tracks).map((t) => t.criterion);
      expect(criteria.map((c) => c.id)).toEqual(['n6-acordes-ritmo', 'n6-riffs-solo', 'n6-teoria', 'n6-ouvido']);
      expect(criteria.slice(0, 2).map((c) => c.bpm)).toEqual([100, 120]);
      for (const quiz of criteria.slice(2)) expect(quiz).toMatchObject({ minScore: 0.8, rounds: 2, questions: 10 });
      const tools = (i: number) => criteria[i].tools.map((t: any) => t.tool);
      expect(tools(0)).toEqual(['metronomo?bpm=100&sub=4', andalusian, 'afinacoes/drop-d']);
      expect(tools(1)).toEqual(['metronomo?bpm=120&sub=4', 'metronomo?bpm=90&sub=2', 'escalas/la/menor-harmonica', 'escalas/mi/frigio-dominante']);
      expect(criteria[0].text).toMatch(/4 compassos a 100 BPM.*4 voltas a 80 BPM/);
      expect(criteria[1].text).toMatch(/30 segundos em semicolcheias a 120 BPM.*colcheias a 90 BPM/);
      const { bpm, chords } = opened(andalusian);
      expect([bpm, chords]).toEqual([80, ['Am', 'G', 'F', 'E']]);
      expect(criteria[0].text).toContain(chords.join('–'));
      expect(level!.training.chords.map((d: any) => d.goal).join()).toContain(chords.join(' – '));
    });

    it('dominante secundária fica para o nível 7, e "casa" é só o traste', () => {
      const text = JSON.stringify(level) + concepts.filter((c) => (c.data as any).level === 6).map((c) => body(c.id)).join();
      expect(text).not.toMatch(/secund[áa]ri/i);
      expect(text).not.toMatch(/(volta|voltar|volte|chega|chegar|descansa) (pra|para|em|a) casa\b(?! \d)/i);
    });

    it('treino: casas e cordas do texto são as do motor, e o chug está em Drop D', () => {
      const harmonic = scaleShapes(std, note('A'), 'menor-harmonica')[0]!.frets;
      expect(how('n6-aquecimento-menor-harmonica')).toContain(`entre as casas ${harmonic.from} e ${harmonic.to}`);
      const phrygian = scaleShapes(std, note('E'), 'frigio-dominante')[0]!;
      expect(phrygian.frets).toEqual({ from: 0, to: 5 });
      expect(how('n6-tecnica-frigio-dominante')).toContain('da corda solta até a casa 5');
      expect(phrygian.positions.filter((p) => p.string === 0).map((p) => p.fret)).toEqual([0, 1, 4]);
      expect(how('n6-tecnica-frigio-dominante')).toContain('Na corda 6, são a solta, a casa 1 e a casa 4');
      expect(how('n6-acordes-chug')).toMatch(/Drop D.*casa 3.*casa 5/);
      expect(frets('F').frets).toEqual([1, 3, 3, 2, 1, 1]);
      expect(how('n6-acordes-andaluza')).toContain('só o F pede pestana, na casa 1');
      expect(['Am', 'G', 'E'].every((s) => frets(s).barre === undefined)).toBe(true);
      // 30 s a 120 BPM = 60 tempos = 15 compassos
      expect((120 / 60) * 30 / 4).toBe(15);
      expect(how('n6-tecnica-tremolo')).toContain('15 compassos');
    });

    it('afinações graves: as notas de cada corda, quem pede corda mais grossa e os mesmos desenhos', () => {
      const id = 'afinacoes-graves';
      const strings = (t: string) =>
        getTuning(t as any)!.strings.map((m) => noteSymbol(midiToNote(m, getTuning(t as any)!.spelling).note)).join(' ');
      for (const [t, name, open] of [['drop-d', 'Drop D', 'D5'], ['drop-c', 'Drop C', 'C5'], ['drop-b', 'Drop B', 'B5']] as const) {
        expect(body(id)).toContain(`| ${name} | ${strings(t)} | <Acorde s="${open}" tuning="${t}"/> |`);
        expect(frets(open, getTuning(t)!).frets).toEqual([0, 0, 0, null, null, null]);
      }
      expect(['drop-d', 'drop-c', 'drop-b'].map((t) => getTuning(t as any)!.heavierStrings)).toEqual([false, true, true]);
      expect(plain(id)).toContain(`7 cordas tem uma corda a mais, em Si: ${strings('7-cordas-padrao')}`);
      // Drop C = Drop D com tudo 1 tom abaixo; Drop B = 1 tom e meio
      const down = (t: string) => new Set(getTuning(t as any)!.strings.map((m, i) => dropD.strings[i]! - m));
      expect([[...down('drop-c')], [...down('drop-b')]]).toEqual([[2], [3]]);
      expect(plain(id)).toContain('Drop C é o Drop D com tudo 1 tom mais grave; o Drop B, 1 tom e meio');
      // casa 3 em cada uma
      expect(plain(id)).toContain('F5 no Drop D, E♭5 no Drop C e D5 no Drop B');
      for (const [s, t] of [['F5', 'drop-d'], ['E♭5', 'drop-c'], ['D5', 'drop-b']] as const) {
        expect(generateVoicings(parseChordSymbol(s)!.root, '5', getTuning(t)!).map((v) => v.frets)).toContainEqual([3, 3, 3, null, null, null]);
      }
    });

    it('chug: a tab em Drop D tem 3 tempos de corda 6 solta abafada e power chords de um dedo', () => {
      const tag = body('chug-em-semicolcheias').match(/<Tab\b[^>]*>/)![0];
      expect(tag).toContain('tuning="drop-d"');
      expect(tag).toContain('subdivision={4}');
      const src = tabsOf(body('chug-em-semicolcheias'))[0]!;
      const bars = src.split('|').map((b) => parseTab(b, 6));
      expect(bars.map((b) => b.length)).toEqual([16, 16]);
      for (const [i, [symbol, fret]] of ([['F5', 3], ['G5', 5]] as const).entries()) {
        const chug = bars[i]!.slice(0, 12);
        expect(chug.every((c, k) => c.kind === 'beat' && c.notes.length === 1 && c.notes[0]!.string === 6 && c.notes[0]!.fret === 0 &&
          c.effects.some((e) => e.kind === 'pm') && c.effects.some((e) => e.kind === (k % 2 ? 'su' : 'sd')))).toBe(true);
        const chords = bars[i]!.slice(12).flatMap((c) => (c.kind === 'beat' ? [c.notes.map((n) => `${n.string}:${n.fret}`).sort().join(' ')] : []));
        expect(chords).toEqual(Array(2).fill([4, 5, 6].map((s) => `${s}:${fret}`).join(' ')));
        expect(frets(symbol, dropD)).toMatchObject({ frets: [fret, fret, fret, null, null, null], fingers: [1, 1, 1, null, null, null] });
        expect(plain('chug-em-semicolcheias')).toContain(`casa ${fret}`);
        expect(body('chug-em-semicolcheias')).toContain(`<Acorde s="${symbol}" tuning="drop-d"/>`);
      }
    });

    it('andaluza: a receita 2, 2 e 1 casas vale nos 7 tons do quiz, com o último acorde maior', () => {
      const cadence = (t: string) =>
        ['i', 'VII', 'VI', 'V'].map((d) => degreeToChord(d, note(t), 'menor')!).map((c) => ({ ...c, pc: toPitchClass(c.root), s: chordSymbol(c.root, c.quality) }));
      for (const t of ['A', 'E', 'B', 'D', 'G', 'C', 'F']) {
        const c = cadence(t);
        expect(c.slice(1).map((x, i) => (c[i]!.pc - x.pc + 12) % 12), t).toEqual([2, 2, 1]);
        expect(c.map((x) => x.quality), t).toEqual(['menor', 'maior', 'maior', 'maior']);
      }
      expect(plain('cadencia-andaluza')).toContain('2 casas, mais 2 casas e mais 1 casa');
      for (const [t, tonicName] of [['A', 'Lá'], ['E', 'Mi'], ['D', 'Ré'], ['B', 'Si']] as const) {
        const row = cadence(t).map((x) => `<Acorde s="${x.s}"/>`).join(' ');
        expect(body('cadencia-andaluza')).toContain(`| ${tonicName} | ${row} |`);
      }
      // o porquê do V maior: a 7ª da menor harmônica dentro do E
      expect(chordNotes(note('E'), 'maior').map(notePt)).toContain('Sol♯');
      expect(names('A', 'menor-harmonica')).toContain('Sol♯');
      expect(names('A', 'menor')).toContain('Sol');
      const { progression } = songs.find((s) => s.file.startsWith('dire-straits'))!.data;
      expect(progression[0].chords.map((c: string) => chordSymbol(parseChordSymbol(c)!.root, parseChordSymbol(c)!.quality))).toEqual(cadence('D').map((x) => x.s));
    });

    it('palhetada rápida: a tab são 4 semicolcheias por nota, alternando, na escala de Lá menor', () => {
      const src = tabsOf(body('palhetada-alternada-rapida'))[0]!;
      expect(played(src)).toEqual([5, 7, 8, 7].flatMap((f) => Array(4).fill(`1:${f}`)));
      beats(src).forEach((b, i) => expect(b.effects.map((e) => e.kind)).toEqual([i % 2 ? 'su' : 'sd']));
      const heard = [5, 7, 8].map((f) => notePt(midiToNote(std.strings[5]! + f, 'sharp').note));
      expect(plain('palhetada-alternada-rapida')).toContain(`${heard[0]}, ${heard[1]} e ${heard[2]}`);
      for (const n of heard) expect(names('A', 'menor')).toContain(n);
    });

    it('pinch harmonic: a tab fica na corda 3, casa 7, que é Ré', () => {
      const src = tabsOf(body('pinch-harmonic'))[0]!;
      expect(new Set(played(src))).toEqual(new Set(['3:7']));
      expect(beats(src).some((b) => b.effects.some((e) => e.kind === 'ph'))).toBe(true);
      expect(notePt(midiToNote(std.strings[3]! + 7, 'sharp').note)).toBe('Ré');
      expect(plain('pinch-harmonic')).toContain('casa 7 da corda 3, que é Ré');
    });

    it('os dois conceitos de escala ensinam a conta que o quiz pede, em todos os tons', () => {
      // a nota que muda fica 1 tom abaixo da tônica
      for (const t of ['A', 'E', 'B', 'D', 'G', 'C', 'F'])
        expect((toPitchClass(note(t)) - toPitchClass(scaleNotes(note(t), 'menor')[6]!) + 12) % 12, t).toBe(2);
      expect(plain('menor-harmonica')).toContain('a nota que muda é a que fica 1 tom abaixo da tônica');
      // o frígio dominante começa no 5º grau da menor harmônica que está 5 semitons acima
      for (const t of ['E', 'B', 'F#', 'A', 'D', 'G', 'C']) {
        const source = ROOTS.find((r) => toPitchClass(r.note) === (toPitchClass(note(t)) + 5) % 12)!.note;
        const harmonic = scaleNotes(source, 'menor-harmonica').map(toPitchClass);
        expect(harmonic[4], t).toBe(toPitchClass(note(t)));
        expect([...harmonic].sort(), t).toEqual(scaleNotes(note(t), 'frigio-dominante').map(toPitchClass).sort());
      }
      expect(plain('frigio-e-frigio-dominante')).toContain('começa no 5º grau dela');
      expect(plain('frigio-e-frigio-dominante')).toContain('conte 5 semitons acima da tônica: de Mi, chega a Lá');
    });

    it('ouvir escalas: a 2ª e a 7ª de cada uma em Lá, e as 2as na corda 6', () => {
      const id = 'ouvir-escalas-menores';
      for (const [label, type] of [['Menor natural', 'menor'], ['Menor harmônica', 'menor-harmonica'], ['Frígio', 'frigio']] as const) {
        const scale = names('A', type);
        expect(body(id)).toContain(`| ${label} | ${scale[1]} | ${scale[6]} |`);
        expect(body(id)).toContain(`siteUrl('/escalas/la/${type}/')`);
      }
      const at = (f: number) => notePt(midiToNote(std.strings[0]! + f, f === 6 ? 'flat' : 'sharp').note);
      expect([at(5), at(6), at(7)]).toEqual(['Lá', 'Si♭', 'Si']);
      expect(plain(id)).toContain('2ª menor: 1 semitom. Na corda 6, da casa 5 para a 6 (Lá e Si♭)');
      expect(plain(id)).toContain('2ª maior: 2 semitons. Na corda 6, da casa 5 para a 7 (Lá e Si)');
    });

    it('nível 6: as frases do texto, e não só o motor', () => {
      const says = (id: string, parts: string[]) => parts.forEach((p) => expect(plain(id), id).toContain(p));
      says('chug-em-semicolcheias', [
        'só a corda 6 desce, de Mi para Ré',
        'Faça 3 tempos de chug. No 4º, levante a palma e deite o dedo 1 nas cordas 6, 5 e 4.',
        'A casa 3 dá F5. A casa 5 dá G5.',
        'Suba de 5 em 5 BPM, até 100.',
      ]);
      says('afinacoes-graves', [
        'a corda 6 fica 1 tom mais grave',
        'um dedo deitado nas cordas 6, 5 e 4',
        'desça só a corda 6, de Mi para Ré',
        'No Drop C e no Drop B, todas as cordas descem',
        'No Drop D, só a corda 6 muda. No Drop C e no Drop B, mudam as seis.',
      ]);
      says('cadencia-andaluza', [
        'Os outros três são maiores',
        'parta da tônica e desça 2 casas',
        'o E tem o Sol♯, que fica a 1 casa do Lá',
        'toque junto, a 80 BPM',
        'casas 5, 3, 1 e solta, na afinação padrão',
        'O último acorde é maior.',
      ]);
      says('palhetada-alternada-rapida', [
        'são 4 notas por clique',
        'Use os dedos 1, 3 e 4.',
        'A meta do nível é 120 BPM na mesma nota, por 30 segundos: 15 compassos.',
      ]);
      expect(body('palhetada-alternada-rapida')).toContain('caption="Corda 1, casas 5, 7, 8 e 7:');
      says('pinch-harmonic', ['a lateral do polegar raspa nela logo em seguida', 'Palhete para baixo']);
      expect(body('pinch-harmonic')).toContain('caption="Corda 3, casa 7:');
      says('ouvir-escalas-menores', [
        'O primeiro passo é colado? Então é frígio.',
        'o último passo é colado? Então é menor harmônica. Antes dele há um salto largo, de 3 casas.',
        'Nenhum dos dois? É a menor natural.',
        '(Lá e Si♭). Soa colada',
      ]);
      says('menor-harmonica', [
        'a 7ª sobe 1 semitom',
        'Dedos: 1, 3 e 4 nas cordas 6, 5 e 2; 1, 2 e 4 nas outras.',
      ]);
      says('frigio-e-frigio-dominante', [
        'O frígio de Mi tem as notas de Dó maior. O dominante tem as de Lá menor harmônica',
        'a terça do frígio fica a 3 semitons da tônica, e a do dominante, a 4',
      ]);
      for (const t of ['C', 'D', 'E', 'F', 'G', 'A', 'B'])
        expect(
          (['frigio', 'frigio-dominante'] as const).map((s) => (toPitchClass(scaleNotes(note(t), s)[2]!) - toPitchClass(note(t)) + 12) % 12),
          t,
        ).toEqual([3, 4]);
    });

    it('nível 6: critérios e treino dizem o que a §2.3 pede', () => {
      const [chords, riffs, theory] = Object.values<any>(level!.tracks).map((t) => t.criterion.text);
      expect(chords).toBe(
        'Chug em semicolcheias com palm mute em Drop D, alternando com power chord de um dedo, 4 compassos a 100 BPM; cadência andaluza (Am–G–F–E), 1 acorde por compasso, 4 voltas a 80 BPM.',
      );
      expect(riffs).toBe(
        'Tremolo picking (palhetada alternada) em uma nota, 30 segundos em semicolcheias a 120 BPM; menor harmônica e frígio dominante em 1 posição, em colcheias a 90 BPM.',
      );
      expect(theory).toContain('de qual menor harmônica vem o frígio dominante de Mi?');
      const metronomes = drills.filter((d) => d.level === 6).map((d) => [d.drill.id, d.drill.metronome]);
      expect(Object.fromEntries(metronomes)).toEqual({
        'n6-aquecimento-menor-harmonica': 'bpm=90&sub=2',
        'n6-acordes-andaluza': 'bpm=80',
        'n6-acordes-chug': 'bpm=100&sub=4',
        'n6-tecnica-tremolo': 'bpm=120&sub=4',
        'n6-tecnica-frigio-dominante': 'bpm=90&sub=2',
        'n6-tecnica-pinch': 'bpm=60',
      });
      // a casa do dedo 1 em cada corda é a primeira do desenho
      const first = new Map<number, number>();
      for (const p of scaleShapes(std, note('A'), 'menor-harmonica')[0]!.positions)
        first.set(6 - p.string, Math.min(first.get(6 - p.string) ?? 99, p.fret));
      expect([6, 5, 4, 3, 2, 1].map((s) => first.get(s))).toEqual([5, 5, 6, 5, 6, 7]);
      expect(how('n6-aquecimento-menor-harmonica')).toContain('5 nas cordas 6, 5 e 3; 6 nas cordas 4 e 2; 7 na corda 1');
      expect(how('n6-aquecimento-menor-harmonica')).toContain('Nas cordas 6, 5 e 2, use os dedos 1, 3 e 4. Nas cordas 4, 3 e 1, use 1, 2 e 4.');
      expect(how('n6-acordes-andaluza')).toContain('O último é E maior, e não Em');
      expect(how('n6-acordes-chug')).toMatch(/corda 6 em Ré .*Toque 3 tempos .*No 4º tempo.*dedo 1 nas cordas 6, 5 e 4/);
      expect(how('n6-tecnica-tremolo')).toContain('Toque 4 notas por clique');
      expect(how('n6-tecnica-frigio-dominante')).toMatch(/^Na afinação padrão.*dedo 1 na casa 1, até o dedo 4 na casa 4\. A casa 5 é do dedo 4; na corda 1, o dedo 3 faz a casa 4\. Volte até o Mi da corda 6/);
      expect(how('n6-tecnica-pinch')).toContain('uma por clique');
      expect(drills.find((d) => d.drill.id === 'n6-tecnica-pinch')!.drill.goal).toBe('Pinch harmonic na casa 7 da corda 3');
    });

    it('nível 6: o texto das músicas bate com os campos e com as casas da fonte', () => {
      const song = (f: string) => songs.find((s) => s.file === `${f}.yaml`)!.data;
      const tox = song('system-of-a-down--toxicity');
      const c = getTuning('drop-c')!;
      expect(tox.notes).toMatch(/^Dó menor, em Drop C\./);
      expect(tox.notes).toContain('corda 5 na casa 5 com corda 4 na casa 7');
      expect(tox.notes).toContain('A♭5 na casa 8 e G5 na casa 7');
      expect(tox.progression[1].chords).toEqual(['Ab5', 'G5']);
      for (const [symbol, fret] of [['A♭5', 8], ['G5', 7]] as const) {
        expect(tox.examples[0].section).toContain(symbol);
        expect(generateVoicings(parseChordSymbol(symbol)!.root, '5', c).map((v) => v.frets)).toContainEqual([fret, fret, fret, null, null, null]);
      }
      expect(tox.sources.find((s: any) => s.url.includes('hooktheory')).title).toContain('C minor, intro C5–E♭5');
      const cowboys = song('pantera--cowboys-from-hell');
      expect(cowboys.notes).toMatch(/^Mi menor, afinação padrão\./);
      expect(cowboys.notes).toContain('por volta da casa 12');
      expect(cowboys.examples.find((e: any) => e.conceptId === 'pinch-harmonic').training).toContain('corda 4, casa 5, e corda 3, casa 2');
      expect(song('dick-dale--misirlou').notes).toContain('Tom de Mi, afinação padrão. O tema fica quase todo na corda 6');
      expect(song('dire-straits--sultans-of-swing').examples.find((e: any) => e.conceptId === 'cadencia-andaluza').training).toContain('(Dm–C–B♭–A)');
    });

    it('as músicas novas do nível: 2 sites ou mais, e o trecho na afinação citada', () => {
      const teaching = (id: string) => songsTeaching(id).map((s) => s.id);
      const file = (id: string) => songs.find((s) => s.file === `${id}.yaml`)!.data;
      expect(teaching('afinacoes-graves')).toEqual(['system-of-a-down--toxicity']);
      expect(teaching('chug-em-semicolcheias')).toEqual([]);
      expect(teaching('cadencia-andaluza')).toEqual(['dire-straits--sultans-of-swing']);
      expect(teaching('palhetada-alternada-rapida')).toEqual(['dick-dale--misirlou', 'pantera--cowboys-from-hell']);
      expect(teaching('pinch-harmonic')).toEqual(['pantera--cowboys-from-hell']);
      const added: [string, string, string, boolean][] = [
        ['system-of-a-down--toxicity', 'Cm', 'drop-c', true],
        ['dick-dale--misirlou', 'E', 'padrao', false],
        ['pantera--cowboys-from-hell', 'Em', 'padrao', true],
      ];
      for (const [id, key, tuning, fromPlaylist] of added) {
        const data = file(id);
        expect(data, id).toMatchObject({ key, tuning, fromPlaylist, verified: true });
        expect(new Set(data.sources.map((s: any) => new URL(s.url).hostname)).size, id).toBeGreaterThanOrEqual(2);
        for (const e of data.examples) expect(e, id).toMatchObject({ level: 6, training: expect.anything() });
      }
      // Toxicity, intro: corda 5 casa 5 com corda 4 casa 7, e corda 5 casa 8 com corda 4 casa 10
      const c = getTuning('drop-c')!.strings;
      expect(file('system-of-a-down--toxicity').progression[0].chords).toEqual(['C5', 'Eb5']);
      expect([[c[1]! + 5, c[2]! + 7], [c[1]! + 8, c[2]! + 10]].map((p) => p.map((m) => m % 12))).toEqual([[0, 7], [3, 10]]);
      // Misirlou: Mi, Fá, Sol♯, Lá, Si, Dó e Ré♯ = frígio dominante com a 7ª maior
      expect(names('E', 'frigio-dominante')).toEqual(['Mi', 'Fá', 'Sol♯', 'Lá', 'Si', 'Dó', 'Ré']);
      expect(file('dick-dale--misirlou').notes).toContain('Mi, Fá, Sol♯, Lá, Si, Dó e Ré♯');
      // Cowboys From Hell, riff da intro: as casas lidas são notas da escala blues de Mi
      const blues = new Set(scaleNotes(note('E'), 'blues').map(toPitchClass));
      const riff: [number, number][] = [[6, 12], [6, 15], [5, 12], [5, 13], [5, 14], [4, 12]];
      expect(riff.every(([s, f]) => blues.has(((std.strings[6 - s]! + f) % 12) as any))).toBe(true);
    });
  });

  describe('nível 7', () => {
    const std = getTuning('padrao')!;
    const level = levels.find((l) => l.data.level === 7)?.data;
    const body = (id: string) => conceptBodies.find((c) => c.id === id)?.body ?? '';
    const plain = (id: string) =>
      body(id).replace(/<Acorde\s+s="([^"]*)"[^>]*\/>/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
    const says = (id: string, parts: string[]) => parts.forEach((p) => expect(plain(id), id).toContain(p));
    const note = (n: string) => parseNote(n)!;
    const pc = (n: string) => toPitchClass(note(n));
    const names = (tonic: string, type: ScaleTypeId) => scaleNotes(note(tonic), type).map(notePt);
    const drill = (id: string) => drills.find((d) => d.drill.id === id)!.drill;
    const at = (tonic: string, mode: 'maior' | 'menor', degree: string) => {
      const c = degreeToChord(degree, note(tonic), mode)!;
      return chordSymbol(c.root, c.quality);
    };
    const tones = (symbol: string) => {
      const c = parseChordSymbol(symbol)!;
      return chordNotes(c.root, c.quality);
    };
    const tag = (s: string) => `<Acorde s="${s}"/>`;
    /** Nota de uma corda (6 = grave) e casa, na escala de Dó maior ou com ♯. */
    const at6 = (string: number, fret: number) => notePt(midiToNote(std.strings[6 - string]! + fret, 'sharp').note);
    const voicings = (symbol: string) => {
      const c = parseChordSymbol(symbol)!;
      return generateVoicings(c.root, c.quality, std);
    };
    const opened = (tool: string) => {
      const { state, canonicalSearch } = readProgressionState(`?${tool.split('?')[1]}`, progressionFallback);
      expect(canonicalSearch, tool).toBeNull();
      return `${state.bars
        .map((b) => b.map((d) => {
          const c = degreeToChord(d, state.tonic, state.mode)!;
          return chordSymbol(c.root, c.quality);
        }).join('–'))
        .join('–')} @${state.bpm}`;
    };
    const barsOf = (id: string) =>
      tabsOf(body(id))[0]!.split('|').map((b) =>
        parseTab(b, 6).flatMap((c) => (c.kind === 'beat' ? c.notes.map((n) => [n.string, n.fret as number] as const) : [])),
      );
    const marusa = 'campo-harmonico?tom=do&modo=maior&p=IV7M-III7-vi7_v7-I7&bpm=80';
    const dorian = 'campo-harmonico?tom=re&modo=menor&p=i-IV&bpm=90';
    const mixolydian = 'campo-harmonico?tom=sol&modo=maior&p=I-bVII&bpm=90';

    it.each([
      ['marusa', 'progressao', marusa],
      ['extensoes', 'teoria', 'acordes/la/13'],
      ['modos-gregos', 'teoria', 'escalas/re/dorico'],
      ['acordes-emprestados', 'teoria', 'campo-harmonico?tom=do&modo=maior&p=I-IV-iv-I&bpm=70'],
      ['modulacao', 'teoria', 'campo-harmonico?tom=do&modo=maior&p=IV-V-I-I&bpm=70'],
      ['compassos-7-4-e-7-8', 'ritmo', 'metronomo?bpm=80&compasso=7-4'],
      ['improviso-modal', 'tecnica', dorian],
      ['mirar-notas-do-acorde', 'tecnica', 'campo-harmonico?tom=do&modo=maior&p=ii7-V7-I7M-I7M&bpm=70'],
      ['dominantes-secundarias', 'teoria', 'campo-harmonico?tom=do&modo=maior&p=I-VI7-ii7-V7&bpm=70'],
      ['ouvir-modos-e-modulacao', 'ouvido', 'ouvido?itens=terca-menor,terca-maior,setima-menor,setima-maior'],
    ])('conceito %s (%s) é do nível 7, está no nível e abre %s', (id, kind, tool) => {
      expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ level: 7, kind, tool });
      expect(toolProblem(tool)).toBeNull();
      expect(Object.values<any>(level?.tracks ?? {}).flatMap((t) => t.conceptIds)).toContain(id);
    });

    it('critérios: ids, BPM, e os links abrem a marusa em Dó, o 7/4 e os dois vamps', () => {
      const criteria = Object.values<any>(level!.tracks).map((t) => t.criterion);
      expect(criteria.map((c) => c.id)).toEqual(['n7-acordes-ritmo', 'n7-riffs-solo', 'n7-teoria', 'n7-ouvido']);
      expect(criteria.slice(0, 2).map((c) => c.bpm)).toEqual([80, 90]);
      for (const quiz of criteria.slice(2)) expect(quiz).toMatchObject({ minScore: 0.8, rounds: 2, questions: 10 });
      const tools = (i: number) => criteria[i].tools.map((t: any) => t.tool);
      expect(tools(0)).toEqual([marusa, 'metronomo?bpm=80&compasso=7-4']);
      expect(tools(1)).toEqual([dorian, mixolydian]);
      expect([marusa, dorian, mixolydian].map(opened)).toEqual(['F7M–E7–Am7–Gm7–C7 @80', 'Dm–G @90', 'G–F @90']);
      expect(criteria[0].text).toMatch(/F7M–E7–Am7–Gm7–C7.*4 voltas a 80 BPM; .*7\/4.*4 compassos a 80 BPM, com acento no 1\.$/);
      expect(criteria[1].text).toMatch(/2 minutos.*Dm–G.*G–F.*a 90 BPM.*\(6 no dórico, ♭7 no mixolídio.* em cada compasso\.$/);
      // o metrônomo do critério acentua só o 1; o 7/8 do site já agrupa em 2 + 2 + 3
      const accents = (q: string) => parseParams(q).params.accents.join('');
      expect([accents('bpm=80&compasso=7-4'), accents('bpm=120&compasso=7-8')]).toEqual(['annnnnn', 'ananann']);
    });

    it('"casa" é só o traste, e nada de fora do tom aparece sem nome', () => {
      const text = JSON.stringify(level) + JSON.stringify(chordTypes) + conceptBodies.filter((c) => (c.data as any).level === 7)
        .map((c) => JSON.stringify(c.data) + body(c.id)).join();
      expect(text).not.toMatch(/(em|pra|para|acorde de|seria a|longe de) casa\b(?! \d)/i);
    });

    it('treino: dedos, casas e acordes do texto são os do motor', () => {
      const shape = scaleShapes(std, note('A'), 'dorico')[0]!;
      const warm = drill('n7-aquecimento-dorico').how;
      expect(warm).toContain(`entre as casas ${shape.frets.from} e ${shape.frets.to}`);
      const sixth = shape.positions.filter((p) => p.degree === '6').map((p) => `casa ${p.fret} da corda ${6 - p.string}`);
      expect(sixth).toEqual(['casa 9 da corda 5', 'casa 7 da corda 2']);
      for (const s of sixth) expect(warm).toContain(s);
      expect(names('A', 'dorico')[5]).toBe('Fá♯');
      const first = (s: number) => shape.positions.filter((p) => 6 - p.string === s)[0]!.fret;
      expect([6, 5, 4, 3, 2, 1].map(first)).toEqual([5, 5, 5, 5, 7, 7]);
      expect(warm).toContain('Nas cordas 2 e 1, a mão sobe 2 casas');

      expect(drill('n7-acordes-marusa')).toMatchObject({ metronome: 'bpm=80', goal: 'Marusa em Dó: F7M – E7 – Am7 Gm7 – C7' });
      expect(voicings('Gm7').map((v) => v.frets)).toContainEqual([3, 5, 3, 3, 3, 3]);
      expect(drill('n7-acordes-marusa').how).toContain('pestana na casa 3 e ponha o dedo 3 na casa 5 da corda 5');
      const [c, c7] = [voicings('C')[0]!, voicings('C7')[0]!];
      expect([c.frets, c.fingers]).toEqual([[null, 3, 2, 0, 1, 0], [null, 3, 2, 0, 1, 0]]);
      expect([c7.frets, c7.fingers]).toEqual([[null, 3, 2, 3, 1, 0], [null, 3, 2, 4, 1, 0]]);
      expect(drill('n7-acordes-marusa').how).toContain('faça o C aberto e ponha o dedo 4 na casa 3 da corda 3');

      expect(drill('n7-acordes-sete').metronome).toBe('bpm=80&compasso=7-4');
      expect(drill('n7-acordes-sete').how).toContain('mais força no 1 e no 5');
      expect(drill('n7-acordes-sete').how).toContain('dedos 1 e 2 na casa 2 das cordas 5 e 4');
      expect(voicings('Em')[0]).toMatchObject({ frets: [0, 2, 2, 0, 0, 0], fingers: [0, 1, 2, 0, 0, 0] });

      const borrowed = drill('n7-acordes-emprestado');
      expect(opened(borrowed.tool.tool)).toBe('C–F–Fm–C @70');
      const [f, fm] = [voicings('F')[0]!, voicings('Fm')[0]!];
      expect(f).toMatchObject({ frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1] });
      // os dedos do texto são os do diagrama do Fm: 2 na corda 5 e 3 na corda 4
      expect(fm).toMatchObject({ frets: [1, 3, 3, 1, 1, 1], fingers: [1, 2, 3, 1, 1, 1] });
      expect(borrowed.how).toContain('dedo 2 na casa 2 da corda 3');
      expect([at6(3, 2), notePt(tones('Fm')[1]!)]).toEqual(['Lá', 'Lá♭']);
      expect(borrowed.how).toContain('o Lá vira Lá♭');

      const solo = drill('n7-tecnica-dorico').how;
      const box = scaleShapes(std, note('D'), 'pentatonica-menor')[0]!.frets;
      expect(solo).toContain(`pentatônica menor de Ré, entre as casas ${box.from} e ${box.to}`);
      expect(at6(2, 12)).toBe('Si');
      expect(solo).toContain('termine as frases no Ré');
      expect(drill('n7-tecnica-mixolidio').how).toContain('termine as frases no Sol');
      expect(solo).toContain('o Si: casa 12 da corda 2, dedo 3');
      const major = scaleShapes(std, note('G'), 'pentatonica-maior')[0]!.frets;
      expect(drill('n7-tecnica-mixolidio').how).toContain(`pentatônica maior de Sol, entre as casas ${major.from} e ${major.to}`);
      expect(at6(4, 3)).toBe('Fá');
      expect(drill('n7-tecnica-mixolidio').how).toContain('o Fá: casa 3 da corda 4, dedo 2');
      expect([drill('n7-tecnica-dorico').tool.tool, drill('n7-tecnica-mixolidio').tool.tool]).toEqual([dorian, mixolydian]);
      expect([drill('n7-tecnica-dorico').goal, drill('n7-tecnica-mixolidio').goal].join()).toMatch(/Dm – G.*G – F/);
      const aim = drill('n7-tecnica-mirar').how;
      expect([at6(2, 6), at6(3, 4), at6(2, 5)]).toEqual(['Fá', 'Si', 'Mi']);
      expect(aim).toContain('Fá (corda 2, casa 6, dedo 3) no Dm7, Si (corda 3, casa 4, dedo 1) no G7 e Mi (corda 2, casa 5, dedo 2) no C7M');
    });

    it('modos: descer os semitons do texto acha a escala maior, para toda tônica', () => {
      const down: [ScaleTypeId, number][] = [['dorico', 2], ['frigio', 4], ['lidio', 5], ['mixolidio', 7], ['locrio', -1]];
      for (const [type, n] of down) {
        for (const { note: tonic } of ROOTS) {
          const major = ROOTS.find((r) => toPitchClass(r.note) === (toPitchClass(tonic) - n + 12) % 12)!.note;
          const set = (t: SpelledNote, s: ScaleTypeId) => scaleNotes(t, s).map(toPitchClass).sort();
          expect(set(major, 'maior'), `${type} ${notePt(tonic)}`).toEqual(set(tonic, type));
        }
      }
      expect([...names('A', 'dorico')].sort()).toEqual([...names('G', 'maior')].sort());
      expect([names('A', 'maior')[6], names('A', 'mixolidio')[6]]).toEqual(['Sol♯', 'Sol']);
      says('modos-gregos', [
        'desça estes semitons: dórico 2, frígio 4, lídio 5, mixolídio 7. No lócrio, suba 1. Lá dórico tem as notas de Sol maior',
        'Si é dórico, Si♭ é menor natural',
        'Em Lá maior, a 7ª é Sol♯. Em Lá mixolídio, vira Sol.',
        'De Dó a Mi são 4 semitons',
        'a terça é Fá, a 3 semitons',
      ]);
    });

    it('emprestados: os três graus em Dó e em Sol, a nota de fora e a distância, em todo tom do quiz', () => {
      const id = 'acordes-emprestados';
      const major = new Set(names('C', 'maior'));
      for (const [degree, label] of [['iv', 'iv'], ['bVI', '♭VI'], ['bVII', '♭VII']] as const) {
        const s = at('C', 'maior', degree);
        const out = tones(s).map(notePt).filter((n) => !major.has(n)).join(' e ');
        expect(body(id)).toContain(`| ${label} | ${tag(s)} | ${out} |`);
        for (const t of ['C', 'G', 'D', 'A', 'E', 'F']) {
          const c = degreeToChord(degree, note(t), 'maior')!;
          const field = (mode: 'maior' | 'menor') =>
            diatonicChords(note(t), mode, 'triades').map((x) => chordSymbol(x.root, x.quality));
          expect([field('menor').includes(chordSymbol(c.root, c.quality)), field('maior').includes(chordSymbol(c.root, c.quality))]).toEqual([true, false]);
          if (degree !== 'iv') expect((pc(t) - toPitchClass(c.root) + 12) % 12).toBe(degree === 'bVII' ? 2 : 4);
        }
      }
      const moved = names('C', 'maior').flatMap((n, i) => (names('C', 'menor')[i] === n ? [] : [[n, names('C', 'menor')[i]]]));
      expect(moved).toEqual([['Mi', 'Mi♭'], ['Lá', 'Lá♭'], ['Si', 'Si♭']]);
      expect(['iv', 'bVII', 'bVI'].map((d) => at('G', 'maior', d))).toEqual(['Cm', 'F', 'E♭']);
      says(id, [
        'Dó maior empresta de Dó menor',
        'em Dó menor, Mi, Lá e Si viram Mi♭, Lá♭ e Si♭',
        'do ♭VII fica 2 semitons abaixo da tônica, e a do ♭VI, 4. Em Sol: Cm, F e E♭',
        'A 6ª nota de Dó maior é Lá, então o ♭VI começa em Lá♭',
        'tire o dedo 2 e já soa o Fm. O diagrama troca os dedos das cordas 5 e 4 para 2 e 3; os dois jeitos valem',
        'O Cm é o iv, emprestado de Sol menor',
        'A relativa de Dó maior é Lá menor',
      ]);
      const creep = songs.find((s) => s.file === 'radiohead--creep.yaml')!.data;
      expect(creep.progression[0].chords).toEqual(['G', 'B', 'C', 'Cm']);
      says(id, ['repete G, B, C e Cm. O tom é Sol maior']);
      expect(diatonicChords(note('G'), 'menor', 'triades').map((c) => chordSymbol(c.root, c.quality))).not.toContain('B');
    });

    it('modulação: IV–V–I nos três tons e as casas das pestanas', () => {
      const id = 'modulacao';
      const cadence = (t: string) => ['IV', 'V', 'I'].map((d) => at(t, 'maior', d));
      for (const [t, label] of [['C', 'Dó'], ['Db', 'Ré♭ (meio tom acima)'], ['D', 'Ré (1 tom acima)']] as const)
        expect(body(id)).toContain(`| ${label} | ${cadence(t).map(tag).join(' ')} |`);
      // forma de Mi no IV e no V, forma de Lá no I
      const barre = (symbol: string, form: 'E' | 'A') => (toPitchClass(parseChordSymbol(symbol)!.root) - pc(form) + 12) % 12;
      const frets = (t: string) => cadence(t).map((s, i) => barre(s, i < 2 ? 'E' : 'A'));
      expect([frets('C'), frets('D'), frets('Db')]).toEqual([[1, 3, 3], [3, 5, 5], [2, 4, 4]]);
      says(id, [
        'F com a pestana na casa 1, G na casa 3 e C na casa 3',
        '2 casas acima, nas casas 3, 5 e 5. São G, A e D',
        '1 casa acima, nas casas 2, 4 e 4',
        'Toque F, G, C, A7 e D: o A7 leva ao D',
        'No F e no G, a forma é a de Mi; no C, a de Lá',
      ]);
      expect(at('D', 'maior', 'V7')).toBe('A7');
      const girl = songs.find((s) => s.file === 'the-temptations--my-girl.yaml')!.data;
      const [before, after] = girl.progression.map((p: any) => p.chords) as [string[], string[]];
      expect(after.map((s) => parseChordSymbol(s)!.quality)).toEqual(before.map((s) => parseChordSymbol(s)!.quality));
      after.forEach((s, i) =>
        expect((toPitchClass(parseChordSymbol(s)!.root) - toPitchClass(parseChordSymbol(before[i]!)!.root) + 12) % 12).toBe(2));
      says(id, [`o refrão é ${before.slice(0, 3).join(', ')} e ${before[3]}. No fim, a música sobe 1 tom: ${after.slice(0, 3).join(', ')} e ${after[3]}`]);
    });

    it('7/4 e 7/8: grupos, acentos do metrônomo, a tab de 7 tempos e o verso de Them Bones', () => {
      const id = 'compassos-7-4-e-7-8';
      expect(body(id)).toContain('| 7/4 | 4 + 3 | **1** 2 3 4 **5** 6 7 |');
      expect(body(id)).toContain('| 7/8 | 2 + 2 + 3 | **1** 2 **3** 4 **5** 6 7 |');
      says(id, ['O clique forte marca o 1', 'cada clique é uma colcheia, e o clique forte cai no 1, no 3 e no 5', 'dedo 1 na casa 3 e o dedo 3 na casa 5']);
      const bars = barsOf(id);
      expect(bars.map((b) => b.length)).toEqual([7, 7]);
      expect(bars[0]!.map(([s, f]) => at6(s, f))).toEqual(['Mi', 'Mi', 'Sol', 'Mi', 'Lá', 'Sol', 'Mi']);
      const dropCs = getTuning('drop-c-sustenido')!;
      const bones = songs.find((s) => s.file === 'alice-in-chains--them-bones.yaml')!.data;
      const frets = (bones.progression[0].chords as string[]).map((s) => {
        const v = generateVoicings(parseChordSymbol(s)!.root, '5', dropCs)[0]!;
        expect(new Set(v.frets.slice(0, 3)).size).toBe(1);
        return v.frets[0];
      });
      expect(frets).toEqual([0, 1, 2, 3]);
      says(id, ['nas cordas 6, 5 e 4: soltas no 1 e no 2, casa 1 no 3, casa 2 no 5 e casa 3 logo depois do 6. A afinação é Drop C♯: o Drop D, com tudo meio tom abaixo', 'intro e verso em 7/8 e refrão em 4/4']);
    });

    it('improviso modal: a nota característica está nos vamps, nas casas citadas e em todo compasso da tab', () => {
      const id = 'improviso-modal';
      const deg = (t: string, type: ScaleTypeId, d: string) => names(t, type)[SCALE_TYPES.find((x) => x.id === type)!.degrees.indexOf(d)]!;
      expect(body(id)).toContain(`| Ré dórico | ${tag('Dm')} ${tag('G')} | ${deg('D', 'dorico', '6')} (6) |`);
      expect(body(id)).toContain(`| Sol mixolídio | ${tag('G')} ${tag('F')} | ${deg('G', 'mixolidio', '♭7')} (♭7) |`);
      expect(tones('G').map(notePt)).toContain('Si');
      expect(notePt(tones('F')[0]!)).toBe('Fá');
      const bars = barsOf(id);
      const heard = bars.map((b) => b.map(([s, f]) => at6(s, f)));
      expect(heard).toEqual([['Ré', 'Fá', 'Lá', 'Si'], ['Sol', 'Si', 'Sol', 'Ré']]);
      expect(heard.flat().filter((n) => !names('D', 'dorico').includes(n))).toEqual([]);
      expect(new Set(bars.flat().map(([, f]) => f))).toEqual(new Set([10, 12]));
      const span = (t: string, type: ScaleTypeId) => Object.values(scaleShapes(std, note(t), type)[0]!.frets).join(' e ');
      says(id, [
        'dedo 1 na casa 10 e o dedo 3 na casa 12',
        `pentatônica menor de Ré, entre as casas ${span('D', 'pentatonica-menor')}, e some o Si: casa 12 da corda 2`,
        `pentatônica maior de Sol, entre as casas ${span('G', 'pentatonica-maior')}, e some o Fá: casa 3 da corda 4`,
        'o G tem Si, e o F começa em Fá',
        'termine as frases no Ré',
        'Termine no Sol',
        '2 minutos, ou 45 compassos',
        'é o verso de "Down In A Hole": Am, G e D',
        'some o Fá♯: casa 7 da corda 2',
      ]);
      expect((2 * 90) / 4).toBe(45);
      expect([at6(2, 12), at6(4, 3), at6(2, 7)]).toEqual(['Si', 'Fá', 'Fá♯']);
      expect(deg('A', 'dorico', '6')).toBe('Fá♯');
    });

    it('mirar: terças e sétimas do ii–V–I, e a tab com a terça no tempo 1', () => {
      const id = 'mirar-notas-do-acorde';
      const chords = ['Dm7', 'G7', 'C7M'];
      const semis = (a: SpelledNote, b: SpelledNote) => (toPitchClass(b) - toPitchClass(a) + 12) % 12;
      for (const s of chords) {
        const [r, third, , seventh] = tones(s);
        expect(body(id)).toContain(`| ${tag(s)} | ${notePt(third!)} | ${notePt(seventh!)} |`);
        expect(semis(r!, third!)).toBe(s === 'Dm7' ? 3 : 4);
      }
      for (const [a, b] of [['Dm7', 'G7'], ['G7', 'C7M']] as const) expect(semis(tones(b)[1]!, tones(a)[3]!)).toBe(1);
      const bars = barsOf(id);
      expect(bars).toHaveLength(3);
      bars.forEach((b, i) => {
        const heard = b.map(([s, f]) => at6(s, f));
        const allowed = tones(chords[i]!).map(notePt);
        expect(heard[0]).toBe(allowed[1]);
        expect(heard.filter((n) => !allowed.includes(n)), chords[i]).toEqual([]);
      });
      expect(bars.flat().every(([, f]) => f >= 4 && f <= 7)).toBe(true);
      expect([notePt(tones('E7')[1]!), notePt(tones('Am7')[0]!)]).toEqual(['Sol♯', 'Lá']);
      says(id, [
        'Ela fica 4 semitons acima da fundamental no acorde maior e 3 no menor',
        'Dó vira Si, e Fá vira Mi',
        'dedo 1 na casa 4, dedo 2 na 5, dedo 3 na 6 e dedo 4 na 7',
        'mire o Sol♯ no E7',
        'sobe 1 semitom até o Lá do Am7',
      ]);
    });

    it('dominantes secundárias: a tabela em Dó, a conta em Ré e a regra da quinta em todo tom do quiz', () => {
      const id = 'dominantes-secundarias';
      const major = new Set(names('C', 'maior'));
      const field = (t: string) => diatonicChords(note(t), 'maior', 'triades');
      const v7 = (target: SpelledNote) => ROOTS.find((r) => toPitchClass(r.note) === (toPitchClass(target) + 7) % 12)!.note;
      for (const step of [2, 3, 4, 5, 6]) {
        const c = field('C')[step - 1]!;
        const dom = chordSymbol(v7(c.root), '7');
        const out = tones(dom).map(notePt).filter((n) => !major.has(n)).join(' e ');
        expect(body(id)).toContain(`| ${c.token} | ${tag(chordSymbol(c.root, c.quality))} | ${tag(dom)} | ${out} |`);
      }
      const vi = field('D')[5]!;
      expect([chordSymbol(vi.root, vi.quality), chordSymbol(note('F#'), '7')]).toEqual(['Bm', 'F♯7']);
      expect((pc('B') + 7) % 12).toBe(pc('F#'));
      says(id, [
        'O vi de Ré é Bm',
        'Suba uma quinta justa, 7 semitons, a partir da fundamental do alvo. No braço, da corda 6 para a 5, são 2 casas à frente. De Si, chega a Fá♯',
        'Ponha o 7: F♯7',
        'toque C, A7, Dm7 e G7',
        'o E7 é o V7 do vi, e o C7, o V7 do IV',
        'o E7 leva ao Am',
        'conte a quinta a partir do Ré, o alvo',
      ]);
      expect(opened('campo-harmonico?tom=do&modo=maior&p=I-VI7-ii7-V7&bpm=70')).toBe('C–A7–Dm7–G7 @70');
      const oasis = songs.find((s) => s.file === 'oasis--dont-look-back-in-anger.yaml')!.data;
      expect(oasis.progression[0].chords).toEqual(['G', 'E7/G#', 'Am']);
    });

    it('ouvir modos: a 3ª e a 7ª em Dó decidem, e a pestana mostra meio tom e 1 tom', () => {
      const id = 'ouvir-modos-e-modulacao';
      for (const [label, type] of [['Maior', 'maior'], ['Mixolídio', 'mixolidio'], ['Dórico', 'dorico']] as const) {
        const s = names('C', type);
        expect(body(id)).toContain(`| ${label} | ${s[2]} | ${s[6]} |`);
        expect(body(id)).toContain(`siteUrl('/escalas/do/${type}/')`);
      }
      says(id, [
        'A 3ª nota é escura? Então é dórico',
        'Então é maior: a 7ª fica 1 semitom abaixo da tônica de cima. Se o último passo é de 1 tom, é mixolídio',
        'Meio tom é 1 casa; 1 tom são 2',
        'Colado é meio tom',
        'na casa 1, depois na casa 2 (meio tom) ou na casa 3 (1 tom)',
        'Compare IV com IV, ou I com I',
      ]);
    });

    it('nível 7: as frases do texto, e não só o motor', () => {
      says('acordes-emprestados', [
        'tom menor de mesma tônica',
        'O ♭ antes do número abaixa a fundamental 1 semitom',
        'O iv é o IV com a terça menor',
        'E♭, todos de Sol menor',
        'O B também é de fora, mas não vem de Sol menor',
        'O empréstimo vem de Dó menor',
      ]);
      says('modulacao', [
        'cada acorde anda a mesma distância',
        'O emprestado passa, e o descanso continua no lugar. Na modulação, o descanso muda',
        'Todos andam o mesmo número de casas',
      ]);
      const links = (id: string) =>
        [...body(id).matchAll(/siteUrl\('\/(campo-harmonico)\/(\?[^']+)'\)/g)].map((m) => opened(`${m[1]}${m[2]}`));
      expect(links('modulacao')).toEqual(['F–G–C–C @70', 'G♭–A♭–D♭–D♭ @70', 'G–A–D–D @70']);
      expect(links('improviso-modal')).toEqual(['Dm–G @90', 'G–F @90']);
      expect(links('acordes-emprestados')).toEqual(['C–F–Fm–C @70']);
      expect(links('mirar-notas-do-acorde')).toEqual(['Dm7–G7–C7M–C7M @70']);
      says('compassos-7-4-e-7-8', [
        'É um 4/4 seguido de um 3/4',
        'Toque a mesma tab, uma nota por clique',
        'No 7/8, são 7 colcheias',
        'Toque mais forte no 1 e no 5',
        'Depois do 7 vem o 1, sem pausa',
      ]);
      expect(body('compassos-7-4-e-7-8')).toContain('caption="Riff em 7/4: um grupo de 4 tempos e um de 3."');
      says('improviso-modal', [
        'Ré dórico tem as notas de Dó maior e descansa no Ré',
        'Ela passa pelo Si nos dois compassos',
        'some o Si: casa 12 da corda 2, dedo 3. 3. Toque o Si uma vez em cada compasso',
        'some o Fá: casa 3 da corda 4, dedo 2',
        'Use a pentatônica menor de Lá, a partir da casa 5',
      ]);
      expect(body('improviso-modal')).toContain('caption="Ré dórico: um compasso sobre Dm e um sobre G."');
      says('mirar-notas-do-acorde', [
        'a terça, que diz se o acorde é maior ou menor',
        'A sétima desce 1 semitom e vira a terça do acorde seguinte',
        'Só o tempo 1 é obrigatório: a terça',
        'Escolha a nota no compasso anterior',
      ]);
      expect(body('mirar-notas-do-acorde')).toContain('O tempo 1 é sempre a terça."');
      says('dominantes-secundarias', [
        'o G7 é o V7: ele puxa para o C',
        'O V7 do ii é o acorde 7 que puxa para o ii',
        'O vii° fica de fora: é diminuto',
        'O V7 do ii não é o V7 de Dó',
      ]);
      says('ouvir-modos-e-modulacao', [
        'Duas notas decidem, a 3ª e a 7ª',
        'O site toca IV–V–I e repete tudo em um tom mais agudo',
        'Com espaço para mais uma nota no meio, é 1 tom',
        'São graus diferentes, o I e o IV',
      ]);
      says('modos-gregos', ['Jônio é a maior e eólio, a menor natural', 'No dórico, o 6 fica igual', 'O D tem Fá♯, a 6 de Lá dórico']);
      const summary = (id: string) => concepts.find((c) => c.id === id)!.data as any;
      expect(summary('acordes-emprestados').summary).toContain('do tom menor aparece no tom maior de mesma tônica');
      // a escala de Dó maior citada em casas: no texto do conceito e no treino
      const strings = [[3, [4, 5, 7]], [2, [5, 6, 8]], [1, [5, 7, 8]]] as const;
      expect(strings.flatMap(([s, fs]) => fs.map((f) => at6(s, f)))).toEqual(['Si', 'Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si', 'Dó']);
      const where = 'escala de Dó maior: casas 4, 5 e 7 da corda 3; 5, 6 e 8 da corda 2; 5, 7 e 8 da corda 1';
      says('mirar-notas-do-acorde', [where]);
      expect(drill('n7-tecnica-mirar').how).toContain(where);
    });

    it('nível 7: critérios, treino e músicas dizem o que a §2.3 e as fontes dizem', () => {
      const [chords, riffs, theory, ear] = Object.values<any>(level!.tracks);
      expect(chords.items[0]).toBe('Marusa: F7M–E7–Am7–Gm7–C7');
      expect(chords.criterion.text).toBe(
        'Marusa em Dó (F7M–E7–Am7–Gm7–C7), 4 voltas a 80 BPM; padrão em 7/4 (o riff do conceito ou o acorde Em), contando em voz alta, 4 compassos a 80 BPM, com acento no 1.',
      );
      expect(riffs.criterion.text).toContain('Improvisar 2 minutos sobre uma base de dois acordes');
      expect(theory.criterion.text).toContain('Lá dórico usa as notas de qual escala maior?');
      expect(ear.criterion.text).toBe('Distinguir maior, mixolídio e dórico; dizer se a música subiu meio tom ou 1 tom.');
      const level7 = drills.filter((d) => d.level === 7).map((d) => [d.drill.id, d.drill.metronome]);
      expect(Object.fromEntries(level7)).toEqual({
        'n7-aquecimento-dorico': 'bpm=80&sub=2',
        'n7-acordes-marusa': 'bpm=80',
        'n7-acordes-sete': 'bpm=80&compasso=7-4',
        'n7-acordes-emprestado': 'bpm=70',
        'n7-tecnica-dorico': undefined,
        'n7-tecnica-mixolidio': undefined,
        'n7-tecnica-mirar': undefined,
      });
      const how = (id: string, parts: string[]) => parts.forEach((p) => expect(drill(id).how, id).toContain(p));
      how('n7-aquecimento-dorico', ['suba da corda 6 até a 1 e volte', 'São 3 notas por corda. Dedos: 1, 3 e 4 na corda 6; 1, 2 e 4 nas outras']);
      how('n7-acordes-marusa', [
        'O terceiro se divide: dois tempos de Am7 e dois de Gm7',
        'Use o F7M pequeno, do nível 3',
        'O montador mostra outros desenhos de F7M e Gm7: fique com estes',
      ]);
      // e mostra mesmo: o primeiro desenho do site não é o do texto
      expect(voicings('F7M')[0]!.frets).not.toEqual([null, null, 3, 2, 1, 0]);
      expect(voicings('F7M').map((v) => v.frets)).toContainEqual([null, null, 3, 2, 1, 0]);
      expect(voicings('Gm7')[0]!.frets).not.toEqual([3, 5, 3, 3, 3, 3]);
      how('n7-acordes-sete', ['Toque só no tempo 1 por 4 compassos', 'Depois do 7 vem o 1, sem pausa']);
      how('n7-acordes-emprestado', ['Toque um acorde por compasso', 'Para o Fm, tire o dedo 2', 'o dedo 2 na corda 5 e o 3 na corda 4, os dois na casa 3', 'Mais fácil: deixe o 3 e o 4 onde estão']);
      how('n7-tecnica-dorico', ['com um dedo por casa', 'Toque o Si uma vez em cada compasso']);
      how('n7-tecnica-mixolidio', ['com um dedo por casa', 'Toque o Fá uma vez em cada compasso']);
      how('n7-tecnica-mirar', ['um acorde por compasso e o C7M em dois', 'No tempo 1, toque a terça']);
      const noted = (id: string, parts: string[]) => parts.forEach((p) => expect(songs.find((s) => s.file === `${id}.yaml`)!.data.notes, id).toContain(p));
      noted('radiohead--creep', ['Sol maior, afinação padrão', 'O Cm é o iv, emprestado de Sol menor']);
      noted('the-temptations--my-girl', ['Dó maior, afinação padrão', 'sobe 1 tom e vai até o fim em Ré maior']);
      noted('alice-in-chains--them-bones', [
        'Dó♯ menor, em Drop C♯ (igual a Drop D♭): tudo meio tom abaixo, e a corda 6 mais 1 tom',
        'A intro e o verso estão em 7/8, e o refrão, em 4/4',
        'soltas, casa 1, casa 2 e casa 3',
      ]);
      noted('oasis--dont-look-back-in-anger', ['Dó maior, afinação padrão', 'com Sol♯ no baixo, leva ao Am: é o V7 do vi']);
      const sections = (id: string) => songs.find((s) => s.file === `${id}.yaml`)!.data.examples.map((e: any) => e.training ?? e.section);
      expect(sections('oasis--dont-look-back-in-anger')).toEqual(['fim do pré-refrão (G–E7–Am)']);
      expect(sections('alice-in-chains--them-bones')).toEqual([
        'riff do verso, contando até 7: soltas no 1 e no 2, casa 1 no 3, casa 2 no 5, casa 3 logo depois do 6',
      ]);
    });

    it('as músicas do nível: 2 sites ou mais, tom, afinação e o trecho do treino', () => {
      const teaching = (id: string) => songsTeaching(id).map((s) => s.id);
      expect(teaching('acordes-emprestados')).toEqual(['radiohead--creep']);
      expect(teaching('modulacao')).toEqual(['the-temptations--my-girl']);
      expect(teaching('compassos-7-4-e-7-8')).toEqual(['alice-in-chains--them-bones']);
      expect(teaching('improviso-modal')).toEqual(['alice-in-chains--down-in-a-hole']);
      expect(teaching('dominantes-secundarias')).toEqual(['oasis--dont-look-back-in-anger']);
      expect(teaching('mirar-notas-do-acorde')).toEqual([]);
      const added: [string, string, string][] = [
        ['radiohead--creep', 'G', 'padrao'],
        ['the-temptations--my-girl', 'C', 'padrao'],
        ['alice-in-chains--them-bones', 'C#m', 'drop-c-sustenido'],
        ['oasis--dont-look-back-in-anger', 'C', 'padrao'],
      ];
      for (const [id, key, tuning] of added) {
        const { data } = songs.find((s) => s.file === `${id}.yaml`)!;
        expect(data, id).toMatchObject({ key, tuning, capo: 0, fromPlaylist: false, verified: true });
        expect(new Set(data.sources.map((s: any) => new URL(s.url).hostname)).size, id).toBeGreaterThanOrEqual(3);
        for (const e of data.examples) expect(e.level, id).toBe(7);
      }
    });
  });

  describe('modos e escalas', () => {
    const std = getTuning('padrao')!;
    const body = (id: string) => conceptBodies.find((c) => c.id === id)?.body ?? '';
    /** Texto corrido: sem tags, negrito nem espaços dobrados. */
    const plain = (id: string) =>
      body(id).replace(/<Acorde\s+s="([^"]*)"[^>]*\/>/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
    const note = (n: string) => parseNote(n)!;
    const names = (root: string, type: ScaleTypeId) => scaleNotes(note(root), type).map(notePt);
    const degreeNote = (root: string, type: ScaleTypeId, degree: string) =>
      names(root, type)[SCALE_TYPES.find((t) => t.id === type)!.degrees.indexOf(degree)];
    const inScale = (symbol: string, root: string, type: ScaleTypeId) => {
      const pcs = new Set(scaleNotes(note(root), type).map(toPitchClass));
      const { root: r, quality } = parseChordSymbol(symbol)!;
      return chordNotes(r, quality).every((n) => pcs.has(toPitchClass(n)));
    };
    /** Grau da nota numa corda (6 = grave) e casa; `null` se fica fora da escala. */
    const degreeAt = (tuningId: 'padrao' | 'drop-d', string: number, fret: number, root: string, type: ScaleTypeId) =>
      neckPositions(getTuning(tuningId)!, note(root), type, fret, fret).find((p) => p.string === 6 - string)?.degree ?? null;

    it.each([
      ['menor-harmonica', 'escala', 6, 'escalas/la/menor-harmonica'],
      ['frigio-e-frigio-dominante', 'escala', 6, 'escalas/mi/frigio-dominante'],
      ['modos-gregos', 'teoria', 7, 'escalas/re/dorico'],
      ['escalas-japonesas', 'escala', 7, 'escalas/la/hirajoshi'],
    ])('conceito %s (%s) é do nível %i e abre %s', (id, kind, level, tool) => {
      expect(concepts.find((c) => c.id === id)?.data).toMatchObject({ kind, level, tool });
    });

    it('todo link siteUrl(...) no texto de um conceito leva a uma rota que existe', () => {
      const links = conceptBodies.flatMap(({ id, body: b }) =>
        [...b.matchAll(/href=\{siteUrl\('\/([^']+)'\)\}/g)].map((m) => [id, m[1]!.replace(/\/(?=\?|$)/, '')] as const),
      );
      expect(links.length).toBeGreaterThan(0);
      expect(links.flatMap(([id, path]) => (toolProblem(path) ? [`${id}: ${path}`] : []))).toEqual([]);
      // nenhum href escrito à mão: perderia o caminho base do site
      expect(conceptBodies.filter(({ body: b }) => /\]\(\/|href="/.test(b)).map((c) => c.id)).toEqual([]);
    });

    it('cada página de escala nova abre a lista de conceitos pelo que a explica', () => {
      const first = Object.fromEntries(scaleTypes.map(({ id, data }) => [id, data.conceptIds?.[0]]));
      expect(first).toMatchObject({
        'menor-harmonica': 'menor-harmonica',
        'frigio-dominante': 'frigio-e-frigio-dominante',
        frigio: 'frigio-e-frigio-dominante',
        ...Object.fromEntries(['dorico', 'lidio', 'mixolidio', 'locrio'].map((id) => [id, 'modos-gregos'])),
        ...Object.fromEntries(['hirajoshi', 'in-sen', 'iwato', 'kumoijoshi', 'yo'].map((id) => [id, 'escalas-japonesas'])),
      });
    });

    it('menor harmônica: a 7ª, o V maior, a cadência e o salto', () => {
      const text = plain('menor-harmonica');
      expect(degreeNote('A', 'menor', '♭7')).toBe('Sol');
      expect(degreeNote('A', 'menor-harmonica', '7')).toBe('Sol♯');
      expect(body('menor-harmonica')).toContain('| natural | Sol (♭7) | <Acorde s="Em"/> |');
      expect(body('menor-harmonica')).toContain('| harmônica | Sol♯ (7) | <Acorde s="E"/> |');
      expect([inScale('Em', 'A', 'menor'), inScale('E', 'A', 'menor'), inScale('E', 'A', 'menor-harmonica')]).toEqual([true, false, true]);
      expect(text).toContain('Am, G, F e E');
      expect(['Am', 'G', 'F'].every((c) => inScale(c, 'A', 'menor'))).toBe(true);
      expect(inScale('G', 'A', 'menor-harmonica')).toBe(false);
      const [f, gis] = [scaleNotes(note('A'), 'menor-harmonica')[5]!, scaleNotes(note('A'), 'menor-harmonica')[6]!];
      expect(toPitchClass(gis) - toPitchClass(f)).toBe(3);
      expect(text).toContain('salto de 3 casas');
      // Sultans of Swing: a mesma descida em Ré menor
      expect(songs.find((s) => s.file.startsWith('dire-straits'))!.data.progression[0].chords).toEqual(['Dm', 'C', 'Bb', 'A']);
      expect(text).toContain('Dm, C, Bb e A');
      expect(degreeNote('D', 'menor-harmonica', '7')).toBe('Dó♯');
      expect(text).toContain('Dó♯');
      const { from, to } = scaleShapes(std, note('A'), 'menor-harmonica')[0]!.frets;
      expect(text).toContain(`entre as casas ${from} e ${to}`);
    });

    it('frígio e frígio dominante: a tabela, as casas e a tab em Mi', () => {
      const id = 'frigio-e-frigio-dominante';
      expect(degreeNote('E', 'frigio', '♭2')).toBe('Fá');
      expect(degreeNote('E', 'frigio-dominante', '♭2')).toBe('Fá');
      expect(body(id)).toContain(`| Frígio | ${degreeNote('E', 'frigio', '♭3')} (♭3) | <Acorde s="Em"/> |`);
      expect(body(id)).toContain(`| Frígio dominante | ${degreeNote('E', 'frigio-dominante', '3')} (3) | <Acorde s="E"/> |`);
      expect([inScale('Em', 'E', 'frigio'), inScale('E', 'E', 'frigio-dominante')]).toEqual([true, true]);
      expect(names('E', 'frigio').slice(3)).toEqual(names('E', 'frigio-dominante').slice(3));
      expect(plain(id)).toContain('As outras quatro são iguais: Lá, Si, Dó e Ré.');
      expect(names('E', 'frigio').slice(3)).toEqual(['Lá', 'Si', 'Dó', 'Ré']);
      expect([...names('E', 'frigio')].sort()).toEqual([...names('C', 'maior')].sort());
      expect([...names('E', 'frigio-dominante')].sort()).toEqual([...names('A', 'menor-harmonica')].sort());

      const [src, ...rest] = tabsOf(body(id));
      expect(rest).toEqual([]);
      const bars = src!.split('|').map((bar) =>
        parseTab(bar, 6).flatMap((c) => (c.kind === 'beat' ? c.notes.map((n) => [n.string, n.fret as number] as const) : [])),
      );
      expect(bars).toHaveLength(2);
      expect(bars[0]!.map(([s, f]) => degreeAt('padrao', s, f, 'E', 'frigio'))).toEqual(['1', '♭2', '♭3', '♭2']);
      expect(bars[1]!.map(([s, f]) => degreeAt('padrao', s, f, 'E', 'frigio-dominante'))).toEqual(['1', '♭2', '3', '♭2']);
    });

    it('Laid to Rest: as casas citadas são 1, ♭2 e 3 de Ré frígio dominante em Drop D', () => {
      const text = plain('frigio-e-frigio-dominante');
      expect(text).toContain('Mi♭ (corda 5, casa 6) e Fá♯ (corda 6, casa 4)');
      expect(degreeAt('drop-d', 6, 0, 'D', 'frigio-dominante')).toBe('1');
      expect(degreeAt('drop-d', 5, 6, 'D', 'frigio-dominante')).toBe('♭2');
      expect(degreeAt('drop-d', 6, 4, 'D', 'frigio-dominante')).toBe('3');
      const song = songs.find((s) => s.file === 'lamb-of-god--laid-to-rest.yaml')!.data;
      expect(song).toMatchObject({ tuning: 'drop-d', fromPlaylist: false, verified: true });
      // nenhuma fonte aberta escreve o compasso
      expect(JSON.stringify(song) + text).not.toContain('12/8');
    });

    it('modos gregos: tônica, o que muda da maior e nota característica', () => {
      const c = [...names('C', 'maior')].sort();
      const major = SCALE_TYPES.find((t) => t.id === 'maior')!.degrees;
      const rows: [string, string, ScaleTypeId][] = [
        ['Jônio', 'C', 'maior'],
        ['Lídio', 'F', 'lidio'],
        ['Mixolídio', 'G', 'mixolidio'],
        ['Dórico', 'D', 'dorico'],
        ['Eólio', 'A', 'menor'],
        ['Frígio', 'E', 'frigio'],
        ['Lócrio', 'B', 'locrio'],
      ];
      const table = plain('modos-gregos');
      expect(table).toContain('| Modo | Tônica | Muda |');
      for (const [name, root, type] of rows) {
        expect([...names(root, type)].sort(), name).toEqual(c);
        const t = SCALE_TYPES.find((x) => x.id === type)!;
        const changes = t.degrees.filter((d, i) => d !== major[i]).join(' ') || 'nada';
        expect(table, name).toContain(`| ${name} | ${notePt(note(root))} | ${changes} |`);
        if (t.characteristic) expect(table, name).toContain(`${name.toLowerCase()} (${t.characteristic}`);
      }
      // Ré dórico × Ré menor natural: Si × Si♭
      expect([degreeNote('D', 'dorico', '6'), degreeNote('D', 'menor', '♭6')]).toEqual(['Si', 'Si♭']);
      expect(table).toContain('Si é dórico, Si♭ é menor natural');
    });

    it('escalas japonesas: graus e notas em Lá, e os pares colados', () => {
      const text = body('escalas-japonesas').replace(/<[^>]+>/g, '');
      for (const type of SCALE_TYPES.filter((t) => t.group === 'japonesas')) {
        expect(text, type.id).toContain(`| ${type.name} | ${type.degrees.join(' ')} |`);
        const pcs = scaleNotes(note('A'), type.id).map(toPitchClass);
        const glued = pcs.filter((p, i) => (pcs[(i + 1) % pcs.length]! - p + 12) % 12 === 1).length;
        expect(glued > 0, type.id).toBe(type.id !== 'yo');
      }
      expect(plain('escalas-japonesas')).toContain('Lá, Si, Dó, Mi e Fá');
      expect(names('A', 'hirajoshi')).toEqual(['Lá', 'Si', 'Dó', 'Mi', 'Fá']);
      expect(plain('escalas-japonesas')).toContain('Lá, Dó, Ré, Mi e Sol');
      expect(names('A', 'pentatonica-menor')).toEqual(['Lá', 'Dó', 'Ré', 'Mi', 'Sol']);
      const { from, to } = scaleShapes(std, note('A'), 'hirajoshi')[0]!.frets;
      expect(plain('escalas-japonesas')).toContain(`entre as casas ${from} e ${to}`);
    });

    it('as músicas de cada conceito são as verificadas, com tom e trecho que cabem na escala', () => {
      const teaching = (id: string) => songsTeaching(id).map((s) => s.id);
      expect(teaching('menor-harmonica')).toEqual(['dire-straits--sultans-of-swing']);
      expect(teaching('frigio-e-frigio-dominante')).toEqual(['lamb-of-god--laid-to-rest', 'megadeth--symphony-of-destruction']);
      expect(teaching('modos-gregos')).toEqual(['alice-in-chains--down-in-a-hole', 'prince--lets-go-crazy']);
      expect(teaching('escalas-japonesas')).toEqual([]);
      const fits = (id: string, root: string, type: ScaleTypeId) => {
        const { data } = songs.find((s) => s.file === `${id}.yaml`)!;
        expect(data.verified, id).toBe(true);
        expect(data.sources.length, id).toBeGreaterThanOrEqual(2);
        expect(new Set(data.sources.map((s: any) => new URL(s.url).hostname)).size, id).toBeGreaterThanOrEqual(2);
        const chords = data.progression.flatMap((p: any) => p.chords) as string[];
        expect(chords.filter((x) => !inScale(x, root, type)), id).toEqual([]);
      };
      fits('megadeth--symphony-of-destruction', 'E', 'frigio');
      fits('alice-in-chains--down-in-a-hole', 'A', 'dorico');
      fits('prince--lets-go-crazy', 'F#', 'mixolidio');
      // o acorde que dá a cor: o IV maior no dórico e o v menor no mixolídio
      expect([inScale('D', 'A', 'menor'), inScale('C#m7', 'F#', 'maior')]).toEqual([false, false]);
      expect(degreeNote('A', 'dorico', '6')).toBe('Fá♯');
      expect(degreeNote('F#', 'mixolidio', '♭7')).toBe('Mi');
    });
  });
});
