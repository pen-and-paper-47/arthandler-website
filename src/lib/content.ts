import { getCollection, getEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { basename } from 'node:path';
import { marked } from 'marked';
import sharp from 'sharp';
import { langs, type Lang } from './i18n';

const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/**/*.{webp,jpg,jpeg,png,avif,gif,WEBP,JPG,JPEG,PNG,AVIF,GIF}', { eager: true });

/** Photo by the path the CMS stores. A deleted file is skipped, not fatal. */
const find = (path?: string) => {
  if (!path) return;
  const file = [path.startsWith('/') ? path : `/${path}`, decodeURI(path)].find((p) => files[p]);
  if (file) return { file, src: files[file].default };
  console.warn(`[photo not found] ${path}`);
};

export type Photo = { src: string; srcset: string; full: string; width: number; height: number; portrait: boolean; frames?: Photo[]; hold?: number };
const sizes = [480, 800, 1200, 1600, 2000];
const widthsOf = (src: ImageMetadata) => [...sizes.filter((w) => w < src.width), Math.min(src.width, 2400)];
const shape = (src: ImageMetadata, urls: string[]): Photo => ({
  src: urls[Math.min(2, urls.length - 1)],
  srcset: urls.map((u, n) => `${u} ${widthsOf(src)[n]}w`).join(', '),
  full: urls[urls.length - 1],
  width: src.width, height: src.height, portrait: src.height > src.width,
});

/** A GIF of a few frames is a flipbook: the page turns its frames. A longer one plays as it is. */
const flipbook = async (path: string) => {
  if (!/\.(gif|webp)$/i.test(path)) return;
  const { pages = 1, delay } = await sharp(`.${path}`).metadata();
  return pages > 1 && pages <= 12 ? { pages, hold: Math.max(delay?.[0] ?? 0, 1500) } : undefined;
};
const frameName = (path: string, page: number, width: number) => `${basename(path).replace(/\.\w+$/, '')}-${page + 1}-${width}`;

/** Every frame in every size, for the route that writes them out. */
export const frameFiles = async () => (await Promise.all(Object.entries(files).map(async ([path, { default: src }]) => {
  const book = await flipbook(path);
  return Array.from({ length: book?.pages ?? 0 }, (_, page) => widthsOf(src).map((width) => ({ name: frameName(path, page, width), path, page, width }))).flat();
}))).flat();

export async function photo(path?: string): Promise<Photo | undefined> {
  const hit = find(path);
  if (!hit) return;
  const { file, src } = hit, widths = widthsOf(src), book = await flipbook(file);
  if (book) {
    const frames = Array.from({ length: book.pages }, (_, page) => shape(src, widths.map((w) => `/frames/${frameName(file, page, w)}.webp`)));
    return { ...frames[0], frames, hold: book.hold };
  }
  const all = await Promise.all(widths.map((width) => getImage({ src, width, format: 'webp', quality: 80 })));
  return shape(src, all.map((i) => i.src));
}

export type Video = { id: string; url: string; poster?: Photo };
export type Project = {
  slug: string; order: number; title: string; role: string; year: string; html: string; long: boolean;
  credits: { who: string; name: string }[]; wall: string; ink: string; photos: Photo[]; videos: Video[]; cover?: Photo;
};

/** Markdown from the CMS editor to HTML. Single line breaks stay line breaks. */
export const md = (s = '') => marked.parse(String(s), { async: false, breaks: true }) as string;
export const isHex = (s = '') => /^#[0-9a-f]{6}/i.test(s);

/** Black or white lettering, whichever reads better on this wall colour. */
export const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? '#000' : '#fff';
};

/** Colours a wall gives to what hangs on it: lettering and the tint of the glass buttons. */
export const wallStyle = (hex: string) => {
  const ink = inkOn(hex), [pane, shine] = ink === '#000' ? [0.34, 0.42] : [0.1, 0.1];
  return `--wall:${hex};--ink:${ink};--pane:rgb(255 255 255/${pane});--shine:rgb(255 255 255/${shine})`;
};

const videoId = (url: string) => url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1] ?? '';

/** Text of a field in this language. An untranslated field shows in the first language that has it. */
const reader = (data: any, lang: Lang) => {
  const order = [data[lang], ...langs.filter((l) => l !== lang).map((l) => data[l])].map((x) => x ?? {});
  const full = (v: any) => v != null && v !== '' && !(Array.isArray(v) && !v.length);
  return (k: string) => order.map((x) => x[k]).find(full);
};

export async function getProjects(lang: Lang): Promise<Project[]> {
  const all = await Promise.all((await getCollection('projects')).map(async ({ id, data }) => {
    const read = reader(data, lang), t = (k: string): string => read(k) ?? '';
    const wall = isHex(t('wall')) ? t('wall').slice(0, 7) : '#e5dbcf';
    const photos = (await Promise.all((read('photos') ?? []).map(photo))).filter(Boolean) as Photo[];
    const videos = (await Promise.all((read('videos') ?? []).map(async (v: any) => ({ id: videoId(v.url ?? ''), url: v.url, poster: await photo(v.poster) })))).filter((v) => v.id) as Video[];
    return {
      slug: id, order: data.order ?? read('order') ?? 1e6, title: t('title') || id, role: t('role'), year: t('year'),
      html: md(t('text')), long: t('text').length > 420,
      credits: t('credits').split('\n').map((l: string) => l.trim()).filter(Boolean).map((l: string) => {
        const i = l.indexOf(':');
        return i > 0 ? { who: l.slice(0, i).trim(), name: l.slice(i + 1).trim() } : { who: '', name: l };
      }),
      wall, ink: inkOn(wall), photos, videos, cover: photos[0] ?? videos.find((v) => v.poster)?.poster,
    };
  }));
  return all.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/** Texts of a page (home, projects, resume, contact, legal, privacy) with a fallback to the other languages. */
export async function getPage(id: string, lang: Lang): Promise<Record<string, any>> {
  const data: any = (await getEntry('site', id))?.data ?? {}, read = reader(data, lang);
  return Object.fromEntries(langs.flatMap((l) => Object.keys(data[l] ?? {})).map((k) => [k, read(k)]));
}
