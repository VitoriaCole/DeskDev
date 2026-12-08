import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const server = new URL('./dist/server/', import.meta.url);
await mkdir(server, {recursive: true});
await cp(new URL('./worker.mjs', import.meta.url), new URL('index.js', server));

const [brand, favicon] = await Promise.all(['favicon.png','favicon-transparent.png']
  .map(file=>readFile(new URL('./public/'+file,import.meta.url))));
const htmlSource = await readFile(new URL('./public/index.html', import.meta.url), 'utf8');
const html = htmlSource.replaceAll('"./favicon.png"', `"data:image/png;base64,${brand.toString('base64')}"`)
  .replaceAll('"./favicon-transparent.png"', `"data:image/png;base64,${favicon.toString('base64')}"`);
const js = await readFile(new URL('./public/app.js', import.meta.url), 'utf8');
const effects = await readFile(new URL('./public/effects.css', import.meta.url), 'utf8');
const assets = {
  '/': {type: 'text/html; charset=utf-8', body: html},
  '/index.html': {type: 'text/html; charset=utf-8', body: html},
  '/effects.css': {type: 'text/css; charset=utf-8', body: effects},
  '/app.js': {type: 'text/javascript; charset=utf-8', body: js},
};
await writeFile(new URL('assets.js', server), 'export const assets = ' + JSON.stringify(assets) + ';\n');
