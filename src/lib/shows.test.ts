import { describe, expect, it } from 'vitest';
import { hourLabel, localRange, showOnAir, stationHourAt, stationRange, zoneOffset } from './shows';
import type { Show } from '../config/station';

const PT = 'America/Los_Angeles';
const shows: Show[] = [
  { start: 6, end: 10, name: 'Morning Load' },
  { start: 10, end: 15, name: 'Day Shift' },
  { start: 15, end: 19, name: 'Drive' },
  { start: 19, end: 24, name: 'The Active Hours' },
  { start: 0, end: 6, name: 'Third Shift' },
];

describe('hour labels', () => {
  it('writes compact twelve-hour times', () => {
    expect(hourLabel(0)).toBe('12a');
    expect(hourLabel(6)).toBe('6a');
    expect(hourLabel(12)).toBe('12p');
    expect(hourLabel(15)).toBe('3p');
    expect(hourLabel(24)).toBe('12a');
    expect(hourLabel(19, 30)).toBe('7:30p');
  });

  it('writes a show in the station zone', () => {
    expect(stationRange(shows[0])).toBe('6a–10a');
    expect(stationRange(shows[3])).toBe('7p–12a');
  });
});

describe('the station clock', () => {
  it('knows Pacific in winter and summer', () => {
    expect(zoneOffset(PT, new Date('2026-12-11T12:00:00Z'))).toBe(-480);
    expect(zoneOffset(PT, new Date('2026-07-01T12:00:00Z'))).toBe(-420);
  });

  it('finds the instant of a station hour', () => {
    const now = new Date('2026-12-11T20:00:00Z'); // noon PT
    expect(stationHourAt(PT, 6, now).toISOString()).toBe('2026-12-11T14:00:00.000Z');
    expect(stationHourAt(PT, 24, now).toISOString()).toBe('2026-12-12T08:00:00.000Z');
  });

  it('marks the show on air', () => {
    expect(showOnAir(shows, PT, new Date('2026-12-11T20:00:00Z'))?.name).toBe('Day Shift'); // 12p PT
    expect(showOnAir(shows, PT, new Date('2026-12-11T10:30:00Z'))?.name).toBe('Third Shift'); // 2:30a PT
    expect(showOnAir(shows, PT, new Date('2026-12-12T03:00:00Z'))?.name).toBe('The Active Hours'); // 7p PT
  });
});

describe('a visitor elsewhere', () => {
  const now = new Date('2026-12-11T20:00:00Z');

  it('sees the hours in their own zone', () => {
    expect(localRange(shows[0], PT, now, 'America/Chicago')).toBe('8a–12p');
    expect(localRange(shows[0], PT, now, 'Europe/London')).toBe('2p–6p');
    expect(localRange(shows[3], PT, now, 'Asia/Kolkata')).toBe('8:30a–1:30p');
  });

  it('sees Pacific unchanged in Pacific', () => {
    expect(localRange(shows[2], PT, now, PT)).toBe('3p–7p');
  });
});
