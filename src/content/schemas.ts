import { z } from 'astro/zod';
import { parseStrumPattern } from '../audio/batida';
import { TECHNIQUE_IDS, type TechniqueId } from '../lib/techniques';
import { parseTab, TabParseError } from '../tab/parse';
import {
  QUALITY_IDS,
  parseChordSymbol,
  parseDegree,
  INTERVALS,
  parseNote,
  SCALE_TYPES,
  TUNING_IDS,
  getTuning,
  type ChordQualityId,
  type IntervalId,
  type ScaleTypeId,
  type TuningId,
} from '../theory';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

/** Tom em cifra: nota aceita por parseNote, com `m` opcional no fim (menor). */
export function isValidKey(key: string): boolean {
  if (parseNote(key)) return true;
  if (key.endsWith('m') && parseNote(key.slice(0, -1))) return true;
  return false;
}

export const GENRES = [
  'metal', 'nu-metal', 'grunge', 'punk', 'rock', 'blues', 'soul', 'funk',
  'j-rock', 'j-pop', 'city-pop', 'anisong',
] as const;

/** Símbolo de acorde como na fonte; `D/F#` vale se o acorde e o baixo valem. */
export function isValidSongChord(symbol: string): boolean {
  const parts = symbol.split('/');
  if (parts.length > 2) return false;
  const [head = '', bass] = parts;
  if (!parseChordSymbol(head)) return false;
  return bass === undefined || parseNote(bass) !== null;
}

const levelNumber = z.number().int().min(0).max(7);

const sourceSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  kind: z.enum(['tab', 'cifra', 'licao', 'artigo', 'wiki', 'oficial']),
});

const exampleSchema = z.object({
  conceptId: z.string().min(1),
  section: z.string().min(1),
  level: levelNumber,
  /**
   * Só para o "Treino de hoje": texto = a parte do trecho que dá para tocar neste nível; `false` =
   * o trecho pede algo que o nível ainda não ensina.
   */
  training: z.union([z.literal(false), z.string().min(1)]).optional(),
});

const progressionSectionSchema = z.object({
  section: z.string().min(1),
  chords: z
    .array(z.string().refine(isValidSongChord, { message: 'símbolo de acorde inválido' }))
    .min(1)
    .max(16),
});

const strumSchema = z.object({
  pattern: z.string().refine((p) => parseStrumPattern(p) !== null, {
    message: 'batida deve usar só D, U, x e . (espaços valem), de 4 a 16 símbolos',
  }),
  bpm: z.number().int().min(40).max(240).optional(),
  source: z.string().min(1),
});

export const songSchema = z
  .object({
    titleOriginal: z.string().min(1),
    titleLatin: z.string().min(1).optional(),
    titleLatinOfficial: z.boolean().default(true),
    artist: z.string().min(1),
    genre: z.enum(GENRES),
    key: z.string().refine(isValidKey, { message: 'key deve ser uma nota válida, com m opcional (ex.: Em, B♭, F#m)' }),
    /** A música não é maior nem menor (modo, dupla harmônica, terças misturadas): a ficha diz só a tônica. */
    tonicOnly: z.boolean().default(false),
    tuning: z.enum(TUNING_IDS as unknown as [string, ...string[]]),
    capo: z.number().int().min(0).max(12).default(0),
    examples: z.array(exampleSchema).min(1),
    version: z.enum(['estudio', 'ao-vivo', 'unplugged', 'remaster']).optional(),
    fromPlaylist: z.boolean().default(true),
    searchTerms: z.array(z.string()).default([]),
    searchLinks: z
      .object({ youtube: z.url().optional(), spotify: z.url().optional() })
      .optional(),
    progression: z.array(progressionSectionSchema).optional(),
    strum: strumSchema.optional(),
    sources: z.array(sourceSchema).default([]),
    verified: z.boolean().default(false),
    notes: z.string().optional(),
  })
  .superRefine((song, ctx) => {
    if (JAPANESE.test(song.titleOriginal) && !song.titleLatin) {
      ctx.addIssue({
        code: 'custom',
        path: ['titleLatin'],
        message: 'titleLatin é obrigatório quando titleOriginal tem caracteres japoneses',
      });
    }
    if (song.verified && song.sources.length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['sources'],
        message: 'verified: true exige pelo menos 2 fontes',
      });
    }
  });

