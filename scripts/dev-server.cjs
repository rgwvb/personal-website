// Dependency-free local preview. Matches the GitHub Pages project path.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const base = '/personal-website/';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon'
};
const allowedRoot = new Set([
  'index.html','high-school.html','university.html','app.js','album.js',
  'album.css','content-styles.css','home.css','profile.css','profile.js',
  'sheet-content.js','styles.css','visitor-stats.css','visitor-stats.js'
]);
function resolvePublic(raw) {
  const p = decodeURIComponent(new URL(raw, 'http://localhost').pathname);
  if (!p.startsWith(base)) return null;
  let rel = p.slice(base.length);
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const parts = rel.split('/');
  if (parts.some(x => !x || x.startsWith('.') || x.includes('\\') || x.includes('\0'))) return null;
  if (!MIME[path.extname(rel).toLowerCase()]) return null;
  // Only existing public website resources; never .git, backups, scripts, or credentials.
  if (!(allowedRoot.has(rel) || /^(assets|graduation)\//.test(rel))) return null;
  if (/private|backup|service.?account|firebase-adminsdk|\.local\./i.test(rel)) return null;
  if (['.json'].includes(path.extname(rel).toLowerCase())) return null;
  const file = path.resolve(root, rel);
  if (!file.startsWith(root + path.sep)) return null;
  return file;
}
function createServer() {
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    if (req.url === '/') { res.writeHead(302, { Location: base }); return res.end(); }
    let file;
    try { file = resolvePublic(req.url); } catch { res.writeHead(400); return res.end('Bad request'); }
    if (!file) { res.writeHead(404); return res.end('Not found'); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  });
}
if (require.main === module) {
  createServer().listen(8080, '127.0.0.1', () => {
    console.log('Personal website: http://localhost:8080/personal-website/');
    console.log('Graduation: http://localhost:8080/personal-website/graduation/');
  });
}
module.exports = { createServer, resolvePublic };
