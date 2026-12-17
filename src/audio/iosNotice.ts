import { $settings } from '../stores/settings';

/** iPhone, iPod ou iPad (que se apresenta como Mac). */
export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function shouldShowIosNotice(): boolean {
  return isIos() && !$settings.get().iosNoticeDismissed;
}

export function dismissIosNotice(): void {
  $settings.set({ ...$settings.get(), iosNoticeDismissed: true });
}
