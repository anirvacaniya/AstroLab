// Local birthday boundaries, traditional rulers and Firdaria handovers.
const assert = require('node:assert/strict');
const { R, input } = require('./boot.cjs');
const signs = '白羊 金牛 双子 巨蟹 狮子 处女 天秤 天蝎 射手 摩羯 水瓶 双鱼'.split(' ');
const rulers = '火星 金星 水星 月亮 太阳 水星 金星 火星 木星 土星 土星 木星'.split(' ');
const samples = [
  {},
  {month:2,day:29,hour:23,minute:58,second:59,tz:5.75},
  {hour:0,minute:0,second:0},
  {year:1800,month:12,day:31,hour:23,minute:59,second:59,tz:-3.5},
  {year:2200,month:2,day:28,hour:1,second:1,tz:14},
];
for(const override of samples) {
  const i={...input,...override};
  const chart=MultiSystemApp.computeAll(i);
  const c=R.context(chart,{year:i.year});
  const rows=R.profectionYears(c);
  assert.equal(rows.length,120);
  const asc=Math.floor(c.axes[0]/30);
  const birthday=age=>{
    const year=i.year+age;
    const leap=year%4===0&&(year%100!==0||year%400===0);
    const day=i.month===2&&i.day===29&&!leap?28:i.day;
    return new Date(Date.UTC(year,i.month-1,day,i.hour,i.minute,i.second)).toISOString().slice(0,19).replace('T',' ');
  };
  for(const [a,p] of rows.entries()) {
    assert.deepEqual([p.age,p.start,p.end],[a,birthday(a),birthday(a+1)]);
    assert.equal(p.house,1+a%12);
    assert.equal(p.sign,signs[(asc+a)%12]);
    assert.equal(p.lord,rulers[(asc+a)%12]);
    let at=p.start;
    for(const f of p.changes){
      assert.equal(f.start,at);
      assert(f.end>at && f.end<=p.end);
      assert.equal(f.minor==='—',['北交','南交'].includes(f.major));
      at=f.end;
    }
    assert.equal(at,p.end);
  }
  const flat=rows.flatMap(r=>r.changes);
  const periods=flat.filter((p,j)=>!j||flat[j-1].major!==p.major||flat[j-1].minor!==p.minor);
  const cycle=R.firdariaCycle(c);
  assert.equal(cycle.length,51);
  for(const [n,[span,major,minor]] of cycle.entries()){
    const [start,end]=span.split(' → ');
    assert.deepEqual([periods[n].start,periods[n+1].start,periods[n].major,periods[n].minor],[start,end,major,minor]);
  }
  assert.equal(periods[51].major,periods[0].major);
  const gap=Date.parse(periods[51].start.replace(' ','T')+'Z')-Date.parse(birthday(0).replace(' ','T')+'Z');
  assert(Math.abs(gap-75*365.2422*86400000)<1001);
  const y=i.year+26;
  const annual=R.western(R.context(chart,{year:y,annual:['western'],fullTransits:false,yearTables:false}));
  assert(!annual.includes('逐年小限与法达'));
  const table=annual.split('### 年度小限与法达')[1].split('| 法达时段')[0];
  const first=y+'-01-01 00:00:00',last=(y+1)+'-01-01 00:00:00';
  const expected=rows.filter(p=>p.start<last&&p.end>first);
  assert.equal(table.split('\n').filter(line=>line.startsWith('| ')&&line.includes(' → ')).length,expected.length);
  for(const p of expected)assert(table.includes('| '+[p.age,p.house,p.sign,p.lord].join(' | ')+' |'));
}
console.log(samples.length*120,'annual profections checked, with local boundaries and Firdaria periods');