export const conceptSchema = z.object({
  title: z.string().min(1),
  kind: z.enum(['acorde', 'escala', 'tecnica', 'progressao', 'afinacao', 'ritmo', 'teoria', 'ouvido']),
  level: levelNumber,
  summary: z.string().min(1),
  tool: z.string().optional(),
  related: z.array(z.string()).default([]),
});

/** Ferramenta ligada a um critério de execução: o `tool` segue o formato de `concept.tool`. */
const criterionTool = z.object({ label: z.string().min(1), tool: z.string().min(1) });

const execCriterion = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  bpm: z.number().positive().optional(),
  tools: z.array(criterionTool).min(1).max(4).optional(),
  kind: z.literal('execucao'),
});

// strict: `tools` num quiz é erro de conteúdo e tem de quebrar o build (o Zod ignoraria a chave)
const quizCriterion = z.strictObject({
  id: z.string().min(1),
  text: z.string().min(1),
  kind: z.literal('quiz'),
  minScore: z.number().min(0).max(1),
  rounds: z.number().int().positive(),
  questions: z.number().int().positive(),
});

const trackSchema = z.object({
  items: z.array(z.string().min(1)).min(1),
  conceptIds: z.array(z.string().min(1)),
  criterion: z.discriminatedUnion('kind', [execCriterion, quizCriterion]),
});

/** Exercício do "Treino de hoje". strict: campo com nome errado quebra o build. Espelha `Drill` (src/lib/training.ts). */
const drillSchema = z.strictObject({
  id: z.string().min(1),
  goal: z.string().min(1).max(60),
  how: z.string().min(1).max(400),
  /** Query do metrônomo, sem `?` e com `bpm`. Sem ela, o bloco não tem metrônomo. */
  metronome: z.string().startsWith('bpm=').optional(),
  /**
   * BPM do critério do nível, só quando o exercício é o próprio pedido do critério: é a linha de meta
   * do diário. Na dúvida, fica sem. O teste de integridade confere o número no texto do critério.
   */
  targetBpm: z.int().min(30).max(250).optional(),
  tool: criterionTool.optional(),
  conceptId: z.string().min(1),
});

export const levelSchema = z.object({
  level: levelNumber,
  name: z.string().min(1),
  tracks: z.object({
    'acordes-ritmo': trackSchema,
    'riffs-solo': trackSchema,
    teoria: trackSchema,
    ouvido: trackSchema,
  }),
  training: z.object({
    warmup: z.array(drillSchema).min(1),
    chords: z.array(drillSchema).min(1),
    technique: z.array(drillSchema).min(1),
  }),
});

/** Texto curto (até 400 caracteres) de uma seção da página de tipo de acorde. */
const chordText = z.string().min(1).max(400);

export const chordTypeSchema = z.object({
  title: chordText,
  sound: chordText,
  whenToUse: chordText,
  howTo: chordText,
  tip: chordText,
  theory: chordText,
  commonMistake: chordText,
  conceptIds: z.array(z.string().min(1)).optional(),
  related: z.array(z.enum(QUALITY_IDS as unknown as [ChordQualityId, ...ChordQualityId[]])),
});

/** Texto curto (até 400 caracteres) de uma seção da página de afinação. */
const tuningText = z.string().min(1).max(400);

export const tuningTextSchema = z.object({
  summary: tuningText,
  sound: tuningText,
  styles: tuningText,
  howTo: tuningText,
  tip: tuningText,
  commonMistake: tuningText,
  enharmonic: tuningText.optional(),
  conceptIds: z.array(z.string().min(1)).optional(),
  related: z.array(z.enum(TUNING_IDS as unknown as [TuningId, ...TuningId[]])).min(1).max(4),
});

