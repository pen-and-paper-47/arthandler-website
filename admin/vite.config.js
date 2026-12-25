import { defineConfig } from 'vite';

// Программа админки (Sveltia CMS) собирается в файлы самого сайта: с чужих серверов ничего не загружается.
export default defineConfig({
  base: './',
  build: {
    outDir: '../dist/admin/app',
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: { input: 'main.js', output: { entryFileNames: 'sveltia-cms.js' } },
  },
});
