import type { APIRoute } from 'astro';
import { getProjects } from '../lib/content';
import { href, langs } from '../lib/i18n';

export const GET: APIRoute = async ({ site }) => {
  const abs = (p: string) => new URL(p, site).href.replace(/\/$/, '');
  const paths = ['', 'projects', ...(await getProjects('en')).map((p) => `projects/${p.slug}`), 'resume', 'contact', 'legal', 'privacy'];
  const alts = (p: string) => langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(href(l, p))}"/>`).join('');
  const urls = paths.flatMap((p) => langs.map((l) => `<url><loc>${abs(href(l, p))}</loc>${alts(p)}</url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
