// Испытание программы админки перед тем, как новая версия попадёт на сайт.
// Открывает собранную админку (папка dist) в Chrome, правит проект на копии материалов, сохраняет и смотрит, что получилось.
// Ни в репозиторий, ни на сайт ничего не пишет. Запуск: npm run build && npm run check:admin
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { parse } from 'yaml';

const LIVE = 'https://www.arthandler.online';
const COPY = 'http://localhost:4321'; // вместо GitHub админка умеет работать с папкой, но только на localhost
const config = parse(await readFile('public/admin/config.yml', 'utf8'), { merge: true });
const HELPER = config.backend.base_url; // посредник для кнопки «Войти через GitHub», его код в папке helper
const GEMINI = 'https://generativelanguage.googleapis.com'; // переводчик, если владелец ввёл к нему ключ
const ALLOWED = [HELPER, GEMINI, 'https://api.github.com', 'https://www.githubstatus.com']; // больше ни к кому она обращаться не должна
const PROJECTS = 'src/content/projects';
// Чем должно редактироваться поле каждого типа; если новая версия его не понимает, такого элемента в форме не будет
const CONTROLS = { string: 'input', number: 'input', text: 'textarea', richtext: '[contenteditable=true]', image: 'input[type=file]', file: 'input[type=file]', list: '[role=group]' };

const walk = async (dir) => (await Promise.all((await readdir(dir, { withFileTypes: true })).map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])))).flat();
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');
// Пустые необязательные поля админка при сохранении дописывает сама, это не изменение
const filled = (value) => {
  if (Array.isArray(value)) return value.map(filled);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, filled(v)]).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length)));
  return value;
};

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
const context = await browser.newContext({ locale: 'ru-RU', viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(20000);
const strangers = new Set();
const crashes = [];
const asked = []; // к каким моделям Gemini уходил перевод
page.on('pageerror', (e) => crashes.push(String(e)));

// Сервер не нужен: сайт отдаётся прямо из dist, копия материалов из рабочей папки, остальной интернет закрыт
await context.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== LIVE && url.origin !== COPY) {
    if (!ALLOWED.includes(url.origin)) strangers.add(url.origin);
    if (url.origin === HELPER) return route.fulfill({ contentType: 'text/html', body: ANSWER });
    if (url.origin === GEMINI) return gemini(route, url);
    return route.abort();
  }
  const name = decodeURIComponent(url.pathname);
  let file = name.startsWith('/__copy/') ? name.slice(8) : path.join('dist', name);
  try {
    if (await stat(`${file}.html`).catch(() => null)) file += '.html';
    else if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    return await route.fulfill({ path: file });
  } catch {
    return route.fulfill({ status: 404, body: '' });
  }
});
await context.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('repo');
});

// Так посредник передаёт админке вход, подтверждённый на GitHub
const ANSWER = `<script>
  addEventListener('message', (e) => opener.postMessage('authorization:github:success:{"token":"check","provider":"github"}', e.origin));
  opener.postMessage('authorizing:github', '*');
</script>`;
// Первая модель присылает пустой ответ, следующие переводят
const gemini = (route, url) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  asked.push(url.pathname.match(/models\/([^:]+)/)[1]);
  const texts = JSON.parse(route.request().postDataJSON().contents[0].parts[0].text.match(/^\[.*\]$/m)[0]);
  const text = JSON.stringify(asked.length > 1 ? texts.map((t) => `${t}, translated`) : []);
  return route.fulfill({ headers, json: { candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] } });
};
const say = (text) => console.log(`✓ ${text}`);
const open = async (hashPath, { fields }) => {
  await page.goto(`${COPY}/admin/#${hashPath}`);
  for (const { name, widget } of fields) {
    await page.locator(`[data-locale="en"] [data-key-path="${name}"] ${CONTROLS[widget]}`).first().waitFor({ state: 'attached' })
      .catch(() => { throw new Error(`в форме ${hashPath} нет поля «${name}» (${widget})`); });
  }
};

