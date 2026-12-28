/* Western annual detail and multi-year secondary progressions.
 * Event times are UT Julian days, intervals are half-open. No UI or export-specific arithmetic. */
(function (R) {
  'use strict';
  const {E,C,N,diff,dist,sign,S,planets:P,lords,deg,range,table,grid,root,track,join,sorted}=R;
  const pos=x=>R.pos(Math.round(N(x)*1000)/1000);
  const ids=range(10), aspects=[0,60,90,120,180], zodiac=range(12).map(n=>30*n);
  const names=[...P,'ASC','MC','DSC','IC'], bodies=[...names,'真北交','真南交'];
  const axes=h=>[h.asc,h.mc,N(h.asc+180),N(h.mc+180)];
  const house=(x,h)=>'H'+C.whichHouse(x,h.cusps);
  const section=(title,note,...blocks)=>['### '+title,note,...blocks].filter(Boolean).join('\n\n');
  const direction=v=>v<0?'逆':'顺';
  const offsets=a=>a===0||a===180?[a]:[a,-a];
  const chronological=rows=>rows.sort((a,b)=>a[0].localeCompare(b[0]));
  const signed=v=>(v>0?'+':'')+v.toFixed(5)+'°';
  const memo=fn=>{
    const map=new Map();
    return t=>{if(!map.has(t))map.set(t,fn(t));return map.get(t);};
  };
  function links(x,others,orb,labels=bodies,first=0,angles=aspects) {
    const out=[];
    for(let j=first;j<others.length;j++){
      const d=dist(x,others[j]);
      for(const a of angles)if(Math.abs(d-a)<=orb)out.push(labels[j]+' '+a+'° Δ'+deg(Math.abs(d-a)));
    }
    return join(out);
  }
  // Insert stationary points before finding a crossing on a reversing trajectory.
  function trajectory(fn,a,b,step,dt) {
    const times=grid(a,b,step), stops=[];
    const velocity=t=>diff(fn(t+dt),fn(t-dt))/(2*dt);
    let u=velocity(a);
    for(let j=1;j<times.length;j++){
      const v=velocity(times[j]);
      if(u*v<0 || (u===0 && v!==0)){
        const t=root(velocity,times[j-1],times[j],u,v);
        stops.push({t,retro:v<0});
      }
      u=v;
    }
    return {...track(sorted([...times,...stops.map(f=>f.t)]),fn),velocity,stops};
  }
  function crossings(path,targets,format) {
    const out=[];
    for(const x of targets) for(const t of path.hits(x)){
      const a=format(path.fn(t-0.0001)),b=format(path.fn(t+0.0001));
      if(a!==b)out.push({t,from:a,to:b});
    }
    return out;
  }
  function options(c) {
    const o=c.o.west||{}, location=o.location;
    if(![undefined,'civil','birthday'].includes(o.period))throw new RangeError('西占年度区间无效');
    const {lat,lon,tz}=location??{};
    if(location!=null)for(const [v,m] of [[lat,90],[lon,180],[tz,14]])if(!Number.isFinite(v)||Math.abs(v)>m)throw new RangeError('请核对返照地点坐标与时区');
    let target=null;
    if(o.target){
      const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(o.target);
      if(!m)throw new RangeError('请核对西占目标时刻');
      const [,y,mo,d,h,mi]=m.map(Number),s=Number(m[6]||0);
      if(mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate()||h>23||mi>59||s>59)throw new RangeError('目标日期或时间无效');
      target=c.jd(y,mo,d,h+mi/60+s/3600);
      if(target<c.start||target>=c.end)throw new RangeError('目标时刻超出所选西占年度区间');
    }
    return {lat,lon,tz,target};
  }

  const Y=365.2422;
  function progression({birth,hp,i,longitude,natal}){
    const epoch=t=>birth+(t-birth)/Y;
    const progressed=memo(t=>{
      const e=epoch(t), ramc=hp.armc+0.98564736*(e-birth);
      // Choose the equivalent longitude at the progressed epoch, keeping obliquity consistent.
      const h=E.houses(e,i.lat,N(ramc-E.sidtimeHours(e)*15));
      const xs=ids.map(k=>longitude(k,e));
      return {h,values:[...xs,...axes(h)],arc:N(xs[0]-natal[0])};
    });
    const prog=(k,t)=>progressed(t).values[k];
    return {epoch,progressed,prog};
  }
  // Civil years, independent of the annual switches and of the selected snapshot.
  R.progressionWindow=function(c,compact=false){
    const {year,hp,date}=c, lo=year-10, hi=year+10;
    const a=Math.max(c.birth,c.jd(lo,1,1)), b=c.jd(hi+1,1,1);
    const title='次限多年关键节点（'+lo+'–'+hi+'）';
    if(a>=b)return section(title,'整个区间早于出生，未推算。');
    const {prog,progressed}=progression(c), events=[];
    const add=(t,name,type,change,x)=>{
      if(t>=a&&t<b)events.push({t,name,type,change,x});
    };
    const path=fn=>trajectory(fn,a,b,30,0.02);
    for(let k=0;k<names.length;k++){
      if(compact&&k>=5&&k<10)continue;
      const p=path(t=>prog(k,t));
      for(const z of p.stops)add(z.t,names[k],'停滞',z.retro?'顺转逆':'逆转顺',p.fn(z.t));
      for(const [type,targets,label] of [['换座',zodiac,x=>S[sign(x)]],['过本命宫',hp.cusps,x=>house(x,hp)]]){
        for(const {t,from,to} of crossings(p,targets,label))
          add(t,names[k],type,from+' → '+to,type==='换座'?N(Math.round(p.fn(t)/30)*30):p.fn(t));
      }
      if(!compact&&k<10)for(const j of range(12)){
        const rel=t=>N(prog(k,t)-progressed(t).h.cusps[j]);
        const at=t=>house(prog(k,t),progressed(t).h);
        for(const t of path(rel).hits(0)){
          if(dist(rel(t),0)>0.00001)continue;
          const from=at(t-0.001),to=at(t+0.001);
          if(from!==to)add(t,names[k],'过次限宫',from+' → '+to,prog(k,t));
        }
      }
    }
    const phase=track(grid(a,b,30),t=>N(prog(1,t)-prog(0,t)));
    for(const angle of [0,180])for(const t of phase.hits(angle))
      add(t,'日月',angle?'次限满月':'次限新月',angle+'°',prog(1,t));
    const rows=events.sort((u,v)=>u.t-v.t).map(({t,name,type,change,x})=>
      [compact?date(t).slice(0,10):date(t),name,type,change,...(compact?[]:[pos(x)])]);
    return section(title,'按出生地时间，从 '+date(a).slice(0,10)+' 起，至 '+hi+' 年底。一日对应 365.2422 日，轴点按 Naibod 法推进。'+
      (compact?'列日月、水金火与四轴。过宫以本命宫头为准。':'列十星与四轴。过本命宫用固定宫头，过次限宫用推运宫头。新满月列月亮黄经。'),
      rows.length?table(compact?'日期|对象|事件|变化':'时刻|对象|事件|变化|次限黄经',rows):'区间内无节点。');
  };

  R.westYear=function(c,{profection,anniversary,firdaria,transitWindows}){
    const {natal,hp,birth,start,end,date,span,longitude,year,i}=c;
    const {lat,lon,tz,target}=options(c);
    const natalPoints=[...natal,...c.axes];
    const node=t=>longitude(E.BODY.TRUE_NODE,t);
    const allNatal=[...natalPoints,node(birth),N(node(birth)+180)];
    const returnHouses=c.o.west?.location ? memo(t=>E.houses(t,lat,lon)) : null;
    const local=t=>E.jdToLocalStr(t,tz,0);
    const locationNote=!returnHouses ? '未指定返照地，仅列日月回归时刻（出生地时间 '+C.utcOffset(i.tz)+'），不排返照盘。' : '按地心热带黄经相等求时。返照地点（'+
      C.fmtCoord(lat,lon,4)+'，'+C.utcOffset(tz)+'）。表内统一用出生地时间 '+C.utcOffset(i.tz)+'，返照详表另列当地时间。';
    const birthday=c.o.west?.period==='birthday';
    const rulers=[];
    for(const y of [year-1,year,year+1]){
      if(y<i.year)continue;
      const p=profection(c,y-i.year);
      if(p.end>start&&p.start<end)rulers.push({...p,k:P.indexOf(p.lord)});
    }
    const pointAt=(k,t)=>k<10?longitude(k,t):N(node(t)+(k===11?180:0));
    const ruled=(h,k)=>join(h.cusps.flatMap((x,j)=>lords[sign(x)]===k?['H'+(j+1)]:[]));
    const at=(x,h)=>pos(x)+' '+house(x,h);
    const signName=x=>S[sign(x)];
    const atBirth=x=>house(x,hp);
    const overview=()=>target==null
      ?section('西占年度 · 计算区间',(birthday?'生日年':'公历年')+' '+span(start,end)+'，含起点、不含终点。'+locationNote)
      :section('西占年度 · 区间与目标星位',
      (birthday?'生日年':'公历年')+' '+span(start,end)+'，含起点、不含终点。目标时刻 '+date(target)+'。'+locationNote,
      table('行星|黄经|本命宫|日速|对本命十星与四轴的主要相位（±1°）',ids.map(k=>{
        const x=longitude(k,target);
        return [P[k],pos(x),atBirth(x),signed(E.calcBody(target,k).speed),links(x,natalPoints,1)];
      })));
    const sunNear=memo(y=>{
      const t=anniversary(c,y);
      return root(x=>diff(longitude(0,x),natal[0]),t-10,t+10);
    });
    function returns(){
      if(!returnHouses)return '';
      const modern = Array.isArray(c.o.daily);
      const withDaily = c.includesDaily('western');
      const blocks=[], lrRows=[];
      for(const k of [0,1]){
        const dates=c.orbit(k).hits(natal[k]);
        // A birthday year can start just after the solar return that belongs to it.
        if(!k)for(const y of new Set([year,...rulers.map(p=>i.year+p.age)])){
          const t=sunNear(y);
          if(!dates.some(x=>Math.abs(t-x)<1e-5))dates.push(t);
        }
        for(const t of sorted(dates)){
          const h=returnHouses(t), values=[...ids.map(j=>longitude(j,t)),...axes(h),node(t),N(node(t)+180)];
          const relation = !k && Math.abs(t-sunNear(year))<1e-5 ? year+' 年生日对应日返' :
            (t<start||t>=end ? '关联生日' : '区间内日返');
          const title = P[k]+'返照盘 · '+date(t) + (!k ? '（'+relation+(t<start||t>=end?'，区间外':'')+'）' : '');
          c.westCharts.push({title,values,cusps:h.cusps,local:local(t)});
          if(modern && k===1){
            if(withDaily){
              const tight=[];
              for(let j=0;j<12;j++){
                const lk=links(values[j],natalPoints,1.5,names,0,[0,90,180]);
                if(lk!=='—')tight.push(names[j]+':'+lk);
              }
              lrRows.push([date(t),pos(h.asc)+'（'+atBirth(h.asc)+'）',pos(h.mc)+'（'+atBirth(h.mc)+'）',
                house(values[1],h),join(tight)]);
            }
            continue;
          }
          const rows=values.map((x,j)=>[bodies[j],pos(x),house(x,h),atBirth(x),house(allNatal[j],h),
            links(x,values,3,bodies,j+1),links(x,allNatal,2)]);
          const cusps=h.cusps.map((x,j)=>{
            const r=lords[sign(x)];
            return ['H'+(j+1),pos(x),P[r],at(values[r],h),atBirth(x)];
          });
          blocks.push(section(title,
            '标题按出生地时间 '+C.utcOffset(i.tz)+'，返照地当地时间 '+local(t)+' '+C.utcOffset(tz)+' · '+h.system+'。盘内相位按表中先后顺序单列每一对。十星、四轴及真交点均按黄经比较。',
            table('宫位|返照宫头|古典宫主|宫主返照星位|宫头落本命宫',cusps),
            table('对象|返照黄经|返照宫|返照落本命|本命落返照|盘内相位 ±3°|对本命相位 ±2°',rows)));
        }
      }
      if(modern && withDaily && lrRows.length){
        blocks.push(section(`月亮返照 · ${lrRows.length} 期对本命紧相位（±1.5°）`,
          '列出每期月返轴点落本命宫、月亮月返宫位及月返十星与 ASC/MC 对本命十星与四轴的全部紧合刑冲（±1.5°；DSC/IC 为对轴，合刑冲与 ASC/MC 对称等价，不重复列），完整月返星位见上文「太阳与月亮返照」摘要表。',
          table('月返时刻|月返上升（本命宫）|月返中天（本命宫）|月返月亮宫|对本命紧合刑冲（±1.5°）',lrRows)));
      }
      return blocks.join('\n\n');
    }
    function lordsAndPeriods(){
      const rows=rulers.map(p=>{
        const t=sunNear(i.year+p.age), h=returnHouses?.(t);
        return [span(Math.max(start,p.start),Math.min(end,p.end)),p.age,'H'+p.house,p.sign,p.lord,
          at(natal[p.k],hp),ruled(hp,p.k),date(t),...(h?[at(longitude(p.k,t),h),ruled(h,p.k)]:[])];
      });
      const f=firdaria(c,{start,end}), periods=[];
      for(const seg of f.segments){
        const {major,minor,start:a,end:b}=seg;
        for(const [role,name] of [['主星',major],['副星',minor]]){
          if(name==='—')continue;
          const k=name==='北交'?10:name==='南交'?11:P.indexOf(name);
          const x=pointAt(k,a);
          periods.push([span(a,b),role,name,at(pointAt(k,birth),hp),at(x,hp),
            at(pointAt(k,b),hp),links(x,natalPoints,1)]);
        }
      }
      return [
        section('年主星 · 本命与太阳返照','小限按上升整宫，守护宫按盘面实际宫头取古典守护星。返照取最接近该岁生日的太阳回归。',
          table('本期区间|周岁|宫|星座|年主|本命星位|本命守护宫|太阳返照时刻'+(returnHouses?'|返照星位|返照守护宫':''),rows)),
        section('法达交接 · 主副星轨迹','时段按所选区间裁切。列出边界当刻行星所在本命宫。交点取真交点，交点期没有副星。',
          table('本期时段|层级|对象|本命位置|段首位置|段末位置|段首对本命 ±1°',periods))
      ].join('\n\n');
    }

    function transitDetail(){
      const modern = Array.isArray(c.o.daily);
      const withDaily = c.includesDaily('western');
      const moves=[],lordsHit=[],slow=[],fast=[],triggers=[],slowRows=[],innerExact=[];
      const lordSet=new Set(rulers.map(p=>p.k));
      const scanIds = !withDaily ? [5,6,7,8,9] : (modern ? [0,2,3,4,5,6,7,8,9] : ids);
      for(const k of scanIds){
        const o=c.orbit(k);
        if(withDaily){
          for(const [type,targets,label] of [['换座',zodiac,signName],['过宫',hp.cusps,atBirth]]){
            for(const {t,from,to} of crossings(o,targets,label)){
              moves.push([date(t),P[k],type,from,to,direction(diff(o.fn(t+0.001),o.fn(t-0.001)))]);
            }
          }
        }
        natalPoints.forEach((x,j)=>{
          for(const a of aspects){
            const isLord=lordSet.has(k)||lordSet.has(j);
            if(!withDaily && k<5) continue;
            // In modern daily mode, record clean exact hits for Sun/Mercury/Venus/Mars (0/90/120/180) without Moon noise
            if(modern && withDaily && k<5){
              if(a!==60){
                for(const delta of offsets(a))for(const t of o.hits(N(x+delta))){
                  const dStr=direction(diff(o.fn(t+0.001),o.fn(t-0.001)));
                  innerExact.push([date(t),P[k],a+'°',names[j],atBirth(o.fn(t)),dStr]);
                }
              }
              if(!isLord) continue;
            }
            // Fast triggers need only exact contacts. Keep the optional full transit list independent.
            if(!modern && k<5&&!isLord){
              for(const delta of offsets(a))for(const t of o.hits(N(x+delta)))fast.push({j,k,a,t});
              continue;
            }
            const windows=transitWindows(c,k,x,a);
            const hitCount=windows.reduce((n,w)=>n+w.exact.length,0);
            for(const w of windows){
              const label=P[k]+' '+a+'° '+names[j];
              const hit=t=>date(t)+' '+direction(diff(o.fn(t+0.001),o.fn(t-0.001)));
              if(k>=5){
                slow.push({...w,j,label});
                slowRows.push([date(w.a),label,join(w.exact.map(hit)),date(w.b),hitCount,atBirth(o.fn((w.a+w.b)/2))]);
              }else if(!modern) for(const t of w.exact)fast.push({j,k,a,t});
              if(!withDaily || !isLord)continue;
              if(modern && k<5 && a===60) continue; // modern mode keeps major aspects (0/90/120/180) for inner-planet lord hits
              for(const p of rulers){
                if(p.k!==k&&p.k!==j)continue;
                const left=Math.max(w.a,p.start),right=Math.min(w.b,p.end);
                if(right>left)lordsHit.push([date(left),p.age,p.lord,label,
                  join(w.exact.filter(t=>t>=left&&t<right).map(hit)),date(right)]);
              }
            }
          }
        });
      }
      if(!withDaily){
        return section('行运 · 慢行星窗口','木星至冥王星对本命十星与四轴，容许度 ±1°（勾选「展开全年日级明细」可展开九星换座、日水金火精确过境、年主星重要相位、月相、指定返照地后的月返紧相位与 ZR 四级）。',
          table('进入|组合|精确时刻与行向|离开|期内总命中|本命宫',chronological(slowRows)));
      }
      if(modern){
        return [
          section('行运 · 九星换座与过宫（不含月亮）','日、水、金、火、木、土、天、海、冥沿本命宫头换座与过宫，逆行折返分别列出（已过滤月亮高频换座噪声）。',table('时刻|行星|类型|原位置|新位置|行向',chronological(moves))),
          section('行运 · 慢行星窗口','木星至冥王星对本命十星与四轴，容许度 ±1°。首尾按所选区间裁切，空白精确点表示仅进入容许度。宫位取窗口中点。',
            table('进入|组合|精确时刻与行向|离开|期内总命中|本命宫',chronological(slowRows))),
          section('年主星 · 年内重要相位','列出行运年主星（不含月亮）对本命点，以及日水金火木土天海冥对本命年主星的相位（内行星取合/刑/拱/冲，外行星含六合），容许度 ±1°。',
            table('起始|周岁|年主|组合|精确时刻与行向|结束',chronological(lordsHit))),
          section('行运 · 日水金火精确触发本命点','太阳、水星、金星、火星对本命十星与四轴形成合、刑、拱、冲的精确时刻（已剔除月亮刷屏与冗余全表）。',
            table('精确时刻|行运星|相位|本命点|本命宫|行向',chronological(innerExact)))
        ].join('\n\n');
      }
      for(const w of slow){
        for(const f of fast){
          if(f.j!==w.j||f.t<w.a||f.t>=w.b)continue;
          triggers.push([date(f.t),names[f.j],P[f.k]+' '+f.a+'°',w.label,span(w.a,w.b)]);
        }
      }
      return [
        section('行运 · 十星换座与过宫','沿本命宫头计算，逆行折返分别列出。',table('时刻|行星|类型|原位置|新位置|行向',chronological(moves))),
        section('行运 · 慢行星窗口','木星至冥王星对本命十星与四轴，容许度 ±1°。首尾按所选区间裁切，空白精确点表示仅进入容许度。宫位取窗口中点。',
          table('进入|组合|精确时刻与行向|离开|期内总命中|本命宫',chronological(slowRows))),
        section('年主星 · 年内相位','列出行运年主星对本命点，以及行运十星对本命年主星的合、六合、刑、拱、冲。窗口按年主星实际任期裁切，容许度 ±1°。',
          table('起始|周岁|年主|组合|精确时刻与行向|结束',chronological(lordsHit))),
        section('行运 · 快行星同步触发','日月、水金火对同一本命点形成五种主要相位的精确时刻，限于慢行星 ±1° 的活动窗口。',
          table('快星精确时刻|本命点|快星相位|慢星组合|慢星窗口',chronological(triggers)))
      ].join('\n\n');
    }

    function phases(){
      const modern = Array.isArray(c.o.daily);
      if(modern && !c.includesDaily('western')) return '';
      const moon=track(grid(start,end,0.5),t=>N(longitude(1,t)-longitude(0,t)));
      const rows=[];
      for(const a of [0,180])for(const t of moon.hits(a)){
        const m=longitude(1,t),s=longitude(0,t);
        rows.push([date(t),a?'满月':'新月',at(s,hp),at(m,hp),links(m,allNatal,2,bodies,0,[0,90,180])]);
      }
      return section('月相 · 新月与满月','按地心视黄经差 0° 和 180° 求时，列出月亮对本命十星、四轴和真交点的合刑冲。',
        table('时刻|月相|太阳与本命宫|月亮与本命宫|本命相位 ±2°',chronological(rows)));
    }

    function retrogrades(){
      const rows=[],repeated=[];
      for(let k=2;k<10;k++){
        // Include adjacent stations so shadow contacts outside January–December are retained.
        const f=t=>longitude(k,t), path=trajectory(f,start-460,end+460,k===2?2:5,0.001);
        for(let j=0;j+1<path.stops.length;j++){
          const a=path.stops[j], b=path.stops[j+1];
          if(!a.retro||b.retro||b.t<start-180||a.t>end+180)continue;
          const x=f(a.t),y=f(b.t);
          const pre=path.hits(y).filter(t=>t<a.t-0.01).at(-1);
          const post=path.hits(x).find(t=>t>b.t+0.01);
          if(!Number.isFinite(pre)||!Number.isFinite(post)||pre>=end||post<start)continue;
          rows.push([date(pre),P[k],date(a.t),at(x,hp),date(b.t),at(y,hp),date(post)]);
          natalPoints.forEach((z,n)=>{
            for(const angle of aspects)for(const delta of offsets(angle)){
              const aim=N(z+delta);
              if(N(aim-y)>N(x-y)+1e-7)continue;
              const hits=path.hits(aim).filter(t=>t>=pre-1e-6&&t<=post+1e-6);
              if(hits.length<2)continue;
              repeated.push([date(a.t),P[k],names[n],angle+'°',pos(aim),hits.length,
                join(hits.map(t=>date(t)+' '+direction(path.velocity(t))))]);
            }
          });
        }
      }
      return [
        section('逆行 · 停滞与阴影期','水星至冥王星。入影取首次顺行经过恢复顺行度数，出影取再次顺行经过逆行起点度数。列出与所选区间相交的完整周期，边界可跨年。停滞附近角速度接近零，不同星历的转向时刻可能相差数十分钟。',
          table('入影|星体|停滞转逆|转逆位置|停滞转顺|转顺位置|出影',chronological(rows))),
        section('逆行 · 重复触发','同一阴影期内，对同一本命点同一目标黄经的多次精确经过。',
          table('转逆时刻|星体|本命点|相位|目标黄经|次数|依次命中',chronological(repeated)))
      ].join('\n\n');
    }

    function directions(){
      const a=Math.max(start,birth);
      if(a>=end)return section('次限与太阳弧 · 计算范围','本区间早于出生时刻，未推算。');
      const {epoch,progressed,prog}=progression(c);
      const arc=(k,t)=>N(natalPoints[k]+progressed(t).arc);
      const ts=sorted([a,...(target!=null&&target>=a?[target]:[]),end]);
      const coords=[],cusps=[],arcs=[],moons=[],phases=[],changes=[],stations=[],contacts=[],inside=[],arcWindows=[];
      const sample=t=>date(t)+(t===target?'（目标）':t===end?'（末界）':'');
      for(const t of ts){
        const {h,values,arc:angle}=progressed(t);
        for(const [j,x] of values.entries()){
          coords.push([sample(t),names[j],pos(x),house(x,h),atBirth(x),links(x,natalPoints,1),links(x,values,1,names,j+1)]);
          const y=arc(j,t);
          arcs.push([sample(t),names[j],deg(angle),pos(y),atBirth(y),links(y,natalPoints,1)]);
        }
        h.cusps.forEach((x,j)=>cusps.push([sample(t),h.system,'H'+(j+1),pos(x),P[lords[sign(x)]],atBirth(x)]));
      }
      const lunarAngle=t=>N(prog(1,t)-prog(0,t));
      const quarter=['新月','蛾眉月','上弦','盈凸月','满月','亏凸月','下弦','残月'];
      const monthStarts=[];
      for(let m=1;m<=24;m++){
        const t=c.jd(year+Math.floor((m-1)/12),(m-1)%12+1);
        if(t>a&&t<end)monthStarts.push(t);
      }
      for(const t of sorted([...ts,...monthStarts])){
        const x=prog(1,t);
        moons.push([sample(t),date(epoch(t)),pos(x),house(x,progressed(t).h),atBirth(x),deg(lunarAngle(t)),links(x,natalPoints,1)]);
      }
      const moonPath=track(grid(a,end,4),lunarAngle);
      quarter.forEach((name,j)=>{
        for(const t of moonPath.hits(45*j))phases.push([date(t),name,45*j+'°',pos(prog(0,t)),pos(prog(1,t))]);
      });
      const lunation=track(grid(Math.max(birth,a-34*Y),end+34*Y,30),lunarAngle);
      const cycleRows=[];
      for(const phase of [0,180]){
        const hits=lunation.hits(phase);
        const prev=hits.filter(t=>t<a).at(-1), next=hits.find(t=>t>=end);
        for(const t of [prev,...hits.filter(t=>t>=a&&t<end),next].filter(Number.isFinite)){
          cycleRows.push([date(t),phase?'满月':'新月',t<a?'上次':t>=end?'下次':'本期',at(prog(1,t),hp)]);
        }
      }

      const path=fn=>trajectory(fn,a,end,5,0.02);
      function contactRows(p,label,targetIndex,offset,out) {
        for(const angle of aspects)for(const d of offsets(angle)){
          for(const t of p.hits(N(offset+d))){
            if(dist(p.fn(t),N(offset+d))>0.00001)continue;
            out.push([date(t),label,names[targetIndex],angle+'°',direction(p.velocity(t))]);
          }
        }
      }
      for(let k=0;k<names.length;k++){
        const p=path(t=>prog(k,t)),q=path(t=>arc(k,t));
        for(const z of p.stops)stations.push([date(z.t),names[k],pos(p.fn(z.t)),z.retro?'顺转逆':'逆转顺']);
        for(const [type,targets,label] of [['换座',zodiac,signName],['过本命宫',hp.cusps,atBirth]]){
          for(const item of crossings(p,targets,label))
            changes.push([date(item.t),names[k],type,item.from,item.to,type==='换座'?pos(N(Math.round(p.fn(item.t)/30)*30)):pos(p.fn(item.t))]);
        }
        if(k<10)for(const j of range(12)){
          const rel=t=>N(prog(k,t)-progressed(t).h.cusps[j]);
          for(const t of path(rel).hits(0)){
            if(dist(rel(t),0)>0.00001)continue;
            const previous=house(prog(k,t-0.001),progressed(t-0.001).h);
            const next=house(prog(k,t+0.001),progressed(t+0.001).h);
            if(previous!==next)changes.push([date(t),names[k],'过次限宫',previous,next,pos(prog(k,t))]);
          }
        }
        for(const [j,x] of natalPoints.entries()){
          contactRows(p,names[k],j,x,contacts);
          if(j>k && !(k===10&&j===12||k===11&&j===13)){
            const rel=path(t=>N(prog(k,t)-prog(j,t)));
            contactRows(rel,names[k],j,0,inside);
          }
          for(const angle of aspects)for(const delta of offsets(angle)){
            const aim=N(x+delta);
            const limits=[...q.hits(N(aim-1)),...q.hits(N(aim+1))];
            const exact=q.hits(aim);
            for(const [left,right,mid] of R.splits(a,end,limits)){
              if(dist(q.fn(mid),aim)>1)continue;
              const hits=exact.filter(t=>t>=left&&t<right);
              const phase=hits.length?'入相 → 精确 → 出相':dist(q.fn(left),aim)>dist(q.fn(right),aim)?'入相':'出相';
              arcWindows.push([date(left),names[k],names[j],angle+'°',phase,join(hits.map(date)),date(right),
                deg(dist(q.fn(left),aim))+' / '+deg(dist(q.fn(right),aim))]);
            }
          }
        }
      }
      const modern = Array.isArray(c.o.daily);
      if(modern){
        const snapT = target==null ? null : Math.max(target,a);
        const {h:sh,values:svals=[],arc:sarc}=snapT==null ? {} : progressed(snapT);
        const atSnap = row => snapT!=null && row[0] === sample(snapT);
        const detailed = c.includesDaily('western');
        const snapRows = svals.map((x,j)=>{
          const y=arc(j,snapT);
          return [names[j],pos(x)+' '+house(x,sh)+'（'+atBirth(x)+'）',links(x,natalPoints,1),links(x,svals,1,names,j+1),pos(y)+'（'+atBirth(y)+'）',links(y,natalPoints,1)];
        });
        const primaryHits=[];
        for(let k=0;k<10;k++){
          const raDiff=N(E.calcBody(birth,k).ra-hp.armc);
          for(const delta of [0,180])for(let cycle=0;cycle<=1;cycle++){
            const yrs=(N(raDiff-delta)+360*cycle)/0.98564736, atT=birth+yrs*Y;
            if(atT>=start&&atT<end)primaryHits.push([date(atT),P[k],delta?'IC':'MC',yrs.toFixed(4)]);
          }
        }
        return [
          ...(snapT==null?[]:[section('次限、太阳弧与主限 · 年度快照',
            `${date(snapT)} 取样（${target<a?"已移至出生时刻":"所选目标"}），次限对应日 ${date(epoch(snapT))}。次限一日代表 365.2422 日，Naibod 法推进轴点。盘内相位每对只列一次。当前太阳弧 ${deg(sarc)}。`,
            table('对象|次限位置（次限宫/本命宫）|次限对本命 ±1°|次限盘内 ±1°|太阳弧位置（本命宫）|太阳弧对本命 ±1°',snapRows))]),
          section('主限 · 年内过轴','仅列赤经顺向过 MC / IC。',
            primaryHits.length?table('主限时刻|天体|轴|年龄',chronological(primaryHits)):'本期无上述主限过轴事件。'),
          ...(snapT!=null||detailed?[section('次限 · 十二宫',
            '宫制列为实际分宫制。'+(detailed?(snapT==null?'列区间起止宫头，末界仅作对照。':'含取样时刻与区间边界，末界仅作对照。'):'按所选时刻计算。'),
            table('时刻|宫制|宫位|宫头|宫主|本命宫',detailed?cusps:cusps.filter(atSnap)))]:[]),
          ...(detailed?[section('次限与太阳弧 · 边界对照',
            '起止时刻仅作对照，末界不计入本期事件。',
            table('时刻|对象|次限黄经|次限宫|本命宫|对本命 ±1°|次限盘内 ±1°',coords.filter(row=>!atSnap(row))),
            table('时刻|对象|太阳弧长|太阳弧黄经|本命宫|对本命 ±1°',arcs.filter(row=>!atSnap(row))))]:[]),
          section('次限 · 月亮轨迹与月相','按月初及区间边界取样。周期表另列本期前后最近的次限新月、满月，向前不早于出生。',
            table('时刻|次限对应日|推运月亮|次限宫|本命宫|月日角距|对本命 ±1°',moons),
            table('时刻|月相|月日角距|推运太阳|推运月亮',chronological(phases)),
            table('时刻|节律|范围|推运月亮与本命宫',chronological(cycleRows))),
          section('次限 · 换座、过宫与停滞','本命宫使用固定宫头，次限宫使用随时间推进的宫头。',
            table('时刻|对象|类型|从|至|黄经',chronological(changes)),table('时刻|对象|黄经|转向',chronological(stations))),
          section('次限 · 年内精确相位','按黄经求合、六合、刑、拱、冲。盘内行向为两点黄经差的变化方向，固定对轴不列重复事件。',
            table('精确时刻|次限点|本命点|相位|行向',chronological(contacts)),
            table('精确时刻|次限点 A|次限点 B|相位|相对行向',chronological(inside))),
          section('太阳弧 · 年内相位窗口','容许度 ±1°。窗口截于区间边界。入相或出相表示本期只覆盖精确点的一侧。',
            table('区间起|推运点|本命点|相位|阶段|精确时刻|区间止|首末偏差',chronological(arcWindows)))
        ].join('\n\n');
      }
      return [
        section('次限 · 星位与推运轴点','一日代表 365.2422 日。按 Naibod 法每年推进本命子午圈赤经 0.98564736°，结合出生纬度及次限时刻黄赤交角重算轴点与十二宫。末界仅作对照。',
          table('时刻|对象|次限黄经|次限宫|本命宫|对本命 ±1°|次限盘内 ±1°',coords)),
        section('次限 · 十二宫','宫制列显示实际使用的分宫制。',table('时刻|宫制|宫位|宫头|宫主|本命宫',cusps)),
        section('次限 · 月亮轨迹与月相','按月初及区间边界取样。周期表另列本期前后最近的次限新月、满月，向前不早于出生。',
          table('时刻|次限对应日|推运月亮|次限宫|本命宫|月日角距|对本命 ±1°',moons),
          table('时刻|月相|月日角距|推运太阳|推运月亮',chronological(phases)),
          table('时刻|节律|范围|推运月亮与本命宫',chronological(cycleRows))),
        section('次限 · 换座、过宫与停滞','本命宫使用固定宫头，次限宫使用随时间推进的宫头。',
          table('时刻|对象|类型|从|至|黄经',chronological(changes)),table('时刻|对象|黄经|转向',chronological(stations))),
        section('次限 · 年内精确相位','按黄经求合、六合、刑、拱、冲。盘内行向为两点黄经差的变化方向，固定对轴不列重复事件。',
          table('精确时刻|次限点|本命点|相位|行向',chronological(contacts)),
          table('精确时刻|次限点 A|次限点 B|相位|相对行向',chronological(inside))),
        section('太阳弧 · 十星与四轴','所有点均加同一太阳弧，弧长取次限太阳与本命太阳的黄经差。',
          table('时刻|对象|弧长|推进位置|本命宫|对本命 ±1°',arcs)),
        section('太阳弧 · 年内相位窗口','容许度 ±1°。窗口截于区间边界。入相或出相表示本期只覆盖精确点的一侧。',
          table('区间起|推运点|本命点|相位|阶段|精确时刻|区间止|首末偏差',chronological(arcWindows)))
      ].join('\n\n');
    }
    function report(){
      return [lordsAndPeriods(),transitDetail(),directions(),returns(),phases(),retrogrades()].filter(Boolean).join('\n\n');
    }
    return {overview,returnHouses,locationNote,report,target};
  };
})(AstroReport);
