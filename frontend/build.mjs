// Builds src/ into dist/. Run with: npm install && npm run build
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({
  entryPoints: { app: 'src/main.jsx' }, outdir: 'dist', bundle: true, minify: true, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' }, target: 'es2022', legalComments: 'linked',
});
await build({ entryPoints: { app: 'src/styles.css' }, outdir: 'dist', bundle: true, minify: true, external: ['fonts/*'] });
await cp('index.html', 'dist/index.html');
await cp('public', 'dist', { recursive: true });
console.log('Built frontend/dist');
