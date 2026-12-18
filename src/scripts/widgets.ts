/**
 * THE BOLT — the Rotavox widgets' light/dark setting, on every page that has one.
 *
 * Their colours are the BOLT's tokens (styles/home.css). Their `theme` follows the page's
 * data-theme too, for the few things they colour themselves.
 */
const WIDGETS = 'rotavox-now-playing, rotavox-songrank, rotavox-recent, rotavox-request, rotavox-schedule';

function paintWidgetTheme(): void {
  const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  document.querySelectorAll(WIDGETS).forEach((w) => {
    if (w.getAttribute('theme') !== theme) w.setAttribute('theme', theme);
  });
}

new MutationObserver(paintWidgetTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});
document.addEventListener('astro:page-load', paintWidgetTheme);
