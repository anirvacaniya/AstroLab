// Unified Node Test Runner for AstroLab.
// Usage:
//   node tests/run.cjs         -> fast core suites (~20s)
//   node tests/run.cjs --all   -> core + 16-case regression + 2016-case SHA-256 grid
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const full = process.argv.includes('--all');
const suites = [
  'tests/correctness.cjs',
  'tests/numerics.cjs',
  'tests/profections.cjs',
  'tests/pattern.cjs',
  'tests/westAnnual.cjs',
  'tests/exports.cjs',
  'tests/experiment.cjs',
  ...(full ? ['tests/regression.cjs', 'tests/grid.cjs'] : []),
];

const t0 = Date.now();
for (const file of suites) {
  console.log(`\n=== ${file} ===`);
  execFileSync(process.execPath, [file], { cwd: root, stdio: 'inherit' });
}
console.log(`\nALL ${suites.length} TEST SUITES PASSED in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
