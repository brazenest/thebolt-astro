/**
 * THE BOLT — home behaviour.
 *
 *   Listen live   The hero's play button and Free/Plus switch are remote controls for the dock
 *                 (@clubfm/player). They press the dock's own toggle and feed buttons, so the
 *                 dock's rules (one stream, reconnects, the listener's saved feed) stay the only
 *                 ones, and they follow the dock's state through clubfm:playerstate.
 *   Shows         The schedule is written in Pacific; here each show gets the visitor's own
 *                 hours and the one on air is marked (lib/shows.ts).
 *   Widgets       The Rotavox widgets take their colours from the BOLT's tokens. Their `theme`
 *                 follows the page's data-theme too, for the few things they colour themselves.
 *
 * Bound on astro:page-load, so it survives view-transition navigations.
 */
import { onPlayerState, type PlayerStateDetail } from '@clubfm/player';
import { station } from '../config/station';
import { localRange, showOnAir } from '../lib/shows';

const dock = () => document.querySelector<HTMLElement>('player-dock');

function paintListen(detail?: Partial<PlayerStateDetail>): void {
  const box = document.querySelector<HTMLElement>('[data-listen]');
  if (!box) return;
  const d = dock();
  const state = detail?.state ?? d?.dataset.state ?? 'paused';
  // The dock may be playing another ClubFM station; only ours lights this button.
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

function paintShows(now = new Date()): void {
  const list = document.querySelector<HTMLElement>('[data-shows]');
  if (!list) return;
  const tz = list.dataset.tz || station.timezone;
  const onAir = showOnAir(station.shows, tz, now);
  list.querySelectorAll<HTMLElement>('.show').forEach((li) => {
    const show = { start: Number(li.dataset.start), end: Number(li.dataset.end), name: li.dataset.name ?? '' };
    const when = li.querySelector('[data-when]');
    if (when) when.textContent = localRange(show, tz, now);
    const live = !!onAir && onAir.start === show.start;
    li.toggleAttribute('data-on', live);
    li.querySelector<HTMLElement>('[data-now]')?.toggleAttribute('hidden', !live);
  });
}

const WIDGETS = 'rotavox-now-playing, rotavox-songrank, rotavox-recent, rotavox-request';

function paintWidgetTheme(): void {
  const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  document.querySelectorAll(WIDGETS).forEach((w) => {
    if (w.getAttribute('theme') !== theme) w.setAttribute('theme', theme);
  });
}

let showTimer = 0;

function mount(): void {
  mountListen();
  paintShows();
  paintWidgetTheme();
  window.clearInterval(showTimer);
  if (document.querySelector('[data-shows]')) showTimer = window.setInterval(() => paintShows(), 60_000);
}

onPlayerState((detail) => paintListen(detail));
new MutationObserver(paintWidgetTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});
document.addEventListener('astro:page-load', mount);
