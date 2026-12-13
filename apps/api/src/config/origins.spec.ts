import { acceptsSecureCookies } from './origins.js';

describe('acceptsSecureCookies', () => {
  it.each([
    ['https://hojeehonde.com', true],
    ['http://localhost:3000', true],
    ['http://machine.local:3000', false],
  ])('%s: %s', (origin, expected) => {
    expect(acceptsSecureCookies(origin)).toBe(expected);
  });
});
