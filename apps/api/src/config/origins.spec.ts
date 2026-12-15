import { acceptsSecureCookies, requestOrigin } from './origins.js';

describe('acceptsSecureCookies', () => {
  it.each([
    ['https://hojeehonde.com', true],
    ['http://localhost:3000', true],
    ['http://machine.local:3000', false],
  ])('%s: %s', (origin, expected) => {
    expect(acceptsSecureCookies(origin)).toBe(expected);
  });
});

describe('requestOrigin', () => {
  const origins = ['http://localhost:3000', 'http://machine.local:3000'];

  it.each([
    [{ 'x-forwarded-host': 'machine.local:3000' }, origins[1]],
    [
      { 'x-forwarded-host': 'localhost:3000', host: 'localhost:3001' },
      origins[0],
    ],
    [{ 'x-forwarded-host': 'evil.example' }, origins[0]],
    [{}, origins[0]],
  ])('%o: %s', (headers, expected) => {
    expect(requestOrigin(headers, origins)).toBe(expected);
  });
});
