/* The page of visit statistics. The pass is given out by the helper after the sign-in on GitHub and is kept on this device.
   Whoever is signed in to the admin gets it without another sign-in. The admin shows this page inside itself. */
import { HELPER } from '../lib/helper';

const $ = (name) => document.querySelector(`[data-${name}]`);
const titles = JSON.parse(document.body.dataset.titles);
const gate = $('gate'), room = $('room'), note = $('note'), plot = $('plot');
const store = { get: () => { try { return localStorage.stats; } catch { return ''; } }, set: (key) => { try { if (key) localStorage.stats = key; else delete localStorage.stats; } catch {} } };

/* Words and names */
const plural = (n, one, few, many) => ({ one, few }[new Intl.PluralRules('ru').select(n)] ?? many);
const number = (n) => n.toLocaleString('ru');
const visits = (n) => `${number(n)} ${plural(n, 'посещение', 'посещения', 'посещений')}`;
const brief = (text) => text.replace(/(\p{L}{3})\p{L}*\.?/u, '$1');
const say = (day, how) => new Date(`${day}T12:00:00Z`).toLocaleDateString('ru', { timeZone: 'UTC', ...how });
const countries = new Intl.DisplayNames('ru', { type: 'region' });
const country = (code) => (code ? countries.of(code) : 'Не определилась');
const sites = [[/^google\./, 'Google'], [/^(yandex\.|ya\.ru)/, 'Яндекс'], [/^bing\./, 'Bing'], [/^duckduckgo\./, 'DuckDuckGo'], [/instagram/, 'Instagram'], [/facebook/, 'Facebook'], [/linkedin|^lnkd\.in/, 'LinkedIn'], [/telegram|^t\.me/, 'Telegram'], [/whatsapp/, 'WhatsApp'], [/^t\.co$|twitter|^x\.com/, 'X'], [/android\.gm|^mail\.google/, 'Gmail']];
const names = {
  country,
  city: (value) => `${value.slice(3)}, ${country(value.slice(0, 2).trim())}`,
  from: (host) => (host ? (sites.find(([sign]) => sign.test(host))?.[1] ?? host) : 'Напрямую, из почты или мессенджера'),
  project: (slug) => titles[slug] ?? slug,
  click: (what) => ({ call: 'Забронируйте зум', cv: 'Скачать резюме', phone: 'Телефон', mail: 'Почта', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', more: 'Смотреть ещё', photo: 'Увеличить фото', video: 'Видео' }[what] ?? what),
  lang: (code) => ({ en: 'Английский', ru: 'Русский', he: 'Иврит' }[code] ?? code),
  device: (kind) => ({ phone: 'Телефон', tablet: 'Планшет', computer: 'Компьютер' }[kind] ?? kind),
};
const el = (tag, text = '', attributes = {}) => { const node = Object.assign(document.createElement(tag), { textContent: text }); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); return node; };

/* Days of a period, the last one is today. A year is shown by months. */
const before = (day, n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);
const last = (day, n) => Array.from({ length: n }, (_, i) => before(day, n - 1 - i));
const months = (day, n) => Array.from({ length: n }, (_, i) => { const [y, m] = day.split('-').map(Number); return new Date(Date.UTC(y, m - n + i, 1)).toISOString().slice(0, 7); });

let data, span = 30, bars = [], at = -1;

const total = (days) => days.reduce((sum, day) => sum + (data.days[day]?.visits ?? 0), 0);
const add = (days, list) => {
  const sum = new Map();
  for (const day of days) for (const [value, n] of Object.entries(data.days[day]?.[list] ?? {})) { const name = names[list](value); sum.set(name, (sum.get(name) ?? 0) + n); }
  return [...sum].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'));
};

/* The value under the finger or the mouse stands above its bar */
const point = (i) => {
  at = i;
  plot.querySelector('.tip')?.remove();
  for (const [n, bar] of [...plot.querySelectorAll('.bar')].entries()) bar.classList.toggle('on', n === i);
  if (!bars[i]) return;
  const tip = el('p', '', { class: 'tip' });
  tip.append(el('b', number(bars[i].n)), ` ${bars[i].name}`);
  plot.append(tip);
  const slot = plot.clientWidth / bars.length, middle = (i + 0.5) * slot, half = tip.offsetWidth / 2;
  tip.style.left = `${Math.min(Math.max(middle, half), plot.clientWidth - half)}px`;
};

const show = () => {
  const { today } = data, year = span === 12, all = Object.keys(data.days).sort(), start = all[0] ?? today;
  const days = year ? all.filter((day) => day >= `${months(today, 12)[0]}-01`) : last(today, span);
  const sum = total(days);
  $('figure').textContent = number(sum);
  const period = year ? '12 месяцев' : `${span} дней`;
  $('unit').textContent = `${plural(sum, 'посещение', 'посещения', 'посещений')} за ${period}`;
  // Two periods are compared only when the counter was there for both.
  const earlier = year ? [] : last(before(today, span), span), change = sum - total(earlier);
  $('compare').textContent = !year && start <= earlier[0] ? (change ? `На ${number(Math.abs(change))} ${change > 0 ? 'больше' : 'меньше'}, чем за ${span} дней до этого` : `Столько же, сколько за ${span} дней до этого`) : `Счётчик работает с ${say(start, { day: 'numeric', month: 'long', year: 'numeric' })} года`.replace(' г. года', ' года');
  $('now').textContent = `Сегодня ${number(total([today]))}, вчера ${number(total([before(today, 1)]))}`;

  bars = year
    ? months(today, 12).map((month) => ({ n: total(all.filter((day) => day.startsWith(month))), name: say(`${month}-15`, { month: 'long', year: 'numeric' }).replace(' г.', ''), short: brief(say(`${month}-15`, { month: 'short' })) }))
    : days.map((day) => ({ n: total([day]), name: say(day, { day: 'numeric', month: 'long', weekday: 'long' }), short: brief(say(day, span === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })) }));
  const most = Math.max(...bars.map(({ n }) => n)), step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => most / s <= 4) ?? 10000, top = Math.max(step, Math.ceil(most / step) * step);
  plot.replaceChildren(
    ...Array.from({ length: top / step + 1 }, (_, i) => el('i', number(i * step), { class: 'line', style: `bottom:${((i * step) / top) * 100}%` })),
    ...bars.map(({ n }, i) => el('span', '', { class: `bar${i === bars.length - 1 ? ' now' : ''}`, style: `--n:${n / top}` })),
  );
  plot.setAttribute('aria-label', `${visits(sum)} за ${period}. Больше всего: ${number(most)}. Все числа есть в таблице ниже.`);
  const every = span === 30 ? (innerWidth < 700 ? 7 : 3) : 1;
  $('dates').replaceChildren(...bars.map(({ short }, i) => el('span', (bars.length - 1 - i) % every ? '' : short)));
  $('table').replaceChildren(...[...bars].reverse().map(({ name, n }) => { const row = el('tr'); row.append(el('th', name, { scope: 'row' }), el('td', number(n))); return row; }));
  point(-1);

  for (const list of document.querySelectorAll('[data-list]')) {
    const rows = add(days, list.dataset.list), [items, empty] = [list.querySelector('ol'), list.querySelector('p')], most = rows[0]?.[1];
    const draw = (count) => {
      items.replaceChildren(...rows.slice(0, count).map(([name, n]) => { const row = el('li', '', { style: `--n:${n / most}` }); row.append(el('span', name), el('b', number(n))); return row; }));
      list.querySelector('button')?.remove();
      if (rows.length > count) { const more = el('button', `Ещё ${rows.length - count}`, { class: 'more' }); more.onclick = () => draw(rows.length); list.append(more); }
    };
    draw(7);
    empty.hidden = rows.length > 0;
  }
  for (const button of document.querySelectorAll('[data-span]')) button.setAttribute('aria-pressed', String(+button.dataset.span === span));
};

