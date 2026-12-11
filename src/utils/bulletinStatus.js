export function bulletinStatus(bulletin, now = new Date()) {
  const match = bulletin?.metadata?.valid_fins?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return { current: false, label: 'Validity unknown' };
  const [, day, month, year] = match;
  const date = new Date(`${year}-${month}-${day}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== `${year}-${month}-${day}`) {
    return { current: false, label: 'Validity unknown' };
  }
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Andorra', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  const current = `${year}-${month}-${day}` >= `${parts.year}-${parts.month}-${parts.day}`;
  return { current, label: current ? 'Within validity' : 'Bulletin expired' };
}

export function hasRating(value) {
  return value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value));
}
