/* Visit statistics for the owner of the site: that somebody came and from where, which projects they stopped at, which buttons
   they pressed. No cookies, nothing about the visitor is stored. What is kept and for how long: helper/netlify/functions/visits.mjs. */
import { HELPER } from '../lib/helper';

/* The owner's own devices are not counted: the ones where the admin or the statistics are open. Neither are test copies of the site. */
const mine = () => { try { return localStorage['sveltia-cms.user'] || localStorage.stats; } catch { return false; } };

if (location.hostname === 'www.arthandler.online' && !navigator.webdriver && !mine()) {
  const came = (() => { try { return sessionStorage.came ?? document.referrer; } catch { return document.referrer; } })();
  const label = new URLSearchParams(location.search).get('utm_source');
  const host = came && !came.startsWith(location.origin) ? came.replace(/^[\w-]+:\/\/(?:www\.|m\.|l\.|lm\.)?/, '').split(/[/?#:]/)[0] : '';
  const from = (label || host).toLowerCase().replace(/[^\w.-]/g, '').slice(0, 80);
  const touch = matchMedia('(hover:none)').matches, small = Math.min(screen.width, screen.height) < 600;
  const device = !touch ? 'computer' : small ? 'phone' : 'tablet';

  const told = new Set();
  const tell = (what, name = '') => {
    if (told.has(what + name) || document.visibilityState !== 'visible') return;
    told.add(what + name);
    navigator.sendBeacon(`${HELPER}/hello`, new URLSearchParams({ what, name, lang: document.documentElement.lang, device, from }));
  };

  // A visit counts when the page was scrolled or touched, or stayed open for four seconds: robots do neither.
  for (const sign of ['scroll', 'pointerdown', 'keydown']) addEventListener(sign, () => tell('open'), { once: true, passive: true });
  let open = 0;
  const clock = setInterval(() => { if (document.visibilityState === 'visible') open += 1; if (open > 3) { tell('open'); clearInterval(clock); } }, 1000);

  // A project counts when its wall was in the middle of the screen for three seconds.
  const waits = new Map();
  const look = new IntersectionObserver((walls) => {
    for (const { target, isIntersecting } of walls) {
      clearTimeout(waits.get(target));
      if (isIntersecting) waits.set(target, setTimeout(() => tell('project', target.id), 3000));
    }
  }, { rootMargin: '-50% 0px' });
  for (const wall of document.querySelectorAll('.wall')) look.observe(wall);

  const buttons = { '/files/': 'cv', 'calendly.com': 'call', 'tel:': 'phone', 'mailto:': 'mail', 'linkedin.com': 'linkedin', 'facebook.com': 'facebook', 'instagram.com': 'instagram' };
  addEventListener('click', ({ target }) => {
    const link = target.closest?.('a')?.href ?? '', found = Object.keys(buttons).find((part) => link.includes(part));
    if (found) tell('click', buttons[found]);
    else if (target.closest?.('[data-film],[data-video]')) tell('click', 'video');
    else if (target.closest?.('.track [data-full]')) tell('click', 'photo');
    else if (target.closest?.('.base button')) tell('click', 'more');
  }, true);
}
