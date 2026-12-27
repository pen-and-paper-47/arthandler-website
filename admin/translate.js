// Перевод через Gemini в админке. Если модель ответила ошибкой или прислала не все тексты, тот же запрос уходит следующей модели.
// Когда не справилась ни одна, внизу экрана появляется причина: сама админка пишет только «Не удалось перевести».
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models/';
const CLOUD = 'https://translation.googleapis.com/';
const SPARE = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const LIMIT = 30000; // дольше полуминуты одну модель не ждём

const send = window.fetch.bind(window);
const better = {}; // какая модель справилась вместо выбранной: дальше в этом окне начинаем с неё

const tell = (text) => {
  document.getElementById('why')?.remove();
  const note = Object.assign(document.createElement('div'), { id: 'why', role: 'alert', title: 'Нажмите, чтобы закрыть' });
  // Google иногда повторяет ключ в тексте ошибки, а снимок экрана могут переслать
  note.textContent = text.replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '(ключ)');
  note.style.cssText = 'position:fixed;z-index:9999;inset:auto 16px 72px;max-width:560px;margin-inline:auto;padding:14px 18px;background:#000;color:#fff;font:15px/1.5 system-ui,sans-serif;white-space:pre-line;overflow-wrap:anywhere;cursor:pointer';
  note.addEventListener('click', () => note.remove());
  document.body.append(note);
  setTimeout(() => note.remove(), 60000);
};

const label = (model) => model.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
const reason = (status, message) => {
  if (status === 429) return 'кончился бесплатный запас запросов, попробуйте позже';
  if (status >= 500) return 'сейчас перегружена, попробуйте через минуту';
  return `Google отказал (${status}). ${message}`;
};

// Сколько текстов ушло и сколько пришло: и там, и там это список в формате JSON
const asked = (body) => {
  try { return JSON.parse(body.contents.at(-1).parts.at(-1).text.match(/^\[.*\]$/m)[0]).length; } catch { return 0; }
};
const received = ({ candidates: [{ content, finishReason } = {}] = [] }) => {
  try {
    const text = content.parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim();
    const list = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    return finishReason !== 'MAX_TOKENS' && Array.isArray(list) ? list.filter((item) => typeof item === 'string' && item.trim()).length : 0;
  } catch { return 0; }
};

const translate = async (chosen, init, body) => {
  const count = asked(body);
  const failed = [];
  let last;
  for (const model of new Set([better[chosen] ?? chosen, chosen, ...SPARE])) {
    const config = model === chosen ? body.generationConfig : { ...body.generationConfig, thinkingConfig: { thinkingLevel: 'minimal' } };
    try {
      const response = await send(`${GEMINI}${model}:generateContent`, { ...init, signal: AbortSignal.timeout(LIMIT), body: JSON.stringify({ ...body, generationConfig: config }) });
      const data = await response.json().catch(() => ({}));
      last = Response.json(data, { status: response.status });
      const got = received(data);
      if (response.ok && got && got === (count || got)) { better[chosen] = model; return last; }
      failed.push(`${label(model)}: ${response.ok ? `прислала ${got ? `текстов ${got} из ${count}` : 'пустой ответ'}` : reason(response.status, data.error?.message ?? '')}`);
      if ([401, 403].includes(response.status) || /api key/i.test(data.error?.message)) break; // дело в ключе, другая модель не поможет
    } catch (error) {
      failed.push(`${label(model)}: ${error.name === 'TimeoutError' ? 'не ответила за полминуты' : `нет связи с Google (${error.message})`}`);
    }
  }
  tell(`Перевести не получилось.\n${failed.join('\n')}`);
  if (last) return last;
  throw new TypeError('Failed to fetch');
};

window.fetch = async (input, init) => {
  if (typeof input === 'string' && input.startsWith(GEMINI) && input.endsWith(':generateContent')) {
    let body;
    try { body = JSON.parse(init.body); } catch { /* не наш случай */ }
    if (/translator/i.test(body?.system_instruction?.parts?.[0]?.text)) return translate(decodeURIComponent(input.slice(GEMINI.length, input.lastIndexOf(':'))), init, body);
  }
  const response = await send(input, init);
  if (typeof input === 'string' && input.startsWith(CLOUD) && !response.ok) {
    const { error } = await response.clone().json().catch(() => ({}));
    tell(`Google Cloud Translation не перевёл (${response.status}). ${error?.message ?? ''}\nЕсли у вас ключ от Gemini, выберите одну из моделей Gemini: Настройки → Интернационализация → Служба перевода по умолчанию.`);
  }
  return response;
};
