import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // 글꼴은 woff2만 싣는다. 옛 형식까지 넣으면 파일 수가 두 배가 된다.
  plugins: [{ name: 'woff2-only', enforce: 'pre', transform: (code, id) => (/fontsource.*\.css/.test(id) ? code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, '') : undefined) }],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 },
  server: { host: '127.0.0.1', port: 5173 },
});
