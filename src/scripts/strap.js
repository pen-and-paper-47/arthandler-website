/* A ratchet strap across the whole wall. It hangs loose until it comes into view, then the handle swings, the wheel takes the strap
   up tooth by tooth, and in the end the strap is a straight line and the handle lies down.
   Side view in oblique projection: the far edge of everything is shifted by DEEP. One unit is a pixel at full size, zero is on the
   taut strap in the middle of the screen. The strap from the right winds onto the axle from below, so the wheel turns clockwise. */
const TOP = 172, LOW = 106, SAG = 80, DEEP = [7, -17], AXLE = [56, -13], BOLT = [-60, 0], TOOTH = 360 / 14, TIP = 27, ROOT = 20.5;
const turn = ([x, y], a) => { const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
const deep = (z) => ([x, y]) => [x + DEEP[0] * z, y + DEEP[1] * z];
const to = (points) => points.map((p) => p.map((n) => +n.toFixed(2)).join(' ')).join('L');
const shift = (z) => `transform="translate(${deep(z)([0, 0])})"`;

/* A solid body: the outline of a flat shape drawn out from depth a to depth b. The shape has no hollows. */
const solid = (shape, a, b) => {
  const all = [...shape.map(deep(a)), ...shape.map(deep(b))].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const left = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]) <= 0;
  const half = (points) => points.reduce((h, p) => { while (h.length > 1 && left(h.at(-2), h.at(-1), p)) h.pop(); return [...h, p]; }, []).slice(0, -1);
  return `M${to([...half(all), ...half(all.reverse())])}Z`;
};
const disc = ([x, y], r) => Array.from({ length: 20 }, (_, i) => turn([r, 0], i * 18)).map((p) => [x + p[0], y + p[1]]);

/* Teeth are steep on one side only: there the pawl pushes, over the other side it slides. */
const tooth = (a) => { const p = ((a % TOOTH) + TOOTH) % TOOTH; return p < 2 ? ROOT + ((TIP - ROOT) * p) / 2 : TIP - ((TIP - ROOT) * (p - 2)) / (TOOTH - 2); };
const teeth = Array.from({ length: 14 }, (_, i) => [[ROOT, 0], [TIP, 2], [TIP - 0.6, 6]].map(([r, a]) => turn([r, 0], i * TOOTH + a))).flat();
const grip = [[72, -10.5], [125, -10.5], [131, -4.5], [131, 4.5], [125, 10.5], [72, 10.5]];
const wheel = (paint) => `<g data-wheel><path fill="${paint}" stroke-width="1" d="M${to(teeth)}Z"/></g>`;
const plate = (paint) => `<path fill="${paint}" d="M-60 -11L-16 -13C8 -13.5 20 -24 34 -29.5A21 21 0 0 1 77 -13C77 0 72 8 61 10L-28 12H-60A11.5 11.5 0 0 1 -60 -11Z"/>`;
const arm = (paint) => `<path fill="${paint}" d="M0 -15.5C14 -15.5 20 -11.6 34 -10L92 -8.5V8.5L34 10C20 11.6 14 15.5 0 15.5A15.5 15.5 0 0 1 0 -15.5Z"/>`;
const web = (d = '') => `<path fill="#1d1c1b" stroke="#3f3d3b" stroke-width=".6" d="${d}"/>`;
const picture = `
  <g data-hung><g ${shift(1.2)}><g data-handle>${arm('#9a9792')}</g></g><g ${shift(1.12)}>${wheel('#55524f')}</g><g ${shift(1.05)}>${plate('#8d8a85')}</g></g>
  ${`<g data-half>${web()}<path stroke="#8b8782" stroke-width="1.1" stroke-dasharray="9 3"/><path stroke="#000" stroke-width="2.6"/></g>`.repeat(2)}
  <g data-hung>
    ${web(solid(disc(AXLE, 13), 0, 1))}${web(solid(disc(BOLT, 6), 0, 1))}
    <g ${shift(-0.05)}>${plate('#bdbab5')}
      <rect fill="#4b4845" stroke="none" x="4" y="-10.5" width="27" height="9" rx="2.5"/><rect data-lock fill="#efedea" stroke-width="1" y="-9.5" width="26" height="7" rx="1.5"/>
      <circle fill="#efedea" cx="-60" r="5.5"/><path stroke-width="2.2" d="M-62.8 0h5.6"/>
    </g>
    <g ${shift(-0.12)}>${wheel('#6f6c68')}</g>
    <path data-grip fill="#383634"/>
    <g ${shift(-0.2)}>
      <g data-handle>${arm('#d3d0cb')}
        <rect fill="#4b4845" stroke="none" x="24" y="-4" width="26" height="8" rx="2.5"/><rect data-push fill="#efedea" stroke-width="1" y="-3" width="20" height="6" rx="1.5"/>
        <path fill="#1d1c1b" d="M${to(grip)}Z"/><path stroke="#5a5754" stroke-width="1.6" stroke-linecap="round" d="M84 -6v12M92 -6v12M100 -6v12M108 -6v12M116 -6v12"/>
      </g>
      <g data-wheel><circle fill="#efedea" r="8"/><path stroke-width="2.2" d="M-8 0H8"/></g>
    </g>
  </g>`;

