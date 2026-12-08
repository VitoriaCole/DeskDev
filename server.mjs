import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import worker from './dist/server/index.js';

const folder = new URL('./data/', import.meta.url);
await mkdir(folder, {recursive: true});
const sqlite = new DatabaseSync(new URL('deskdev.sqlite', folder));
sqlite.exec('PRAGMA journal_mode = WAL');
const initialized = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'listings'").get();
if (!initialized) sqlite.exec(await readFile(new URL('./drizzle/0000_publicacoes.sql', import.meta.url), 'utf8'));

if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='accounts'").get()) {
  sqlite.exec('BEGIN');
  try {
    sqlite.exec(await readFile(new URL('./drizzle/0001_accounts.sql', import.meta.url),'utf8'));
    sqlite.exec('COMMIT');
  } catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare('PRAGMA table_info(accounts)').all().some(column => column.name === 'avatar')) {
  sqlite.exec(await readFile(new URL('./drizzle/0002_profile_photo.sql',import.meta.url),'utf8'));
}
if (!sqlite.prepare('PRAGMA table_info(accounts)').all().some(column => column.name === 'email')) {
  sqlite.exec('BEGIN');
  try {
    sqlite.exec(await readFile(new URL('./drizzle/0003_account_email.sql',import.meta.url),'utf8'));
    sqlite.exec('COMMIT');
  } catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare('PRAGMA table_info(accounts)').all().some(column => column.name === 'profile')) {
  sqlite.exec('BEGIN');
  try {
    sqlite.exec(await readFile(new URL('./drizzle/0004_profile.sql',import.meta.url),'utf8'));
    sqlite.exec('COMMIT');
  } catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='proposals'").get()) {
  const migration = await readFile(new URL('./drizzle/0005_propostas.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='proposal_events'").get()) {
  const migration = await readFile(new URL('./drizzle/0006_conversas.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='account_password_resets'").get()) {
  const migration = await readFile(new URL('./drizzle/0007_password_resets.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare('PRAGMA table_info(listings)').all().some(column => column.name === 'version')) {
  sqlite.exec(await readFile(new URL('./drizzle/0008_listing_version.sql', import.meta.url), 'utf8'));
}
if (!sqlite.prepare('PRAGMA table_info(accounts)').all().some(column => column.name === 'recovery_digest')) {
  const migration = await readFile(new URL('./drizzle/0009_recovery_code.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='security_limits'").get()) {
  const migration = await readFile(new URL('./drizzle/0010_security.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
if (!sqlite.prepare('PRAGMA table_info(proposals)').all().some(column => column.name === 'deliverables')) {
  const migration = await readFile(new URL('./drizzle/0011_proposal_details.sql', import.meta.url), 'utf8');
  sqlite.exec('BEGIN');
  try { sqlite.exec(migration); sqlite.exec('COMMIT'); }
  catch(error) { sqlite.exec('ROLLBACK'); throw error; }
}
const DB = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    return {
      async all() { return {results: statement.all()}; },
      bind(...values) {
        return { async first() { return statement.get(...values) || null; }, async all() { return {results:statement.all(...values)}; } };
      },
    };
  },
};
const host = process.env.DESKDEV_HOST ?? '127.0.0.1';
const port = Number(process.env.DESKDEV_PORT ?? 8787);
const publicOrigin = process.env.DESKDEV_ORIGIN ? new URL(process.env.DESKDEV_ORIGIN).origin : null;
if (host !== '127.0.0.1' && !publicOrigin?.startsWith('https://')) {
  throw new Error('Configure DESKDEV_ORIGIN com a origem HTTPS antes de escutar uma interface externa.');
}

createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const origin = publicOrigin ?? 'http://' + incoming.headers.host;
    const url = new URL(origin + (incoming.url?.startsWith('/') ? incoming.url : '/'));
    const request = new Request(url, {
      method,
      headers: incoming.headers,
      ...(!['GET', 'HEAD'].includes(method) && {body: Readable.toWeb(incoming), duplex: 'half'}),
    });
    const result = await worker.fetch(request, {
      DB,
      LOCAL_CLIENT_IP:incoming.socket.remoteAddress,
      DESKDEV_PASSWORD_PEPPER:process.env.DESKDEV_PASSWORD_PEPPER,
      DESCOPE_PROJECT_ID:process.env.DESCOPE_PROJECT_ID,
      BREVO_API_KEY:process.env.BREVO_API_KEY,
      DESKDEV_RESET_FROM:process.env.DESKDEV_RESET_FROM
    });
    outgoing.writeHead(result.status, Object.fromEntries(result.headers));
    if (result.body) Readable.fromWeb(result.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error(error);
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
}).listen(port, host, () => console.log('DeskDev em http://' + host + ':' + port));

