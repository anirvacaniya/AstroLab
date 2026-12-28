const fs = require('fs'),
  vm = require('vm');
for (const [, src] of fs.readFileSync('index.html', 'utf8').matchAll(/<script src="(js\/[\w.]+)\?/g))
  vm.runInThisContext(fs.readFileSync(src, 'utf8'), { filename: src });

const crypto = require('crypto'),
  assert = require('assert');
assert(globalThis.Astronomy, 'Astronomy Engine must be loaded');
const writeMode = process.argv.includes('--write');
let n = 0;
const old = writeMode ? [] : fs.readFileSync('tests/objective.sha256', 'utf8').trim().split('\n');
const next = [];
for (const year of [1800, 1900, 1997, 2000, 2024, 2116, 2200])
  for (const [month, day] of [
    [1, 1],
    [3, 20],
    [6, 21],
    [9, 22],
    [12, 21],
    [12, 31],
  ])
    for (const hour of [0, 6, 12, 23])
      for (const [lat, lon, tz] of [
        [35, 120, 8],
        [0, 0, 0],
        [69.65, 18.96, 2],
        [-70, 0, 0],
        [90, 0, 0],
        [-90, 180, 12],
        [27.7, 85.32, 5.75],
        [40, -75, -5],
        [-33.8, 151, 10],
        [66.49, 15, 1],
        [1.87, -157.4, 14],
        [-15, -180, -12],
      ]) {
        const input = {
          year,
          month,
          day,
          hour,
          minute: 0,
          second: 0,
          lat,
          lon,
          tz,
          gender: n % 2 ? 'M' : 'F',
          name: '',
        };
        const d = MultiSystemApp.computeAll(input),
          e = MultiSystemExporter;
        const files = [
          e.getAllMergedMdFile(d, { originalOnly: true }),
          ...e.getAllMdFiles(d, { originalOnly: true }),
        ];
        const digest = crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex');
        if (writeMode) next.push(digest);
        else assert.equal(digest, old[n], JSON.stringify(input));
        n++;
      }
if (writeMode) {
  fs.writeFileSync('tests/objective.sha256', next.join('\n') + '\n');
  console.error(n + ' hashes written');
} else {
  console.error(n + ' cases checked');
}
