import { describe, expect, it } from 'vitest';
import { url } from '../../../src/lib/url';

describe('url', () => {
  it('prefixes absolute paths with the base', () => {
    expect(url('/acordes/')).toBe('/shut-up-and-play/acordes/');
  });

  it('handles relative paths and preserves the query string', () => {
    expect(url('acordes/la/menor/?afinacao=drop-d')).toBe(
      '/shut-up-and-play/acordes/la/menor/?afinacao=drop-d',
    );
  });

  it('maps the root to the base', () => {
    expect(url('/')).toBe('/shut-up-and-play/');
  });

  it('preserves the hash', () => {
    expect(url('/acordes/#la')).toBe('/shut-up-and-play/acordes/#la');
  });
});
