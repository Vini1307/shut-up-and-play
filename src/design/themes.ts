import type { ThemeId } from '../stores/settings';
import { contrastRatio } from './contrast';

export interface Theme {
  label: string;
  kind: 'escuro' | 'claro';
  bg: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  /** Cor do braço (escala) nos diagramas. */
  neck: string;
}

/** Valores exatos da tabela "Temas" do PROMPT.md. Não ajustar sem medir o contraste. */
export const THEMES: Record<ThemeId, Theme> = {
  'sg-cherry': {
    label: 'SG Cherry',
    kind: 'escuro',
    bg: '#150B0C',
    surface: '#241315',
    text: '#F3E7E4',
    muted: '#BFA6A3',
    primary: '#B3263A',
    onPrimary: '#FFFFFF',
    accent: '#C8CCD2',
    neck: '#3B2418',
  },
  sunburst: {
    label: 'Sunburst',
    kind: 'escuro',
    bg: '#140C06',
    surface: '#24150B',
    text: '#F6EAD7',
    muted: '#C9B08F',
    primary: '#E8A23A',
    onPrimary: '#1A0F05',
    accent: '#B5421B',
    neck: '#3B2418',
  },
  'black-beauty': {
    label: 'Black Beauty',
    kind: 'escuro',
    bg: '#0D0D0E',
    surface: '#18181A',
    text: '#EEE9DF',
    muted: '#A8A398',
    primary: '#D4AF55',
    onPrimary: '#141210',
    accent: '#F1E8D0',
    neck: '#1A1512',
  },
  butterscotch: {
    label: 'Butterscotch',
    kind: 'claro',
    bg: '#F6ECD6',
    surface: '#FFF8EA',
    text: '#2A2016',
    muted: '#6E5B42',
    primary: '#1E1B18',
    onPrimary: '#F6ECD6',
    accent: '#B8741E',
    neck: '#E9C98F',
  },
  silverburst: {
    label: 'Silverburst',
    kind: 'claro',
    bg: '#E7E8EB',
    surface: '#F5F6F8',
    text: '#131417',
    muted: '#50545C',
    primary: '#1F2125',
    onPrimary: '#F5F6F8',
    accent: '#C9CCD2',
    neck: '#1A1614',
  },
  seafoam: {
    label: 'Seafoam',
    kind: 'claro',
    bg: '#EAF4EF',
    surface: '#F7FCF9',
    text: '#17261F',
    muted: '#4E6159',
    primary: '#2C7A64',
    onPrimary: '#FFFFFF',
    accent: '#8A4A24',
    neck: '#4A2C1D',
  },
};

export interface Finish {
  /** Gradiente CSS do acabamento (destaques: hero, cabeçalhos). Decorativo, sem texto por cima. */
  gradient: string;
  /** Sunburst e Silverburst: granulado SVG (feTurbulence) sobre o degradê radial. */
  grain: boolean;
}

/** Acabamentos para `.finish-gradient`, a partir da prévia docs/paletas.html. */
export const FINISHES: Record<ThemeId, Finish> = {
  'sg-cherry': { gradient: 'linear-gradient(135deg, #5E0F1A, #150B0C)', grain: false },
  sunburst: {
    gradient:
      'radial-gradient(circle at 50% 60%, #F2C14E 0%, #D9822B 30%, #8A2E12 55%, #140C06 80%)',
    grain: true,
  },
  'black-beauty': { gradient: 'linear-gradient(135deg, #2A2416, #0D0D0E)', grain: false },
  butterscotch: { gradient: 'linear-gradient(135deg, #E8C07A, #F6ECD6)', grain: false },
  silverburst: {
    gradient:
      'radial-gradient(circle at 50% 55%, #F4F5F7 0%, #C9CCD2 30%, #6B6F76 58%, #16171A 85%)',
    grain: true,
  },
  seafoam: { gradient: 'linear-gradient(135deg, #9FD3C1, #EAF4EF)', grain: false },
};

/**
 * Tinta dos trastes, cordas e bolinhas sobre o braço (--on-neck). O braço é escuro em
 * quase todos os temas, mas claro (maple) no Butterscotch e escuro em temas claros, então
 * escolhe entre --text e --surface o que mais contrasta com --neck.
 */
export function onNeck(t: Theme): string {
  return contrastRatio(t.text, t.neck) >= contrastRatio(t.surface, t.neck) ? t.text : t.surface;
}
