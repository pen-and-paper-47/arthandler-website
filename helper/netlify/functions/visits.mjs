// Счётчик посещений. Страница сайта сообщает сюда, что её открыли, какие проекты рассматривали и что нажимали (POST /hello).
// Владелец сайта получает сводку по дням на странице www.arthandler.online/stats (POST /stats с пропуском). Тому, кто уже вошёл
// в админку, пропуск выдаётся по этому входу, второй раз входить не нужно.
// Cookie нет, IP-адрес не записывается. Из адреса, браузера и даты получается метка: один человек за день считается один раз,
// а назавтра метка у него уже другая.
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { canWrite, issue, valid } from '../access.mjs';

const SITE = 'https://www.arthandler.online';
const FIRST_MONTH = '2026-12';
const ROBOT = /bot\b|crawl|spider|slurp|headless|lighthouse|preview|monitor|facebookexternalhit|python|curl|wget|java\/|go-http/i;
const SHAPES = { what: /^(open|project|click)$/, name: /^[\w-]{0,80}$/, lang: /^(en|ru|he)$/, device: /^(phone|tablet|computer)$/, from: /^[\w.-]{0,80}$/ };

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }); // 2026-12-26

const hello = async (request, { geo, ip }) => {
  const agent = request.headers.get('user-agent') ?? '';
  if (request.headers.get('origin') !== SITE) return new Response(null, { status: 403 });
  if (!agent || ROBOT.test(agent)) return new Response(null, { status: 204 });
  const told = Object.fromEntries(await request.formData().catch(() => []));
  if (Object.entries(SHAPES).some(([field, shape]) => !shape.test(told[field] ?? ''))) return new Response(null, { status: 400 });
  const day = today();
  const who = createHash('sha256').update([process.env.GITHUB_CLIENT_SECRET, day, ip, agent].join('\n')).digest('base64url').slice(0, 10);
  // Всё записанное помещается в имя записи, и для сводки хватает списка имён. Повтор за тот же день попадает в ту же запись.
  const record = [who, told.what, told.name ?? '', told.lang, told.device, told.from ?? '', geo?.country?.code ?? '', String(geo?.city ?? '').slice(0, 40)];
  await getStore('visits').set(`${day}/${Buffer.from(JSON.stringify(record)).toString('base64url')}`, '1');
  return new Response(null, { status: 204 });
};

// Сводка: сколько людей было в каждый из дней, откуда они и что смотрели
const count = (keys) => {
  const days = {};
  for (const key of keys) {
    const [day, code] = key.split('/');
    const [who, what, name, lang, device, from, country, city] = JSON.parse(Buffer.from(code, 'base64url').toString());
    const { people, sets } = (days[day] ??= { people: new Map(), sets: {} });
    const add = (list, value) => ((sets[list] ??= {})[value] ??= new Set()).add(who);
    people.set(who, people.get(who) || from);
    add('lang', lang);
    add('device', device);
    add('country', country);
    if (city) add('city', `${country} ${city}`);
    if (from) add('from', from);
    if (what !== 'open') add(what, name);
  }
  return Object.fromEntries(Object.entries(days).map(([day, { people, sets }]) => {
    const direct = [...people.values()].filter((from) => !from).length;
    const lists = Object.fromEntries(Object.entries(sets).map(([list, values]) => [list, Object.fromEntries(Object.entries(values).map(([value, who]) => [value, who.size]))]));
    if (direct) (lists.from ??= {})[''] = direct;
    return [day, { visits: people.size, ...lists }];
  }));
};

// Прошедший месяц больше не изменится, его сводка считается один раз
const month = async (name, current) => {
  const ready = getStore('visits-by-month');
  if (name !== current) {
    const saved = await ready.get(name, { type: 'json' });
    if (saved) return saved;
  }
  const { blobs } = await getStore('visits').list({ prefix: `${name}-` });
  const days = count(blobs.map(({ key }) => key));
  if (name !== current) await ready.setJSON(name, days);
  return days;
};

const stats = async (request) => {
  const cors = { 'access-control-allow-origin': SITE, 'cache-control': 'no-store', vary: 'origin' };
  const { key, token } = Object.fromEntries(await request.formData().catch(() => []));
  const pass = !valid(key) && token && (await canWrite(token).catch(() => false)) ? issue() : undefined;
  if (!valid(key) && !pass) return Response.json({ error: 'sign in' }, { status: 401, headers: cors });
  const current = today().slice(0, 7), [year, last] = current.split('-').map(Number);
  const names = Array.from({ length: 13 }, (_, i) => new Date(Date.UTC(year, last - 1 - i, 1)).toISOString().slice(0, 7)).filter((name) => name >= FIRST_MONTH);
  return Response.json({ key: pass, today: today(), days: Object.assign({}, ...(await Promise.all(names.map((name) => month(name, current))))) }, { headers: cors });
};

export default (request, context) => {
  if (request.method !== 'POST') return new Response('Not Found', { status: 404 });
  return new URL(request.url).pathname === '/hello' ? hello(request, context) : stats(request);
};

// Больше ста сообщений в минуту с одного адреса Netlify отбрасывает сам
export const config = { path: ['/hello', '/stats'], rateLimit: { windowLimit: 100, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
