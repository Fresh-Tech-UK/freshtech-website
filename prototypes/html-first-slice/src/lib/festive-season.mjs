// The festive decorations run from 1 December to 5 January (Twelfth Night),
// judged by the visitor's own calendar. Outside that window nothing festive
// is loaded, so the theme retires itself without a release.
export function isFestiveSeason(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return false;
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 5);
}