try {
  // 1. На настоящем адресе виден только экран входа
  await page.goto(`${LIVE}/admin/`);
  await page.getByRole('button', { name: /токен/i }).waitFor();
  say('экран входа открывается, настройки приняты');
  const [toHelper, toGitHub] = await Promise.all([
    context.waitForEvent('request', (r) => r.url().startsWith(HELPER)),
    context.waitForEvent('request', (r) => r.url() === 'https://api.github.com/user' && r.method() === 'GET'),
    page.getByRole('button', { name: /GitHub/ }).click(),
  ]);
  const { searchParams } = new URL(toHelper.url());
  assert.deepEqual([searchParams.get('provider'), searchParams.get('site_id')], ['github', new URL(LIVE).hostname], 'кнопка ведёт не туда');
  assert.match(toGitHub.headers().authorization, /check$/, 'админка не приняла вход от посредника');
  say('кнопка «Войти через GitHub» открывает посредника и принимает от него вход');

  // 2. Копия материалов без видео
  const files = (await Promise.all(['src/content', 'src/assets', 'public'].map(walk))).flat().filter((f) => !f.startsWith('public/video/'));
  await page.goto(`${COPY}/favicon.svg`);
  await page.evaluate(async (list) => {
    const repo = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo', { create: true });
    await repo.getDirectoryHandle('.git', { create: true });
    for (const file of list) {
      const parts = file.split('/');
      const name = parts.pop();
      let dir = repo;
      for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true });
      const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await out.write(await (await fetch(`/__copy/${encodeURI(file)}`)).blob());
      await out.close();
    }
  }, files);
  await page.evaluate((prefs) => localStorage.setItem('sveltia-cms.prefs', prefs), JSON.stringify({ apiKeys: { 'google-ai': `AIza${'x'.repeat(35)}` }, defaultTranslationService: 'google-ai', defaultTranslationModel: 'gemini-3.8-flash' }));
  const before = new Map();
  for (const file of files) before.set(file, hash(await readFile(file)));

  // 3. Все проекты в списке, каждый проект и каждая страница открываются
  await page.goto(`${COPY}/admin/`);
  await page.getByRole('button', { name: /локальн/i }).click();
  const slugs = (await readdir(PROJECTS)).filter((f) => f.endsWith('.yml')).map((f) => f.slice(0, -4));
  const data = Object.fromEntries(await Promise.all(slugs.map(async (s) => [s, parse(await readFile(`${PROJECTS}/${s}.yml`, 'utf8'))])));
  for (const s of slugs) await page.getByText(data[s].en.title, { exact: true }).first().waitFor();
  const onSite = [...(await readFile('dist/index.html', 'utf8')).matchAll(/<section class="wall[^"]*" id="([^"]+)"/g)].map(([, s]) => data[s].en.title);
  const inList = (await page.getByRole('row').allInnerTexts()).map((row) => row.split('\n').map((line) => line.trim()).find((line) => onSite.includes(line)));
  assert.deepEqual(inList, onSite, 'проекты в списке админки идут не в том порядке, что на сайте');
  say('порядок проектов в админке и на сайте один и тот же');
  const form = config.collections.find((c) => c.name === 'projects');
  for (const s of slugs) {
    await open(`/collections/projects/entries/${s}`, form);
    await page.waitForFunction((title) => document.querySelector('[data-locale="en"] [data-key-path="title"] input')?.value === title, data[s].en.title);
  }
  say(`проектов в списке: ${slugs.length}, все открываются, поля на месте`);
  for (const p of config.singletons) await open(`/collections/_singletons/entries/${p.name}`, p);
  say(`страниц: ${config.singletons.length}, все открываются, поля на месте`);
  await page.goto(`${COPY}/admin/#/collections/projects`);
  await page.getByLabel('Статистика посещений', { exact: true }).first().click();
  await page.frameLocator('iframe').getByRole('button', { name: /GitHub/ }).waitFor();
  say('статистика открывается из меню админки');

  // 4. Перевод с русского: пустой ответ первой модели заменяет вторая. Этот проект не сохраняется
  await page.goto(`${COPY}/admin/#/collections/projects/new`);
  await page.locator('[data-locale="ru"] [data-key-path="title"] input').fill('Комната тишины');
  await page.getByRole('button', { name: 'Перевести', exact: true }).first().click();
  await page.getByRole('menuitem', { name: /Русский/ }).click();
  await page.waitForFunction(() => document.querySelector('[data-locale="en"] [data-key-path="title"] input').value === 'Комната тишины, translated')
    .catch(() => { throw new Error(`перевод не попал в английское поле, запросы ушли к моделям: ${asked}`); });
  assert.equal(asked.length, 2, `запросов на перевод ${asked.length}, а должно быть два: ${asked}`);
  say(`перевод с русского работает, запасная модель тоже: ${asked.join(' → ')}`);

  // 5. Правка: новое название и новое фото
  const slug = slugs.find((s) => data[s].en.photos?.length);
  const title = `${data[slug].en.title}, check`;
  const photo = await sharp({ create: { width: 3200, height: 2000, channels: 3, background: '#7d8a86', noise: { type: 'gaussian', mean: 128, sigma: 20 } } }).jpeg().toBuffer();
  await open(`/collections/projects/entries/${slug}`, form);
  await page.locator('[data-locale="en"] [data-key-path="title"] input').fill(title);
  await page.locator('[data-locale="en"] [data-key-path="photos"] input[type=file][multiple]').first().setInputFiles({ name: 'Фото с выставки 1.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.waitForFunction((n) => document.querySelectorAll('[data-locale="en"] [data-key-path="photos"] img').length > n, data[slug].en.photos.length);
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await page.waitForFunction(async ([file, text]) => {
    const get = async (name) => {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo');
      const parts = name.split('/');
      const last = parts.pop();
      for (const part of parts) dir = await dir.getDirectoryHandle(part);
      return (await dir.getFileHandle(last)).getFile();
    };
    try {
      const saved = await (await get(file)).text();
      const photos = saved.match(/\/src\/assets\/[^\s'"]+/g);
      return saved.includes(text) && (await Promise.all(photos.map((p) => get(p.slice(1))))).every((f) => f.size);
    } catch {
      return false; // ещё записывается
    }
  }, [`${PROJECTS}/${slug}.yml`, title], { polling: 500 });

  // 6. Изменилось только то, что меняли. Снимок папки берётся, когда запись закончилась: два раза подряд одно и то же
  const list = () => page.evaluate(async () => {
    const found = [];
    const visit = async (dir, prefix) => {
      for await (const [name, handle] of dir.entries()) {
        if (name === '.git') continue;
        if (handle.kind === 'directory') { await visit(handle, `${prefix}${name}/`); continue; }
        const bytes = await (await handle.getFile()).arrayBuffer();
        const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        found.push([prefix + name, sum]);
      }
    };
    await visit(await (await navigator.storage.getDirectory()).getDirectoryHandle('repo'), '');
    return found.sort();
  }).catch(() => []); // файл как раз заменялся новым
  let after = [];
  for (let last = null, tries = 0; tries < 30 && !(after.length && JSON.stringify(after) === last); tries += 1) {
    last = JSON.stringify(after);
    await page.waitForTimeout(700);
    after = await list();
  }
  after = new Map(after);
  const read = async (file) => Buffer.from(await page.evaluate(async (name) => {
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo');
    const parts = name.split('/');
    const last = parts.pop();
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    return [...new Uint8Array(await (await (await dir.getFileHandle(last)).getFile()).arrayBuffer())];
  }, file));
  const changed = [...before].filter(([f, sum]) => after.get(f) !== sum).map(([f]) => f);
  const added = [...after.keys()].filter((f) => !before.has(f));
  assert.deepEqual(changed, [`${PROJECTS}/${slug}.yml`], 'изменились лишние файлы');
  assert.equal(added.length, 1, `новых файлов ${added.length}, а должен быть один: ${added}`);
  const expected = structuredClone(data[slug]);
  expected.en.title = title;
  expected.en.photos.push(`/${added[0]}`);
  assert.deepEqual(filled(parse(String(await read(changed[0])))), filled(expected), 'в файле проекта изменилось лишнее');
  say(`правка сохраняется точно: ${changed[0]}`);
  const { format, width, height } = await sharp(await read(added[0])).metadata();
  assert.deepEqual({ format, width, height }, { format: 'webp', width: 2400, height: 1500 }, 'фото сжалось не так, как настроено');
  say(`фото сжимается: ${added[0]}`);

  // 7. Ни чужих серверов, ни сбоев
  assert.deepEqual([...strangers], [], 'админка обращается к чужим серверам');
  assert.deepEqual(crashes, [], 'в программе были сбои');
  say('чужих серверов и сбоев нет');
} catch (error) {
  const shot = path.join(process.env.RUNNER_TEMP || tmpdir(), 'admin-check.png');
  await page.screenshot({ path: shot }).catch(() => {});
  console.error(`✗ Проверка не пройдена: ${error.message}\nСнимок экрана: ${shot}`, [...strangers], crashes.slice(0, 5));
  process.exitCode = 1;
} finally {
  await browser.close();
}
