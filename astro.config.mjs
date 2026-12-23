import { defineConfig } from 'astro/config';

// Addresses of the old Wix site. Anything else under them is caught by the 404 page.
const moved = {
  'projects-2': 'projects',
  'projects-2/bronzino---allegorical-portrait-of-dante': 'projects/bronzino-dante',
  blog: 'projects',
  search: 'projects',
};

export default defineConfig({
  site: 'https://www.arthandler.online',
  trailingSlash: 'never',
  build: { format: 'file', assets: 'media' },
  redirects: Object.fromEntries(['', '/ru'].flatMap((l) => Object.entries(moved).map(([from, to]) => [`${l}/${from}`, `${l}/${to}`]))),
  devToolbar: { enabled: false },
});