/** Texto curto (até 400 caracteres) de uma seção da página de tipo de escala. */
const scaleText = z.string().min(1).max(400);

const SCALE_TYPE_IDS = SCALE_TYPES.map((t) => t.id) as [ScaleTypeId, ...ScaleTypeId[]];

export const scaleTypeSchema = z.object({
  title: scaleText,
  personality: scaleText,
  sound: scaleText,
  whenToUse: scaleText,
  howTo: scaleText,
  tip: scaleText,
  theory: scaleText,
  commonMistake: scaleText,
  relativeText: scaleText,
  conceptIds: z.array(z.string().min(1)).optional(),
  related: z.array(z.enum(SCALE_TYPE_IDS)).min(1).max(4),
});

const INTERVAL_IDS = INTERVALS.map((i) => i.id) as [IntervalId, ...IntervalId[]];

const intervalReference = z.object({
  song: z.string().min(1).max(80),
  artist: z.string().min(1).max(80).optional(),
  where: scaleText,
  direction: z.enum(['sobe', 'desce']),
  source: z.string().url().startsWith('https://'),
  songId: z.string().min(1).optional(),
});

export const intervalSchema = z.object({
  title: scaleText,
  sound: scaleText,
  whereOnNeck: scaleText,
  tip: scaleText,
  commonMistake: scaleText,
  references: z.array(intervalReference).min(1).max(4),
  conceptIds: z.array(z.string().min(1)).optional(),
  related: z.array(z.enum(INTERVAL_IDS)).min(1).max(3),
});

/** Um compasso: `"tok"` ou `"tok_tok"` (dois graus dividem o compasso ao meio). */
const barToken = z
  .string()
  .refine((b) => {
    const parts = b.split('_');
    return parts.length <= 2 && parts.every((t) => parseDegree(t) !== null);
  }, { message: 'compasso deve ser um grau válido ou dois graus separados por _' });

export const progressionSchema = z.object({
  name: z.string().min(1).max(60),
  mode: z.enum(['maior', 'menor']),
  bars: z.array(barToken).min(1).max(12),
  defaultTonic: z.string().min(1),
  summary: z.string().min(1).max(300),
  level: levelNumber,
  order: z.number().int(),
  /** Conceito que explica a progressão: o cartão ganha o link e as músicas dele. */
  conceptId: z.string().min(1).optional(),
});

/** Texto curto (até 400 caracteres) de uma seção da página de técnica. */
const techniqueText = z.string().min(1).max(400);

const TECHNIQUE_ID_ENUM = TECHNIQUE_IDS as [TechniqueId, ...TechniqueId[]];

const techniqueExercise = z
  .object({
    caption: techniqueText,
    tab: z.string().min(1).max(1000),
    tuning: z.enum(TUNING_IDS as unknown as [TuningId, ...TuningId[]]).optional(),
    bpm: z.number().int().min(40).max(200),
    subdivision: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  })
  .superRefine((ex, ctx) => {
    const strings = getTuning(ex.tuning ?? 'padrao')?.strings.length ?? 6;
    try {
      parseTab(ex.tab, strings);
    } catch (e) {
      if (!(e instanceof TabParseError)) throw e;
      ctx.addIssue({ code: 'custom', path: ['tab'], message: e.message });
    }
  });

const techniqueExample = z.object({
  song: techniqueText,
  artist: techniqueText,
  section: techniqueText,
  version: techniqueText.optional(),
  outsidePlaylist: z.boolean(),
  sources: z
    .array(z.object({ title: techniqueText, url: z.url().startsWith('https://') }))
    .min(2),
  songId: z.string().min(1).optional(),
});

/** Selos das fotos de técnica. O texto na tela vem de `MEDIA_LABELS` (nunca só cor). */
export const MEDIA_LABELS = ['certo', 'errado', 'antes', 'depois', 'mão'] as const;

