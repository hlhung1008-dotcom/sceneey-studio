import { execFileSync } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2]; const PORT = +process.argv[3] || 8787; const LIVE = 'https://sceneey-studio.risucookie.workers.dev';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.css': 'text/css' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    if (req.method !== 'GET') { res.writeHead(403); return res.end('{}'); }
    const k = u.searchParams.get('k'); const DIR = (process.env.LIVE || new URL('./live/', import.meta.url).pathname);
    if (process.env.NOART && p === '/api/site' && /^(blog|story)_/.test(k || '')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"data":""}'); }
    if (p === '/api/site' && k && fs.existsSync(DIR + k + '.json')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(fs.readFileSync(DIR + k + '.json')); }
    if (p === '/api/gb') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(fs.readFileSync(DIR + 'gb.json')); }
    if (p.startsWith('/api/media/')) { const id = p.split('/').pop().replace(/[^a-z0-9]/g, ''); const fp = '/tmp/media/' + id; if (!fs.existsSync(fp)) { fs.mkdirSync('/tmp/media', { recursive: true }); execFileSync('curl', ['-s', '-m', '30', '-o', fp, LIVE + '/api/media/' + id]); } res.writeHead(200, { 'content-type': 'image/webp' }); return res.end(fs.readFileSync(fp)); }
    res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"data":null}');
  }
  let m;
  if ((m = p.match(/^(\/m)?\/c\/[a-z0-9-]+\/?$/))) p = (m[1] || '') + '/c';
  else if ((m = p.match(/^(\/m)?\/story\/[a-z0-9-]+\/?$/))) p = (m[1] || '') + '/story-page';
  let f = path.join(ROOT, p);
  const cands = [f, f + '.html', path.join(f, 'index.html')];
  for (const c of cands) { if (fs.existsSync(c) && fs.statSync(c).isFile()) { res.writeHead(200, { 'content-type': types[path.extname(c)] || 'application/octet-stream' }); return fs.createReadStream(c).pipe(res); } }
  res.writeHead(404); res.end('nf');
}).listen(PORT);
