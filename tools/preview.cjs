// Vista previa local. Reproduce las rutas públicas sin enviar formularios.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = fs.realpathSync(path.resolve(__dirname, '../public_html'));
const routes = require('./rutas.json');
const legacy = new Map(Object.entries(routes).map(([slug, file]) => ['/' + file, slug]));
const port = Number(process.argv[2] || process.env.PORT || 48756);
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.xml':'application/xml',
  '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf', '.txt':'text/plain',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.png':'image/png', '.mp4':'video/mp4',
  '.jpeg':'image/jpeg', '.jpg':'image/jpeg', '.ico':'image/x-icon'
};
const csp = fs.readFileSync(path.join(root, '.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)?.[1];
const server = http.createServer((req,res) => {
  res.setHeader('Cache-Control','no-store');
  if (req.method === 'POST') {
    req.resume();
    res.writeHead(503, {'Content-Type':'application/json; charset=utf-8'});
    return res.end(JSON.stringify({ok:false, message:'Vista previa local. No se envían solicitudes al servidor de correo.'}));
  }
  if (!['HEAD','GET'].includes(req.method)) { res.writeHead(405); return res.end(); }
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);
    const short = pathname.slice(0,-1);
    const redirect = legacy.get(pathname.toLowerCase()) ||
      (pathname.endsWith('/') && Object.hasOwn(routes,short) && short !== '/' && short);
    if (redirect) {
      res.writeHead(301, {Location: redirect + url.search});
      return res.end();
    }
    const file = routes[pathname] || pathname.slice(1);
    const absolute = path.resolve(root,file);
    const mime = types[path.extname(file).toLowerCase()];
    if (!absolute.startsWith(root + path.sep) || !mime || file.includes('..') ||
        file.includes('\\') || file.includes('/inc/') || file.startsWith('.') ||
        !fs.realpathSync(absolute).startsWith(root + path.sep) || !fs.statSync(absolute).isFile()) throw Error();
    if (csp) res.setHeader('Content-Security-Policy', csp);
    res.writeHead(200, {'Content-Type':mime});
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(absolute).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404, {'Content-Type':'text/html; charset=utf-8'});
    res.end(fs.readFileSync(path.join(root,'404.html')));
  }
});
server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/conduccion'));
