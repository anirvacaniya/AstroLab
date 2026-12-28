// Exercise the same daily: [] and daily: ['western'] branches as the export panel.
const { d, c, R } = require('./boot.cjs');
const assert = require('node:assert/strict');
const V = AstroExporterV2;
const options = { year:2026, annual:['western'], daily:[], west:{location:{lat:35,lon:120,tz:8},target:'2026-06-15T12:00:00'} };
const md = opts => V.buildFastSingleMd(d,'western',opts).content;
const basic = md(options);
const expanded = md({...options,daily:['western']});
const section = (text,title) => text.split('#### '+title)[1].split('\n#### ')[0];
const rows = (text,title) => section(text,title).split('\n').filter(r=>r.startsWith('|')).slice(2)
  .map(r=>r.slice(1,-1).split('|').map(s=>s.trim()));
assert.match(basic,/2026-06-15 12:00:00 取样（所选目标），次限对应日 2000-01-27 22:53:18/);
assert.match(basic,/2026 年生日对应日返，区间外/);
assert.equal(rows(basic,'次限 · 十二宫').length,12);
assert.equal(rows(expanded,'次限 · 十二宫').length,36);
assert(!basic.includes('次限与太阳弧 · 边界对照'));
assert.match(expanded,/次限与太阳弧 · 边界对照/);
assert.match(basic,/次限盘内 ±1°/);
const snap = rows(basic,'次限、太阳弧与主限 · 年度快照').slice(0,14);
assert.equal(snap.length,14);
const epoch = c.birth+(c.jd(2026,6,15,12)-c.birth)/365.2422;
const point = s=>R.S.indexOf(s.slice(0,2))*30+parseFloat(s.slice(2));
const arc = R.E.calcBody(epoch,0).lon - c.natal[0];
const near = (a,b)=>assert(R.dist(a,b)<0.00051);
for (let i=0;i<10;i++) {
  near(point(snap[i][1]),R.E.calcBody(epoch,i).lon);
  near(point(snap[i][4]),R.N(c.natal[i]+arc));
}
const h = R.E.houses(epoch,c.i.lat,R.N(c.hp.armc+0.98564736*(epoch-c.birth)-R.E.sidtimeHours(epoch)*15));
rows(basic,'次限 · 十二宫').forEach((r,j)=>near(point(r[3]),h.cusps[j]));
const drill = (dashaSys,focusYear)=>AstroLabCharts.renderVedicDashaTree(d.vedic,{dashaSys,focusYear});
assert.equal((drill('yogini',2091).match(/data-dmd=/g)||[]).length,24);
const mdPeriod=d.vedic.narayanaDasa.find(m=>m.start<'2027-01-01'&&m.end>'2026-01-01');
const selected=mdPeriod.ads.findIndex((ad,i)=>ad.start<'2027-01-01'&&(mdPeriod.ads[i+1]?.start||mdPeriod.end)>'2026-01-01');
assert.equal(Number(drill('narayanaDasa',2026).match(/class="pill-btn active[^"]*" data-dad="(\d+)"/)[1]),selected);
console.log('PASS · Western snapshot, date, longitudes, cusps, boundary extension, SR and Vedic periods',selected);

const noLocation={year:2026,annual:['western'],daily:['western']};
const noSite=R.build(d,noLocation);
assert.equal(noSite.westCharts.length,0);
const yearly=md({...noLocation,daily:[]});
for (const text of [yearly,noSite.parts.western]) {
  assert(!/年度快照|目标时刻 |区间与目标星位|默认区间起点/.test(text));
  assert(text.includes('主限 · 年内过轴') && text.includes('次限 · 年内精确相位'));
}
assert(!yearly.includes('次限 · 十二宫'));
assert.equal(rows(md(noLocation),'次限 · 十二宫').length,24);
assert.equal(rows(md({...noLocation,daily:[],west:{target:'2026-01-01T00:00'}}),'次限 · 十二宫').length,12);
const noSiteText=noSite.parts.western;
assert.match(noSiteText,/未指定返照地/);
assert.match(noSiteText,/月亮 \| 2026-/);
assert(!/太阳返照盘 ·|月亮返照盘 ·|返照守护宫|月亮返照 · |返照宫头/.test(noSiteText));
const base=md({year:2026,annual:[],daily:[]});
const compact=V.buildAiCompactMd(d,{year:2026}).content;
assert(!base.includes('年度快照'));
for(const t of [base,basic,expanded,compact]){
  assert.match(t,/次限多年关键节点（2016–2036）/);
  assert.match(t,/2030-06-11.*月亮.*过本命宫.*H8 → H9/);
  assert.match(t,/2029-01-04.*月亮.*换座.*天蝎 → 射手/);
  assert.match(t,/2035-05-18.*次限新月/);
}
const changes=rows(base,'次限多年关键节点');
for(const y of [2029,2030]){
  const annual=rows(md({...noLocation,year:y,daily:[]}),'次限 · 换座、过宫与停滞');
  for(const [t,k,type,a,b] of annual.filter(r=>r[1]==='月亮')){
    assert(changes.some(r=>r[0]===t&&r[1]===k&&r[2]===type&&r[3]===a+' → '+b),t);
  }
  assert(annual.some(r=>r[1]==='月亮'));
}
assert.match(R.progressionWindow(R.context(d,{year:1989})),/早于出生/);
console.log('PASS · 21-year progressions, annual agreement, no implicit return location');

// Exercise crowded outer rings, including the 0° seam. Compare the rendered
// circles and the four captions rather than relying on longitude separation.
const crowded=MultiSystemApp.computeAll({...c.i,year:2000,month:1,day:9});
for(const overlay of ['sr','lr']){
  const wheel=opts=>AstroLabCharts.renderWesternBiWheelSvg(crowded,{overlay,...opts}).svg;
  assert(!wheel({focusYear:2026}).includes('wheel-planet outer'));
  for(let year=2000;year<=2040;year++){
    const svg=wheel({focusYear:year,srLoc:{lat:35,lon:120,tz:8,name:'示例'}});
    const circles=Array.from(svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="12.5"/g),m=>[+m[1],+m[2]]);
    const boxes=Array.from(svg.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="(28|34)" height="(16|20)"/g),m=>[+m[1],+m[2],+m[3],+m[4]]);
    assert.equal(circles.length,10);
    assert.equal(boxes.length,4);
    for(const [i,[x,y]] of circles.entries()){
      for(const [u,v] of circles.slice(i+1))assert(Math.hypot(x-u,y-v)>26);
      for(const [u,v,w,h] of boxes)assert(x<u-13||x>u+w+13||y<v-13||y>v+h+13);
    }
    for(const [i,[x,y,w,h]] of boxes.entries()){
      assert(x>=0&&y>=0&&x+w<=540&&y+h<=540);
      for(const [u,v,a,b] of boxes.slice(i+1))assert(x+w<u||y+h<v||x>u+a||y>v+b);
    }
  }
}
console.log('PASS · 82 solar and lunar return wheel collision checks');

