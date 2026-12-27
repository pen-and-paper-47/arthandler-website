import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { langs } from '../lib/i18n';

/** Titles, roles and credits in all languages, line by line: the translator in the admin spells people and jobs the way the site already does. */
export const GET: APIRoute = async () => {
  const lines = (await getCollection('projects')).flatMap(({ data }) => (['title', 'role', 'credits'] as const).flatMap((field) => {
    const texts = langs.map((lang) => (data[lang]?.[field] ?? '').split('\n').map((line) => line.trim()).filter(Boolean));
    if (new Set(texts.map((list) => list.length)).size > 1) return [];
    return texts[0].map((_, i) => Object.fromEntries(langs.map((lang, n) => [lang, texts[n][i]])));
  }));
  return Response.json([...new Map(lines.map((line) => [JSON.stringify(line), line])).values()]);
};
