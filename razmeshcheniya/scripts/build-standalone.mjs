import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist-standalone');
const releaseDir = join(root, 'release');

const boot = `<p style="margin:0;padding:28px 20px;font:16px/1.45 sans-serif;color:#f4f6f8;background:#101114;min-height:100vh">Откройте этот файл в Chrome. Если текст не сменился списком магазинов, браузер не запустил страницу.</p>`;

rmSync(outDir, { recursive: true, force: true });

await build({
  root,
  configFile: false,
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir,
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    modulePreload: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        name: 'RazmeshcheniyaApp',
        entryFileNames: 'app.js',
        assetFileNames: 'app[extname]',
      },
    },
  },
});

const files = readdirSync(outDir);
const jsName = files.find((name) => name.endsWith('.js'));
const cssName = files.find((name) => name.endsWith('.css'));
if (!jsName || !cssName) {
  throw new Error(`Сборка не собрала один файл: ${files.join(', ')}`);
}

const js = readFileSync(join(outDir, jsName), 'utf8').replace(/<\/script/gi, '<\\/script');
const css = readFileSync(join(outDir, cssName), 'utf8').replace(/<\/style/gi, '<\\/style');
const icon = readFileSync(join(root, 'public/favicon.svg'), 'utf8');
const iconHref = `data:image/svg+xml,${encodeURIComponent(icon)}`;

const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
    <meta name="theme-color" content="#101114" />
    <meta name="color-scheme" content="dark" />
    <title>Размещения</title>
    <link rel="icon" href="${iconHref}" />
    <style>${css}</style>
  </head>
  <body>
    <div id="root">${boot}</div>
    <script>${js}</script>
  </body>
</html>
`;

mkdirSync(releaseDir, { recursive: true });
const htmlPath = join(releaseDir, 'index.html');
writeFileSync(htmlPath, html);

const note = `Как открыть «Размещения»

1. Распакуйте архив в отдельную папку.
2. Нажмите на файл index.html.
3. На Android откройте его через Chrome: «Открыть с помощью» → Chrome.
4. Числа сохраняются в этом браузере. В разделе «Настройки» можно скачать резервную копию JSON.

Держите файл на одном и том же месте. Если открыть его из другой папки, телефон увидит это как другой сайт и не покажет старые числа. Тогда загрузите копию JSON в настройках.

На iPhone Safari не запускает программу из сохранённого файла. Страница откроется, но список магазинов не появится. На Android файл работает в Chrome.
`;
const notePath = join(releaseDir, 'Как открыть.txt');
writeFileSync(notePath, note);

const zipPath = join(releaseDir, 'Razmeshcheniya.zip');
rmSync(zipPath, { force: true });
execFileSync('zip', ['-j', zipPath, htmlPath, notePath], { stdio: 'inherit' });

const kb = Math.ceil(Buffer.byteLength(html) / 1024);
console.log(`Готово: ${htmlPath} (${kb} КБ)`);
console.log(`Архив: ${zipPath}`);
