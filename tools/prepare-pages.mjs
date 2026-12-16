import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const routes = JSON.parse(await readFile(new URL('./rutas.json', import.meta.url), 'utf8'));
const root = '/COINPRE-WEB/';
const output = '.pages-site';
const previewUrl = slug => root + (slug === '/' ? '' : slug.slice(1) + '/');

// Pages sirve directorios estáticos. El dominio de COINPRE usa las reglas de .htaccess.
await cp('public_html', output, {
  recursive: true,
  filter: source => !/(?:\.php$|[\\/]\.htaccess$|\.html$)/i.test(source)
});
await cp('tools/mail-config.pages.js', output + '/assets/js/mail-config.js');
for (const name of await readdir('public_html')) {
  if (!name.endsWith('.html') || name.startsWith('google')) continue;
  const slug = Object.keys(routes).find(key => routes[key] === name);
  const dir = slug && slug !== '/' ? output + slug : output;
  await mkdir(dir, { recursive: true });
  let html = (await readFile('public_html/' + name, 'utf8'))
    .replace(/<meta\b[^>]*name=["']robots["'][^>]*>/gi, '')
    .replace('</head>', '<meta name="robots" content="noindex, follow">\n</head>')
    .replace('data-root="/"', 'data-root="' + root + '"')
    .replace(/(href=")(\/[-a-z]*)(?=[?#"])/g, (_, attr, path) => {
      if (!Object.hasOwn(routes, path)) throw new Error('Ruta desconocida ' + path);
      return attr + previewUrl(path);
    })
    .replace(/(["'(])\/?assets\//g, '$1' + root + 'assets/');
  if (slug === '/') {
    html = html.replace('</head>', `<script>if (location.pathname === "${root}index.html") history.replaceState(history.state, "", "${root}" + location.search + location.hash)</script></head>`);
  }
  await writeFile(dir + '/' + (slug ? 'index.html' : name), html);

  // Los enlaces compartidos con el nombre anterior conservan parámetros y sección.
  if (slug && slug !== '/') {
    const target = previewUrl(slug);
    await writeFile(output + '/' + name, `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex, follow">
<title>COINPRE</title><script>location.replace("${target}" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript></head>
<body><a href="${target}">Abrir la página de COINPRE</a></body></html>`);
  }
}
await writeFile(output + '/robots.txt', 'User-agent: *\nAllow: /\n');
