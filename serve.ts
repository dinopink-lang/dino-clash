// serve.ts — tiny static server for local play-testing only.
// Serves game/ at http://localhost:8080 (Node 22, standard library only).

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const port = Number(process.env.PORT || '8080');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function mimeFor(file) {
  return MIME[extname(file)] || 'application/octet-stream';
}

// Map a request path to a file under game/ ('/' is the game page).
function resolvePath(urlPath) {
  const clean = urlPath === '/' ? 'index.html' : urlPath;
  return join(root, decodeURIComponent(clean));
}

const server = createServer(async (req, res) => {
  try {
    const file = resolvePath(new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(root)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': mimeFor(file) });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

server.listen(port, () => {
  console.log('Dino Clash at http://localhost:' + port);
});
