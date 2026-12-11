/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

// Runtime bindings reach API routes via Astro.locals.runtime.env (Cloudflare adapter, with
// platformProxy in dev). The binding shape is defined once in src/lib/server/env.ts.
declare namespace App {
  interface Locals {
    runtime: {
      env: import('./lib/server/env').Env;
      ctx: { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void };
      cf?: unknown;
    };
  }
}

// Public build-time vars (exposed to the client). Server secrets are NOT here — they live on
// the runtime env above and never reach the browser.
interface ImportMetaEnv {
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly PUBLIC_STREAM_URL?: string;
  /** Plus mount: the same broadcast at a higher bitrate. Unset = no Plus option. */
  readonly PUBLIC_STREAM_PLUS_URL?: string;
  readonly PUBLIC_STREAM_FALLBACK_URL?: string;
  /** Rotavox, for SongRank: its address (default https://app.rotavox.com) and the station's
   *  public address there (Listeners › Widget). No slug = ratings aren't sent to Rotavox. */
  readonly PUBLIC_ROTAVOX_API?: string;
  readonly PUBLIC_ROTAVOX_SLUG?: string;
  /** The Rotavox widget script (default /rotavox/widget/v1.js, served there by the Rotavox Site). */
  readonly PUBLIC_ROTAVOX_WIDGET?: string;
  /** Build-time feature flags ("true" to enable). See station.features. */
  readonly DAYPART_ENABLED?: string;
  readonly SPINDEX_ENABLED?: string;
}
