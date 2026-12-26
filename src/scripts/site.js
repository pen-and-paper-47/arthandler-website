const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/* In Hebrew a row starts at the right edge and scrolls to negative numbers. */
const way = (el) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

const between = (min, x, max) => Math.min(max, Math.max(min, x));

/* What a visitor sets in motion moves frame by frame. It sets off gently, or goes on at the speed it already has (pixels per
   millisecond), and slows down before it stops. The browser's own smooth scrolling and anything tied to "reduced motion" would
   jump on every computer where Windows animations are off, and those are many. */
const drift = (from, to, time, draw, end, speed = 0) => {
  const start = performance.now(), path = to - from, push = between(-3 * Math.abs(path), speed * time, 3 * Math.abs(path));
  const run = { speed, stop: () => cancelAnimationFrame(run.id) };
  run.id = requestAnimationFrame(function step(now) {
    const p = between(0, (now - start) / time, 1), left = 1 - p;
    draw(from + path * p * p * (3 - 2 * p) + push * p * left * left);
    run.speed = (6 * path * p * left + push * left * (1 - 3 * p)) / time;
    if (p < 1) run.id = requestAnimationFrame(step); else end();
  });
  return run;
};
/* One step of a gallery: short, it starts at once and slows down before it stops. A throw of the mouse or a second click
   during the step keeps its speed. */
const stride = (from, to, draw, end, speed = 0) => {
  const path = to - from, time = between(380, 340 + Math.abs(path) * 0.06, 900), brisk = (2 * path) / time;
  return drift(from, to, time, draw, end, speed * path < 0 || Math.abs(speed) > Math.abs(brisk) ? speed : brisk);
};
/* Only a flight across the whole screen is left out for those who asked their system for less motion. */
const calm = matchMedia('(prefers-reduced-motion:reduce)'), mouse = matchMedia('(hover:hover)');

