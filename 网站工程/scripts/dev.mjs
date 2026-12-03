// Local-only adapter for the same Worker that serves the published street.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  return args.find(arg => arg.startsWith(name + '='))?.slice(name.length + 1)
    ?? (index !== -1 ? args[index + 1] : fallback);
}
const host = option('--host', '127.0.0.1');
const port = Number(option('--port', process.env.PORT ?? 4173));
const assetsRoot = await realpath('public');
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

async function serveAsset(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
  let path;
  try {
    const name = decodeURIComponent(new URL(request.url).pathname);
    path = await realpath(resolve(assetsRoot, '.' + name, name.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(assetsRoot + sep)) return new Response(null, { status: 404 });
    const item = await stat(path);
    if (!item.isFile()) return new Response(null, { status: 404 });
    const body = request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(path));
    return new Response(body, {
      headers: { 'Content-Type': mime[extname(path).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': String(item.size), 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

// Each dev session gets a fresh SQLite database, independent of deployed notes.
const sqlite = new DatabaseSync(':memory:');
const journal = JSON.parse(await readFile('drizzle/meta/_journal.json', 'utf8'));
for (const migration of journal.entries) sqlite.exec(await readFile('drizzle/' + migration.tag + '.sql', 'utf8'));

function prepare(sql, values = []) {
  const statement = sqlite.prepare(sql);
  return {
    bind(...parameters) { return prepare(sql, parameters); },
    all() { return { results: statement.all(...values) }; },
  };
}
const env = {
  ASSETS: { fetch: serveAsset },
  DB: {
    prepare,
    batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => ({
          ...statement.all(), meta: sqlite.prepare('SELECT changes() AS changes').get(),
        }));
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  },
};

const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://' + incoming.headers.host);
    const init = { method: incoming.method, headers: incoming.headers };
    if (!['GET', 'HEAD'].includes(incoming.method)) {
      init.body = Readable.toWeb(incoming);
      init.duplex = 'half';
    }
    const response = await worker.fetch(new Request(url, init), env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), outgoing);
    else outgoing.end();
  } catch (error) {
    if (outgoing.destroyed) return;
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
    console.error('Preview request failed', error.name);
  }
});
server.listen(port, host, () => console.log('Street preview listening at http://' + host + ':' + port));
