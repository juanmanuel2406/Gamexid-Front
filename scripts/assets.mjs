import { readdir, readFile, writeFile } from 'node:fs/promises';
import { brotliCompressSync, constants } from 'node:zlib';

const root = new URL('../dist/Gamexid-Front/browser/', import.meta.url);
const fonts = await readdir(new URL('media/', root));
const outfit = fonts.find((name) => /^outfit-latin-wght-normal-.*\.woff2$/.test(name));
const index = new URL('index.html', root);
if (outfit) {
  const html = await readFile(index, 'utf8');
  const link =
    '<link rel="preload" href="/media/' + outfit + '" as="font" type="font/woff2" crossorigin>';
  await writeFile(index, html.replace('</head>', link + '</head>'));
}
for (const name of await readdir(root)) {
  if (!/\.(js|css|html)$/.test(name)) continue;
  const data = await readFile(new URL(name, root));
  if (data.length < 1024) continue;
  const params = { [constants.BROTLI_PARAM_QUALITY]: 5 };
  await writeFile(new URL(name + '.br', root), brotliCompressSync(data, { params }));
}
