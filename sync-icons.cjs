const fs = require('node:fs');
const icon = name => fs.readFileSync('assets/'+name+'.svg','utf8').trim();
const logo = icon('logo').replace('role="img" aria-label="AstroLab"', 'class="brand-mark" aria-hidden="true"');
// Use the masthead mark as the only source of truth for the browser icon.
const favicon=icon('logo').replace('0 0 96 96','-8 -8 112 112')
  .replace('</defs>','</defs>\n  <rect x="-8" y="-8" width="112" height="112" rx="25" fill="#f1efff"/>');
fs.writeFileSync('assets/favicon.svg',favicon+'\n');
// PNG fallbacks for standalone viewers without SVG favicon support.
// Only artwork updates need sharp. The offline build uses the inlined icons.
async function syncIcons() {
  const sharp = require('sharp');
  const png = async size => (await sharp(Buffer.from(favicon), {density:240})
    .resize(size,size).png().toBuffer()).toString('base64');
  const icons = [
    '<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,'+encodeURIComponent(favicon)+'">',
    '<link rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,'+await png(64)+'">',
    '<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,'+await png(180)+'">'
  ];
  const html = fs.readFileSync('index.html','utf8')
    .replace(/(?:  <link rel="(?:icon|apple-touch-icon)" [^>]*>\n)+/,icons.map(tag=>'  '+tag+'\n').join(''))
    .replace(/<svg [^>]*class="brand-mark"[^>]*>[\s\S]*?<\/svg>/,logo);
  fs.writeFileSync('index.html',html);
}
syncIcons().catch(err=>{console.error(err);process.exitCode=1;});
