/**
 * THE BOLT — home behaviour.
 *
 *   Listen live   The hero's play button and Free/Plus switch are remote controls for the dock
 *                 (@clubfm/player). They press the dock's own toggle and feed buttons, so the
 *                 dock's rules (one stream, reconnects, the listener's saved feed) stay the only
 *                 ones, and they follow the dock's state through clubfm:playerstate.
 *   Shows         Rotavox's schedule, in the visitor's own hours (lib/shows.ts): the show on now
 *                 on the ON AIR row, and the strip. Asked for again every ten minutes while
 *                 the page is in view; moved on from what's loaded in between.
 *
 * Bound on astro:page-load, so it survives view-transition navigations.
 */
import { onPlayerState, type PlayerStateDetail } from '@clubfm/player';
import { station } from '../config/station';
import { loadShows, showsFrom, type Schedule, type ShowRow } from '../lib/shows';

const dock = () => document.querySelector<HTMLElement>('player-dock');

function paintListen(detail?: Partial<PlayerStateDetail>): void {
  const box = document.querySelector<HTMLElement>('[data-listen]');
  if (!box) return;
  const d = dock();
  const state = detail?.state ?? d?.dataset.state ?? 'paused';
  // The dock may be playing another CLUBFM station; only ours lights this button.
  const ours = (detail?.station ?? d?.dataset.stationCode ?? station.code) === station.code;
  const playing = ours && (state === 'playing' || state === 'buffering');
  const btn = box.querySelector<HTMLButtonElement>('[data-listen-toggle]');
  btn?.setAttribute('aria-pressed', String(playing));
  btn?.setAttribute('aria-label', playing ? `Pause ${station.name}` : `Play ${station.name}`);
  const word = box.querySelector('[data-listen-word]');
  if (word) word.textContent = playing ? (state === 'buffering' ? 'Tuning in…' : 'Playing live') : 'Listen live';

  const feed = detail?.feed ?? d?.dataset.feed;
  if (feed) {
    box.querySelectorAll<HTMLButtonElement>('[data-pick-feed]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.pickFeed === feed));
    });
  }
}

function mountListen(): void {
  const box = document.querySelector<HTMLElement>('[data-listen]');
  if (!box || box.dataset.bound) return;
  box.dataset.bound = '1';
  box.querySelector('[data-listen-toggle]')?.addEventListener('click', () => {
    dock()?.querySelector<HTMLButtonElement>('[data-toggle]')?.click();
  });
  box.addEventListener('click', (e) => {
    const pick = (e.target as Element).closest<HTMLButtonElement>('[data-pick-feed]');
    if (!pick) return;
    const id = pick.dataset.pickFeed ?? '';
    dock()?.querySelector<HTMLButtonElement>(`[data-feed-select] [data-feed="${CSS.escape(id)}"]`)?.click();
  });
  paintListen();
}

const STRIP = 5;
const SHOWS_FRESH_MS = 600_000;
const SHOWS_RETRY_MS = 60_000;
let schedule: Schedule | null = null;
let askAgainAt = 0;
let asking = false;

function showCard(s: ShowRow): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'show';
  li.toggleAttribute('data-on', s.now);
  const line = (cls: string, text: string) => {
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = text;
    li.append(el);
  };
  line('show__when t-mono', s.when);
  line('show__name t-display', s.name);
  if (s.now) line('show__now t-mono', 'On air now');
  else if (s.special) line('show__now t-mono', 'Special');
  return li;
}

function paintShows(): void {
  const box = document.querySelector<HTMLElement>('[data-shows]');
  const tag = document.querySelector<HTMLElement>('[data-show-now]');
  if (!box || !tag) return;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rows = schedule ? showsFrom(schedule, new Date(), tz, STRIP) : [];
  box.hidden = rows.length === 0;
  const list = box.querySelector<HTMLElement>('[data-shows-list]');
  // Redrawn only when it reads differently, so a tick doesn't disturb a screen reader in it.
  const drawn = JSON.stringify(rows);
  if (list && list.dataset.drawn !== drawn) {
    list.dataset.drawn = drawn;
    list.replaceChildren(...rows.map(showCard));
  }
  const on = rows.find((s) => s.now);
  tag.hidden = !on;
  const name = tag.querySelector('[data-show-name]');
  if (name && name.textContent !== (on?.name ?? '')) name.textContent = on?.name ?? '';
}

async function tickShows(): Promise<void> {
  if (!document.querySelector('[data-shows]')) return;
  paintShows();
  if (asking || document.hidden || Date.now() < askAgainAt) return;
  asking = true;
  const got = await loadShows(station.rotavox);
  asking = false;
  askAgainAt = Date.now() + (got === null ? SHOWS_RETRY_MS : SHOWS_FRESH_MS);
  // No answer: what's already shown stays. Switched off: it goes.
  if (got !== null) schedule = got === 'off' ? null : got;
  paintShows();
}

function mount(): void {
  mountListen();
  void tickShows();
}

onPlayerState((detail) => paintListen(detail));
document.addEventListener('visibilitychange', () => void tickShows());
window.setInterval(() => void tickShows(), 30_000);
document.addEventListener('astro:page-load', mount);
