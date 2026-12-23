const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/* In Hebrew a row starts at the right edge and scrolls to negative numbers. */
const way = (el) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

/* Rows of works: arrows, drag with the mouse. Touch, trackpad and arrow keys scroll natively. */
for (const hang of $$('[data-hang]')) {
  const track = hang.querySelector('.track'), [back, on] = $$(':scope>[data-step]', hang);
  const state = () => {
    const room = track.scrollWidth - track.clientWidth, at = Math.abs(track.scrollLeft);
    back.hidden = at < 8;
    on.hidden = at > room - 8;
  };
  const go = (dir) => {
    const pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0, to = way(track), r = track.getBoundingClientRect();
    const stops = $$('.work', track).map((e) => { const x = e.getBoundingClientRect(); return (to > 0 ? x.left - r.left : r.right - x.right) - pad; });
    const next = dir > 0 ? stops.find((x) => x > 8) : stops.filter((x) => x < -8).pop();
    track.scrollBy({ left: to * (next ?? dir * track.clientWidth * 0.8) });
  };
  back.addEventListener('click', () => go(-1));
  on.addEventListener('click', () => go(1));
  track.addEventListener('scroll', state, { passive: true });
  new ResizeObserver(state).observe(track);
  let from = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: track.scrollLeft, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!from) return;
    const d = e.clientX - from.x;
    if (!from.moved && Math.abs(d) < 6) return;
    from.moved = true;
    hang.classList.add('dragging');
    track.scrollLeft = from.left - d;
  });
  addEventListener('pointerup', () => {
    if (from?.moved) addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => hang.classList.remove('dragging'));
    from = null;
  });
}

/* A link to something folded (a project under "More projects", the policy) unfolds it first. */
const unfold = (id) => {
  const el = id ? document.getElementById(id) : null, fold = el?.closest('details:not([open])');
  if (fold) fold.open = true;
  return fold && el;
};
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a) unfold(a.hash.slice(1)); }, true);
addEventListener('hashchange', () => unfold(location.hash.slice(1))?.scrollIntoView());
unfold(location.hash.slice(1))?.scrollIntoView();

/* An address with a place in it opens right there; smooth scrolling starts after that. */
addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('loaded'), 100));

/* The menu marks the part of the page you are in. */
const above = (el) => el?.offsetParent && el.getBoundingClientRect().top < innerHeight / 3;
const menus = $$('.top nav').map((nav) => $$('a', nav).map((a) => [a, a.hash && document.getElementById(a.hash.slice(1))]));
const mark = () => {
  for (const menu of menus) {
    const here = menu.findLast(([, part]) => above(part)) ?? menu[0];
    for (const m of menu) m === here && here[1] ? m[0].setAttribute('aria-current', 'true') : m[0].removeAttribute('aria-current');
  }
};
addEventListener('scroll', mark, { passive: true });
mark();

/* Flipbook: turns by itself while it is in view, stops on a chosen frame */
for (const flip of $$('[data-flip]')) {
  const frames = $$('.frames button', flip), bar = flip.querySelector('.turn'), play = bar.querySelector('[data-play]'), nums = $$('[data-frame]', bar);
  let at = 0, turning = !matchMedia('(prefers-reduced-motion:reduce)').matches, seen = false, timer;
  const show = (to) => {
    if (to === at) return;
    frames.forEach((f, i) => { f.classList.toggle('was', i === at); f.classList.toggle('on', i === to); });
    nums.forEach((b, i) => (i === to ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    at = to;
  };
  const run = () => {
    clearInterval(timer);
    bar.classList.toggle('idle', !turning);
    play.setAttribute('aria-label', turning ? play.dataset.stop : play.dataset.go);
    // The next frame waits until its photo has loaded.
    if (turning && seen) timer = setInterval(() => { const next = (at + 1) % frames.length; if (frames[next].firstElementChild.complete) show(next); }, +flip.dataset.flip + 800);
  };
  flip.addEventListener('click', (e) => {
    const num = e.target.closest('[data-frame]');
    turning = e.target.closest('[data-play]') ? !turning : false;
    if (num) show(+num.dataset.frame);
    run();
  });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.3 }).observe(flip);
  bar.hidden = false;
  run();
}

/* Full-screen photos */
const zoom = document.querySelector('[data-zoom]');
if (zoom) {
  const slides = zoom.querySelector('.slides'), [prev, next] = $$('[data-step]', zoom);
  let opener;
  const at = () => Math.round(Math.abs(slides.scrollLeft) / slides.clientWidth);
  const show = () => { prev.hidden = at() === 0; next.hidden = at() >= slides.children.length - 1; };
  const to = (n) => ({ left: way(slides) * n * slides.clientWidth });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-full]');
    if (!b) return;
    opener = b;
    const wall = b.closest('.wall'), all = $$('button[data-full]', wall);
    zoom.dir = getComputedStyle(wall).direction;
    zoom.style.setProperty('--wall', getComputedStyle(wall).getPropertyValue('--wall'));
    slides.replaceChildren(...all.map((x) => {
      const d = document.createElement('div'), i = new Image(), from = x.querySelector('img');
      i.style.setProperty('--r', from.style.getPropertyValue('--r'));
      Object.assign(i, { loading: 'lazy', alt: from.alt, width: from.getAttribute('width'), height: from.getAttribute('height'), src: x.dataset.full });
      d.append(i);
      return d;
    }));
    zoom.showModal();
    slides.scrollTo({ ...to(all.indexOf(b)), behavior: 'instant' });
    show();
  });
  slides.addEventListener('scroll', show, { passive: true });
  zoom.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]');
    if (s) slides.scrollTo(to(at() + +s.dataset.step));
    else if (e.target.closest('[data-shut]') || e.target.tagName === 'DIV') zoom.close();
  });
  zoom.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir) { e.preventDefault(); slides.scrollTo(to(at() + dir * way(slides))); }
  });
  zoom.addEventListener('close', () => { slides.replaceChildren(); opener?.focus(); });
}

/* A video loads from YouTube only after a click */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-video]');
  if (!a || e.ctrlKey || e.metaKey || document.documentElement.dataset.preview) return;
  e.preventDefault();
  const f = document.createElement('iframe');
  Object.assign(f, { src: `https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1&rel=0`, allow: 'autoplay; fullscreen; picture-in-picture', allowFullscreen: true, title: a.getAttribute('aria-label') });
  a.replaceWith(f);
});

/* Another language opens at the same place and is remembered. */
document.addEventListener('click', (e) => {
  const l = e.target.closest('[data-lang]');
  if (!l) return;
  const part = $$('main section[id]').findLast(above);
  if (part && !l.hash) l.hash = part.id;
  try { localStorage.lang = l.dataset.lang; } catch {}
});
