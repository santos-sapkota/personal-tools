import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { contentSecurityPolicy } from './build/contentSecurityPolicy.ts';
import { offlineCopy } from './build/offlineCopy.ts';

export default defineConfig({
  // The folder GitHub Pages serves the app from.
  base: '/personal-tools/',
  plugins: [react(), contentSecurityPolicy(), offlineCopy()],
});
