// Кнопка «Перевести на другие языки» над проектом или страницей.
// Русский главный: с него заполняются остальные языки. Переводится то, чего ещё нет, и то, что с открытия изменили по-русски.
// Переводы, которые вписали или поправили руками, кнопка не трогает.
import { ask } from './gemini.js';

const MAIN = 'ru';
const TEXT = ['string', 'text', 'richtext', undefined];
const TO = { ru: 'русский', en: 'английский', he: 'иврит' };

// Программа админки помечает открытую форму и кладёт её тексты в WeakMap. Отсюда они и берутся: другого пути к соседнему языку у неё нет.
// Если новая версия устроена иначе, испытание admin/check.mjs не пройдёт, и на сайт она не попадёт.
let editor;
const { set } = WeakMap.prototype;
WeakMap.prototype.set = function remember(key, value) {
  if (key instanceof HTMLElement && key.hasAttribute('data-entry-draft-root')) editor = value;
  return set.call(this, key, value);
};
export const titleIn = (locale) => editor?.current?.currentValues[locale]?.title;

const made = new WeakMap(); // что перевела сама кнопка: язык → поле → { from, text }
const full = (value) => typeof value === 'string' && value.trim() !== '';
const isText = ({ i18n, widget }) => i18n === true && TEXT.includes(widget);

// Поля, которые переводятся: простые и внутри списков (место работы)
const keysOf = (draft, locale) => draft.fields.flatMap((field) => {
  if (isText(field)) return [field.name];
  if (field.widget !== 'list' || field.i18n !== true || !field.fields) return [];
  const count = new Set(Object.keys(draft.currentValues[locale]).filter((key) => key.startsWith(`${field.name}.`)).map((key) => key.split('.')[1])).size;
  return Array.from({ length: count }, (_, i) => field.fields.filter(isText).map(({ name }) => `${field.name}.${i}.${name}`)).flat();
});
// Каким поле было, когда форму открыли. Место в списке могли с тех пор подвинуть
const before = (draft, locale, key) => {
  const [, item, rest] = key.match(/^(\w+\.\d+)\.(.+)$/) ?? [];
  if (!item) return draft.originalValues[locale]?.[key];
  const now = draft.currentValues[locale];
  const place = now[`${item}.__sc_item_original_key_path`] ?? (now[`${item}.__sc_item_id`] ? '' : item);
  return draft.originalValues[locale]?.[`${place}.${rest}`];
};

// Простой список строк (языки) в каждом языке идёт в своём порядке, поэтому добавленное по-русски встаёт в конец
const strings = (values, name) => Object.entries(values ?? {}).filter(([key]) => new RegExp(`^${name}\\.\\d+$`).test(key)).map(([, value]) => value);
const added = (draft, to) => (to === MAIN ? [] : draft.fields.filter(({ widget, i18n, fields }) => widget === 'list' && i18n === true && !fields)).flatMap(({ name }) => {
  const now = strings(draft.currentValues[MAIN], name), old = strings(draft.originalValues[MAIN], name), there = strings(draft.currentValues[to], name).length;
  return now.filter((text) => full(text) && !old.includes(text)).slice(0, Math.max(0, now.length - there)).map((text, i) => [`${name}.${there + i}`, MAIN, { text }]);
});

// Что именно переводить на этот язык: [поле, с какого языка, задание для переводчика]
const plan = (draft, to) => added(draft, to).concat(keysOf(draft, MAIN).flatMap((key) => {
  const now = (locale) => draft.currentValues[locale]?.[key];
  const from = full(now(MAIN)) ? MAIN : Object.keys(draft.currentValues).find((locale) => full(now(locale)));
  if (!from || from === to) return [];
  const text = now(from);
  if (!full(now(to))) return [[key, from, { text }]];
  if (to === MAIN) return [];
  const mine = made.get(draft)?.[to]?.[key];
  const last = mine?.text === now(to) ? mine.from : now(to) === before(draft, to, key) ? before(draft, from, key) : text; // исправлено руками
  return last === text || !full(last) ? [] : [[key, from, { text, was: last, translation: now(to) }]];
}));

