import type { APIRoute } from 'astro';
import { href, langs } from '../lib/i18n';

export const GET: APIRoute = async ({ site }) => {
  const abs = (l: (typeof langs)[number]) => new URL(href(l), site).href.replace(/\/$/, '');
  const alts = langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(l)}"/>`).join('');
  const urls = langs.map((l) => `<url><loc>${abs(l)}</loc>${alts}</url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
