const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const icon = name => fs.readFileSync(path.join(root, 'assets', name + '.svg'), 'utf8').trim();
const logo = icon('logo').replace('role="img" aria-label="AstroLab"', 'class="brand-mark" aria-hidden="true"');
// Use the masthead mark as the only source of truth for the browser icon.
const favicon = icon('logo').replace('0 0 96 96', '-8 -8 112 112')
  .replace('</defs>', '</defs>\n  <rect x="-8" y="-8" width="112" height="112" rx="25" fill="#f1efff"/>');
// PNG fallbacks for standalone viewers without SVG favicon support.
// Only artwork updates need sharp. The offline build uses the inlined icons.
async function syncIcons() {
  const sharp = require('sharp');
  const png = async size => (await sharp(Buffer.from(favicon), { density: 240 })
    .resize(size, size).png().toBuffer()).toString('base64');
  const icons = [
    '<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,' + encodeURIComponent(favicon) + '">',
    '<link rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,' + await png(64) + '">',
    '<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,' + await png(180) + '">'
  ];
  const htmlPath = path.join(root, 'index.html');
  const orig = fs.readFileSync(htmlPath, 'utf8');
  const iconRe = /(?:  <link rel="(?:icon|apple-touch-icon)" [^>]*>\r?\n)+/;
  const logoRe = /<svg [^>]*class="brand-mark"[^>]*>[\s\S]*?<\/svg>/;
  if (!iconRe.test(orig)) throw new Error('Could not find favicon link block in index.html');
  if (!logoRe.test(orig)) throw new Error('Could not find brand-mark SVG in index.html');
  const eol = orig.includes('\r\n') ? '\r\n' : '\n';
  const html = orig
    .replace(iconRe, icons.map(tag => '  ' + tag + eol).join(''))
    .replace(logoRe, logo);
  fs.writeFileSync(path.join(root, 'assets', 'favicon.svg'), favicon + '\n');
  fs.writeFileSync(htmlPath, html);
}
syncIcons().catch(err => { console.error(err); process.exitCode = 1; });
