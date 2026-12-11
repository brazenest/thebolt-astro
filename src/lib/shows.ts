/**
 * THE BOLT — the show schedule, for the home page's Shows strip.
 *
 * Shows are set in the station's timezone (station.shows, Pacific). A visitor sees them in their
 * own: the page renders Pacific hours with "PT" (the no-JS fallback), and scripts/home.ts swaps
 * in the visitor's local hours and marks the show on air. Pure, so it's tested without a browser.
 */
import type { Show } from '../config/station';

/** "6a", "12a", "3p", "7:30p": a compact hour label. */
export function hourLabel(hours: number, minutes = 0): string {
  const h = ((hours % 24) + 24) % 24;
  const suffix = h < 12 ? 'a' : 'p';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return minutes ? `${twelve}:${String(minutes).padStart(2, '0')}${suffix}` : `${twelve}${suffix}`;
}

/** "6a–10a": a show's hours as written in the station's own zone. */
export function stationRange(show: Show): string {
  return `${hourLabel(show.start)}–${hourLabel(show.end)}`;
}

/** The wall-clock parts of an instant in a timezone. */
function wall(tz: string, at: Date): { y: number; m: number; d: number; h: number; min: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: n('year'), m: n('month'), d: n('day'), h: n('hour'), min: n('minute') };
}

/** Minutes the zone is ahead of UTC at that instant (Pacific: -480 or -420). */
export function zoneOffset(tz: string, at: Date): number {
  const w = wall(tz, at);
  const asUtc = Date.UTC(w.y, w.m - 1, w.d, w.h, w.min);
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** The instant that is `hour`:00 on the station's current day, in the station's zone. */
export function stationHourAt(tz: string, hour: number, now: Date): Date {
  const w = wall(tz, now);
  const guess = Date.UTC(w.y, w.m - 1, w.d, hour, 0);
  // The offset that applies at that hour (a DST change can fall between now and then).
  const offset = zoneOffset(tz, new Date(guess - zoneOffset(tz, now) * 60000));
  return new Date(guess - offset * 60000);
}

/** The show on air now, by the station's clock. */
export function showOnAir(shows: Show[], tz: string, now: Date): Show | undefined {
  const h = wall(tz, now).h;
  return shows.find((s) => h >= s.start && h < s.end);
}

/** A show's hours in the zone the visitor's browser formats in, e.g. "8a–12p" for Chicago. */
export function localRange(show: Show, tz: string, now: Date, viewerTz?: string): string {
  const label = (at: Date) => {
    const w = wall(viewerTz ?? Intl.DateTimeFormat().resolvedOptions().timeZone, at);
    return hourLabel(w.h, w.min);
  };
  return `${label(stationHourAt(tz, show.start, now))}–${label(stationHourAt(tz, show.end, now))}`;
}