const admin = () => { try { return JSON.parse(localStorage['sveltia-cms.user']).token ?? ''; } catch { return ''; } };
const ask = (key, token = '') => fetch(`${HELPER}/stats`, { method: 'POST', body: new URLSearchParams({ key, token }) });
const silent = 'Счётчик на Netlify не отвечает. Проверьте, что туда загружен файл arthandler-helper.zip и проект не остановлен.';
const lock = (text = '') => { gate.hidden = false; room.hidden = true; note.textContent = text; };
const load = async () => {
  const key = store.get() ?? '', token = admin();
  if (!key && !token) return lock();
  const answer = await ask(key, token).catch(() => null);
  if (answer?.status === 401) { store.set(''); return lock(key ? 'Вход закончился, войдите ещё раз.' : ''); }
  if (!answer?.ok) return lock(silent);
  data = await answer.json();
  if (data.key) store.set(data.key);
  gate.hidden = true;
  room.hidden = false;
  show();
};

/* Back from GitHub: the pass is in the address, it moves to the memory of the browser */
const words = { again: 'Вход не завершился. Попробуйте ещё раз.', failed: 'GitHub не подтвердил вход. Попробуйте ещё раз.', stranger: 'Этому аккаунту GitHub статистика не видна: он не может менять сайт.' };
const [came, pass] = location.hash.slice(1).split(/=(.*)/s);
if (came) history.replaceState(null, '', location.pathname);
if (came === 'key') store.set(pass);
// The sign-in was started from inside the admin: back there.
const inside = window.top !== window, back = (() => { try { return sessionStorage.stats; } catch { return ''; } })();
document.documentElement.classList.toggle('inside', inside);
if (came && back) { sessionStorage.removeItem('stats'); if (came === 'key') location.replace(back); }
if (words[came]) lock(words[came]); else load();

$('enter').addEventListener('click', async () => {
  note.textContent = 'Открываю GitHub…';
  // The helper answers "sign in" when it is there and knows about statistics.
  if ((await ask('').catch(() => null))?.status === 401) {
    // GitHub does not open inside another page.
    if (inside) { try { sessionStorage.stats = window.top.location.href; } catch {} }
    window.top.location.href = `${HELPER}/auth?for=stats`;
  }
  else note.textContent = silent;
});
for (const button of document.querySelectorAll('[data-span]')) button.addEventListener('click', () => { span = +button.dataset.span; show(); });
const under = (e) => point(Math.min(bars.length - 1, Math.max(0, Math.floor(((e.clientX - plot.getBoundingClientRect().left) / plot.clientWidth) * bars.length))));
plot.addEventListener('pointermove', under);
plot.addEventListener('pointerdown', under);
plot.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') point(-1); });
plot.addEventListener('blur', () => point(-1));
plot.addEventListener('keydown', (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); point(Math.min(bars.length - 1, Math.max(0, (at < 0 ? bars.length : at) + step))); } });
addEventListener('resize', () => { if (data) show(); });
/* A page left open catches up when it is looked at again */
document.addEventListener('visibilitychange', () => { if (data && document.visibilityState === 'visible') load(); });
