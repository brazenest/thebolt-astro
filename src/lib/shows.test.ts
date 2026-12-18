import { describe, expect, it, vi } from 'vitest';
import { hourLabel, loadShows, showsFrom, type Schedule } from './shows';

const PT = 'America/Los_Angeles';

// Friday 2026-12-18 from 8 AM Pacific, as Rotavox answers.
const schedule: Schedule = {
  until: '2026-12-19T16:00:00.000Z',
  blocks: [
    { start: '2026-12-18T16:00:00.000Z', end: '2026-12-18T22:00:00.000Z', name: 'Full Footprint' },
    { start: '2026-12-18T22:00:00.000Z', end: '2026-12-19T01:00:00.000Z', name: 'Home Drive', special: true },
    { start: '2026-12-19T01:00:00.000Z', end: '2026-12-19T13:00:00.000Z', name: 'Wind Down' },
    { start: '2026-12-19T13:00:00.000Z', end: '2026-12-19T16:00:00.000Z', name: 'Continental' },
  ],
};

describe('hour labels', () => {
  it('writes compact twelve-hour times', () => {
    expect(hourLabel(0)).toBe('12a');
    expect(hourLabel(12)).toBe('12p');
    expect(hourLabel(15)).toBe('3p');
    expect(hourLabel(24)).toBe('12a');
    expect(hourLabel(19, 30)).toBe('7:30p');
  });
});

describe('the shows from now', () => {
  const now = new Date('2026-12-18T17:30:00Z');

  it('starts with the show on now, which has no known start', () => {
    expect(showsFrom(schedule, now, PT, 4)).toEqual([
      { name: 'Full Footprint', when: 'Until 2p', now: true, special: false },
      { name: 'Home Drive', when: '2p–5p', now: false, special: true },
      { name: 'Wind Down', when: '5p–5a', now: false, special: false },
      // It runs into the end of the answer, so its end isn't claimed.
      { name: 'Continental', when: 'Sat from 5a', now: false, special: false },
    ]);
  });

  it('moves on at the instant a show ends', () => {
    expect(showsFrom(schedule, new Date('2026-12-18T21:59:59Z'), PT, 1)[0].name).toBe('Full Footprint');
    expect(showsFrom(schedule, new Date('2026-12-18T22:00:00Z'), PT, 1)[0]).toMatchObject({ name: 'Home Drive', when: 'Until 5p', now: true });
  });

  it("writes a visitor's own hours and day, with the same show on now", () => {
    const london = showsFrom(schedule, now, 'Europe/London', 3);
    expect(london.map((s) => s.when)).toEqual(['Until 10p', '10p–1a', 'Sat 1a–1p']);
    expect(london[0]).toMatchObject({ name: 'Full Footprint', now: true });
    expect(showsFrom(schedule, now, 'Asia/Kolkata', 2)[1].when).toBe('Sat 3:30a–6:30a');
  });

  it('has nothing to say once the answer has run out', () => {
    expect(showsFrom(schedule, new Date('2026-12-20T00:00:00Z'), PT, 4)).toEqual([]);
  });
});

describe('asking Rotavox', () => {
  const config = { api: 'https://app.rotavox.com/', slug: 'the bolt' };
  const answer = (body: unknown, status = 200) =>
    vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify(body), { status }));

  it('asks for the station by its public address', async () => {
    const f = answer(schedule);
    expect(await loadShows(config, f)).toEqual(schedule);
    expect(f.mock.calls[0][0]).toBe('https://app.rotavox.com/api/public/v1/stations/the%20bolt/schedule?days=2');
  });

  it('tells "not sharing" from "no answer"', async () => {
    expect(await loadShows(config, answer({}, 404))).toBe('off');
    expect(await loadShows({ ...config, slug: '' }, answer(schedule))).toBe('off');
    expect(await loadShows(config, answer({}, 429))).toBeNull();
    expect(await loadShows(config, answer({ nope: true }))).toBeNull();
    expect(await loadShows(config, vi.fn().mockRejectedValue(new Error('offline')))).toBeNull();
  });
});
