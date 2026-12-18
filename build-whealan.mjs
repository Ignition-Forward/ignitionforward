// Package the same self-contained document as the Gem. Inline scripts run in
// source order, with no network delays between page setup and layout.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';

const site = new URL('./whealan/', import.meta.url);
const output = new URL('./dist-whealan/', import.meta.url);
let page = await readFile(new URL('index.html', site), 'utf8');

const includes = /<link rel="stylesheet" href="\/(editorial\/[\w-]+\.css)">|<script src="\/(editorial\/[\w-]+\.js)"><\/script>/g;
for (const [tag, css, js] of page.matchAll(includes)) {
  const content = await readFile(new URL(css || js, site), 'utf8');
  const inline = css ? '<style>' + content + '</style>' : '<script>' + content + '</script>';
  page = page.replace(tag, () => inline);
}

const types = { jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const paths = new Set(Array.from(page.matchAll(/\/(?:photos|fonts|editorial)\/[\w-]+\.(?:jpg|webp|woff2)/g), m => m[0]));
for (const path of paths) {
  const file = await readFile(new URL(path.slice(1), site));
  page = page.replaceAll(path, 'data:' + types[path.split('.').pop()] + ';base64,' + file.toString('base64'));
}

await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), page);
for (const file of ['favicon.ico', 'ignition-forward.png', 'icon-180.png', 'share.png']) {
  await copyFile(new URL(file, site), new URL(file, output));
}
