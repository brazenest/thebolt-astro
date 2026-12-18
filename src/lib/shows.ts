/**
 * THE BOLT — the station's shows, for the home page: the strip and the show on the ON AIR row.
 *
 * The shows are Rotavox's (Format › Shows there, with any special hours), asked for by the
 * browser from its public listener API; /schedule has the whole week in Rotavox's own widget.
 * A show airs at one real moment everywhere, so the one on now is found by the instant, and its
 * hours are written in the visitor's own time. Pure but for loadShows, so it's tested without
 * a browser.
 */

export interface ShowBlock {
  /** UTC instants, ISO. The first block starts at the hour the schedule was asked for. */
  start: string;
  end: string;
  name: string;
  /** Special hours: not the usual week. */
  special?: boolean;
}

export interface Schedule {
  /** Where the answer stops, so a show running into it has no known end. */
  until: string;
  blocks: ShowBlock[];
}

export interface ShowRow {
  name: string;
  /** "Until 2p" for the show on now, "2p–5p" later today, "Sat 5a–8a" on another day. */
  when: string;
  now: boolean;
  special: boolean;
}

/** "6a", "12a", "3p", "7:30p": a compact hour label. */
export function hourLabel(hours: number, minutes = 0): string {
  const h = ((hours % 24) + 24) % 24;
  const suffix = h < 12 ? 'a' : 'p';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return minutes ? `${twelve}:${String(minutes).padStart(2, '0')}${suffix}` : `${twelve}${suffix}`;
}

/** An instant on a timezone's clock: its hour label, and the day it falls on. */
function wall(tz: string, at: number): { hour: string; date: string; weekday: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(at);
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return {
    hour: hourLabel(Number(p('hour')), Number(p('minute'))),
    date: `${p('year')}-${p('month')}-${p('day')}`,
    weekday: p('weekday'),
  };
}

/** The show on now and the ones after it, `count` in all, with their hours in `tz`. */
export function showsFrom(schedule: Schedule, now: Date, tz: string, count: number): ShowRow[] {
  const at = now.getTime();
  const until = Date.parse(schedule.until);
  const today = wall(tz, at).date;
  return schedule.blocks
    .filter((b) => Date.parse(b.end) > at)
    .slice(0, count)
    .map((b) => {
      const from = wall(tz, Date.parse(b.start));
      const to = wall(tz, Date.parse(b.end));
      const on = Date.parse(b.start) <= at;
      const open = Date.parse(b.end) >= until;
      const day = from.date === today ? '' : `${from.weekday} `;
      const when = on ? (open ? '' : `Until ${to.hour}`) : open ? `${day}from ${from.hour}` : `${day}${from.hour}–${to.hour}`;
      return { name: b.name, when, now: on, special: !!b.special };
    });
}

/**
 * Asks Rotavox for the next two days of shows. "off" when the station isn't sharing a schedule
 * (or has no address there), null when the answer didn't come. Never throws.
 */
export async function loadShows(
  config: { api: string; slug: string },
  fetchImpl: typeof fetch = fetch,
): Promise<Schedule | 'off' | null> {
  if (!config.slug) return 'off';
  const base = `${config.api.replace(/\/$/, '')}/api/public/v1/stations/${encodeURIComponent(config.slug)}`;
  try {
    const res = await fetchImpl(`${base}/schedule?days=2`);
    if (res.status === 404) return 'off';
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<Schedule>;
    return Array.isArray(data.blocks) && typeof data.until === 'string' ? (data as Schedule) : null;
  } catch {
    return null;
  }
}
