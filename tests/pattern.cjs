const {R,d,c,input}=require('./boot.cjs');
const assert=require('node:assert/strict');
const original=s=>s.split(' ').map((p,k)=>['年月日时'[k],p]);
const rel=s=>R.relations(original(s),s.split(' ')[1][1]);
assert.equal(R.pattern,undefined);
for(const sample of ['癸亥 庚申 乙卯 丁丑','癸亥 己未 甲寅 丁卯']) {
  const pairs=rel(sample).out;
  assert(pairs.some(t=>t.includes('干合')&&t.includes('相邻')));
  assert(!pairs.some(t=>/合绊|失效|有碍/.test(t)));
}
assert(rel('戊辰 己未 戊戌 己丑').formed.some(t=>t.includes('四库齐列')));
for(const name of ['年','月','日','时','运','岁','流月','流日'])
  for(const layer of ['运','岁','流月','流日']) {
    assert.equal(R.natalSpacing(name,layer),'');
    assert.equal(R.natalSpacing(layer,name),'');
  }
assert.equal(R.natalSpacing('年','时'),'隔位');
const doc=MultiSystemExporter.getAllMergedMdFile(d,{year:2026,month:3,annual:true}).content;
assert(doc.includes('月丙子/流日辛巳 干合水（得月支本气'));
assert(!/偏吉|偏凶|凶日|吉年|Ghatak|Favourable|格局|用神|制化关系|月令取格|化气候选|取格步骤|Yoga 组合|Manglik|Pushkara|形态初筛/.test(doc));
for(const row of doc.split('\n').filter(l=>l.startsWith('| 2026-03-'))) {
  if(row.includes('流日'))assert(!/相邻|隔位/.test(row));
}
for(const phrase of ['年流年干支、十神、刑冲合害与神煞','一百零三年逐年流年','小限与流年太岁十二宫轮值']) {
  assert(MultiSystemExporter.getAllMergedMdFile(d).content.includes(phrase));
}
for(const [stem,branch] of [['丙','午'],['甲','卯'],['庚','酉'],['壬','子']]){
  const ps=d.bazi.pillars.map(p=>({...p}));
  ps[0].gz=stem+branch;
  const chart={...d,bazi:{...d.bazi,pillars:ps}};
  const report=R.bazi(R.context(chart,{...c.o,annual:[]}));
  assert(report.split('\n').some(l=>l.startsWith('| 年'+stem+' |') && l.split('|')[3].includes('年'+branch+'本气')));
}
const L=AstroLibrary, zones=[8];
assert.deepEqual(L.solar(2023,2,1,true),[2023,3,22]);
assert.equal(L.solar(2023,3,1,true),null);
assert.equal(L.solar(2023,2,30,true),null);
assert.equal(L.resolve('北京市',116.4),39.9042);
assert.equal(L.resolve('杭州',120),30.2741);
assert.equal(L.resolve('',120),null);
assert.equal(L.resolve('杭州',116.4),null);
const row={id:'abc',name:'测试',birth:'2023-02-01T11:10:01',isLeap:true,calendar:'lunar',location:{city:'杭州'},sex:1,timezone:8,longitude:120,note:'保留',category:'组'};
const out=L.normalize(row,true,zones);
assert.equal(out.input.lat,30.2741);
assert.equal(out.input.day,22);
assert.equal(out.input.second,1);
assert.equal(out.category,row.category);
assert.equal(out.note,row.note);
for(const top of [false,true]){
  const r={id:'lunar',name:'测试',input:{...input,year:2023,month:2,day:1}};
  Object.assign(top?r:r.input,{calendar:'lunar',isLeap:true});
  const imported=L.parse({format:'astrolab',version:1,cases:[r]},zones);
  assert.equal(imported.lunar,1);
  const v=imported.records.get('lunar');
  assert.equal(v.input.day,22);
  assert.equal(v.input.month,3);
  assert.deepEqual(L.normalize(v,false,zones),v);
}
const geo=ChinaGeoDB;
assert(geo.getStats().districts>=3100);
for(const name of ['平邑县','舟曲县','云南省大理白族自治州漾濞彝族自治县','山东临沂平邑','酉阳土家族苗族自治县','东乌珠穆沁旗','张家港市','郓城','新北市板桥区'])assert(geo.search(name).length,name);
for(const [p,cities] of geo.DATA)for(const [city,lat,lon,ds] of cities) {
  const list=[[city,lat,lon],...ds];
  assert.equal(new Set(list.map(x=>x[0])).size,list.length,p+city);
  for(const [name,y,x] of list) assert(y>=3&&y<=55&&x>=73&&x<=136,p+city+name);
}
// Exercise every Gregorian day covered by the lunar table, including leap months.
for(let t=Date.UTC(1900,0,31);t<=Date.UTC(2116,1,13);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10).split('-').map(Number);
  const l=AstroEphem.solarToLunar(...date);
  assert.deepEqual(L.solar(l.lunarYear,l.lunarMonth,l.lunarDay,l.isLeap),date);
}
console.log('Natal and timing layers, no judgements, county coverage, lunar and migration checks passed');
