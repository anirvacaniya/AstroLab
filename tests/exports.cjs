// Consolidated Export & Scope Test Suite:
// Covers legacy scope isolation, V2 AI-compact & archive caching, YAML escaping,
// daily toggles, cross-table consistency (Vedic/West/BaZi/ZiWei/QiZheng), and ZIP integrity.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { R, d, input } = require('./boot.cjs');

const M = MultiSystemExporter;
const V = AstroExporterV2;
const keys = ['vedic', 'western', 'bazi', 'ziwei', 'qizheng'];
const make = (overrides) => MultiSystemApp.computeAll({ ...input, ...overrides });

function rows(text, heading) {
  const lines = text.split('\n');
  const i = lines.findIndex((x) => x.includes(heading));
  if (i < 0) return [];
  const first = lines.findIndex((x, j) => j >= i && x.startsWith('| '));
  if (first < 0) return [];
  const out = [];
  for (let k = first + 2; k < lines.length && lines[k].startsWith('| '); k++) {
    out.push(lines[k].slice(1, -1).split(/(?<!\\)\|/).map((x) => x.trim()));
  }
  return out;
}

function validMarkdownShape(s) {
  let width = 0;
  for (const line of s.split('\n')) {
    if (!line.startsWith('|')) { width = 0; continue; }
    const count = line.split(/(?<!\\)\|/).length;
    if (width && width !== count) return false;
    width = count;
  }
  return !/undefined|NaN|Infinity|Invalid Date|\[object Object\]/.test(s);
}

