import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  bluesSongSchema,
  chordTypeSchema,
  conceptSchema,
  imageSchema,
  intervalSchema,
  levelSchema,
  progressionSchema,
  scaleTypeSchema,
  songSchema,
  techniqueSchema,
  tuningTextSchema,
} from './content/schemas';

const songs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/songs' }),
  schema: songSchema,
});

const concepts = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/concepts' }),
  schema: conceptSchema,
});

const levels = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/levels' }),
  schema: levelSchema,
});

const chordTypes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/chordTypes' }),
  schema: chordTypeSchema,
});

const tuningTexts = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/tunings' }),
  schema: tuningTextSchema,
});

const progressions = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/progressions' }),
  schema: progressionSchema,
});

const scaleTypes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/scaleTypes' }),
  schema: scaleTypeSchema,
});

const intervals = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/intervals' }),
  schema: intervalSchema,
});

const techniques = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/techniques' }),
  schema: techniqueSchema,
});

const bluesSongs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/bluesSongs' }),
  schema: bluesSongSchema,
});

const images = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/images' }),
  schema: imageSchema,
});

export const collections = {
  songs,
  concepts,
  levels,
  chordTypes,
  tuningTexts,
  progressions,
  scaleTypes,
  intervals,
  techniques,
  bluesSongs,
  images,
};
