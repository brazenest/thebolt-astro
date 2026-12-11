/**
 * THE BOLT — station configuration.
 *
 * One place for the facts that make this station this station: identity, mounts, brand ink,
 * faces, schedule, timezone, and where listener mail lands. The dock and the proxy read
 * from here; nothing station-specific should be hardcoded in a component.
 */

import type { StreamFeed } from '@clubfm/player';

export interface Show {
  /** Start hour, 24h, in the station timezone. */
  start: number;
  /** End hour, 24h (24 = midnight). */
  end: number;
  name: string;
}

export const station = {
  name: 'The BOLT',
  /** ClubFM network station code — keys the shared now-playing feed and dock tuning. */
  code: 'bolt',
  /** Now-playing proxy (src/pages/api/nowplaying.ts) and its poll cadence. */
  nowPlaying: { api: '/api/nowplaying', pollMs: 15_000 },
  /**
   * Rotavox, where the station's SongRank community vote lives. Each rating is sent there too
   * (src/lib/rotavox-rank.ts). The slug is the station's public address on Listeners › Widget,
   * which works only while the widget is on there. Set PUBLIC_ROTAVOX_SLUG to "" to stop sending.
   */
  rotavox: {
    api: import.meta.env.PUBLIC_ROTAVOX_API || 'https://app.rotavox.com',
    slug: import.meta.env.PUBLIC_ROTAVOX_SLUG ?? 'clubfm-the-bolt',
    /**
     * The Rotavox widget script, for the home page's song on air, SongRank, Just played and
     * Request. In production thebolt.stream/rotavox/* is the Rotavox Site's Worker (site ADR-0001,
     * option A), so it's same-origin. `astro dev` has no /rotavox: set PUBLIC_ROTAVOX_WIDGET to
     * https://thebolt.stream/rotavox/widget/v1.js there.
     */
    widget: import.meta.env.PUBLIC_ROTAVOX_WIDGET || '/rotavox/widget/v1.js',
  },
  /** Display wordmark casing. */
  wordmark: 'The BOLT',
  tagline: "Vegas's live rock radio. A ClubFM station.",
  domain: 'thebolt.stream',
  url: 'https://thebolt.stream',

  /** Home market. Vegas first, streaming worldwide — feeds locality copy ("Vegas's …")
   *  and the schema.org address. The association is deliberate and sitewide. */
  location: { city: 'Las Vegas', region: 'NV', country: 'US' },

  /** What actually airs: new/modern rock, new classics (~'90s–2015), and '60s–'70s classic
   *  rock. Feeds the schema.org genre list; page copy spells out the eras in prose. */
  genres: ['Rock', 'Modern Rock', 'Classic Rock'],

  /** The BOLT SwagShop — the station's Shopify storefront on a sibling subdomain. Off-site,
   *  so links to it open in a new tab: the persistent player dock keeps the stream alive in
   *  the tab the listener came from. */
  swagShop: {
    name: 'The BOLT SwagShop',
    short: 'SwagShop',
    url: 'https://swagshop.thebolt.stream',
  },

  /** Radio directories that list the station — shown on /listen for people who'd rather
   *  keep us in an app they already use. Off-site, so they open in a new tab. */
  directories: [
    {
      name: 'Simple Radio',
      url: 'https://simple-radio.com/en/station/4f7c2819-0cb6-46c2-b837-1f9b61340ac1/',
    },
    { name: 'radio.net', url: 'https://www.radio.net/s/thebolt' },
    { name: 'Online Radio Box', url: 'https://onlineradiobox.com/us/theboltchannel/' },
  ],

  /** Stream mounts. Primary is the default (Free) mount; fallback is broad-compat (MP3/HLS). */
  stream: {
    primary: import.meta.env.PUBLIC_STREAM_URL ?? '',
    fallback: import.meta.env.PUBLIC_STREAM_FALLBACK_URL ?? '',
    /**
     * Versions of the broadcast the listener can pick in the dock. Free is the default; Plus
     * is the same programme at a higher bitrate. Plus is open to everyone for now. When
     * Rotavox offers listener subscriptions and the station turns them on, set Plus's access
     * to 'subscribers'. Plus drops out (no selector) if PUBLIC_STREAM_PLUS_URL isn't set.
     */
    feeds: [
      {
        id: 'free',
        label: 'Free',
        detail: '64k AAC',
        stream: import.meta.env.PUBLIC_STREAM_URL ?? '',
        streamFallback: import.meta.env.PUBLIC_STREAM_FALLBACK_URL ?? '',
        access: 'open',
      },
      {
        id: 'plus',
        label: 'Plus',
        detail: '192k AAC',
        stream: import.meta.env.PUBLIC_STREAM_PLUS_URL ?? '',
        access: 'open',
      },
    ] as StreamFeed[],
    defaultFeed: 'free',
  },

  /** Brand red — a spot ink, never the page field. See styles/tokens.css (--bolt-red). */
  accent: '#E10600',
  /** ClubFM network tell, used sparingly. */
  signal: '#00E8D0',

  fonts: {
    display: "'Archivo Variable'",
    body: "'Archivo Variable'",
    data: "'JetBrains Mono'",
  },

  /** Station ops timezone (Pacific) — used only in operator-facing artifacts (the SongRank
   *  digest email). Everything a VISITOR sees — clock, schedule marking, play times — renders
   *  in the visitor's own local timezone, client-side. */
  timezone: 'America/Los_Angeles',
  shows: [
    { start: 6, end: 10, name: 'Morning Load' },
    { start: 10, end: 15, name: 'Day Shift' },
    { start: 15, end: 19, name: 'Drive' },
    { start: 19, end: 24, name: 'The Active Hours' },
    { start: 0, end: 6, name: 'Third Shift' },
  ] as Show[],

  /** Reserved home-page slots, off until their backends exist. Build-time flags: set
   *  DAYPART_ENABLED / SPINDEX_ENABLED to "true" in the build env to show the slot. */
  features: {
    /** Daypart label on the ON AIR row. */
    daypart: import.meta.env.DAYPART_ENABLED === 'true',
    /** SPINDEX track-file panel under SongRank (future API keyed by title + artist). */
    spindex: import.meta.env.SPINDEX_ENABLED === 'true',
  },

  /** Where song requests + inquiries are delivered. */
  email: {
    to: import.meta.env.REQUEST_TO ?? 'music@thebolt.stream',
    from: import.meta.env.REQUEST_FROM ?? 'The BOLT <no-reply@thebolt.stream>',
  },
} as const;

export type Station = typeof station;
