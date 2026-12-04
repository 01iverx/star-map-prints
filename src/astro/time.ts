// Civil-time helpers. The birth moment is entered as wall-clock time in the
// birthplace's IANA time zone and converted to an absolute UTC instant here.

/** Date.UTC without its mapping of years 0–99 to 1900–1999. */
function utcMs(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number {
  const t = new Date(Date.UTC(2000, mo, d, h, mi, s));
  t.setUTCFullYear(y, mo, d);
  return t.getTime();
}

const partsFormatter = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatter.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatter.set(timeZone, f);
  }
  return f;
}

/** Offset of `timeZone` from UTC at instant `date`, in minutes (east positive). */
export function timeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const p: Record<string, number> = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(date)) {
    if (type !== 'literal') p[type] = Number(value);
  }
  const asUtc = utcMs(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in `timeZone`
 * to a UTC Date. In a DST gap the time is shifted forward; in a DST overlap
 * the earlier (first) occurrence is chosen.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  if ([y, mo, d, h, mi].some((n) => !Number.isFinite(n))) {
    throw new Error(`Invalid date/time: ${date} ${time}`);
  }
  const wall = utcMs(y, mo - 1, d, h, mi);
  // Try both candidate offsets around the instant and keep a consistent one.
  const o1 = timeZoneOffsetMinutes(new Date(wall), timeZone);
  const c1 = wall - o1 * 60000;
  const o2 = timeZoneOffsetMinutes(new Date(c1), timeZone);
  if (o1 === o2) {
    // Prefer the earlier instant if the wall time occurs twice (DST overlap).
    const oPrev = timeZoneOffsetMinutes(new Date(c1 - 3 * 3600000), timeZone);
    const cPrev = wall - oPrev * 60000;
    if (oPrev !== o1 && timeZoneOffsetMinutes(new Date(cPrev), timeZone) === oPrev) {
      return new Date(Math.min(c1, cPrev));
    }
    return new Date(c1);
  }
  const c2 = wall - o2 * 60000;
  if (timeZoneOffsetMinutes(new Date(c2), timeZone) === o2) return new Date(c2);
  // Wall time falls in a DST gap: use the pre-transition offset (shifts forward).
  return new Date(wall - Math.min(o1, o2) * 60000);
}

export function formatUtcOffset(minutes: number): string {
  const sign = minutes >= 0 ? '+' : '−';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}