const fill = async (draft, to) => {
  const jobs = plan(draft, to);
  const answers = await Promise.all([...new Set(jobs.map(([, from]) => from))].map(async (from) => {
    const part = jobs.filter((job) => job[1] === from);
    const texts = await ask(part.map(([, , job]) => job), from, to);
    return part.map(([key, , job], i) => [key, job, texts[i]]);
  }));
  const notes = made.get(draft) ?? made.set(draft, {}).get(draft);
  notes[to] ??= {};
  let done = 0;
  for (const [key, job, text] of answers.flat()) {
    if ((draft.currentValues[to][key] ?? '') !== (job.translation ?? '')) continue; // пока переводилось, сюда что-то вписали
    draft.currentValues[to][key] = text;
    notes[to][key] = { from: job.text, text };
    done += 1;
  }
  return done;
};

const tell = (text, bad = false) => {
  document.getElementById('note')?.remove();
  const note = Object.assign(document.createElement('div'), { id: 'note', role: 'status', title: 'Нажмите, чтобы закрыть' });
  // Google иногда повторяет ключ в тексте ошибки, а снимок экрана могут переслать
  note.textContent = text.replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '(ключ)');
  note.addEventListener('click', () => note.remove());
  document.body.append(note);
  setTimeout(() => note.remove(), bad ? 60000 : 12000);
};

const button = Object.assign(document.createElement('button'), { type: 'button', id: 'translate', textContent: 'Перевести на другие языки' });
button.addEventListener('click', async () => {
  const draft = editor?.current;
  if (!draft || button.disabled) return;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Перевожу…';
  await new Promise((done) => { setTimeout(done, 700); }); // последнее набранное слово доходит до формы не сразу
  const others = Object.keys(draft.currentValues);
  const results = await Promise.allSettled(others.map((to) => fill(draft, to)));
  button.disabled = false;
  button.textContent = label;
  const ready = others.filter((_, i) => results[i].value);
  const failed = [...new Set(results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason.message))];
  const list = (names) => names.map((name) => TO[name]).join(' и ');
  if (failed.length) tell(`${ready.length ? `Готов только ${list(ready)}. Остальное перевести` : 'Перевести'} не получилось.\n${failed.join('\n')}`, true);
  else if (ready.length) tell(`Готово: ${list(ready)}. Посмотрите перевод на вкладках сверху и сохраните.`);
  else if (draft.isNew && !others.some((locale) => full(draft.currentValues[locale].title))) tell('Сначала напишите название и текст по-русски, потом нажмите эту кнопку.');
  else tell('Всё уже переведено. Чтобы перевести какое-то поле заново, сотрите в нём перевод и нажмите кнопку ещё раз.');
});

// Кнопка встаёт над формой на место значка перевода, который умеет только один язык. Такие же значки у полей скрываются
const style = document.createElement('style');
document.head.append(style);
const place = () => {
  const bar = document.querySelector('#first-pane-header [role="toolbar"]');
  if (!bar || bar.contains(button) || !editor?.current || Object.keys(editor.current.currentValues).length < 2) return;
  const icon = [...bar.querySelectorAll('button')].find((item) => item.querySelector('.icon')?.textContent.trim() === 'translate');
  if (!icon) return;
  style.textContent = `.content-editor button[aria-label="${CSS.escape(icon.getAttribute('aria-label'))}"]{display:none!important}
    #translate{flex:none;height:32px;margin-inline:8px 4px;padding:0 14px;border:1.5px solid #000;border-radius:4px;background:#fff;color:#000;font:600 14px/1 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
    #translate:hover{background:#000;color:#fff}#translate:disabled{border-color:#777;background:#777;color:#fff;cursor:progress}#translate:focus-visible{outline:3px solid #1566c0;outline-offset:2px}
    #first-pane-header [role="radio"]{height:32px;padding-inline:14px;font-size:14px}
    #first-pane-header [role="radio"][aria-checked="true"]{background:#2c2b2a!important;color:#fff!important}
    #note{position:fixed;z-index:9999;inset:auto 16px 72px;max-width:560px;margin-inline:auto;padding:14px 18px;background:#000;color:#fff;font:15px/1.5 system-ui,sans-serif;white-space:pre-line;overflow-wrap:anywhere;cursor:pointer}`;
  icon.before(button);
};
new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true });
