import { THEMES } from '../../design/themes';
import { $settings, $theme, type Settings, type ThemeId } from '../../stores/settings';

/**
 * Mudanças de preferência feitas pela interface: gravam no store (que persiste) e já
 * refletem no <html>, com os mesmos atributos que o ThemeScript aplica ao carregar.
 */

export function applyTheme(id: ThemeId): void {
  $theme.set(id);
  document.documentElement.setAttribute('data-theme', id);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[id].bg);
}

function systemReduced(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function reflectSettings(s: Settings): void {
  const el = document.documentElement;
  if (s.leftHanded) el.setAttribute('data-lefty', 'true');
  else el.removeAttribute('data-lefty');
  const reduced = s.reducedMotion === 'on' || (s.reducedMotion === 'system' && systemReduced());
  el.setAttribute('data-reduced-motion', String(reduced));
  el.style.setProperty('--font-scale', String(s.fontScale));
}

export function updateSettings(patch: Partial<Settings>): void {
  const next = { ...$settings.get(), ...patch };
  $settings.set(next);
  reflectSettings(next);
}

export function isMotionReduced(): boolean {
  return document.documentElement.getAttribute('data-reduced-motion') === 'true';
}
