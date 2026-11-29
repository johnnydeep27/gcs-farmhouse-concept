import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { getReleaseConfig } from './release.config.mjs';

const { base } = getReleaseConfig();
export default defineConfig({
  base,
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
});
