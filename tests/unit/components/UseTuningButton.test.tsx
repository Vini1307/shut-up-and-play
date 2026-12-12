import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UseTuningButton } from '../../../src/components/tuning/UseTuningButton';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS, tuning: 'padrao' });
});
afterEach(cleanup);

describe('UseTuningButton', () => {
  it('grava a afinação no site e passa a mostrar que já é a do site', () => {
    render(<UseTuningButton tuningId="drop-d" />);
    const button = screen.getByRole('button', { name: 'Usar esta afinação no site' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);
    expect($settings.get().tuning).toBe('drop-d');
    const after = screen.getByRole('button', { name: 'Esta é a afinação do site' });
    expect(after.getAttribute('aria-pressed')).toBe('true');
  });
});
