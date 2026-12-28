const fs = require('fs'),
  vm = require('vm');
for (const [, src] of fs.readFileSync('index.html', 'utf8').matchAll(/<script src="(js\/[\w.]+)\?/g))
  vm.runInThisContext(fs.readFileSync(src, 'utf8'), { filename: src });
const input = {
  name: '',
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  second: 0,
  lat: 35,
  lon: 120,
  tz: 8,
  gender: 'M',
};
const d = MultiSystemApp.computeAll(input),
  R = AstroReport,
  c = R.context(d, { year: 2026, month: 2, day: 15, minutes: 15 });
module.exports = { R, c, d, input };
