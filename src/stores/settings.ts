import { atom } from 'nanostores';
import { A4_OPTIONS, type A4 } from '../theory/pitch';
import { TUNING_IDS, type TuningId } from '../theory/tunings';
import {
  hasAnySupKey,
  isRecord,
  oneOf,
  readJSON,
  readString,
  writeJSON,
  writeString,
} from './persist';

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

const REDUCED_MOTION = ['system', 'on', 'off'] as const;
const FONT_SCALES = [1, 1.125, 1.25] as const;
const ACCIDENTALS = ['auto', 'sharp', 'flat'] as const;
const LABEL_MODES = ['dedos', 'notas', 'graus'] as const;

export interface Settings {
  leftHanded: boolean;
  reducedMotion: (typeof REDUCED_MOTION)[number];
  fontScale: (typeof FONT_SCALES)[number];
  accidentals: (typeof ACCIDENTALS)[number];
  labelMode: (typeof LABEL_MODES)[number];
  tuning: TuningId;
  a4: A4;
  iosNoticeDismissed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  leftHanded: false,
  reducedMotion: 'system',
  fontScale: 1,
  accidentals: 'auto',
  labelMode: 'dedos',
  tuning: 'padrao',
  a4: 440,
  iosNoticeDismissed: false,
};

const BOOLS = [true, false] as const;

/**
 * Valida o que veio do localStorage campo a campo: cada campo inválido cai no seu padrão;
 * algo que não é objeto vira os padrões inteiros. Campos desconhecidos são descartados.
 */
export function parseSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  const d = DEFAULT_SETTINGS;
  return {
    leftHanded: oneOf(raw['leftHanded'], BOOLS, d.leftHanded),
    reducedMotion: oneOf(raw['reducedMotion'], REDUCED_MOTION, d.reducedMotion),
    fontScale: oneOf(raw['fontScale'], FONT_SCALES, d.fontScale),
    accidentals: oneOf(raw['accidentals'], ACCIDENTALS, d.accidentals),
    labelMode: oneOf(raw['labelMode'], LABEL_MODES, d.labelMode),
    tuning: oneOf(raw['tuning'], TUNING_IDS, d.tuning),
    a4: oneOf(raw['a4'], A4_OPTIONS, d.a4),
    iosNoticeDismissed: oneOf(raw['iosNoticeDismissed'], BOOLS, d.iosNoticeDismissed),
  };
}

export const $theme = atom<ThemeId>(readString(THEME_KEY, THEME_IDS, 'sg-cherry'));
export const $settings = atom<Settings>(readJSON(SETTINGS_KEY, parseSettings, DEFAULT_SETTINGS));

// listen (não subscribe): não dispara na criação, então os padrões não são gravados.
$theme.listen((v) => writeString(THEME_KEY, v));
$settings.listen((v) => writeJSON(SETTINGS_KEY, v));

export function isFirstVisit(): boolean {
  return !hasAnySupKey();
}
