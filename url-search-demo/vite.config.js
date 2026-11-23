import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // GitHub Pages のプロジェクトサイト（/repository-name/）でも相対パスで動かす。
  base: './',
  plugins: [svelte()]
});
