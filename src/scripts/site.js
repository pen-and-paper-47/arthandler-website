const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Walls: arrows, drag with the mouse. Touch, trackpad and arrow keys scroll natively. */
for (const wall of $$('[data-hang]')) {
  const track = wall.querySelector('.track'), works = wall.querySelector('.works'), steps = wall.querySelector('.steps');
  const box = () => (getComputedStyle(works).display === 'contents' ? track : works);
  const [back, on] = $$('button', steps);
  const state = () => {
    const b = box(), room = b.scrollWidth - b.clientWidth;
    steps.hidden = room < 8;
    back.disabled = b.scrollLeft < 8;
    on.disabled = b.scrollLeft > room - 8;
  };
  const go = (dir) => {
    const b = box(), pad = parseFloat(getComputedStyle(b).scrollPaddingLeft) || 0, left = b.getBoundingClientRect().left + pad;
    const stops = $$('.intro,.work,.tail', wall).map((e) => e.getBoundingClientRect().left - left);
    const next = dir > 0 ? stops.find((x) => x > 8) : stops.filter((x) => x < -8).pop();
    b.scrollBy({ left: next ?? dir * b.clientWidth * 0.8 });
  };
  steps.addEventListener('click', (e) => { const s = e.target.closest('[data-step]'); if (s) go(+s.dataset.step); });
  for (const b of [track, works]) b.addEventListener('scroll', state, { passive: true });
  const sizes = new ResizeObserver(state);
  sizes.observe(track);
  let from = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: box().scrollLeft, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!from) return;
    const d = e.clientX - from.x;
    if (!from.moved && Math.abs(d) < 6) return;
    from.moved = true;
    wall.classList.add('dragging');
    box().scrollLeft = from.left - d;
  });
  addEventListener('pointerup', () => {
    if (from?.moved) addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => wall.classList.remove('dragging'));
    from = null;
  });
}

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
  const at = () => Math.round(slides.scrollLeft / slides.clientWidth);
  const show = () => { prev.disabled = at() === 0; next.disabled = at() >= slides.children.length - 1; };
  const move = (dir) => slides.scrollTo({ left: (at() + dir) * slides.clientWidth });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-full]');
    if (!b) return;
    opener = b;
    const wall = b.closest('[data-hang]'), all = $$('button[data-full]', wall);
    zoom.style.setProperty('--wall', getComputedStyle(wall).getPropertyValue('--wall'));
    slides.replaceChildren(...all.map((x) => {
      const d = document.createElement('div'), i = new Image(), from = x.querySelector('img');
      i.style.cssText = from.style.cssText;
      Object.assign(i, { loading: 'lazy', alt: from.alt, width: from.getAttribute('width'), height: from.getAttribute('height'), src: x.dataset.full });
      d.append(i);
      return d;
    }));
    zoom.showModal();
    slides.style.scrollBehavior = 'auto';
    slides.scrollLeft = all.indexOf(b) * slides.clientWidth;
    slides.style.scrollBehavior = '';
    prev.hidden = next.hidden = all.length < 2;
    show();
  });
  slides.addEventListener('scroll', show, { passive: true });
  zoom.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]');
    if (s) move(+s.dataset.step);
    else if (e.target.closest('[data-shut]') || e.target.tagName === 'DIV') zoom.close();
  });
  zoom.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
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

/* Contact form: Web3Forms when its key is set in the CMS, otherwise the visitor's own mail app */
for (const form of $$('[data-form]')) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { to, key, sending, failed } = form.dataset, done = form.querySelector('.done'), send = form.querySelector('.pill');
    const f = Object.fromEntries(new FormData(form)), name = `${f.first} ${f.last}`.trim(), subject = f.subject || `arthandler.online: ${name}`;
    if (!key) {
      location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${f.message}\n\n${name}\n${f.email}`)}`;
      return;
    }
    send.disabled = true;
    done.textContent = sending;
    try {
      const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ access_key: key, subject, from_name: name, name, email: f.email, message: f.message, botcheck: !!f.botcheck }) });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      done.textContent = done.dataset.thanks;
    } catch { done.textContent = failed; }
    send.disabled = false;
  });
}

/* Remember the language the visitor picked */
document.addEventListener('click', (e) => {
  const l = e.target.closest('[data-lang]');
  if (l) try { localStorage.lang = l.dataset.lang; } catch {}
});