/* Strips of works: arrows, drag with the mouse, a miniature plan. Touch, trackpad and arrow keys scroll natively. */
const columns = (track) => {
  const to = way(track), r = track.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
  return $$('.stop', track).filter((s) => s.offsetWidth).map((s) => { const x = s.getBoundingClientRect(); return to > 0 ? { from: x.left - r.left - pad, till: x.right - r.left } : { from: r.right - x.right - pad, till: r.right - x.left }; });
};
for (const hang of $$('[data-hang]')) {
  const track = hang.querySelector('.track'), plan = hang.parentElement.querySelector('.plan'), [back, on] = $$(':scope>[data-step]', hang), who = plan.querySelector('.who');
  const room = () => track.scrollWidth - track.clientWidth, here = () => Math.abs(track.scrollLeft);
  plan.prepend(...$$('.work', track).map((w) => { const i = document.createElement('i'); i.style.cssText = w.style.cssText; return i; }));

  // `goal` is where the strip is going, `hand` the speed at which the mouse has thrown it.
  let move = null, goal = null;
  const halt = () => { move?.stop(); move = goal = null; track.classList.remove('held'); };
  const glide = (to, hand = 0) => {
    const from = here(), till = between(0, to, room()), side = way(track), speed = hand || move?.speed;
    halt();
    if (Math.abs(till - from) < 1) return;
    goal = till;
    track.classList.add('held');
    move = stride(from, till, (x) => { track.scrollLeft = side * x; }, halt, speed);
  };
  // The strip always rests at a whole work, and every click moves it on by one: the next column comes to the front.
  const rests = () => columns(track).map((c) => between(0, here() + c.from, room()));
  const whole = (x) => rests().reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), 0);
  const next = (x) => rests().find((s) => s > x) ?? room(), previous = (x) => rests().findLast((s) => s < x) ?? 0;
  const go = (dir) => { const x = goal ?? here(); glide(dir > 0 ? next(x + 8) : previous(x - 8)); };
  // Left between two works after a drag or a wheel, it finishes the step it was making; a touch by accident takes it back.
  let heading = 1, was = 0;
  const settle = (speed = 0) => {
    const thrown = Math.abs(speed) > 0.2, dir = Math.sign(thrown ? speed : heading), x = here(), far = whole(x + speed * 260);
    if (thrown && (far - x) * dir > 8) return glide(dir > 0 ? Math.max(far, next(x)) : Math.min(far, previous(x)), speed);
    const slack = thrown ? 0 : 48;
    glide(dir > 0 ? next(x - slack) : previous(x + slack), speed);
  };

  // Photos of the next screen load before the strip gets there, but only on a wall that is near.
  let near = false;
  const later = $$('img[loading=lazy]', track);
  const fetchNext = () => {
    if (!near || !later.length) return;
    const edge = track.getBoundingClientRect(), reach = track.clientWidth * 2.2;
    for (const i of later.splice(0)) {
      const r = i.getBoundingClientRect();
      if ((way(track) > 0 ? r.left - edge.left : edge.right - r.right) < reach) i.loading = 'eager'; else later.push(i);
    }
  };
  new IntersectionObserver(([e], all) => { if (e.isIntersecting) { near = true; all.disconnect(); fetchNext(); } }, { rootMargin: '50% 0px' }).observe(track);

  // The visitor in the miniature has a pace of his own, about his own height per second, however fast the strip moves.
  // He sets off, walks up to the photos in view and stops; only when they are far away he hurries, with longer steps.
  let at = 0, to = 0, pace = 0, steps = 0, last = 0, walking = 0;
  const walk = (now) => {
    const tall = who.getBoundingClientRect().height, path = plan.clientWidth - 0.87 * tall, left = (to - at) * path, ms = between(1, now - last, 50);
    const stroll = tall / 1000, push = stroll / 220, long = Math.max(1, 0.7 + (0.3 * Math.abs(pace)) / stroll);
    const wish = Math.sign(left) * Math.min(between(stroll, Math.abs(left) / 1500, stroll * 2.6), Math.sqrt(1.5 * push * Math.abs(left)));
    const there = Math.abs(left) < 0.2 && Math.abs(pace) < stroll / 2;
    last = now;
    pace = there ? 0 : pace + between(-push * ms, wish - pace, push * ms);
    at = there ? to : at + (pace * ms) / path;
    steps += (Math.abs(pace) * ms) / (0.123 * tall * long);
    plan.style.setProperty('--at', at.toFixed(5));
    plan.style.setProperty('--swing', (Math.sin(steps) * 25 * long * Math.min(1, Math.abs(pace) / (0.6 * stroll))).toFixed(1));
    plan.classList.toggle('walking', !there);
    walking = there ? 0 : requestAnimationFrame(walk);
  };
  const state = () => {
    const max = room(), x = here();
    if (goal === null && x !== was) heading = x - was;
    was = x;
    fetchNext();
    back.hidden = x < 8;
    on.hidden = x > max - 8;
    plan.hidden = max < 8;
    to = max > 0 ? between(0, (goal ?? x) / max, 1) : 0;
    if (!walking && to !== at && !plan.hidden) { last = performance.now(); walking = requestAnimationFrame(walk); }
  };

  back.addEventListener('click', () => go(-1));
  on.addEventListener('click', () => go(1));
  track.addEventListener('scroll', state, { passive: true });
  new ResizeObserver(state).observe(track);
  for (const touch of ['wheel', 'touchstart']) track.addEventListener(touch, halt, { passive: true });
  track.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir && !e.altKey && !e.metaKey && !e.ctrlKey && !e.target.controls) { e.preventDefault(); go(dir * way(track)); }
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

  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.controls) { halt(); hand = { x: e.clientX, left: track.scrollLeft, moved: false, trail: [] }; } });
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
    if (rest.style.overflow) return;
    // The next wall needs some room on the screen to be seen, so the page follows the band unless the visitor scrolls.
    const keys = e.detail === 0, top = scrollY, low = Math.max(0, base.getBoundingClientRect().top - innerHeight * 0.45), high = innerHeight * 1.5, own = new AbortController();
    for (const hand of ['wheel', 'touchstart', 'keydown']) addEventListener(hand, () => own.abort(), { passive: true, signal: own.signal });
    Object.assign(rest.style, { overflow: 'clip', height: 0 });
    rest.hidden = false;
    drift(0, 1, 1500, (k) => {
      rest.style.height = `${high * k}px`;
      if (!own.signal.aborted) scrollTo({ top: top + low * k, behavior: 'instant' });
    }, () => {
      own.abort();
      Object.assign(rest.style, { overflow: '', height: '' });
      uncover(rest);
      if (keys) rest.querySelector('.track').focus({ preventScroll: true });
    });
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

/* Flipbook: turns by itself while it is in view, stops on a chosen frame. The first round starts at once and goes quickly,
   so that those who scroll past notice it, then the pages turn at a calmer pace. */
