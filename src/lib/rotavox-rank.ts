/**
 * THE BOLT — SongRank votes into Rotavox.
 *
 * The station's community vote lives in Rotavox (Listeners › SongRank, where a rating counts
 * for 14 days). Rotavox only takes a rating with a token it signed for a song that aired, so
 * the browser asks Rotavox's public listener API what's on air, finds the song the listener
 * rated (the song on air, else one from the last hour: the stream can run a little behind
 * Rotavox's log), and posts the rating with that song's token.
 *
 * Straight from the browser, never through our Worker: Rotavox counts one rating per listener
 * per song by the listener's address, and a proxy would make every listener one address.
 * The listener API allows any origin and carries no cookies.
 */

export interface RotavoxTrack {
  artist: string | null;
  title: string | null;
  rankToken: string | null;
}

export interface RotavoxNow {
  nowPlaying: RotavoxTrack | null;
  recent: RotavoxTrack[];
}

export interface RotavoxConfig {
  /** Rotavox's address, e.g. https://app.rotavox.com. */
  api: string;
  /** The station's public address in Rotavox (Listeners › Widget). Empty = not sending. */
  slug: string;
}

/** Artist and title compared loosely: case, spacing and punctuation differ between feeds. */
export function sameSong(a: { artist?: string | null; title?: string | null }, b: { artist?: string | null; title?: string | null }): boolean {
  const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
  const at = norm(a.title);
  return at !== '' && at === norm(b.title) && norm(a.artist) === norm(b.artist);
}

/** The token for this song: the one on air first, then the songs before it. */
export function tokenFor(now: RotavoxNow, song: { artist: string; title: string }): string | null {
  for (const t of [now.nowPlaying, ...(now.recent ?? [])]) {
    if (t?.rankToken && sameSong(t, song)) return t.rankToken;
  }
  return null;
}

type Fetch = typeof fetch;

/**
 * Sends one rating to Rotavox. Resolves to what happened; never throws, since the listener's
 * own rating already stands and the local ledger has the vote either way.
 */
export async function sendToRotavox(
  config: RotavoxConfig,
  song: { artist: string; title: string },
  value: number,
  fetchImpl: Fetch = fetch,
): Promise<'sent' | 'off' | 'no_match' | 'failed'> {
  if (!config.slug) return 'off';
  const base = `${config.api.replace(/\/$/, '')}/api/public/v1/stations/${encodeURIComponent(config.slug)}`;
  try {
    const res = await fetchImpl(`${base}/now`);
    if (!res.ok) return 'failed';
    const token = tokenFor((await res.json()) as RotavoxNow, song);
    if (!token) return 'no_match';
    const post = await fetchImpl(`${base}/rank`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, value }),
    });
    return post.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
