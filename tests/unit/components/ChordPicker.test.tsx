import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChordPicker, QUALITY_GROUPS } from '../../../src/components/chord/ChordPicker';
import { QUALITY_IDS } from '../../../src/theory';

afterEach(cleanup);

describe('ChordPicker', () => {
  it('os grupos cobrem os 20 tipos, e "Extensões" é o último', () => {
    expect(QUALITY_GROUPS.flatMap((g) => g.ids).sort()).toEqual([...QUALITY_IDS].sort());
    const last = QUALITY_GROUPS[QUALITY_GROUPS.length - 1]!;
    expect(last).toMatchObject({ group: 'extensao', label: 'Extensões' });
    expect(last.ids).toEqual(['9', 'm9', '7m9', '11', '13', '7-sustenido-9']);
  });

  it('a raiz mostra 20 links de tipo, com a seção Extensões', () => {
    render(<ChordPicker />);
    const secao = screen.getByRole('region', { name: 'Extensões' });
    const hrefs = within(secao).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/shut-up-and-play/acordes/do/9/',
      '/shut-up-and-play/acordes/do/m9/',
      '/shut-up-and-play/acordes/do/7m9/',
      '/shut-up-and-play/acordes/do/11/',
      '/shut-up-and-play/acordes/do/13/',
      '/shut-up-and-play/acordes/do/7-sustenido-9/',
    ]);
    const todos = screen.getAllByRole('link').filter((a) => a.getAttribute('href')!.includes('/acordes/do/'));
    expect(todos).toHaveLength(20);
  });
});
