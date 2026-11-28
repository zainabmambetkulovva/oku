import { normalizePhone } from './decorators';

describe('normalizePhone', () => {
  it.each([
    ['0700123456', '+996 700 123 456'],
    ['700 123 456', '+996 700 123 456'],
    ['996700123456', '+996 700 123 456'],
    ['+996 (700) 12-34-56', '+996 700 123 456'],
    ['  +996 555 111 222 ', '+996 555 111 222'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it('keeps foreign numbers as entered', () => {
    expect(normalizePhone(' +7 912 345-67-89 ')).toBe('+7 912 345-67-89');
  });
});
