const { R, c, input, d } = require('./boot.cjs'),
  assert = require('node:assert/strict'),
  fs = require('fs');
assert(global.Astronomy);
const M = MultiSystemExporter;
const cases = [
  [2000, 1, 1, 12, 0, 35, 120, 8, 2026, 2, 15],
  [1800, 1, 1, 0, 0, -90, 180, 12, 1799, 0, 2],
  [2200, 12, 31, 23, 59, 90, -180, -12, 2320, 12, 3],
  [1900, 1, 31, 0, 0, 0, 0, 0, 1900, 1, 5],
  [2115, 12, 31, 23, 55, 27.7, 85.32, 5.75, 2116, 2, 10],
  [2000, 2, 29, 23, 49, 69.65, 18.96, 2, 2024, 2, 20],
  [2023, 4, 10, 12, 0, 35, 120, 8, 2023, 4, 4],
  [2000, 1, 1, 12, 0, 35, 120, 8, 2008, 3, 4],
  [1998, 12, 31, 23, 59, -33.8, 151, 10, 2025, 7, 60],
  [2025, 2, 3, 22, 8, 31, 120, 8, 2025, 2, 15],
  [2116, 12, 31, 23, 59, -70, 0, 0, 2117, 0, 1],
  [2024, 6, 21, 12, 0, 1.87, -157.4, 14, 2027, 12, 15],
  [1997, 9, 22, 6, 30, 40, -75, -5, 2045, 8, 2],
  [2000, 1, 1, 12, 0, 35, 120, 8, 2000, 0, 1],
  [1980, 5, 5, 23, 0, 22, 114, 8, 1980, 5, 3],
  [2024, 1, 1, 0, 1, 0, 179.99, -12, 2024, 1, 4],
];
for (let n = 0; n < cases.length; n++) {
  const [year, month, day, hour, minute, lat, lon, tz, y, m, error] = cases[n];
  const data = MultiSystemApp.computeAll({
    ...input,
    year,
    month,
    day,
    hour,
    minute,
    lat,
    lon,
    tz,
    gender: n % 2 && n !== 7 ? 'F' : 'M',
  });
  const o = { annual:true, fullTransits:true, yearTables:true, year: y, month: m, minutes: error, day: m === 2 && y === 2024 ? 29 : 1 };
  const before = JSON.stringify(data),
    existing = { originalOnly: true },
    raw = M.getAllMergedMdFile(data, existing).content;
  const f = M.getAllMergedMdFile(data, o),
    s = f.content,
    r = R.build(data, o);
  // Compare the source sequence after mapping its headings to the new hierarchy.
  function formattedSource(original) {
    const stamp = [data.input.hour,data.input.minute,data.input.second||0].map(n=>String(n).padStart(2,'0')).join(':');
    let system = false;
    return original.split('\n').map((line,i)=>{
      if (i===0) return line.replace(stamp.slice(0,5)+' ',stamp+' ');
      if (/^# [一二三四五]、/.test(line)) system=true;
      if (line.startsWith('| **出生公历时间**')) return line.replace(/UTC[+-][0-9.]+/,AstroCommon.utcOffset(data.input.tz));
      return system && line.startsWith('#') ? '#'+line : line;
    }).join('\n');
  }
  const chapterText = text=>text.trim().replace(/^### /gm,'#### ');
  // Original rows must remain in order, including repeats, with the new sections inserted between them.
  function retains(text, original) {
    let offset = 0;
    for (const line of formattedSource(original).split('\n').filter(Boolean)) {
      const next = text.indexOf(line, offset);
      assert(next >= 0, 'missing original line ' + line.slice(0, 70));
      offset = next + line.length;
    }
  }
  retains(s, raw);
  function verifyMarkdown(text){
    assert.equal((text.match(/^# /gm)||[]).length,1);
    assert(!/\n{3,}/.test(text));
    const anchors = Array.from(text.matchAll(/<a id="(astro-[\w-]+)"><\/a>/g),m=>m[1]);
    assert.equal(new Set(anchors).size,anchors.length);
    const targets = Array.from(text.matchAll(/\]\(#(astro-[\w-]+)\)/g),m=>m[1]);
    assert.deepEqual(anchors.slice().sort(),targets.sort());
    let width=0;
    for(const line of text.split('\n')){
      if(!line.startsWith('|')){width=0;continue;}
      const count=line.split(/(?<!\\)\|/).length;
      width ||= count;
      assert.equal(count,width,line.slice(0,60));
    }
    assert(text.includes('专题年份 '+y));
  }
  verifyMarkdown(s);
  assert(s.indexOf('### 0.1 ')<s.indexOf('## 年度交会索引'));
  assert(!s.includes('跨系窗口交集') && !s.includes('# 新增计算'));
  assert.equal((s.match(/^#### 出生时间敏感性$/gm) || []).length, 5);
  assert.equal((s.match(/^## 年度交会索引$/gm) || []).length, 1);
  const merged = s.split(/^## [一二三四五]、/m);
  assert.equal(merged.length, 6);
  const workspace = M.getWorkspace(data, o);
  assert.equal(JSON.stringify(data), before);
  assert(!/undefined|NaN|Infinity|null|Invalid Date/.test(s));
  const files = M.getAllMdFiles(data, o),
    old = M.getAllMdFiles(data, existing);
  for (const [i, [key, part]] of Object.entries(r.parts).entries()) {
    const doc = files[i].content;
    retains(doc, old[i].content);
    verifyMarkdown(doc);
    assert(doc === workspace.files[key].content);
    assert(!/跨系窗口交集|年度交会索引|同日触发与窗口起点/.test(doc));
    assert.equal((doc.match(/^#### 出生时间敏感性$/gm) || []).length, 1);
    assert.equal((doc.match(/\*\*性别\*\*/g) || []).length, 1);
    assert(doc.includes(chapterText(r.scans[key])) && merged[i + 1].includes(chapterText(r.scans[key])));
    for (const chapter of part.split(/(?=^### )/m)) {
      assert(doc.includes(chapterText(chapter)), key + ' single');
      assert(merged[i + 1].includes(chapterText(chapter)), key + ' merged');
    }
    for (const other of Object.keys(r.parts)) {
      if (other !== key) assert(!doc.includes(chapterText(r.scans[other])));
    }
    assert.equal(files[i].content, M.getSingleMdFile(data, key, o).content);
  }
  for (const marker of [
    '### 行运全表',
    '### 通根与透干',
    '### 十一曜 55 对',
    '### 运限交集',
    '### 黄道释放 L3 / L4',
    '### 临界点复算',
    '### 同日触发与窗口起点',
  ])
    assert(s.includes(marker));
  assert.equal(
    r.parts.qizheng
      .split('### 十一曜 55 对')[1]
      .split('### 留逆')[0]
      .split('\n')
      .filter((x) => x.startsWith('|')).length,
    57
  );
  assert.equal(
    r.parts.bazi
      .split('### 节令流月与四层作用')[1]
      .split('\n###')[0]
      .split('\n')
      .filter((x) => /^\| (大雪|立春|惊蛰|寒露|小暑|立夏|立秋|立冬|白露|清明|芒种|小寒) /.test(x)).length,
    12
  );
  for (const [, a, b] of s.matchAll(/(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) → (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/g))
    assert(a <= b, a + ' ' + b);
  if (n === 0) {
    for (const str of [
      '31 个整分钟',
      '天蝎 → 射手 → 摩羯 → 水瓶 → 双鱼',
      '印占 D60 上升 | 12',
      '2006-04-12 → 2006-02-10 → 2005-12-12',
      '太阳 → 土星 → 金星 → 木星 → 火星 → 土星',
      '3 个来源宫，2 颗星 · 兄弟（文曲）、财帛（廉贞）、迁移（廉贞）',
      '月丙 | — | 日午本气丁、时午本气丁',
      '西占太阳 | H10 → H9 | 01-01 12:04:00',
      '七政命宿 | 壁水 → 奎木 | 01-01 12:13:00',
      '| 木星 | 白羊 H2 一般 主火星 | 白羊 H4 一般',
      '| 罗 | 斗木 | 23.789° | 0.078° |',
      '| 水 | 箕水 | 0.109°',
    ])
      assert(s.includes(str), str);
    const verifyPlacement = (idx, section, topic) => {
      const text = files[idx].content.split(/^### 1\.\d+ /m)[section];
      assert(text.includes('### ' + topic), topic);
    };
    verifyPlacement(0, 2, '距日与受照');
    verifyPlacement(0, 3, '分盘稳定性');
    verifyPlacement(1, 3, '宫头、四轴');
    verifyPlacement(1, 5, '相位图形');
    verifyPlacement(2, 1, '通根与透干');
    verifyPlacement(2, 3, '节令流月');
    verifyPlacement(3, 2, '飞化来源');
    verifyPlacement(3, 3, '斗君流月');
    verifyPlacement(4, 2, '宿界距离');
    verifyPlacement(4, 4, '流曜与移动');
    assert.equal((s.match(/\*\*性别\*\*/g) || []).length, 1);
    const z = M.getAllMdZip(data, o);
    assert.equal(z.fileCount, 5);
    assert.equal(z.bytes[0], 0x50);
    assert.equal(z.bytes[1], 0x4b);
    const out = process.env.ASTROLAB_OUTPUT;
    if (out) {
      fs.writeFileSync(out + '/fixture.zip', z.bytes);
      fs.writeFileSync(out + '/sample.md', s);
      files.forEach((f, i) => fs.writeFileSync(out + '/single' + i + '.md', f.content));
    }
  }
  if (n === 6) assert(r.parts.ziwei.includes('闰2月下段'));
  if (n === 7) assert(r.parts.bazi.includes('交运 2008-03-13'));
  if (n === 8) assert(r.parts.ziwei.includes('闰6月下段'));
  console.log('case', n, year, y, s.length, 'ok');
}
for (const opt of [
  { minutes: 0 },
  { minutes: 61 },
  { minutes: 1.5 },
  { year: 2321 },
  { year: 1798 },
  { month: 2, day: 30, year: 2024 },
])
  assert.throws(() => R.build(d, opt), RangeError);
console.log('16 reports and invalid options passed');

const plain = M.getWorkspace(d, {year:2026});
assert.equal(plain.analysis, null);
for (const [key,file] of Object.entries(plain.files)) {
  assert.equal(plain.scans[key], '');
  assert(!/出生误差|出生时间敏感性|临界点复算|±null/.test(file.content));
}
assert(!/出生误差|出生时间敏感性|临界点复算/.test(M.getAllMergedMdFile(d,{year:2026,minutes:''}).content));
const midnight = MultiSystemApp.computeAll({...input, hour:0, second:17, uncertaintyMinutes:5});
const result = M.getWorkspace(midnight,{year:2026});
assert.equal(result.analysis.times.length, 11);
assert.match(result.analysis.times[0].stamp,/1999-12-31 23:55:17/);
assert.match(result.analysis.times.at(-1).stamp,/2000-01-01 00:05:17/);
for (const [key,scan] of Object.entries(result.analysis.systems)) {
  assert(result.files[key].content.includes('出生误差 ±5 分钟'));
  assert(scan.fields.length>1 && scan.fields.every(f=>f.values.length===11));
  for(const cut of scan.cuts) assert(result.scans[key].includes(cut.stamp));
}
assert.deepEqual(result.analysis.systems.bazi.fields.map(f=>f.values[5]),midnight.bazi.pillars.slice(0,4).map(p=>p.gz));
assert(result.events.length && result.events.every(e=>e.months.length && e.months.every(m=>m>=0 && m<12)));
console.log('Optional birth uncertainty, year boundary and calendar passed');


// Check copied and downloaded files with non-zero seconds, an offset in quarter
// hours, Markdown punctuation in form data, and a leap day selected for Zi Wei.
const special = MultiSystemApp.computeAll({
  ...input, name:'晴 | 星 <A> # [名]', locationName:'甲 & 乙', second:37, tz:5.75,
});
const leap = {year:2024,month:2,day:29};
const edition = M.getWorkspace(special,leap);
for (const [key, file] of Object.entries(edition.files)) {
  assert.match(file.filename,/20000101_120037_2024/);
  assert.match(file.content,/2000-01-01 12:00:37/);
  assert(file.content.includes('UTC+05:45'));
  assert(file.content.includes('晴 &#124; 星 &#60;A&#62; &#35; &#91;名&#93;'));
  assert(!file.content.includes('<A>'));
  assert.equal(file.content.includes('**明细范围**'),['western','bazi','ziwei'].includes(key));
  if(key==='western') {
    assert(file.content.includes('**明细范围**　2024 年西占行运全表与重点窗口'));
    assert(file.content.includes('#### 行运全表 · 2024 年'));
  }
  assert.equal((file.content.match(/^\| \*\*性别\*\*/gm)||[]).length,1);
}
const zi = edition.files.ziwei.content;
const hours = zi.split('| 2024-02-29 时柱 | 当地时段 |')[1].split('\n\n')[0];
assert.equal((hours.match(/\d\d:00–\d\d:00/g)||[]).length,12);
assert(hours.includes('23:00–01:00') && hours.includes('21:00–23:00'));
const daily = edition.files.bazi.content.split('#### 流日 · 当地正午快照')[1].split('\n####')[0];
const days = daily.split('\n').filter(x=>x.startsWith('| 2024-02-'));
assert.equal(days.length,29);
for(const [i,line] of days.entries()){
  const birth={...special.input, year:2024,month:2,day:i+1,hour:12,minute:0,second:0};
  const [y,m,day]=BaZiEngine.calculate(birth).pillars.map(x=>x.gz);
  assert(line.includes(' / '+y+' / '+m+' |') && line.includes('| '+day+' |'));
}
assert.equal(AstroCommon.utcOffset(-3.5),'UTC-03:30');
console.log('Report metadata, chapter links, leap-day pillars and twelve time periods passed');
