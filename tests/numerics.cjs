const { R, c, d, input } = require('./boot.cjs'),
  assert = require('node:assert/strict'),
  fs = require('fs');
const { N, dist, diff, E, grid, track, root } = R;
const close = (a, b, tol, label = '') =>
  assert(Math.abs(a - b) < tol, label + ' ' + a + ' ' + b + ' tol ' + tol);
assert.equal(dist(359, 1), 2);
assert.deepEqual(track([0, 1, 2], (x) => N(359 + x)).hits(0), [1]);
assert.deepEqual(track([0, 1, 2], (x) => N(1 - x)).hits(0), [1]);
assert.equal(track([0, 1], (x) => 179 + 2 * x).hits(0).length, 0);
assert.equal(track([0, 1], (x) => 359 + x).hits(0).length, 0);
assert.deepEqual(track([0, 1, 2], (x) => N(1 - 2 * Math.abs(x - 1))).hits(0), [0.5, 1.5]);
for (const [n, shape] of [
  ['大三角', [0, 120, 240]],
  ['大十字', [0, 90, 180, 270]],
  ['T 三角', [0, 90, 270]],
  ['风筝', [0, 60, 180, 300]],
  ['Yod', [0, 150, 210]],
  ['神秘矩形', [0, 60, 180, 240]],
  ['小三角', [0, 60, 300]],
  ['摇篮', [0, 60, 120, 180]],
]) {
  assert(R.patterns([...shape, ...Array(10 - shape.length).fill(31)]).some((r) => r[0] === n + ' 完整'));
}
const r = R.build(d, { year: 2026, month: 2, minutes: 15 });
const parse = (s) => {
  const [y, m, d, h, i, sec] = s.split(/[- :]/).map(Number);
  return c.jd(y, m, d, h + i / 60 + sec / 3600);
};
let count = 0,
  worst = 0,
  orbs = 0,
  precise = 0;
const q = r.parts.qizheng,
  w = r.parts.western;
const qn = '日月水金火木土计罗孛气命',
  qL = [...d.qizheng.bodies11.map((x) => x.lon), c.hp.asc];
const qAt = (k, t) =>
  k === 10
    ? N(230.5 + 0.0352003219 * (t - 2442485.166667))
    : N(E.calcBody(t, [0, 1, 2, 3, 4, 5, 6, 11, 11, 12][k]).lon + (k === 8 ? 180 : 0));
for (const x of q.split('### 流曜过本命十一曜')[1].split('\n').slice(5)) {
  const [, time, f, t] = x.split('|').map((a) => a.trim());
  if (!time || !time.match(/^2026/)) continue;
  const k = qn.indexOf(f),
    v = dist(qAt(k, parse(time)), qL[qn.indexOf(t)]);
  close(v, 0, k === 1 ? 0.00011 : 0.00003, x);
  worst = Math.max(worst, v);
  count++;
}
assert(count > 100);
console.log('fixed crossings', count, 'max residual deg', worst);
const aNames = [...R.planets, 'ASC', 'MC', 'DSC', 'IC'],
  targets = [...c.natal, ...c.axes];
