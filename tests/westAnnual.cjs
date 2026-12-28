// Recalculate event residuals at the displayed seconds, independent of the search grids.
const {d,c,R,input}=require('./boot.cjs');
const assert=require('node:assert/strict');
const {E,N,dist,diff}=R;
const opt={year:2026,annual:['western'],west:{target:'2026-01-01T00:00',location:{lat:35,lon:120,tz:8}},fullTransits:false};
const w=R.build(d,opt), md=w.parts.western;
const names=[...R.planets,'ASC','MC','DSC','IC'];
const natal=[...c.natal,...c.axes];
const near=(a,b,tol,label='')=>assert(Math.abs(a-b)<tol,[label,a,b,tol].join(' '));
const time=s=>{
 const [y,m,day,h,min,sec]=s.slice(0,19).split(/[- :]/).map(Number);
 return c.jd(y,m,day,h+min/60+sec/3600);
};
const section=(s,txt=md)=>txt.split('### '+s)[1].split('\n### ')[0];
const rows=(s,k=0,txt=md)=>{
 const a=section(s,txt).split('\n\n').filter(x=>x.startsWith('|'))[k];
 assert(a,'missing '+s);
 return a.trim().split('\n').slice(2).map(line=>line.slice(1,-1).split('|').map(z=>z.trim()));
};
const body=(t,k)=>E.calcBody(t,k).lon;
const index=x=>names.indexOf(x);
const deg=s=>R.S.indexOf(s.slice(0,2))*30+parseFloat(s.slice(2));
assert(!md.includes('行运全表'));
assert(!/NaN|undefined|Infinity/.test(md));
for(const [name,x,h] of rows('西占年度')){
 near(dist(body(c.start,index(name)),deg(x)),0,0.00051);
 assert.equal(h,'H'+R.C.whichHouse(deg(x),c.hp.cusps));
}
for(const chart of w.westCharts){
 const t=time(chart.title.split(' · ')[1]),k=chart.title.startsWith('太阳')?0:1;
 near(dist(body(t,k),natal[k]),0,0.00012);
 const h=E.houses(t,c.i.lat,c.i.lon);
 for(let j=0;j<12;j++)near(dist(chart.cusps[j],h.cusps[j]),0,0.004);
 assert.equal(rows(chart.title,0).length,12);
 assert.equal(rows(chart.title,1).length,16);
 near(dist(chart.values[14],chart.values[15]),180,1e-10);
}
const phases=rows('月相 ·');
assert.equal(phases.length,25);
for(const [s,name] of phases){
 const t=time(s);
 near(dist(body(t,0),body(t,1)),name==='满月'?180:0,0.00012);
}
const events=rows('行运 · 十星换座');
for(const [s,name,type,left,right] of events){
 const t=time(s),k=index(name);
 const label=x=>type==='换座'?R.S[R.sign(x)]:'H'+R.C.whichHouse(x,c.hp.cusps);
 assert.equal(label(body(t-1/86400,k)),left,s);
 assert.equal(label(body(t+1/86400,k)),right,s);
}
const retro=rows('逆行 · 停滞');
for(const [pre,name,a,,b,,post] of retro){
 const k=index(name);
 assert(pre<a&&a<b&&b<post);
 near(dist(body(time(pre),k),body(time(b),k)),0,0.00003);
 near(dist(body(time(post),k),body(time(a),k)),0,0.00003);
 for(const [at,sgn] of [[time(a),1],[time(b),-1]]){
  assert(E.calcBody(at-0.05,k).speed*sgn>0);
  assert(E.calcBody(at+0.05,k).speed*sgn<0);
 }
}
const repeats=rows('逆行 · 重复');
for(const [,name,point,angle,,count,hits] of repeats){
 assert.equal(hits.split('、').length,Number(count));
 for(const t of hits.split('、'))near(dist(body(time(t),index(name)),natal[index(point)]),parseFloat(angle),0.00003);
}
const triggers=rows('行运 · 快行星');
for(const [s,n,fast,slow,window] of triggers){
 const [a,b]=window.split(' → ');
 assert(s>=a&&s<=b);
 for(const [z,tol] of [[fast,0.00012],[slow,1.0001]]){
  const [key,angle]=z.split(' ');
  near(dist(body(time(s),index(key)),natal[index(n)]),parseFloat(angle),tol,s);
 }
}
function positions(t){
 const e=c.birth+(t-c.birth)/365.2422;
 const ra=N(c.hp.armc+(e-c.birth)*0.98564736)*Math.PI/180;
 const eps=E.eclNut(e).trueEps*Math.PI/180,phi=input.lat*Math.PI/180;
 const mc=N(Math.atan2(Math.sin(ra),Math.cos(ra)*Math.cos(eps))*180/Math.PI);
 const asc=N(Math.atan2(Math.cos(ra),-Math.sin(ra)*Math.cos(eps)-Math.tan(phi)*Math.sin(eps))*180/Math.PI);
 return [...Array.from({length:10},(_,k)=>body(e,k)),asc,mc,N(asc+180),N(mc+180)];
}
for(const [s,x,v] of rows('次限 · 星位'))near(dist(positions(time(s))[index(x)],deg(v)),0,0.00052);
for(const table of [0,1])for(const [s,a,b,x] of rows('次限 · 年内精确',table)){
 const p=positions(time(s));
 near(dist(p[index(a)],(table?p:natal)[index(b)]),parseFloat(x),0.00001);
}
const arcRows=rows('太阳弧 · 年内');
for(const [a,x,y,angle,,hit,b] of arcRows){
 const error=s=>{
  const arc=positions(time(s))[0]-natal[0];
  return Math.abs(dist(N(natal[index(x)]+arc),natal[index(y)])-parseFloat(angle));
 };
 if(hit!=='—')near(error(hit),0,1e-6);
 if(time(a)!==c.start)near(error(a),1,1e-6);
 if(time(b)!==c.end)near(error(b),1,1e-6);
}
const zr=rows('黄道释放 · 主期');
for(const point of ['精神','福点']){
 for(let i=1;i<=4;i++){
  const cuts=i===4?rows('黄道释放 L3').filter(r=>r[0]===point):zr.filter(r=>r[0]===point&&r[1]==='L'+i);
  let at=c.date(c.start);
  for(const row of cuts){
   const [a,b]=row.at(-1).split(' → ');
   assert.equal(a,at);assert(b>a);at=b;
  }
  assert.equal(at,c.date(c.end));
 }
}
for(const [s,role,name,initial,first,last] of rows('法达交接')){
 const k=name==='北交'||name==='南交'?11:index(name);
 const [a,b]=s.split(' → ');
 for(const [t,v] of [[c.birth,initial],[time(a),first],[time(b),last]]){
  near(dist(deg(v),body(t,k)+(name==='南交'?180:0)),0,0.00065);
 }
}
const alt=R.build(d,{...opt,west:{location:{lat:51.5,lon:-0.12,tz:0},target:'2026-02-01T13:30'}});
assert(alt.parts.western.includes('目标时刻 2026-02-01 13:30:00'));
assert.equal(alt.westCharts.length,w.westCharts.length);
for(const [j,x] of alt.westCharts.entries()){
 const prev=w.westCharts[j];
 assert.equal(x.title,prev.title);
 assert.deepEqual(x.values.slice(0,10),prev.values.slice(0,10));
 assert(dist(x.values[10],prev.values[10])>1);
}
for(const key of ['bazi','ziwei','qizheng','vedic'])assert.equal(w.parts[key],alt.parts[key]);
const leap=MultiSystemApp.computeAll({...input,year:2000,month:2,day:29,hour:15,minute:3,second:5});
const birthday=R.build(leap,{...opt,year:2023,west:{period:'birthday',target:'2024-02-29T15:03:04'}});
assert(birthday.parts.western.includes('生日年 2023-02-28 15:03:05 → 2024-02-29 15:03:05'));
assert.equal(rows('年度小限与法达',0,birthday.parts.western).length,1);
for(const west of [{period:'birthday',target:'2024-02-29T15:03:05'},{target:'2023-02-29T00:00'},{location:{lat:100,lon:0,tz:0}},{period:'unknown'}]){
 assert.throws(()=>R.build(leap,{...opt,year:2023,west}),RangeError);
}
console.log('Western annual checks passed', {returns:w.westCharts.length,phases:phases.length,moves:events.length,stations:retro.length*2,repeats:repeats.length,triggers:triggers.length,arcs:arcRows.length});
