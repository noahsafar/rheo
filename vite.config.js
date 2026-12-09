import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// base: './' keeps the build working when hosted from a subfolder (e.g. GitHub Pages).
// index.html is the working MVP app; prototype.html is the earlier design prototype on a synthetic lab;
// auth.html is where Microsoft sends people back after sign-in.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        app: resolve(__dirname, 'index.html'),
        prototype: resolve(__dirname, 'prototype.html'),
        auth: resolve(__dirname, 'auth.html'),
      },
    },
  },
});
