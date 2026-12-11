import { atom } from 'nanostores';
import { z } from 'astro/zod';
import { TUNING_IDS, type TuningId } from '../theory/tunings';
import { hasAnySupKey, readJSON, readString, writeJSON, writeString } from './persist';

export const THEME_IDS = [
  'sg-cherry',
  'sunburst',
  'black-beauty',
  'butterscotch',
  'silverburst',
  'seafoam',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

const THEME_KEY = 'sup:theme';
const SETTINGS_KEY = 'sup:settings:v1';

export const settingsSchema = z.object({
  leftHanded: z.boolean().catch(false),
  reducedMotion: z.enum(['system', 'on', 'off']).catch('system'),
  fontScale: z.union([z.literal(1), z.literal(1.125), z.literal(1.25)]).catch(1),
  accidentals: z.literal('auto').catch('auto'),
  labelMode: z.enum(['dedos', 'notas', 'graus']).catch('dedos'),
  tuning: z.enum(TUNING_IDS as unknown as [TuningId, ...TuningId[]]).catch('padrao'),
  iosNoticeDismissed: z.boolean().catch(false),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  leftHanded: false,
  reducedMotion: 'system',
  fontScale: 1,
  accidentals: 'auto',
  labelMode: 'dedos',
  tuning: 'padrao',
  iosNoticeDismissed: false,
};

export const $theme = atom<ThemeId>(readString(THEME_KEY, THEME_IDS, 'sg-cherry'));
export const $settings = atom<Settings>(readJSON(SETTINGS_KEY, settingsSchema, DEFAULT_SETTINGS));

// listen (não subscribe): não dispara na criação, então os padrões não são gravados.
$theme.listen((v) => writeString(THEME_KEY, v));
$settings.listen((v) => writeJSON(SETTINGS_KEY, v));

export function isFirstVisit(): boolean {
  return !hasAnySupKey();
}