for (const flip of $$('[data-flip]')) {
  const frames = $$('.frames button', flip), bar = flip.querySelector('.turn'), play = bar.querySelector('[data-play]'), nums = $$('[data-frame]', bar);
  let at = 0, turning = true, seen = false, quick = 0, timer;
  const show = (to) => {
    if (to === at) return;
    frames.forEach((f, i) => { f.classList.toggle('was', i === at); f.classList.toggle('on', i === to); });
    nums.forEach((b, i) => (i === to ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    at = to;
  };
  // The next frame waits until its photo has loaded.
  const turn = () => {
    const next = (at + 1) % frames.length, ready = frames[next].firstElementChild.complete;
    if (ready) { show(next); quick -= 1; }
    timer = setTimeout(turn, !ready ? 100 : quick > 0 ? 400 : +flip.dataset.flip);
  };
  const run = () => {
    clearTimeout(timer);
    quick = frames.length;
    bar.classList.toggle('idle', !turning);
    play.setAttribute('aria-label', turning ? play.dataset.stop : play.dataset.go);
    if (turning && seen) timer = setTimeout(turn, 120);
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

/* The handshake: two visitors walk up to each other when their wall comes into view, and shake hands once. A whole number of
   steps fits into their path, so they stop with their feet together. Its length is in their own heights. */
for (const meet of $$('[data-meet]')) {
  const path = calm.matches ? 0 : 0.123 * Math.PI * 8;
  const place = (far) => { meet.style.setProperty('--far', -far); meet.style.setProperty('--swing', Math.sin((path - far) / 0.123) * 25); };
  meet.classList.add('apart', 'walking');
  place(path);
  new IntersectionObserver(([e], all) => {
    if (!e.isIntersecting) return;
    all.disconnect();
    drift(path, 0, path ? 2200 : 1, place, () => meet.classList.remove('apart', 'walking'));
  }, { threshold: 1 }).observe(meet);
}

/* Step up to a photo, step back: a tap enlarges it, a second tap returns it to its place on the wall. */
const zoom = document.querySelector('[data-zoom]');
if (zoom) {
  const slides = zoom.querySelector('.slides'), [prev, next] = $$('[data-step]', zoom);
  let shown = [], home;
  // Photos differ in width, so the current one is the one nearest to the middle of the screen.
  const off = (d) => { const r = d.getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; };
  const at = () => [...slides.children].reduce((best, d, i, all) => (Math.abs(off(d)) < Math.abs(off(all[best])) ? i : best), 0);
  // `aim` is the photo on its way in: a second click during the move goes on from there.
  let move = null, aim = null;
  const halt = () => { move?.stop(); move = aim = null; slides.classList.remove('held'); };
  const to = (n) => {
    const d = slides.children[n], from = slides.scrollLeft, speed = move?.speed;
    if (!d) return;
    const path = off(d);
    halt();
    aim = n;
    slides.classList.add('held');
    move = stride(from, from + path, (x) => { slides.scrollLeft = x; }, halt, speed);
  };
  const show = () => { const n = at(); prev.hidden = n === 0; next.hidden = n === slides.children.length - 1; };
  // The arrows come up when the mouse moves and leave when it rests.
  let rest;
  const wake = () => { zoom.classList.add('awake'); clearTimeout(rest); rest = setTimeout(() => zoom.classList.remove('awake'), 1800); };
  zoom.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') wake(); });
  // The photo itself moves between the wall and the screen where the browser can do that.
  const fly = (from, change) => {
    if (!document.startViewTransition) return change();
    let end;
    const name = calm.matches ? '' : 'work';
    from.style.viewTransitionName = name;
    const going = document.startViewTransition(() => { from.style.viewTransitionName = ''; end = change(); end.style.viewTransitionName = name; });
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
    hush();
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
    fly(b.querySelector('img'), () => {
      zoom.showModal();
      slides.scrollLeft += off(slides.children[n]);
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
    fly(slides.children[n].firstChild, () => { zoom.close(); return home.querySelector('img'); });
  };
  slides.addEventListener('scroll', show, { passive: true });
  for (const touch of ['wheel', 'touchstart']) slides.addEventListener(touch, halt, { passive: true });
  zoom.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]'), near = [...slides.children].indexOf(e.target.closest('.slides div')), n = at();
    if (s) to((aim ?? n) + +s.dataset.step);
    else if (near >= 0 && near !== n) to(near);
    else shut();
  });
  zoom.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
  zoom.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir) { e.preventDefault(); to((aim ?? at()) + dir * way(slides)); }
  });
  zoom.addEventListener('close', () => { halt(); home?.focus({ preventScroll: true }); slides.replaceChildren(); });
}

/* A video from this site plays right on the wall. It pauses when it leaves the screen, when another one starts and under an enlarged photo. */
const hush = (but) => { for (const film of $$('.video video')) if (film !== but) film.pause(); };
const away = new IntersectionObserver((all) => { for (const { target, intersectionRatio } of all) if (intersectionRatio < 0.15 && !document.fullscreenElement) target.pause(); }, { threshold: 0.15 });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-film]');
  if (!a || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const film = document.createElement('video');
  Object.assign(film, { src: a.dataset.film, poster: a.querySelector('img')?.currentSrc ?? '', controls: true, playsInline: true });
  film.setAttribute('aria-label', a.closest('.wall').querySelector('h2').textContent);
  film.addEventListener('play', () => hush(film));
  a.replaceWith(film);
  film.focus({ preventScroll: true });
  film.play().catch(() => {});
  away.observe(film);
});
/* A video from YouTube loads only after a click. The player wants to know which site it is on, or it shows error 153. */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-video]');
  if (!a || e.ctrlKey || e.metaKey || document.documentElement.dataset.preview) return;
  e.preventDefault();
  const f = document.createElement('iframe');
  Object.assign(f, { src: `https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1&rel=0`, allow: 'autoplay; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', title: a.getAttribute('aria-label') });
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
