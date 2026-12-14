// Tiny static server for local play: node serve.ts, then open the printed URL.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const types: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
};
const port = Number(process.env.PORT || 8080);
createServer((req, res) => {
  const path = normalize(join(root, decodeURIComponent((req.url || '/').split('?')[0])));
  const file = path === root || !existsSync(path) || statSync(path).isDirectory()
    ? join(root, 'index.html') : path;
  try {
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}).listen(port, () => console.log('Ember Banner Tactics at http://localhost:' + port));
