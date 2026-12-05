import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const server = new URL('./dist/server/', import.meta.url);
await mkdir(server, {recursive: true});
await cp(new URL('./worker.mjs', import.meta.url), new URL('index.js', server));

const html = await readFile(new URL('./public/index.html', import.meta.url), 'utf8');
const js = await readFile(new URL('./public/app.js', import.meta.url), 'utf8');
const effects = await readFile(new URL('./public/effects.css', import.meta.url), 'utf8');
const spline = await readFile(new URL('./public/spline-frame.html', import.meta.url), 'utf8');
const assets = {
  '/': {type: 'text/html; charset=utf-8', body: html},
  spline: {type: 'text/html; charset=utf-8', body: spline},
  '/index.html': {type: 'text/html; charset=utf-8', body: html},
  '/effects.css': {type: 'text/css; charset=utf-8', body: effects},
  '/app.js': {type: 'text/javascript; charset=utf-8', body: js},
};
await writeFile(new URL('assets.js', server), 'export const assets = ' + JSON.stringify(assets) + ';\n');
