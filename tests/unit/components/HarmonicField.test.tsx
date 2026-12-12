import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HarmonicField } from '../../../src/components/harmony/HarmonicField';
import { KeyPicker } from '../../../src/components/harmony/KeyPicker';
import { parseNote } from '../../../src/theory';

afterEach(cleanup);

const note = (s: string) => parseNote(s)!;

function columns() {
  return screen.getAllByRole('listitem');
}

describe('HarmonicField', () => {
  it('Dó maior em tríades: 7 colunas com graus e funções em texto', () => {
    render(<HarmonicField tonic={note('C')} mode="maior" kind="triades" />);
    const cols = columns();
    expect(cols).toHaveLength(7);
    expect(cols.map((c) => c.querySelector('[data-role="degree"]')!.textContent)).toEqual(
      ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
    );
    expect(cols.map((c) => c.querySelector('[data-role="fn"]')!.textContent)).toEqual(
      ['T', 'SD', 'T', 'SD', 'D', 'T', 'D'],
    );
    expect(within(cols[4]!).getByText('G')).toBeTruthy();
  });

  it('Ré♭ maior: a 4ª coluna mostra G♭, nunca F♯', () => {
    render(<HarmonicField tonic={note('Db')} mode="maior" kind="triades" />);
    const fourth = columns()[3]!;
    expect(within(fourth).getByText('G♭')).toBeTruthy();
    expect(document.body.textContent).not.toContain('F♯');
  });

  it('mostra a legenda das funções em texto', () => {
    render(<HarmonicField tonic={note('C')} mode="maior" kind="triades" />);
    expect(screen.getByText(/T = tônica \(repouso\)/)).toBeTruthy();
    expect(screen.getByText(/SD = subdominante \(afasta\)/)).toBeTruthy();
    expect(screen.getByText(/D = dominante \(pede a volta\)/)).toBeTruthy();
  });

  it('com onPick, cada coluna tem um botão que devolve o grau', () => {
    const onPick = vi.fn();
    render(<HarmonicField tonic={note('C')} mode="maior" kind="tetrades" onPick={onPick} />);
    fireEvent.click(screen.getByRole('button', { name: /Adicionar IV7M/ }));
    expect(onPick).toHaveBeenCalledWith('IV7M');
  });
});

describe('KeyPicker', () => {
  it('em Fá♯ maior, "♯/♭" troca para Sol♭ maior', () => {
    const onChange = vi.fn();
    render(<KeyPicker tonic={note('F#')} mode="maior" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '♯/♭' }));
    expect(onChange).toHaveBeenCalledWith({ letter: 'G', alt: -1 }, 'maior');
  });

  it('em Dó maior não existe o botão "♯/♭"', () => {
    render(<KeyPicker tonic={note('C')} mode="maior" onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: '♯/♭' })).toBeNull();
  });

  it('tem 12 tônicas, com a atual marcada por aria-pressed', () => {
    render(<KeyPicker tonic={note('A')} mode="menor" onChange={() => {}} />);
    const tonics = screen.getAllByRole('button', { name: /^Tônica / });
    expect(tonics).toHaveLength(12);
    expect(tonics.filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });

  it('trocar o modo mantém a altura da tônica', () => {
    const onChange = vi.fn();
    render(<KeyPicker tonic={note('A')} mode="maior" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Menor' }));
    expect(onChange).toHaveBeenCalledWith({ letter: 'A', alt: 0 }, 'menor');
  });
});
