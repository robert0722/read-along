const fs = require('fs');
const read = (p) => fs.readFileSync(p, 'utf8');
const fonts = [
  ['DM Sans', '@fontsource-variable/dm-sans', 'dm-sans-latin-wght', '100 1000'],
  ['Fredoka', '@fontsource-variable/fredoka', 'fredoka-latin-wght', '300 700'],
  ['Nunito', '@fontsource-variable/nunito', 'nunito-latin-wght', '200 1000'],
  ['Andika', '@fontsource/andika', 'andika-latin-700', '700'],
  ['Literata', '@fontsource/literata', 'literata-latin-700', '700'],
];
let css = '',
  licenses = '';
for (const [name, p, file, w] of fonts) {
  const dir = 'node_modules/' + p + '/';
  css +=
    "@font-face{font-family:'" +
    name +
    "';font-weight:" +
    w +
    ';font-display:swap;src:url(data:font/woff2;base64,' +
    fs.readFileSync(dir + 'files/' + file + '-normal.woff2').toString('base64') +
    ") format('woff2')}\n";
  licenses += name + '\n' + read(dir + 'LICENSE') + '\n';
}
licenses += read('node_modules/lucide-static/LICENSE');
let html = read('src/page.html')
  .replace('/*FONTS*/', () => css)
  .replace('/*CSS*/', () => read('src/style.css'))
  .replace('/*APP*/', () =>
    ['design', 'library', 'board', 'editor', 'teaching', 'studio']
      .map((file) => read('src/' + file + '.js'))
      .join('\n'),
  )
  .replaceAll(/\[icon:([a-z0-9-]+)\]/g, (_, n) =>
    read('node_modules/lucide-static/icons/' + n + '.svg')
      .replace(/<!--[\s\S]*?-->/, '')
      .replace('<svg', '<svg aria-hidden="true"')
      .trim()
      .split('\n')
      .join(' '),
  )
  .replace(
    '<!--License-->',
    () =>
      '<template id="licenses">' + licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</template>',
  );
fs.writeFileSync('public/index.html', html);