// ---------------------------------------------------------------------------
// 1. Legacy Scope, Cycle Tables, Copy, ZIP & Workspace Isolation
// ---------------------------------------------------------------------------
{
  const snapBefore = JSON.stringify(d);
  const annualMarks = ['Varshaphala 年盘', '太阳与月亮返照', '节令流月与四层作用', '斗君流月', '流曜与移动限度交会'];
  const yearTables = ['逐年小限与法达', '年流年干支、十神、刑冲合害与神煞', '一百零三年逐年流年', '小限与流年太岁十二宫轮值'];
  const cycles = ['Vimshottari 三限全表', '古希腊黄道释放法全周期表', '九步大运干支', '十二大限十大运曜', '全周期十二宫行限总表'];
  const opts = { year: 2026, month: 2, day: 15 };
  const merged = (o) => M.getAllMergedMdFile(d, o).content;
  const compact = merged(opts), files = M.getAllMdFiles(d, opts);
  const highlights = (s) => s.split('#### 行运重点窗口\n')[1].split('\n####')[0].split('\n<a id=')[0].trim();

  assert(!/年度交会索引|专题年份|#astro-year|行运全表|选年|运主参与|斗君流月|流日 · 当地正午|流时日期|明细范围/.test(compact));
  assert(compact.includes('出生后首次过宫与过宿') && compact.includes('法达完整周期'));
  const fir = compact.split('#### 法达完整周期')[1].split('\n####')[0];
  assert.equal(fir.match(/^.* → .*$/gm).length, 51);
  assert.equal((fir.match(/北交|南交/g) || []).length, 2);
  assert(highlights(files[1].content).includes('21年总命中'));

  const shifted = M.getAllMdFiles(d, { year: 2027 });
  for (const [i, k] of keys.entries()) {
    assert(compact.includes(cycles[i]) && files[i].content.includes(cycles[i]), k);
    assert(!compact.includes(annualMarks[i]));
    if (k !== 'western') assert(files[i].content === shifted[i].content && files[i].filename === shifted[i].filename, k);
    const choice = { ...opts, annual: [k], yearTables: false };
    const doc = merged(choice), single = M.getSelectedMdFile(d, { ...choice, system: k });
    assert(!doc.includes('行运全表') && doc.includes('年度交会索引') && !doc.includes('同日触发与窗口起点'));
    assert(single.content.includes(annualMarks[i]) && !single.content.includes('年度交会索引'));
    const group = M.getAllMdFiles(d, choice), base = M.getAllMdFiles(d, { ...opts, yearTables: false });
    for (const [j, mark] of annualMarks.entries()) {
      assert.equal(doc.includes(mark), i === j, k);
      if (i !== j) assert(base[j].content === group[j].content, keys[j] + ' changed when choosing ' + k);
    }
    assert(!doc.includes('运主参与'));
    assert.equal(doc.includes('选年区间'), i === 4);
    assert.equal(doc.includes('选年运柱不同'), i === 2);
    if (i >= 2) assert(doc.includes(['2026 年流年十神', '2026 年小限、流曜', '2026 年小限与太岁'][i - 2]));
    for (const name of yearTables) assert(!doc.includes(name));
  }

  const noYrTbl = merged({ ...opts, yearTables: false });
  for (const mark of yearTables) assert(compact.includes(mark) && !noYrTbl.includes(mark));
  for (const ann of [undefined, [], ['bazi'], ['vedic', 'ziwei', 'qizheng']]) {
    const extra = { ...opts, annual: ann, fullTransits: true };
    assert(!merged(extra).includes('行运全表'));
    assert(!M.getSingleMdFile(d, 'western', extra).content.includes('行运全表'));
    assert(!Buffer.from(M.getAllMdZip(d, extra).bytes).includes('行运全表'));
  }

  const selected = { ...opts, annual: ['western'], fullTransits: true };
  const transit = M.getSingleMdFile(d, 'western', selected).content;
  assert(transit.includes('#### 行运全表 · 2026 年') && transit.includes(annualMarks[1]));
  assert.equal(highlights(transit), highlights(M.getSingleMdFile(d, 'western', { ...opts, annual: ['western'] }).content));
  assert(merged(selected).includes('#### 行运全表 · 2026 年'));
  assert(Buffer.from(M.getAllMdZip(d, selected).bytes).includes(transit));

  const all = merged({ ...opts, annual: true });
  assert(!all.includes('行运全表') && annualMarks.every((t) => all.includes(t)));
  assert(M.getWorkspace(d, opts).files.western.content.includes('行运全表'));

  const zip = Buffer.from(M.getAllMdZip(d, opts).bytes);
  for (const file of files) assert(zip.includes(file.content));
  assert(!zip.includes('行运全表'));
  assert.deepEqual(JSON.stringify(d), snapBefore);
  console.log('[OK] Scope isolation, cycle tables, ZIP & workspace checks passed');
}

// ---------------------------------------------------------------------------
// 2. V2 AI-Compact & Modern Archive Checks (Caches, YAML, Boundaries, Daily)
// ---------------------------------------------------------------------------
{
  const opts = { year: 2026, annual: keys, daily: [], west: { period: 'civil' }, yearTables: true };
  const ai = (chart, year = 2026) => V.buildAiCompactMd(chart, { year }).content;
  const full = (chart, options = {}) => V.buildFastMergedMd(chart, { ...opts, ...options }).content;

  // 2.1 Seconds-level cache isolation in charts_interactive.js + exporter_v2.js
  const baseAi = ai(d);
  const altered = make({ second: 59 });
  const hotAi = ai(altered);
  const sandbox = { AstroReport: R, AstroCommon, AstroEphem };
  vm.runInNewContext(fs.readFileSync('js/charts_interactive.js', 'utf8'), sandbox);
  const cold = sandbox.AstroLabCharts.scanOuterTransitsFast(altered, 2026);
  const aiTrRows = rows(hotAi, '### 2.4 ');
  const expTrRows = cold.map((r) => [
    r.planet, r.aspName, r.targetPt, `${r.start} ~ ${r.end}`,
    r.exactDates.length ? r.exactDates.join('、') : '仅入容许度（未精确）',
  ]);
  assert.equal(JSON.stringify(aiTrRows), JSON.stringify(expTrRows), 'Seconds change must not reuse stale outer-transit cache');

  // 2.2 Location name cache invalidation
  const locA = make({ name: '样本', locationName: '甲地' });
  const locB = make({ name: '样本', locationName: '乙地' });
  ai(locA); full(locA);
  assert(ai(locB).includes('乙地'), 'AI compact must update on locationName change');
  assert(full(locB).includes('乙地'), 'Merged archive must update on locationName change');

  // 2.3 ZiWei out-of-lunar-range warning in AI compact
  const outside = make({ year: 1850, month: 6, day: 18 });
  assert(outside.ziwei.meta.lunarOutOfRange);
  const outAi = ai(outside, 1870);
  assert(/公历近似|超出农历|农历表外/.test(outAi), 'AI compact must warn on ZiWei lunarOutOfRange');

  // 2.4 Western profection window covers Jan 1 of first year
  const mid = make({ month: 6, day: 18 });
  const firstProf = rows(ai(mid), '### 2.6 ')[0];
  assert(firstProf && firstProf[1].slice(0, 10) <= '2016-01-01', 'Profection table must cover window start');

  // 2.5 YAML escaping (backslashes) + true_solar_time present
  const literal = 'Q\\q';
  const escAi = ai(make({ name: literal }));
  const nameLine = escAi.split('\n').find((x) => x.startsWith('name: '));
  assert.equal(nameLine, 'name: ' + JSON.stringify(literal));
  assert(escAi.includes('true_solar_time: '), 'YAML frontmatter must include true_solar_time');

  // 2.6 Vedic birth-year PD positive days & SD clipped duration consistency
  const birthChart = make({ year: 2023, month: 4, day: 10 });
  const birthDoc = full(birthChart, { year: 2023, annual: ['vedic'], daily: ['vedic'] });
  const pd = rows(birthDoc, '| MD / AD / PD |');
  const sd = rows(birthDoc, '| MD/AD/PD/SD |');
  assert(pd.length && pd.every((x) => Number(x[2]) > 0), 'Birth-year PD days must be positive');
  assert(sd.length && sd.every((r) => {
    const [a, b] = r[1].split(' ~ ').map((x) => Date.parse(x));
    return Math.abs((b - a) / 86400000 - Number(r[2])) < 1.1;
  }), 'SD duration must match clipped dates');

  // 2.7 Full-year shape, 365/366 daily BaZi & ZiWei continuity, and ±10y window parity
  const daily = full(d, { daily: keys });
  const leap = full(d, { year: 2024, west:{location:{lat:35,lon:120,tz:8}}, daily: keys });
  const annualDoc = full(d);
  const natalDoc = full(d, { annual: [] });
  assert([baseAi, natalDoc, annualDoc, daily, leap].every(validMarkdownShape), 'Invalid values or ragged table');
  assert(annualDoc.includes('前后 10 年（2016–2036，共 21 年') && baseAi.includes('前后 10 年（2016–2036，共 21 年'));

  for (const [doc, y, count] of [[daily, 2026, 365], [leap, 2024, 366]]) {
    for (const title of ['全年流日 · 逐日干支', '全年流日 · 逐日命宫']) {
      const dates = rows(doc, title).map((x) => x[0]);
      assert.equal(dates.length, count, `${y} ${title} expected ${count} days`);
      assert(dates.every((x, i) => x === new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(0, 10)));
    }
  }

  // 2.8 Vedic Punarvasu sign-boundary split & Masaphala Muntha alignment
  const jupNaks = rows(annualDoc, '慢星与交点过境换宿').filter((r) => r[0] === '木星');
  assert(jupNaks.some((r) => r[1].includes('井宿（双子 H4）')) && jupNaks.some((r) => r[1].includes('井宿（巨蟹 H5）')));
  const vMuntha = daily.split('Varshaphala 年盘')[1].match(/Muntha ([^\s]+) VH/)[1];
  const masaRow1 = rows(daily, '十二个月 Masaphala')[0];
  assert(masaRow1 && masaRow1[3].startsWith(vMuntha + ' H'), 'Masaphala Month 1 Muntha must match Varshaphala');

  // 2.9 BaZi seasonState (旺相死囚休) & ShenSha parity with BaZiEngine
  const dmStem = d.bazi.pillars[2].gz[0];
  const EL = { 甲: 0, 乙: 0, 丙: 1, 丁: 1, 戊: 2, 己: 2, 庚: 3, 辛: 3, 壬: 4, 癸: 4 };
  const BR_EL = { 寅: 0, 卯: 0, 巳: 1, 午: 1, 辰: 2, 戌: 2, 丑: 2, 未: 2, 申: 3, 酉: 3, 亥: 4, 子: 4 };
  const EXPECT = ['旺（当令）', '相（得生）', '死（受克）', '囚（耗力）', '休（泄气）'];
  for (const r of rows(annualDoc, '二十四节气精确交节与月令旺衰')) {
    assert.equal(r[4], EXPECT[((EL[dmStem] - BR_EL[r[3][1]]) % 5 + 5) % 5]);
  }
  const bzGui = make({ day: 6 });
  const moYrBranches = rows(full(bzGui, { annual: ['bazi'] }), '当年流月神煞与月令分段')
    .filter((x) => x.at(-1).includes('羊刃')).map((x) => x[2][1]);
  const yrYrBranches = [...new Set(bzGui.bazi.liuNianRows.filter((x) => x.shensha.includes('羊刃')).map((x) => x.gz[1]))];
  assert.deepEqual([...new Set(moYrBranches)], yrYrBranches, 'BaZi monthly YangRen must match annual engine');

  // 2.10 QiZheng dynamic mansion drift & 12-palace crossings
  const ctx = R.context(d, { year: 2026 });
  const moon = ctx.orbit(1);
  const drift = 50.288 / 3600 / 365.25;
  const relMoon = R.track(moon.times, (t) => R.N(moon.fn(t) - drift * (t - ctx.birth)));
  const firstBi = relMoon.hits(d.qizheng.mansions.find((m) => m.name === '毕月').startLon)[0];
  const qiTable = rows(daily, '全年太阴逐宿过宫');
  const biRow = qiTable.find((x) => x[1] === '入宿' && x[2] === '毕月');
  assert.equal(biRow?.[0], ctx.date(firstBi), 'QiZheng mansion ingress must use event-time drift');
  const palaceCrossings = R.range(12).flatMap((i) => moon.hits(i * 30));
  assert.equal(qiTable.filter((x) => x[1] === '过宫').length, palaceCrossings.length);

  // 2.11 Western Lunar Return dynamic count (14 in 2024) & untruncated ASC/MC tight aspects (2029)
  const lr24 = rows(leap, '月亮返照 · ');
  assert.equal(lr24.length, 14);
  assert(!leap.includes('月亮返照 · 十三期'));
  const y29 = full(d, { year: 2029, west:{location:{lat:35,lon:120,tz:8}}, annual: ['western'], daily: ['western'] });
  const lr29 = rows(y29, '月亮返照 · ').find((x) => x[0].startsWith('2029-10-09'));
  assert(lr29 && /ASC[:：]木星 0°/.test(lr29.at(-1)) && /MC[:：]ASC 90°/.test(lr29.at(-1)));

  // 2.12 Per-system daily isolation + single/ZIP/merged consistency
  const dailyMarks = ['个月 Masaphala', '行运 · 九星换座', '全年流日 · 逐日干支', '全年流日 · 逐日命宫', '全年太阴逐宿'];
  for (const [j, k] of keys.entries()) {
    const o = { ...opts, daily: [k] };
    const pack = V.buildFastArchiveFiles(d, o);
    const bytes = Buffer.from(pack.zip.bytes);
    assert(dailyMarks.every((mark, i) => pack.merged.content.includes(mark) === (i === j)), `Daily isolation failed: ${k}`);
    assert.equal(pack.files.length, 5);
    const directZip=V.buildFastZip(d,o);
    for(const [index,file] of pack.files.entries()){
      assert.equal(file.filename,V.buildFastSingleMd(d,keys[index],o).filename);
      assert.equal(file.filename.endsWith('_日级.md'),index===j);
      for (const zip of [pack.zip,directZip]){
        const path=zip.filename.slice(0,-4)+'/'+file.filename;
        assert(Buffer.from(zip.bytes).includes(Buffer.from(path)),path);
      }
    }
    assert(pack.files.every((f, i) => bytes.includes(f.content) && V.buildFastSingleMd(d, keys[i], o).content === f.content));
    assert.equal(pack.merged.content, full(d, o));
  }

  // 2.13 Executive 0.1 summary boundaries & coverage checks (QiZheng DongWei, Jan-1 profection, Vimshottari handover, pre-birth, late/polar/lunar-range)
  const summaryRow = (txt, sys) => {
    const blk = txt.split('### 0.1 ')[1]?.split('## 1.')[0] || '';
    const line = blk.split('\n').find((x) => x.startsWith('| ' + sys + ' |'));
    assert(line, 'Missing 0.1 summary row for ' + sys);
    return line.split('|').map((x) => x.trim()).slice(1, -1);
  };
  const qiSum = summaryRow(baseAi, '七政四余');
  const qiLim = d.qizheng.dongWeiLimits.find((x) => x.dateStr.split(' ~ ')[0] <= '2026-07-01' && x.dateStr.split(' ~ ')[1] > '2026-07-01');
  assert(qiSum[2].includes(qiLim.house), 'QiZheng summary must list active DongWei house');
  const westSum = summaryRow(baseAi, '西方占星');
  assert(westSum[2].includes('25岁') && westSum[2].includes('26岁'), 'Jan-1 noon birthday must include both old & new profection ages');
  const v2087 = summaryRow(ai(make({ day: 2 }), 2087), '印度占星');
  assert(/Mars-Jup/.test(v2087[2]), 'July-1 Vimshottari handover must include new segment');
  const preBirthSum = summaryRow(ai(d, 1999), '印度占星');
  assert(preBirthSum[2].includes('出生前') && preBirthSum[3].includes('出生前'));
  const lateAi = ai(d, 2145);
  assert(['西方占星', '四柱八字', '紫微斗数', '七政四余'].every((k) => summaryRow(lateAi, k)[3] !== '完整'));
  const farZw = summaryRow(ai(make({ year: 2070 }), 2120), '紫微斗数');
  assert(farZw[3] !== '完整' && farZw[3].includes('农历表'));
  assert(!outAi.includes('1900–2100'), 'Lunar table range wording must say 1900–2115');
  const polarAi = ai(make({ month: 6, day: 21, lat: 90 }), 2026);
  assert(/回退/.test(polarAi) && /06:00.{0,5}18:00/.test(polarAi), 'Polar house fallback & sunrise approximation notes must appear');

  // 2.14 Review-4 checks: Lahiri vs True Citra sensitivity, birth-year 0.1 pruning, annual all-10-planet transits (Venus), uncertainty 0.2, annual TOC anchor
  const critLah = make({ hour: 1, minute: 16, second: 45, uncertaintyMinutes: 1 });
  const critRep = R.build(critLah, { year: 2026, annual: [], daily: [], minutes: 1 });
  assert(critRep.scans.vedic.includes('印占本命上升（Lahiri）'), 'Sensitivity must track Lahiri natal Lagna separately');
  const critAi = ai(critLah, 2026);
  assert(critAi.includes('### 0.2 出生时间误差影响') && critAi.includes('印占本命上升（Lahiri）'), 'AI compact must surface changed critical fields');
  const b2000 = ai(make({ year: 2000, month: 6, day: 18, hour: 15, minute: 25, second: 1 }), 2000);
  assert(!summaryRow(b2000, '紫微斗数')[2].includes('1999'), 'Birth-year summary must not include pre-birth lunar year');
  assert(summaryRow(b2000, '印度占星')[2].includes('2000-06-18起'), 'Birth-year summary must clip Vimshottari display start to birth');
  assert(baseAi.includes('天王星 | 冲 | 金星'), 'AI compact 2.4 must include annual slow-planet transits to Venus');
  assert(annualDoc.includes('[2026 年专题](#astro-western-annual)') && annualDoc.includes('<a id="astro-western-annual"></a>'), 'Archive TOC must link directly to annual topic');

  // 2.15 Review-5 checks: exact sensitivity (11:05 ±5m, 07:08 day/night, 1850 OOR, 1800 truncation, ±60m D60 runs & compact Dasha),
  //      BaZi handover segments (2000-01-09 yr 2001 & 2105), ZiWei 1900/2116 boundaries, birth-year Western tags & cross-year exact, headers/index
  const c1105 = make({ hour: 11, minute: 5, second: 0, uncertaintyMinutes: 5 });
  const s1105 = R.scanSensitivity(c1105, 5);
  assert.equal(s1105.systems.bazi.fields.find((f) => f.key === '八字时柱').baseValue, '戊午');
  assert.equal(s1105.systems.ziwei.fields.find((f) => f.key === '紫微命宫').baseValue, c1105.ziwei.meta.mingGong);
  assert(s1105.systems.bazi.cuts.some((ct) => ct.stamp.endsWith('11:03:07') && ct.change === '丁巳 → 戊午'));
  assert(s1105.systems.ziwei.cuts.some((ct) => ct.stamp.endsWith('11:03:07') && ct.change.includes('辛未') && ct.change.includes('庚午')));

  const c0109 = make({ day: 9 });
  const seg2001 = c0109.bazi.getYearSegments(2001);
  assert.equal(seg2001.segments.length, 3);
  assert.deepEqual(seg2001.segments.map((s) => `${s.dyLabel}/${s.lnGz}`), ['童限/庚辰', '丙子/庚辰', '丙子/辛巳']);
  const seg2105 = c0109.bazi.getYearSegments(2105);
  assert(seg2105.segments.every((s) => s.dyStatus === 'beyond' && s.dyGz === null));
  const ai0109 = ai(c0109, 2001);
  assert(summaryRow(ai0109, '四柱八字')[2].includes('童限/庚辰') && summaryRow(ai0109, '四柱八字')[2].includes('丙子/庚辰') && summaryRow(ai0109, '四柱八字')[2].includes('丙子/辛巳'));
  assert(ai0109.includes('2001 年交接分段'));

  const c0708 = make({ hour: 7, minute: 8, second: 0, uncertaintyMinutes: 5 });
  const ai0708 = ai(c0708, 2026);
  assert(ai0708.includes('七政昼夜') && ai0708.includes('夜生 → 昼生'), '07:08 ±5m must catch QiZheng day/night flip');
  assert(!ai0708.includes('采样内稳定体系'));

  const c1850 = make({ year: 1850, uncertaintyMinutes: 5 });
  const ai1850 = ai(c1850, 1870);
  assert(ai1850.includes('不可评估字段') && ai1850.includes('紫微命宫'), '1850 ZiWei must be marked unassessable');
  assert(!ai1850.split('已检未变字段')[1]?.split('\n')[0]?.includes('紫微'), '1850 ZiWei must not appear as stable');

  const c1800 = make({ year: 1800, month: 1, day: 1, hour: 0, minute: 0, second: 0, uncertaintyMinutes: 5 });
  const ai1800 = ai(c1800, 1800);
  assert(ai1800.includes('前端截断') && ai1800.includes('共 6 个整分钟样本'), '1800-01-01 00:00 ±5m must disclose truncation');

  const c60 = make({ uncertaintyMinutes: 60 });
  const ai60 = ai(c60, 2026);
  assert(ai60.includes('高频变化') && /首 .* → 尾 巨蟹/.test(ai60), '±60m D60 must preserve return to end sign');
  const dashaLine = ai60.split('\n').find((l) => l.includes('首运截止日'));
  assert(dashaLine && dashaLine.length < 220, '首运截止日 must stay compact instead of listing 121 dates');

  const ai1900 = ai(make({ year: 1900, month: 1, day: 31 }), 1900);
  assert(summaryRow(ai1900, '紫微斗数')[1].includes('1900-01-31'), '1900-01-31 CNY must be detected');
  const ai2116 = ai(make({ year: 2070 }), 2116);
  assert(summaryRow(ai2116, '紫微斗数')[2].includes('历表可核实：2116-01-01~2116-02-13') && summaryRow(ai2116, '紫微斗数')[2].includes('表外规则延算'));

  assert(b2000.includes('（出生前）') && b2000.includes('（含出生时刻）'), 'Birth-year Western windows must mark pre-birth & crossing-birth');
  assert(baseAi.includes('本年内未精确（次年精确 2027-01-19）'), 'Cross-year unexact window must note next-year exact date');
  assert(annualDoc.includes('## 1.3 分盘落座总表（含两种 D-2 · True Citra 口径）') && annualDoc.includes('### 流月四化'));
  assert(annualDoc.includes('格内「无命中」') && annualDoc.includes('| 2月 | 无命中 |'));

  // 2.16 ZiWei format audit checks (1.1 dual monthly relation + 流/限/本 order, 1.2 six-axis shared star, 2.3 无主星,
  //      1.3 2120/2116/2102/1850 scope parity, 1.4a raw user parens preservation, 1.4b JSON birthTag/daXianTag/targetBranch)
  const zwMoRows = rows(annualDoc, '### 流月四化');
  assert(zwMoRows[0]?.[5]?.includes('天机→巳（流命宫 / 限父母 / 本兄弟）') && zwMoRows[0][5].includes('叠忌（限）') && zwMoRows[0][5].includes('对冲重忌（年）'), `Monthly SiHua must keep both same-palace & clash tags: ${zwMoRows[0]?.[5]}`);
  assert(annualDoc.includes('| 月段 | 起止日期 | 斗君 | 流月命宫（流 / 限 / 本） |'));
  assert(d.ziwei.sixAxisSummary[5].sharedStars.includes('巨门') && baseAi.includes('同星离心/向心串联：巨门'), 'Six-axis summary must detect shared star 巨门');
  assert(baseAi.includes('生年坐守与同星串联') && annualDoc.includes('生年坐守与同星串联'));
  assert(d.ziwei.daXianRows.some((r) => r.threeFang.includes('无主星')) && d.ziwei.liuNianRows.some((r) => r.col3.includes('无主星')), 'Empty palaces must show 无主星');

  const c2070 = make({ year: 2070 });
  const ai2120 = ai(c2070, 2120);
  assert(summaryRow(ai2120, '紫微斗数')[2].includes('表外规则延算：2120 庚辰') && summaryRow(ai2120, '紫微斗数')[3].includes('流年依规则延算'));
  const zwDaily2120 = V.buildFastSingleMd(c2070, 'ziwei', { year: 2120, annual: ['ziwei'], daily: ['ziwei'] }).content;
  assert(zwDaily2120.includes('2120 年日级未展开：紫微斗数（表外，0 天）') && !zwDaily2120.includes('2120 年展开全年日级'), '2120 ZiWei daily header must not claim full-year expansion');
  const zwDaily2116 = V.buildFastSingleMd(c2070, 'ziwei', { year: 2116, annual: ['ziwei'], daily: ['ziwei'] }).content;
  assert(zwDaily2116.includes('2116 年部分展开日级：紫微斗数（已展开 44 天，2116-01-01~2116-02-13，其余表外）') && !zwDaily2116.includes('2116 年展开全年日级'), '2116 ZiWei daily header must report partial 44-day expansion');

  // Single-month ZiWei scope accuracy (with and without daily:[])
  const zwM211603 = V.buildFastSingleMd(c2070, 'ziwei', { year: 2116, month: 3, day: 5, annual: ['ziwei'] }).content;
  assert(zwM211603.includes('紫微流日 2116-03（表外，0 天）') && zwM211603.includes('紫微流时 2116-03-05（超出历表，未计算）'));
  const zwM211602 = V.buildFastSingleMd(c2070, 'ziwei', { year: 2116, month: 2, day: 20, annual: ['ziwei'] }).content;
  assert(zwM211602.includes('紫微流日 2116-02（已展开 13 天，2116-02-01~2116-02-13，其余表外）') && zwM211602.includes('紫微流时 2116-02-20（超出历表，未计算）'));
  const zwM211602e = V.buildFastSingleMd(c2070, 'ziwei', { year: 2116, month: 2, day: 8, annual: ['ziwei'], daily: [] }).content;
  assert(zwM211602e.includes('紫微流日 2116-02（已展开 13 天，2116-02-01~2116-02-13，其余表外）') && zwM211602e.includes('紫微流时 2116-02-08') && !zwM211602e.includes('紫微流时 2116-02-08（超出历表'));
  const zwM211502e = V.buildFastSingleMd(c2070, 'ziwei', { year: 2115, month: 2, day: 8, annual: ['ziwei'], daily: [] }).content;
  assert(zwM211502e.includes('紫微流日 2115-02（28 天）') && zwM211502e.includes('紫微流时 2115-02-08'));

  const ai2102 = ai(d, 2102);
  assert(summaryRow(ai2102, '紫微斗数')[3].includes('超出 103 行流年附表') && ai2102.includes('### 4.4 流年叠盘与四化（实际收录 2092–2101，103 行附表截至 2101）'));
  const zw1850 = V.buildFastSingleMd(c1850, 'ziwei', { year: 1870, annual: ['ziwei'], daily: ['ziwei'] }).content;
  assert(zw1850.includes('一百零三年逐年流年、小限、子斗、流曜与流年四化全表（公历近似）') && zw1850.includes('1870 年日级未展开：紫微斗数（表外，0 天）'));

  const cParen = make({ name: '陈(小)&甲', locationName: '重庆(主城)' });
  const aiParen = ai(cParen, 2026);
  const singleParen = V.buildFastSingleMd(cParen, 'ziwei', { year: 2026, annual: ['ziwei'], daily: [] }).content;
  assert(aiParen.includes('陈(小)&#38;甲') && !aiParen.includes('陈（小）') && aiParen.includes('重庆(主城)'), 'AI compact must preserve raw parens even with &');
  assert(singleParen.includes('陈(小)&#38;甲') && !singleParen.includes('陈（小）') && singleParen.includes('重庆(主城)'), 'Single MD must preserve raw parens even with &');

  const j2026 = V.buildStructuredJson(d, { year: 2026 }).data;
  const ln2026 = j2026.ziwei.liuNianWindow.find((r) => String(r.yearStr).startsWith('2026'));
  const tjItem = ln2026?.sihuaItems?.find((x) => x.star === '天机');
  assert(tjItem && tjItem.birthTag === null && tjItem.daXianTag === '限忌' && tjItem.targetBranch && ln2026.sihuaItems[3].clashBranch, 'JSON sihuaItems must disambiguate birthTag/daXianTag/targetBranch/clashBranch');

  // 2.17 Source-level full-width parens (no post-processing converter, zero Chinese-context half-width leaks)
  assert.equal(typeof R.normalizeCnParens, 'undefined');
  assert.equal(typeof M.normalizeCnParens, 'undefined');
  for (const [lbl, doc] of [['baseAi', baseAi], ['annualDoc', annualDoc]]) {
    const bodyLines = doc.split('\n');
    let inY = bodyLines[0] === '---';
    for (let i = 0; i < bodyLines.length; i++) {
      if (inY) { if (i > 0 && bodyLines[i] === '---') inY = false; continue; }
      const stripped = bodyLines[i].replace(/\[[^\]]*\]\([^)]*\)|<[^>]+>|`[^`]+`/g, '');
      assert(!/[\u4e00-\u9fa5\]］][ \t]*\([^()]*\)|\([^()]*[\u4e00-\u9fa5][^()]*\)/.test(stripped), `Mixed half-width paren in ${lbl} L${i + 1}: ${bodyLines[i]}`);
    }
  }

  console.log('[OK] V2 AI-compact, caches, YAML, boundaries, 0.1/0.2 summary, TOC, 5-system daily & ZIP checks passed');
}
