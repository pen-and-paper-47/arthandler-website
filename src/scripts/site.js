const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/* In Hebrew a row starts at the right edge and scrolls to negative numbers. */
const way = (el) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

/* Strips of works: arrows, drag with the mouse, a miniature plan. Touch, trackpad and arrow keys scroll natively. */
const columns = (track) => {
  const to = way(track), r = track.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
  return $$('.stop', track).filter((s) => s.offsetWidth).map((s) => { const x = s.getBoundingClientRect(); return to > 0 ? { from: x.left - r.left - pad, till: x.right - r.left } : { from: r.right - x.right - pad, till: r.right - x.left }; });
};
const calm = matchMedia('(prefers-reduced-motion:reduce)'), mouse = matchMedia('(hover:hover)');
const between = (min, x, max) => Math.min(max, Math.max(min, x));
for (const hang of $$('[data-hang]')) {
  const track = hang.querySelector('.track'), plan = hang.parentElement.querySelector('.plan'), [back, on] = $$(':scope>[data-step]', hang);
  const room = () => track.scrollWidth - track.clientWidth, here = () => Math.abs(track.scrollLeft);
  plan.prepend(...$$('.work', track).map((w) => { const i = document.createElement('i'); i.style.cssText = w.style.cssText; return i; }));

  // The strip never jerks: it sets off slowly and slows down before it stops.
  let going = 0, goal = null;
  const halt = () => { cancelAnimationFrame(going); goal = null; track.classList.remove('held'); };
  const glide = (to, thrown = 0) => {
    halt();
    const from = here(), path = between(0, to, room()) - from, side = way(track), start = performance.now();
    if (Math.abs(path) < 1) return;
    if (calm.matches) { track.scrollLeft = side * (from + path); return; }
    // Thrown by the mouse it only slows down, starting at the speed of the hand.
    const time = thrown ? between(420, 3 * Math.abs(path / thrown), 1000) : between(650, 600 + Math.abs(path) * 0.7, 1500);
    const ease = thrown ? (p) => 1 - (1 - p) ** 3 : (p) => 0.5 - Math.cos(Math.PI * p) / 2;
    goal = from + path;
    track.classList.add('held');
    const step = (now) => {
      const p = between(0, (now - start) / time, 1);
      track.scrollLeft = side * (from + path * ease(p));
      if (p < 1) going = requestAnimationFrame(step); else halt();
    };
    going = requestAnimationFrame(step);
  };
  // Forward: the first column that does not fit comes to the front. Back: as many columns as fit.
  const go = (dir) => {
    const at = here(), base = goal ?? at, view = track.clientWidth, all = columns(track).map((c) => ({ x: at + c.from, from: at + c.from - base, till: at + c.till - base }));
    const next = dir > 0 ? all.find((c) => c.from > 8 && c.till > view) ?? all.at(-1) : all.find((c) => c.from < -8 && c.from > 60 - view) ?? all.findLast((c) => c.from < -8);
    if (next) glide(next.x);
  };
  // The strip always comes to rest at a whole work: after a drag, a wheel, a click on the miniature.
  const whole = (x) => columns(track).map((c) => between(0, here() + c.from, room())).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), 0);
  const settle = (speed = 0) => glide(whole(here() + speed * 260), Math.abs(speed) > 0.2 ? speed : 0);

  // The visitor under the strip walks after it, he never jumps.
  let at = 0, to = 0, last = 0, walking = 0;
  const walk = (now) => {
    const path = plan.clientWidth;
    at += (to - at) * (1 - Math.exp(-between(1, now - last, 50) / 90));
    last = now;
    if (Math.abs(to - at) * path < 0.15) at = to;
    plan.style.setProperty('--at', at.toFixed(5));
    plan.style.setProperty('--swing', at === to ? 0 : (Math.sin((at * path) / 3.4) * 25).toFixed(1));
    plan.classList.toggle('walking', at !== to);
    walking = at === to ? 0 : requestAnimationFrame(walk);
  };
  const state = () => {
    const max = room(), x = here();
    back.hidden = x < 8;
    on.hidden = x > max - 8;
    plan.hidden = max < 8;
    to = max > 0 ? between(0, x / max, 1) : 0;
    if (calm.matches) { at = to; plan.style.setProperty('--at', at.toFixed(5)); } else if (!walking) { last = performance.now(); walking = requestAnimationFrame(walk); }
  };

  back.addEventListener('click', () => go(-1));
  on.addEventListener('click', () => go(1));
  track.addEventListener('scroll', state, { passive: true });
  new ResizeObserver(state).observe(track);
  for (const touch of ['wheel', 'touchstart']) track.addEventListener(touch, halt, { passive: true });
  track.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(dir * way(track)); }
  });

  let hand = null;
  track.addEventListener('scrollend', () => { if (mouse.matches && goal === null && !hand) settle(); });

  const point = (e) => {
    const r = plan.getBoundingClientRect(), x = way(plan) > 0 ? e.clientX - r.left : r.right - e.clientX;
    return room() * between(0, (x - 10) / (r.width - 20), 1);
  };
  plan.addEventListener('pointerdown', (e) => { plan.setPointerCapture(e.pointerId); glide(whole(point(e))); });
  plan.addEventListener('pointermove', (e) => { if (plan.hasPointerCapture(e.pointerId)) { halt(); track.classList.add('held'); track.scrollLeft = way(track) * point(e); } });
  plan.addEventListener('lostpointercapture', () => { if (goal === null) { track.classList.remove('held'); settle(); } });

  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { halt(); hand = { x: e.clientX, left: track.scrollLeft, moved: false, trail: [] }; } });
  addEventListener('pointermove', (e) => {
    if (!hand) return;
    const d = e.clientX - hand.x;
    if (!hand.moved && Math.abs(d) < 6) return;
    hand.moved = true;
    hang.classList.add('dragging');
    track.classList.add('held');
    track.scrollLeft = hand.left - d;
    hand.trail = [...hand.trail.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
  });
  addEventListener('pointerup', (e) => {
    if (!hand) return;
    const { moved, trail: [first] } = hand;
    hand = null;
    if (!moved) return;
    addEventListener('click', (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => hang.classList.remove('dragging'));
    const spent = first ? e.timeStamp - first[0] : 0;
    settle(spent > 10 ? (way(track) * (first[1] - e.clientX)) / spent : 0);
  });
}

/* "See more" is a button on a band under the last wall. The band slides down and uncovers the walls behind it. */
const uncover = (rest) => { rest.hidden = false; rest.nextElementSibling.hidden = true; };
for (const rest of $$('.rest')) {
  const base = rest.nextElementSibling;
  rest.addEventListener('beforematch', () => uncover(rest));
  base.firstElementChild.addEventListener('click', (e) => {
    const keys = e.detail === 0, end = () => { uncover(rest); if (keys) rest.querySelector('.track').focus({ preventScroll: true }); };
    if (rest.style.overflow) return;
    if (calm.matches) return end();
    // The next wall needs some room on the screen to be seen.
    const low = base.getBoundingClientRect().top - innerHeight * 0.45;
    rest.hidden = false;
    rest.style.overflow = 'clip';
    rest.animate([{ height: 0 }, { height: `${innerHeight * 1.5}px` }], { duration: 1500, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.then(() => { rest.style.overflow = ''; end(); });
    if (low > 0) scrollBy({ top: low });
  });
}

/* A link to something folded (a project further down, the policy) unfolds it first. */
const unfold = (id) => {
  const el = id ? document.getElementById(id) : null, fold = el?.closest('details:not([open]),.rest[hidden]');
  if (fold?.matches('.rest')) uncover(fold);
  else if (fold) fold.open = true;
  return fold && el;
};
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a) unfold(a.hash.slice(1)); }, true);
addEventListener('hashchange', () => unfold(location.hash.slice(1))?.scrollIntoView());
unfold(location.hash.slice(1))?.scrollIntoView();