/** Foto (ou loop mudo) de uma técnica: `image` é o id do registro na coleção `images`; `loop` é o nome base em `public/loops/`. */
const techniqueMedia = z.object({
  image: z.string().min(1),
  label: z.enum(MEDIA_LABELS),
  caption: techniqueText,
  loop: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*$/)
    .optional(),
});

export const techniqueSchema = z.object({
  title: techniqueText,
  hand: z.enum(['direita', 'esquerda']),
  level: levelNumber,
  summary: techniqueText,
  whatIs: techniqueText,
  howTo: z.array(techniqueText).min(3).max(6),
  tip: techniqueText,
  commonMistake: techniqueText,
  exercises: z.array(techniqueExercise).min(1).max(3),
  metronome: z.object({
    bpm: z.number().int().min(30).max(250),
    sub: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  }),
  examples: z.array(techniqueExample).max(2),
  conceptIds: z.array(z.string().min(1)).optional(),
  media: z.array(techniqueMedia).min(1).max(3).optional(),
  related: z.array(z.enum(TECHNIQUE_ID_ENUM)).min(1).max(3),
});

/** Texto curto (até 400 caracteres) de uma música de blues para estudar. */
const bluesText = z.string().min(1).max(400);

/** Música de blues para estudar: o conceito e o trecho, com 2 fontes escritas ou mais. */
export const bluesSongSchema = z.object({
  song: bluesText,
  artist: bluesText,
  concept: bluesText,
  section: bluesText,
  level: levelNumber,
  version: bluesText.optional(),
  outsidePlaylist: z.boolean(),
  sources: z
    .array(z.object({ title: bluesText, url: z.url().startsWith('https://') }))
    .min(2),
  songId: z.string().min(1).optional(),
  conceptIds: z.array(z.string().min(1)).optional(),
  order: z.number().int(),
});

/** Licenças aceitas para imagens. NC, ND e licenças de bancos de fotos não cabem aqui de propósito. */
export const IMAGE_LICENSES = ['proprio', 'cc0', 'dominio-publico', 'cc-by', 'cc-by-sa'] as const;
export type ImageLicense = (typeof IMAGE_LICENSES)[number];

export const IMAGE_KINDS = ['foto', 'svg', 'loop', 'gerada'] as const;

/** Nome em português e link da licença, para a página de créditos. */
export const LICENSE_LABELS: Record<ImageLicense, { name: string; href: string }> = {
  proprio: { name: 'CC BY-SA 4.0 (autoria própria)', href: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br' },
  cc0: { name: 'CC0 (domínio público)', href: 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br' },
  'dominio-publico': { name: 'Domínio público', href: 'https://creativecommons.org/publicdomain/mark/1.0/deed.pt-br' },
  'cc-by': { name: 'CC BY', href: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br' },
  'cc-by-sa': { name: 'CC BY-SA', href: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br' },
};

/** Link da licença: CC BY e CC BY-SA seguem a versão do registro (padrão 4.0); as demais têm link fixo. */
export function licenseHref(license: ImageLicense, version?: string): string {
  if (license === 'cc-by' || license === 'cc-by-sa') {
    return `https://creativecommons.org/licenses/${license.slice(3)}/${version ?? '4.0'}/`;
  }
  return LICENSE_LABELS[license].href;
}

/** Registro de uma imagem de `src/assets/img/`. Todo arquivo novo precisa de um. */
export const imageSchema = z
  .object({
    file: z.string().min(1),
    alt: z.string().min(10).max(200),
    author: z.string().min(1),
    source: z.string().url().startsWith('https://').optional(),
    license: z.enum(IMAGE_LICENSES),
    licenseVersion: z.string().regex(/^\d\.\d$/, 'versão como 3.0 ou 4.0').optional(),
    changes: z.string().min(1).optional(),
    kind: z.enum(IMAGE_KINDS),
    tool: z.string().min(1).optional(),
  })
  .superRefine((img, ctx) => {
    if (img.kind === 'gerada' && !img.tool) {
      ctx.addIssue({ code: 'custom', path: ['tool'], message: 'imagem gerada precisa dizer a ferramenta (tool)' });
    }
  });
