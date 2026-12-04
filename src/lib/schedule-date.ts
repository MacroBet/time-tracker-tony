/** Display-only date formatting: source values and date inputs remain ISO. */
export function formatScheduleDate(date: string | undefined): string {
  if (!date) return "Not set";
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : date;
}

export function lookaheadWindow(from: string, weeks = 2) {
  return calendarDayWindow(from, weeks * 7);
}

export function calendarDayWindow(from: string, days: number) {
  const through = new Date(
    Date.parse(from + "T12:00:00Z") + (days - 1) * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  return { from, through };
}

export function overlapsLookahead(
  row: { start?: string | null; finish?: string | null },
  window: ReturnType<typeof lookaheadWindow>,
) {
  return Boolean(
    row.start &&
    row.finish &&
    row.start <= window.through &&
    row.finish >= window.from,
  );
}
