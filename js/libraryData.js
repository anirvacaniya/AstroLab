/* Import only named locations. A longitude, even if unique in one catalogue,
   is insufficient to identify a birthplace. All saved dates are Gregorian. */
;(function (g) {
  'use strict';
  const inRange=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
  function solar(year,month,day,leap=false) {
    if (![year,month,day].every(Number.isInteger) || typeof leap !== 'boolean') return null;
    const entry=g.EPHEM_DATA?.lunar_1900_2115?.[year];
    if (!entry || !inRange(month,1,12) || !inRange(day,1,30))return null;
    const [start,extra,bits]=entry;
    if (leap && extra!==month)return null;
    const index=month-1+Number(leap || (extra>0&&month>extra));
    const length=j=>(bits & (1<<j)) ? 30 : 29;
    if (day>length(index))return null;
    let jd=start+day-1;
    for(let j=0;j<index;j++)jd+=length(j);
    const d=g.AstroEphem.revjul(jd);
    const check=g.AstroEphem.solarToLunar(d.year,d.month,d.day);
    return check.lunarYear===year && check.lunarMonth===month && check.lunarDay===day &&
      check.isLeap===leap ? [d.year,d.month,d.day] : null;
  }

  const clean=s=>typeof s==='string'?s.trim():'';
  const tcAlias={'區':'区','臺':'台','門':'门','蓮':'莲','縣':'县','鄉':'乡','蘭':'兰','鎮':'镇','東':'东','間':'间','員':'员','雲':'云','庫':'库','鹽':'盐','壯':'壮','圍':'围','園':'园','義':'义','觀':'观','豐':'丰','濱':'滨','車':'车','達':'达','長':'长','關':'关','雙':'双','頭':'头','樹':'树','魚':'鱼','鶯':'莺','將':'将','軍':'军','頂':'顶','營':'营','後':'后','龍':'龙','復':'复','興':'兴','線':'线','羅':'罗','萬':'万','巒':'峦','華':'华','蘆':'芦','灣':'湾','壢':'坜','崙':'仑','結':'结','來':'来','內':'内','腳':'脚','麥':'麦','邊':'边','愛':'爱','綠':'绿','島':'岛','滿':'满','壇':'坛','橋':'桥','龜':'龟','壽':'寿','銅':'铜','鑼':'锣','獅':'狮','勢':'势','棲':'栖','橫':'横','歸':'归','烏':'乌','瑪':'玛','岡':'冈','廟':'庙','館':'馆','蘇':'苏','鳥':'鸟','貢':'贡','樂':'乐','霧':'雾','鳳':'凤','彌':'弥','恆':'恒','學':'学','濃':'浓','裡':'里','榮':'荣','嶼':'屿','馬':'马','國':'国','寶':'宝','楊':'杨','峽':'峡','連':'连','寧':'宁','莊':'庄'};
  const normTc=s=>String(s||'').replace(/./g,c=>tcAlias[c]||c);
  const canon=s=>normTc(s).replace(/(特别行政区|维吾尔自治区|回族自治区|壮族自治区|自治区|自治州|自治县|地区|省|市|区|县)$/,'');
  let places;
  function resolve(name,lon) {
    if(!name || !Number.isFinite(lon))return null;
    if(!places) {
      places=[];
      for(const [prov,cities] of g.ChinaGeoDB.DATA) for(const [city,lat,lng,children] of cities) {
        places.push([[...new Set([prov,city])],lat,lng]);
        if(prov===city) places.push([[prov,city],lat,lng]);
        for(const [dist,y,x] of children) {
          places.push([[...new Set([prov,city,dist])],y,x]);
          if(prov===city) places.push([[prov,city,dist],y,x]);
        }
      }
    }
    const q=normTc(name).replace(/\s/g,'');
    const seen=new Set();
    const hits=places.filter(([parts,y,x])=>{
      if(Math.abs(lon-x)>.6)return false;
      const ok=parts.some((_,j)=>{
        const suffix=parts.slice(j);
        return suffix.map(normTc).join('')===q || suffix.map(canon).join('')===q;
      });
      if(!ok)return false;
      const k=`${y},${x}`;
      if(seen.has(k))return false;
      seen.add(k);
      return true;
    });
    return hits.length===1 ? hits[0][1] : null;
  }

  const isLunar = (r, legacy = false) => (legacy ? [r?.calendar] : [r?.calendar, r?.input?.calendar])
    .some(k => ['lunar', '农历', '農曆'].includes(k));
  function normalize(record,legacy,zones) {
    if(!record || typeof record.id!=='string' || !record.id.trim() || typeof record.name!=='string' ||
       record.id.length>200 || record.name.length>500)return null;
    let i=record.input;
    if(legacy){
      const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(record.birth);
      if(!m || ![1,2].includes(+record.sex) || ![undefined,'solar','公历','lunar','农历','農曆'].includes(record.calendar))return null;
      const date=[+m[1],+m[2],+m[3]];
      if(!date)return null;
      const l=record.location, lon=record.longitude;
      const match=l && (l.longitude==null || Math.abs(l.longitude-lon)<.00001);
      const name=match ? [...new Set([l.region,l.city,l.district].map(clean).filter(Boolean))].join(' ') : '';
      i={year:date[0],month:date[1],day:date[2],hour:+m[4],minute:+m[5],second:+(m[6]||0),
        gender:+record.sex===2?'F':'M',tz:record.timezone,lon,lat:match?l.latitude??null:null,
        uncertaintyMinutes:null,locationName:name||clean(l)||clean(record.locationName)||clean(record.birthPlace)};
    }
    if (!i) return null;
    if (isLunar(record, legacy)) {
      const flag=i.isLeap ?? record.isLeap ?? false;
      if (![true,false,0,1,'0','1','true','false'].includes(flag)) return null;
      const date=solar(i.year,i.month,i.day,[true,1,'1','true'].includes(flag));
      if(!date) return null;
      i={...i,year:date[0],month:date[1],day:date[2]};
    }
    i={second:0,uncertaintyMinutes:null,...i};
    const {year,month,day,hour,minute,second,gender,tz,lon,uncertaintyMinutes:u}=i;
    const locationName=clean(i.locationName);
    const lat=i.lat??resolve(locationName,lon);
    if(![year,month,day,hour,minute,second].every(Number.isInteger) ||
      !inRange(year,1800,2200) || !inRange(month,1,12) ||
      !inRange(day,1,new Date(Date.UTC(year,month,0)).getUTCDate()) ||
      !inRange(hour,0,23) || !inRange(minute,0,59) || !inRange(second,0,59) ||
      !['M','F'].includes(gender) || !zones.includes(tz) || !inRange(lon,-180,180) ||
      (lat!==null&&!inRange(lat,-90,90)) || (u!==null&&!(Number.isInteger(u)&&inRange(u,1,60))))return null;
    const name=record.name.trim();
    return {id:record.id,name,category:clean(record.category)||'我的',
      note:typeof record.note==='string'?record.note:'',input:{name,year,month,day,hour,minute,second,
      gender,tz,lat,lon,locationName,uncertaintyMinutes:u}};
  }
  function parse(data,zones) {
    if(!data||!['ziwei-h5','astrolab'].includes(data.format)||data.version!==1||
      !Array.isArray(data.cases)||data.cases.length>100000)throw Error('请使用 AstroLab 或 ZiweiLab 的 JSON 备份。');
    const records=new Map();
    let lunar=0,invalid=0;
    const issues=[];
    for(const r of data.cases) {
      const row=normalize(r,data.format==='ziwei-h5',zones);
      if(!row||records.has(row.id)){
        invalid++;
        const label=clean(r?.name)||String(r?.id||'未命名');
        issues.push(label+' · '+(row?'编号重复':isLunar(r)?'请检查农历日期、闰月、历表范围和必填项':'记录格式或日期无效'));
        continue;
      }
      if(isLunar(r))lunar++;
      records.set(row.id,row);
    }
    const names=Array.isArray(data.groups)?data.groups.map(clean).filter(Boolean):[];
    return {records,lunar,invalid,names,issues};
  }
  g.AstroLibrary={parse,normalize,resolve,solar};
})(globalThis);
