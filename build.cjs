// Build self-contained single-file AstroLab.html from index.html + css/style.css + js/*.js
const fs = require('fs');
const path = require('path');

const rootDir = __dirname;
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

const css = fs.readFileSync(path.join(rootDir, 'css/style.css'), 'utf8').replace(/<\/(style)(?=[\s/>])/gi, '<\\/$1');
html = html.replace(/<link rel="stylesheet" href="css\/style\.css(?:\?[^"]*)?"\s*\/?>/, () => `<style>\n${css}\n</style>`);

let count = 0;
html = html.replace(/<script([^>]*)\ssrc="([^"]+)"([^>]*)><\/script>/g, (_, a, src, b) => {
  count++;
  const filePath = path.resolve(rootDir, src.split('?')[0]);
  const code = fs.readFileSync(filePath, 'utf8').replace(/<\/(script)(?=[\s/>])/gi, '<\\/$1');
  return `<script${a}${b}>\n${code}\n</script>`;
});

if (count !== 25) throw new Error(`Expected 25 inlined scripts, got ${count}`);
const outsideCode = html
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
if (/<script[^>]+src=|<link[^>]+rel="stylesheet"/i.test(outsideCode)) {
  throw new Error('Residual external script or stylesheet tag found in single-file bundle');
}

if (!html.includes('rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,') ||
    !html.includes('href="data:image/svg+xml,')) {
  throw new Error('Missing offline favicon. Run node sync-icons.cjs first.');
}

const outPath = path.join(rootDir, 'AstroLab.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath}: ${count} scripts inlined, ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
