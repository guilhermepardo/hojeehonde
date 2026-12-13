const ADULT_AGE = 18;

/** Whether someone born on `birthDate` (`YYYY-MM-DD`) has turned 18, by the date in Brazil. */
export function isAdult(birthDate: string, now = new Date()): boolean {
  // The sv-SE locale formats dates as YYYY-MM-DD, which compare as strings.
  const today = now.toLocaleDateString('sv-SE', {
    timeZone: 'America/Sao_Paulo',
  });
  const latestBirthDate = `${Number(today.slice(0, 4)) - ADULT_AGE}${today.slice(4)}`;
  return birthDate <= latestBirthDate;
}
