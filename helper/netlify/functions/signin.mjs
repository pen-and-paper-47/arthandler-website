// Посредник для кнопки «Войти через GitHub» в админке. Живёт на Netlify, потому что секрет приложения нельзя держать на открытом сайте.
// Протокол тот же, что у Sveltia CMS Authenticator: админка открывает окно /auth, GitHub возвращает его на /callback,
// окно передаёт вход админке. Через восемь часов админка сама продлевает вход запросом POST /auth.
// Тем же входом открывается статистика: /auth?for=stats возвращает на www.arthandler.online/stats с пропуском.
// Секрет: переменная GITHUB_CLIENT_SECRET в настройках проекта на Netlify.
import { issue } from '../key.mjs';

const SITE = 'https://www.arthandler.online'; // вход отдаётся только этому адресу
const CLIENT_ID = 'Iv23liLivUWvjcaUPnCy'; // приложение arthandler-login; не секрет, виден в адресе при каждом входе
const REPO = 'pen-and-paper-47/arthandler-website';
const COOKIE = 'signin';

const cookie = (value, age) => `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', vary: 'origin' };

const askGitHub = async (body) => {
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, ...body }),
  });
  return response.json();
};

// Окно, которое отдаёт вход (или ошибку) админке и закрывается ею
const page = (result) => {
  const message = `authorization:github:${result.token ? 'success' : 'error'}:${JSON.stringify({ provider: 'github', ...result })}`;
  const script = `
    const text = document.querySelector('p');
    if (!window.opener) text.textContent = 'Окно потеряло связь с админкой. Закройте его и нажмите «Войти через GitHub» ещё раз или войдите по токену.';
    else {
      addEventListener('message', ({ data, origin, source }) => {
        if (source === window.opener && origin === '${SITE}' && data === 'authorizing:github') window.opener.postMessage(${JSON.stringify(message).replaceAll('<', '\\u003c')}, origin);
      });
      window.opener.postMessage('authorizing:github', '${SITE}');
    }`;
  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>arthandler.online</title><p style="font:16px/1.5 sans-serif;padding:24px">${result.token ? 'Вход подтверждён, возвращаю вас в админку…' : 'Войти не получилось, подробности в окне админки.'}</p><script>${script}</script></html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'set-cookie': cookie('', 0) },
  });
};

// Статистику видит тот, кто может менять сайт
const canWrite = async (token) => {
  const response = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'arthandler-login' } });
  return !!(await response.json()).permissions?.push;
};

export default async (request) => {
  const url = new URL(request.url);

  if (url.pathname === '/auth' && request.method === 'GET') {
    const stats = url.searchParams.get('for') === 'stats';
    if (!stats && `https://${url.searchParams.get('site_id')}` !== SITE) return new Response('Этот вход работает только для www.arthandler.online', { status: 403 });
    const state = `${stats ? 'stats-' : ''}${crypto.randomUUID()}`;
    const target = new URL('https://github.com/login/oauth/authorize');
    target.search = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: `${url.origin}/callback`, state });
    return new Response(null, { status: 302, headers: { location: target.href, 'set-cookie': cookie(state, 600), 'cache-control': 'no-store' } });
  }

  if (url.pathname === '/callback' && request.method === 'GET') {
    const state = url.searchParams.get('state');
    const saved = request.headers.get('cookie')?.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))?.[1];
    const code = url.searchParams.get('code');
    if (state?.startsWith('stats-')) {
      const back = (note) => new Response(null, { status: 302, headers: { location: `${SITE}/stats#${note}`, 'set-cookie': cookie('', 0), 'cache-control': 'no-store' } });
      if (state !== saved || !code) return back('again');
      const { access_token: token } = await askGitHub({ code, redirect_uri: `${url.origin}/callback` }).catch(() => ({}));
      if (!token || !process.env.GITHUB_CLIENT_SECRET) return back('failed');
      return back((await canWrite(token).catch(() => false)) ? `key=${issue()}` : 'stranger');
    }
    if (!state || state !== saved) return page({ error: 'Вход начат не из этой админки', errorCode: 'CSRF_DETECTED' });
    if (!code) return page({ error: url.searchParams.get('error_description') || 'GitHub не подтвердил вход', errorCode: 'AUTH_CODE_REQUEST_FAILED' });
    if (!process.env.GITHUB_CLIENT_SECRET) return page({ error: 'На Netlify нет GITHUB_CLIENT_SECRET', errorCode: 'MISCONFIGURED_CLIENT' });
    const answer = await askGitHub({ code, redirect_uri: `${url.origin}/callback` }).catch(() => ({}));
    return page(answer.access_token
      ? { token: answer.access_token, refreshToken: answer.refresh_token }
      : { error: answer.error_description || 'GitHub не выдал вход', errorCode: 'TOKEN_REQUEST_FAILED' });
  }

  if (url.pathname === '/auth' && request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  if (url.pathname === '/auth' && request.method === 'POST') {
    if (request.headers.get('origin') !== SITE) return new Response(null, { status: 403 });
    const { grant_type: type, refresh_token: old } = await request.json().catch(() => ({}));
    if (type !== 'refresh_token' || !old) return Response.json({ error: 'unsupported_grant_type' }, { status: 400, headers: cors });
    const answer = await askGitHub({ grant_type: 'refresh_token', refresh_token: old }).catch(() => null);
    return Response.json(answer ?? { error: 'github_unavailable' }, { status: !answer ? 502 : answer.access_token ? 200 : 400, headers: { ...cors, 'cache-control': 'no-store' } });
  }

  return new Response('Not Found', { status: 404 });
};

export const config = { path: ['/auth', '/callback'] };
