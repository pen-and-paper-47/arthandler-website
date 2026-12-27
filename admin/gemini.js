// Перевод через Gemini, ключом владельца. Ключ хранит сама админка, в этом браузере: Настройки → ИИ → Google Gemini.
// Если модель ответила ошибкой или прислала не все тексты, тот же запрос уходит следующей.
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const LIMIT = 30000; // дольше полуминуты одну модель не ждём
const NAMES = { ru: 'Russian', en: 'English', he: 'Hebrew' };

const prefs = () => { try { return JSON.parse(localStorage['sveltia-cms.prefs']); } catch { return {}; } };

// Как имена и роли уже написаны на сайте: в новом проекте те же люди должны называться так же
let words;
const glossary = async (texts, from, to) => {
  words ??= await fetch('/words.json').then((response) => response.json()).catch(() => []);
  const known = new Set(texts.join(' ').toLowerCase().match(/[\p{L}]{4,}/gu));
  return words.filter((word) => word[from] && word[to] && word[from].toLowerCase().match(/[\p{L}]{4,}/gu)?.some((part) => known.has(part))).slice(0, 40).map((word) => `${word[from]} = ${word[to]}`);
};

const rules = (from, to, known) => `You translate the website of Theodor Ivanov, a technical director who produces museum and art exhibitions, from ${NAMES[from]} to ${NAMES[to]}.
He writes in the first person, plainly and briefly. Keep his voice; he is a man, so use masculine forms where the language has them.
Keep Markdown, line breaks and the form "Role: Name" in lists of credits. Spell people's names the usual way in ${NAMES[to]}, institutions by their official names. Add nothing and explain nothing.
The input is a JSON array of objects. Translate "text". If an object also has "was" and "translation", then "translation" is the approved translation of the older text "was": keep its wording and change only what has changed between "was" and "text".
Answer with a JSON array of strings only: exactly one translation for each object, in the same order.${known.length ? `\nThe website already writes these this way, reuse the same names and words:\n${known.join('\n')}` : ''}`;

const label = (model) => model.replace(/-(?=\D)/g, ' ').replace('-', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
const reason = (status, message) => {
  if (status === 429) return 'кончился бесплатный запас запросов, попробуйте позже';
  if (status >= 500) return 'сейчас перегружена, попробуйте через минуту';
  return `Google отказал (${status}). ${message}`;
};
const read = ({ candidates: [{ content, finishReason } = {}] = [] }) => {
  try {
    const text = content.parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim();
    const list = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    return finishReason !== 'MAX_TOKENS' && Array.isArray(list) && list.every((item) => typeof item === 'string' && item.trim()) ? list : [];
  } catch { return []; }
};

export const ask = async (jobs, from, to) => {
  const { apiKeys, defaultTranslationService, defaultTranslationModel } = prefs();
  const key = apiKeys?.['google-ai'];
  if (!key) throw new Error('Нужен ключ Gemini, он бесплатный. Создайте его на aistudio.google.com/api-keys и вставьте здесь: ваш аватар → Настройки (Settings) → ИИ (AI) → Google Gemini.');
  const body = {
    system_instruction: { parts: [{ text: rules(from, to, await glossary(jobs.map(({ text }) => text), from, to)) }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(jobs) }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 32000, responseMimeType: 'application/json' },
  };
  const chosen = defaultTranslationService === 'google-ai' && defaultTranslationModel;
  const failed = [];
  for (const model of new Set([chosen || MODELS[0], ...MODELS])) {
    // Новые модели «думают» хотя бы немного, старым хватает и меньшего
    body.generationConfig.thinkingConfig = { thinkingLevel: /3\.[56]|helium/.test(model) ? 'minimal' : 'low' };
    try {
      const response = await fetch(`${API}${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: AbortSignal.timeout(LIMIT) });
      const data = await response.json().catch(() => ({}));
      const list = read(data);
      if (response.ok && list.length === jobs.length) return list;
      failed.push(`${label(model)}: ${response.ok ? `прислала ${list.length ? `текстов ${list.length} из ${jobs.length}` : 'пустой ответ'}` : reason(response.status, data.error?.message ?? '')}`);
      if ([401, 403].includes(response.status) || /api key/i.test(data.error?.message)) break; // дело в ключе, другая модель не поможет
    } catch (error) {
      failed.push(`${label(model)}: ${error.name === 'TimeoutError' ? 'не ответила за полминуты' : `нет связи с Google (${error.message})`}`);
    }
  }
  throw new Error(failed.join('\n'));
};
