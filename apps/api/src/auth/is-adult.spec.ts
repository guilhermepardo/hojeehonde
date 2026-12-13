import { isAdult } from './is-adult.js';

describe('isAdult', () => {
  const noon = new Date('2026-12-13T12:00:00-03:00');

  it.each([
    ['2008-12-12', true],
    ['2008-12-13', true], // the 18th birthday itself
    ['2008-12-14', false],
    ['2030-01-01', false],
  ])('born on %s: %s', (birthDate, expected) => {
    expect(isAdult(birthDate, noon)).toBe(expected);
  });

  it("goes by Brazil's date, not UTC's", () => {
    const lateEvening = new Date('2026-12-13T22:00:00-03:00'); // the 14th in UTC
    expect(isAdult('2008-12-14', lateEvening)).toBe(false);
  });
});
