import { act, cleanup, render } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../../src/components/settings/useSettings';
import { $settings, DEFAULT_SETTINGS } from '../../../src/stores/settings';

const seen: string[] = [];
function Probe() {
  const { tuning, leftHanded } = useSettings();
  seen.push(tuning);
  return <p data-lefty={String(leftHanded)}>{tuning}</p>;
}

beforeEach(() => {
  seen.length = 0;
  $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d', leftHanded: true });
});
afterEach(() => {
  cleanup();
  $settings.set({ ...DEFAULT_SETTINGS });
});

describe('useSettings', () => {
  it('hidrata a partir dos padrões, sem erro, e termina com as salvas (texto e atributos)', () => {
    const box = document.createElement('div');
    box.innerHTML = renderToString(<Probe />);
    expect(box.textContent).toBe('padrao');

    const onRecoverableError = vi.fn();
    let root!: Root;
    act(() => {
      root = hydrateRoot(box, <Probe />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(box.textContent).toBe('drop-d');
    expect(box.querySelector('p')!.getAttribute('data-lefty')).toBe('true');
    act(() => root.unmount());
  });

  it('sem HTML do servidor (client:only) já começa com as salvas, sem piscar o padrão', () => {
    render(<Probe />);
    expect(new Set(seen)).toEqual(new Set(['drop-d']));
  });

  it('as ilhas leem as preferências por aqui, nunca por useStore($settings)', () => {
    const dir = join(process.cwd(), 'src/components');
    const direct = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx'))
      .filter((f) => readFileSync(join(dir, f), 'utf8').includes('useStore($settings'));
    expect(direct).toEqual([]);
  });
});
