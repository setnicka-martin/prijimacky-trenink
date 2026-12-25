// Malý server pro scénáře, vydává aplikaci z podsložky jako GitHub Pages.
// Spuštění: node e2e/server.js <kořenová složka> <port>
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '/prijimacky-trenink/';
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

// Port 0 znamená volný port. Vrátí skutečný port a funkci na zastavení.
export async function startServer(root, port) {
  const server = createServer(async (request, response) => {
    try {
      const file = findFile(resolve(root), request.url);
      const content = await readFile(file);
      response.writeHead(200, {
        'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'max-age=600',
      });
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', done);
  });
  return {
    port: server.address().port,
    stop: () => new Promise(done => {
      server.close(done);
      server.closeAllConnections();
    }),
  };
}

function findFile(root, url) {
  const path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  if (!path.startsWith(BASE)) throw new Error('Mimo podsložku aplikace');
  const file = resolve(root, path.slice(BASE.length) || 'index.html');
  if (!file.startsWith(root + sep)) throw new Error('Mimo kořenovou složku');
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [root, port] = process.argv.slice(2);
  const server = await startServer(root, Number(port));
  console.log(`http://127.0.0.1:${server.port}${BASE}`);
}
