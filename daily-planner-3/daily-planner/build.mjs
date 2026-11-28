// يبني التطبيق في ملف HTML واحد مستقل: dist/index.html
// الاستخدام: node build.mjs [--serve] [--hosted]
// --hosted ينتج أيضاً dist/artifact.html (الصفحة دون هيكل HTML، للاستضافة داخل claude.ai)
import * as esbuild from 'esbuild';
import { compile } from 'tailwindcss';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const src = path.join(root, 'src');
const out = path.join(root, 'dist');

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

async function buildCss() {
  const css = fs.readFileSync(path.join(src, 'styles.css'), 'utf8');
  const compiler = await compile(css, {
    base: src,
    loadStylesheet: async (id, base) => {
      const file = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
    },
  });
  const candidates = new Set();
  for (const file of walk(src).filter((f) => /\.(jsx?|html)$/.test(f))) {
    for (const token of fs.readFileSync(file, 'utf8').split(/[\s"'`<>;{}]+/)) if (token) candidates.add(token);
  }
  return compiler.build([...candidates]);
}

async function build() {
  const js = await esbuild.build({
    entryPoints: [path.join(src, 'main.jsx')],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    jsx: 'automatic',
    legalComments: 'none',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [path.join(root, 'node_modules')],
  });
  const css = await esbuild.transform(await buildCss(), { loader: 'css', minify: true });
  const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const head = [
    '<title>المخطط اليومي</title>',
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap">',
    `<style>${css.code}</style>`,
  ].join('\n');
  const body = `<div id="root" dir="rtl" lang="ar"></div>\n<script>${script}</script>`;

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, 'index.html'),
    `<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#fbf6ee">\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`,
  );
  if (process.argv.includes('--hosted'))
    fs.writeFileSync(path.join(out, 'artifact.html'), `<meta name="claude:viewport-fit-sides" content="cover">\n${head}\n${body}\n`);
  console.log(`تم البناء: dist/index.html (${(fs.statSync(path.join(out, 'index.html')).size / 1024).toFixed(0)} KB)`);
}

await build();

if (process.argv.includes('--serve')) {
  const port = process.env.PORT || 4173;
  createServer((_, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(out, 'index.html')));
  }).listen(port, () => console.log(`التطبيق يعمل على http://localhost:${port}`));
  let timer;
  fs.watch(src, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch((e) => console.error(e.message)), 150);
  });
}
