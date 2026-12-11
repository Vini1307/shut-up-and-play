import { atom } from 'nanostores';
import { z } from 'astro/zod';
import { readJSON, writeJSON } from './persist';

const PROGRESS_KEY = 'sup:progress:v1';

export const progressSchema = z.object({
  criteria: z.record(z.string(), z.array(z.string())).catch({}),
  quizzes: z.record(z.string(), z.array(z.number())).catch({}),
  lastVisited: z
    .object({ path: z.string(), title: z.string(), at: z.string() })
    .optional()
    .catch(undefined),
});
export type Progress = z.infer<typeof progressSchema>;

export const DEFAULT_PROGRESS: Progress = { criteria: {}, quizzes: {} };

export const $progress = atom<Progress>(readJSON(PROGRESS_KEY, progressSchema, DEFAULT_PROGRESS));

$progress.listen((v) => writeJSON(PROGRESS_KEY, v));
