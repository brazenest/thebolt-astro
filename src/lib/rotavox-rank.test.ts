import { describe, expect, it, vi } from 'vitest';
import { sameSong, sendToRotavox, tokenFor, type RotavoxNow } from './rotavox-rank';

const now: RotavoxNow = {
  nowPlaying: { artist: 'Foo Fighters', title: 'Everlong', rankToken: 'tok-now' },
  recent: [
    { artist: 'Guns N’ Roses', title: "Sweet Child O' Mine", rankToken: 'tok-gnr' },
    { artist: 'Old Band', title: 'Too Old', rankToken: null },
  ],
};

describe('matching a song to Rotavox', () => {
  it('ignores case, spacing and punctuation, and needs both artist and title', () => {
    expect(sameSong({ artist: 'FOO  FIGHTERS', title: 'everlong' }, { artist: 'Foo Fighters', title: 'Everlong' })).toBe(true);
    expect(sameSong({ artist: "Guns N' Roses", title: 'Sweet Child O Mine' }, { artist: 'Guns N’ Roses', title: "Sweet Child O' Mine" })).toBe(true);
    expect(sameSong({ artist: 'Simon & Garfunkel', title: 'Cecilia' }, { artist: 'Simon and Garfunkel', title: 'Cecilia' })).toBe(true);
    expect(sameSong({ artist: 'Foo Fighters', title: 'My Hero' }, { artist: 'Foo Fighters', title: 'Everlong' })).toBe(false);
    expect(sameSong({ artist: 'Other', title: 'Everlong' }, { artist: 'Foo Fighters', title: 'Everlong' })).toBe(false);
    expect(sameSong({ artist: '', title: '' }, { artist: null, title: null })).toBe(false);
  });

  it('finds the song on air, then one from the last hour, never one without a token', () => {
    expect(tokenFor(now, { artist: 'Foo Fighters', title: 'Everlong' })).toBe('tok-now');
    expect(tokenFor(now, { artist: "Guns N' Roses", title: "Sweet Child O' Mine" })).toBe('tok-gnr');
    expect(tokenFor(now, { artist: 'Old Band', title: 'Too Old' })).toBeNull();
    expect(tokenFor({ nowPlaying: null, recent: [] }, { artist: 'Foo Fighters', title: 'Everlong' })).toBeNull();
  });
});

describe('sending a rating', () => {
  const config = { api: 'https://app.rotavox.com/', slug: 'the bolt' };
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it('asks what is on air, then posts the rating with that song’s token', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(ok(now)).mockResolvedValueOnce(ok({ ok: true }));
    expect(await sendToRotavox(config, { artist: 'Foo Fighters', title: 'Everlong' }, 4, fetchImpl)).toBe('sent');
    expect(fetchImpl.mock.calls[0][0]).toBe('https://app.rotavox.com/api/public/v1/stations/the%20bolt/now');
    expect(fetchImpl.mock.calls[1][0]).toBe('https://app.rotavox.com/api/public/v1/stations/the%20bolt/rank');
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body)).toEqual({ token: 'tok-now', value: 4 });
  });

  it('sends nothing without a station address or a matching song, and never throws', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(ok(now));
    expect(await sendToRotavox({ ...config, slug: '' }, { artist: 'Foo Fighters', title: 'Everlong' }, 4, fetchImpl)).toBe('off');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(await sendToRotavox(config, { artist: 'Nobody', title: 'Nothing' }, 4, fetchImpl)).toBe('no_match');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(await sendToRotavox(config, { artist: 'Foo Fighters', title: 'Everlong' }, 4, vi.fn().mockRejectedValue(new Error('offline')))).toBe('failed');
    expect(await sendToRotavox(config, { artist: 'Foo Fighters', title: 'Everlong' }, 4, vi.fn().mockResolvedValue(new Response('', { status: 404 })))).toBe('failed');
  });
});
