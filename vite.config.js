import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A relative base makes every asset URL relative, so the build works on
// GitHub Pages under any repo path
export default defineConfig({
  base: './',
  plugins: [react()],
});
