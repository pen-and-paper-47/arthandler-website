// Кому видна статистика: тому, кто может менять сайт.
// Пропуск к ней: срок и подпись секретом приложения. Подделать его нельзя, а хранить на сервере нечего.
// Если сменить GITHUB_CLIENT_SECRET, все выданные пропуска перестанут действовать.
import { createHmac, timingSafeEqual } from 'node:crypto';

const REPO = 'pen-and-paper-47/arthandler-website';
const DAYS = 180;
const sign = (until) => createHmac('sha256', `stats:${process.env.GITHUB_CLIENT_SECRET}`).update(until).digest();

export const canWrite = async (token) => {
  const response = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'arthandler-login' } });
  return !!(await response.json()).permissions?.push;
};

export const issue = () => {
  const until = String(Date.now() + DAYS * 864e5);
  return `${until}.${sign(until).toString('base64url')}`;
};

export const valid = (key) => {
  const [until, mark = ''] = String(key ?? '').split('.');
  const given = Buffer.from(mark, 'base64url');
  return !!process.env.GITHUB_CLIENT_SECRET && Number(until) > Date.now() && given.length === 32 && timingSafeEqual(given, sign(until));
};
