import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(import.meta.dirname, '../public');
const types = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.css':'text/css', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
export const server = http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : ['/admin','/admin/'].includes(path) ? '/admin.html' : path));
  if (!file.startsWith(root+sep) || path.split('/').some(part => part.startsWith('_') || part.startsWith('.'))) { res.writeHead(404); res.end(); return; }
  try { const content = await readFile(file); res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream','Cache-Control':'no-store'}); res.end(req.method === 'HEAD' ? undefined : content); }
  catch { res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}); res.end(await readFile(resolve(root,'404.html'))); }
});
if (process.argv[1] === import.meta.filename) server.listen(Number(process.env.PORT || 8788),'127.0.0.1',() => console.log('http://127.0.0.1:' + server.address().port));