/* An address with a place in it opens right there; smooth scrolling starts after that. */
addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('loaded'), 100));

/* The menu marks the part of the page you are in. */
// Contacts are low, so at the very end of the page they are "here" although they never reach the top.
const atEnd = () => scrollY + innerHeight > document.documentElement.scrollHeight - 60;
const above = (el) => el?.offsetParent && !el.closest('[hidden]') && el.getBoundingClientRect().top < (atEnd() ? innerHeight : innerHeight / 3);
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

/* Step up to a photo, step back: a tap enlarges it, a second tap returns it to its place on the wall. */
const zoom = document.querySelector('[data-zoom]');
if (zoom) {
  const slides = zoom.querySelector('.slides'), [prev, next] = $$('[data-step]', zoom);
  let shown = [], home;
  // Photos differ in width, so the current one is the one nearest to the middle of the screen.
  const off = (d) => { const r = d.getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; };
  const at = () => [...slides.children].reduce((best, d, i, all) => (Math.abs(off(d)) < Math.abs(off(all[best])) ? i : best), 0);
  const to = (n, behavior) => { const d = slides.children[n]; if (d) slides.scrollBy({ left: off(d), behavior }); };
  const show = () => { const n = at(); prev.hidden = n === 0; next.hidden = n === slides.children.length - 1; };
  // The arrows come up when the mouse moves and leave when it rests.
  let rest;
  const wake = () => { zoom.classList.add('awake'); clearTimeout(rest); rest = setTimeout(() => zoom.classList.remove('awake'), 1800); };
  zoom.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') wake(); });
  // The photo itself moves between the wall and the screen where the browser can do that.
  const move = (from, change) => {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) return change();
    let end;
    from.style.viewTransitionName = 'work';
    const going = document.startViewTransition(() => { from.style.viewTransitionName = ''; end = change(); end.style.viewTransitionName = 'work'; });
    const done = () => { if (end) end.style.viewTransitionName = ''; };
    going.ready.catch(() => {});
    going.finished.then(done, done);
  };
  // Photos in the order they hang: column by column, from top to bottom.
  const hung = (wall) => $$('.hang', wall).flatMap((hang) => {
    const track = hang.querySelector('.track'), side = track.getBoundingClientRect(), stops = columns(track), pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
    return $$('button[data-full]', track).map((b) => {
      const r = b.getBoundingClientRect(), x = (way(track) > 0 ? r.left - side.left : side.right - r.right) - pad;
      return { b, x, y: r.top, col: stops.findLastIndex((s) => s.from < x + 2) };
    }).sort((m, n) => m.col - n.col || Math.round(m.y - n.y) || Math.round(m.x - n.x)).map(({ b }) => b);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-full]');
    if (!b) return;
    const wall = b.closest('.wall'), n = (shown = hung(wall)).indexOf(b);
    zoom.dir = getComputedStyle(wall).direction;
    slides.replaceChildren(...shown.map((x) => {
      const d = document.createElement('div'), i = new Image(), small = x.querySelector('img');
      i.style.setProperty('--r', small.style.getPropertyValue('--r'));
      if (small.currentSrc) i.style.backgroundImage = `url("${small.currentSrc}")`;
      Object.assign(i, { loading: 'lazy', alt: small.alt, width: small.getAttribute('width'), height: small.getAttribute('height'), src: x.dataset.full });
      d.append(i);
      return d;
    }));
    slides.style.setProperty('--first', slides.firstChild.firstChild.style.getPropertyValue('--r'));
    slides.style.setProperty('--final', slides.lastChild.firstChild.style.getPropertyValue('--r'));
    move(b.querySelector('img'), () => {
      zoom.showModal();
      to(n, 'instant');
      show();
      wake();
      return slides.children[n].firstChild;
    });
  });
  const shut = () => {
    if (!zoom.open) return;
    const n = at();
    home = shown[n];
    const track = home.closest('.track'), view = track.getBoundingClientRect(), r = home.getBoundingClientRect();
    // After leafing through, the strip on the wall is already at the last photo.
    if (r.left < view.left || r.right > view.right) {
      const mid = r.left + r.width / 2, column = columns(track).findLast((c) => c.from < (way(track) > 0 ? mid - view.left : view.right - mid));
      if (column) track.scrollBy({ left: way(track) * column.from, behavior: 'instant' });
    }
    const flip = home.closest('[data-flip]');
    if (flip) flip.querySelector(`[data-frame="${[...home.parentElement.children].indexOf(home)}"]`).click();
    move(slides.children[n].firstChild, () => { zoom.close(); return home.querySelector('img'); });
  };
  slides.addEventListener('scroll', show, { passive: true });
  zoom.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]'), near = [...slides.children].indexOf(e.target.closest('.slides div')), n = at();
    if (s) to(n + +s.dataset.step);
    else if (near >= 0 && near !== n) to(near);
    else shut();
  });
  zoom.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
  zoom.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir) { e.preventDefault(); to(at() + dir * way(slides)); }
  });
  zoom.addEventListener('close', () => { home?.focus({ preventScroll: true }); slides.replaceChildren(); });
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
