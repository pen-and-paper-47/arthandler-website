import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { frameFiles } from '../../lib/content';

export const getStaticPaths = async () => (await frameFiles()).map(({ name, ...props }) => ({ params: { name }, props }));

export const GET: APIRoute = async ({ props }) => {
  const image = await sharp(`.${props.path}`, { page: props.page }).resize(props.width).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};