/* What the hand does: time, where the handle goes, and how. A pull turns the wheel four teeth, the last one a single tooth more.
   Then the handle falls on the body and jumps a little. */
const BACK = -156, OVER = BACK + 4 * TOOTH, SHUT = -180, PULLS = 5;
const moves = [
  ...Array.from({ length: PULLS }, (_, i) => [[210, BACK], [300 + 18 * i, OVER, 'pull']]).flat(),
  [230, BACK], [360, BACK + TOOTH, 'pull'], [170, BACK + TOOTH], [260, SHUT, 'fall'], [70, SHUT + 5], [70, SHUT, 'fall'],
];
/* The strap gets shorter evenly, so the sag goes slowly at first and quickly at the end. */
const slack = (wound) => SAG * Math.sqrt(Math.max(0, 1 - wound / (PULLS * 4 * TOOTH)));

for (const strap of document.querySelectorAll('[data-strap]')) {
  strap.innerHTML = picture;
  const [hung, handles, wheels, [push], [lock], [body], halves] = ['hung', 'handle', 'wheel', 'push', 'lock', 'grip', 'half'].map((name) => [...strap.querySelectorAll(`[data-${name}]`)]);
  const loose = { handle: OVER, wound: 0, low: SAG, hum: 0 };
  let now = { ...loose }, side = 0, frame = 0;

  const draw = () => {
    for (const el of hung) el.setAttribute('transform', `translate(0 ${now.low.toFixed(2)})`);
    for (const el of handles) el.setAttribute('transform', `translate(${AXLE}) rotate(${now.handle.toFixed(2)})`);
    for (const el of wheels) el.setAttribute('transform', `translate(${AXLE}) rotate(${now.wound.toFixed(2)})`);
    // One pawl sits in the handle, the other in the body and holds the wheel while the handle goes back.
    push.setAttribute('x', tooth(now.handle - now.wound - 1) + 0.6);
    lock.setAttribute('x', AXLE[0] - tooth(180 - now.wound - 1) - 26.6);
    body.setAttribute('d', solid(grip.map((p) => turn(p, now.handle)).map(([x, y]) => [x + AXLE[0], y + AXLE[1]]), -0.2, 1.25));
    halves.forEach((half, i) => {
      const [from, end] = i ? [side, AXLE[0]] : [-side, BOLT[0]], [cloth, seams, edge] = half.children;
      const near = Array.from({ length: 33 }, (_, n) => n / 32).map((u) => [from + (end - from) * u, now.low * u * (1.42 - 0.42 * u) + now.hum * Math.sin(Math.PI * u)]);
      cloth.setAttribute('d', `M${to([...near, ...near.map(deep(1)).reverse()])}Z`);
      seams.setAttribute('d', `M${to(near.map(deep(0.24)))}M${to(near.map(deep(0.76)))}`);
      seams.setAttribute('stroke-dashoffset', i ? -now.wound * 0.227 : 0);
      edge.setAttribute('d', `M${to(near)}`);
    });
  };

  const tighten = () => {
    let move = 0, spent = -120, from = now.handle, speed = 0, rung = 0, loud = 0, last = performance.now();
    frame = requestAnimationFrame(function step(time) {
      for (let ms = Math.min(50, time - last); ms > 0; ms -= 4) {
        spent += 4;
        rung += 4;
        if (spent > 0 && moves[move]) {
          const [length, goal, how] = moves[move], p = Math.min(1, spent / length), next = from + (goal - from) * (how === 'fall' ? p * p : p * p * (3 - 2 * p));
          const taut = !slack(now.wound);
          if (how === 'pull') now.wound += next - now.handle;
          now.handle = next;
          if (p === 1) {
            if (how === 'pull' && slack(now.wound) < 0.5) [rung, loud] = [0, taut ? 2.5 : 5];
            [from, spent, move] = [goal, 0, move + 1];
          }
        }
        // The ratchet is heavy and swings a little after every pull.
        speed += ((slack(now.wound) - now.low) * 1450 - speed * 26) * 0.004;
        now.low += speed * 0.004;
      }
      last = time;
      // A taut strap hums.
      now.hum = loud * Math.exp(-rung / 260) * Math.sin(rung * 0.07);
      draw();
      frame = moves[move] || rung < 1500 ? requestAnimationFrame(step) : 0;
    });
  };

  new ResizeObserver(() => {
    const { width, height } = strap.getBoundingClientRect(), half = (width / height) * (TOP + LOW) / 2;
    side = half + 14;
    strap.setAttribute('viewBox', `${-half} ${-TOP} ${2 * half} ${TOP + LOW}`);
    draw();
  }).observe(strap);
  // Out of sight it comes loose again.
  new IntersectionObserver(([e]) => {
    if (e.intersectionRatio > 0.85 && !frame && !now.wound) tighten();
    if (!e.isIntersecting) { cancelAnimationFrame(frame); frame = 0; now = { ...loose }; draw(); }
  }, { threshold: [0, 0.86] }).observe(strap);
}