// Seven luminaries and four additional points: validate actual rendered SVG coordinates.
{
  const q = d.qizheng;
  const render = (chart,opts) => AstroLabCharts.renderQiZhengInteractive(chart,opts).split('</svg>')[0];
  const points = (svg,r) => [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)]
    .filter(m=>+m[3]===r).map(m=>[+m[1]-250,+m[2]-250]);
  let seed = 123456;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cases = [q.bodies11.map(b=>b.lon), Array(11).fill(0),
    [358,359,0,0,1,2,3,4,87,87,180], Array.from({length:11},(_,i)=>i*360/11)];
  for (let i=0;i<256;i++) cases.push(q.bodies11.map(()=>random()*(i%2 ? 360 : 65)-30));
  for (const angles of cases) {
    const bodies11 = q.bodies11.map((b,i)=>Object.freeze({...b,lon:angles[i]}));
    const chart = {...q,bodies11};
    const svg = render(chart,{age:26});
    const badges = points(svg,14.5), anchors = points(svg,1.8);
    const names = [...svg.matchAll(/data-qzbody="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(badges.length,11);
    assert.equal(anchors.length,11);
    assert.equal(new Set(names).size,11);
    assert.deepEqual(badges,points(render(chart,{age:75,selBody:'日'}),14.5));
    for (const [i,[x,y]] of badges.entries()) {
      assert(Math.hypot(x,y)>93 && Math.hypot(x,y)<132);
      for (const [u,v] of badges.slice(i+1)) assert(Math.hypot(x-u,y-v)>35.8);
      const a = bodies11.find(b=>b.short===names[i]).lon;
      const [ax,ay] = anchors[i];
      assert(R.dist(-90-Math.atan2(ay,ax)*180/Math.PI,a)<.06);
    }
    if (angles===cases[1]) assert(Math.max(...badges.map(p=>Math.hypot(...p)))>130 && Math.min(...badges.map(p=>Math.hypot(...p)))<95);
  }
  console.log('PASS ·',cases.length,'QiZheng layouts, true longitudes and stable selection');
}
