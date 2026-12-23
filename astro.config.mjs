import { defineConfig } from 'astro/config';

// The site is one page now. Addresses of the old Wix site lead to the right place on it;
// anything else under them is caught by the 404 page.
const moved = {
  projects: 'projects', resume: 'resume', contact: 'contact', legal: 'legal', privacy: 'privacy',
  'projects-2': 'projects', 'projects-2/bronzino---allegorical-portrait-of-dante': 'bronzino-dante', blog: 'projects', search: 'projects',
};

export default defineConfig({
  site: 'https://www.arthandler.online',
  trailingSlash: 'never',
  build: { format: 'file', assets: 'media' },
  redirects: Object.fromEntries(['', '/ru'].flatMap((l) => Object.entries(moved).map(([from, id]) => [`${l}/${from}`, `${l || '/'}#${id}`]))),
  devToolbar: { enabled: false },
});