for (const x of w.split('### 行运全表')[1].split('\n')) {
  const [, tag, aim, a, b, e] = x.split('|').map((a) => a.trim());
  if (!tag?.includes(' · ')) continue;
  const [p, angle, name] = tag.split(' '),
    k = aNames.indexOf(p),
    j = aNames.indexOf(name);
  const f = (t) => Math.abs(dist(E.calcBody(parse(t), k).lon, targets[j]) - parseFloat(angle));
  if (!a.includes('截入')) {
    close(f(a), 1, 0.00011, x);
    orbs++;
  }
  if (!e.includes('截止')) {
    close(f(e), 1, 0.00011, x);
    orbs++;
  }
  if (b !== '—')
    for (const t of b.split('、')) {
      close(f(t.slice(0, 19)), 0, 0.00011, x);
      precise++;
    }
}
console.log('western exact hits', precise, 'orb boundaries', orbs);
assert(precise > 1300 && orbs > 2600);
const repeat = R.transitWindows(c, 6, c.natal[0], 90);
assert.equal(repeat.length, 2);
assert.equal(repeat[0].exact.length, 1);
assert.equal(repeat[1].exact.length, 1);
assert(E.calcBody(repeat[0].exact[0], 6).speed > 0 && E.calcBody(repeat[1].exact[0], 6).speed < 0);
let delta = 0;
for (const [angle, name, m] of BaZiEngine.JIE_DEFS) {
  const start = c.jd(2026, m, 1),
    j = E.findSolarTerm(start + 4, angle);
  const check = Astronomy.SearchSunLongitude(angle, start - 2451545, 12).ut + 2451545;
  const gap = Math.abs(j - check) * 86400;
  delta = Math.max(gap, delta);
  close(gap, 0, 125, name);
  const pillars = (t) => BaZiEngine.calculate(c.at(t)).pillars.map((x) => x.gz);
  const a = pillars(j - 2 / 86400),
    b = pillars(j + 2 / 86400);
  assert.notEqual(a[1], b[1]);
  assert.equal(a[0] !== b[0], name === '立春');
}
console.log('12 solar terms compared to SearchSunLongitude max sec', delta);
for (const [a, b] of [
  [1, 0],
  [15, 0],
  [16, 1],
  [29, 1],
]) {
  const t = E.julday(2023, 3, 22, 12) + a - 1;
  const { year, month, day } = E.revjul(t);
  const x = ZiWeiEngine.calculate({ ...input, year, month, day }, { facts: true });
  assert.equal(x.facts.lm, 2 + b);
}
assert.equal(E.solarToLunar(2026, 2, 17).lunarDay, 1);
assert.equal(E.solarToLunar(2026, 2, 17).lunarMonth, 1);
for (const t of ['2026-01-01 00:00:00', '2026-12-31 23:59:59']) assert.equal(c.date(parse(t)), t);
assert.equal(c.date(parse('2026-12-31 23:59:59') + 1 / 86400), '2027-01-01 00:00:00');
const zi = { ...input, hour: 23, minute: 50 };
const B = BaZiEngine.calculate;
assert.notEqual(B(zi).pillars[2].gz, B(zi, { midnight: true }).pillars[2].gz);
assert.equal(B(zi).pillars[2].gz, B({ ...input, day: 2, hour: 0 }).pillars[2].gz);
const noGap = (text, yearStart = c.start, yearEnd = c.end) => {
  const windows = [
    ...text.matchAll(/(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) → (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/g),
  ].map((x) => [parse(x[1]), parse(x[2])]);
  assert(windows.length > 0);
  assert.equal(windows[0][0], yearStart);
  assert.equal(windows.at(-1)[1], yearEnd);
  windows.forEach(([a, b], j) => {
    assert(b > a);
    if (j) assert.equal(a, windows[j - 1][1]);
  });
};
noGap(r.parts.bazi.split('### 节令流月')[1].split('### ')[0]);
noGap(r.parts.vedic.split('### 运限交集')[1].split('### ')[0]);
for (const line of r.scan.split('\n').filter((x) => x.startsWith('| 01-01'))) {
  const [, stamp, k, desc] = line.split('|').map((a) => a.trim());
  const t = parse('2000-' + stamp);
  const field = (t) => {
    const x = MultiSystemApp.computeAll(c.at(t));
    if (k.startsWith('印占本命上升')) return R.S[R.sign(x.vedic.d1Rows[0].lahLon)];
    if (k.startsWith('印占 D'))
      return x.vedic.vargaTable.find((r) => r.vKey === 'D-' + k.match(/\d+/)[0]).cells.As;
    if (k === '印占首运主') return x.vedic.vimshottari[0].lord;
    if (k === '西占上升') return R.S[R.sign(x.western.angleRows[0].lon)];
    if (k.startsWith('八字')) return x.bazi.pillars.slice(0, 4).find((p) => '八字' + p.title === k)?.gz;
    if (k === '紫微命宫') return x.ziwei.meta.lunarOutOfRange ? '表外未算' : x.ziwei.meta.mingGong;
    if (k === '紫微身宫') return x.ziwei.meta.lunarOutOfRange ? '表外未算' : x.ziwei.meta.shenGong;
    if (k === '紫微局') return x.ziwei.meta.lunarOutOfRange ? '表外未算' : x.ziwei.meta.bureauName;
    if (k === '七政命宿')
      return QiZhengEngine.locateMansion(x.western.angleRows[0].lon, x.qizheng.mansions).name;
    if (k === '七政身宿') return x.qizheng.bodies11[1].shortXiu.split(' ')[0];
    if (k === '七政昼夜') return x.qizheng.meta.sectSummary.startsWith('昼') ? '昼生' : '夜生';
    return x.western.planetRows[R.planets.indexOf(k.slice(2))].hp;
  };
  assert.equal(field(t - 1 / 86400) + ' → ' + field(t), desc);
}
console.log('numerical checks passed');
