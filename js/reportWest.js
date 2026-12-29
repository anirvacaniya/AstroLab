(function (R) {
  'use strict';
  const {
    E,
    C,
    N,
    S,
    mod,
    sign,
    diff,
    dist,
    range,
    uniq,
    join,
    pos,
    deg,
    planets: P,
    lords,
    pairs,
    chain,
    table,
    grid,
    root,
    track,
    sorted,
    changes,
    splits,
  } = R;
  const ids = range(10),
    points = [...P, 'ASC', 'MC', 'DSC', 'IC'],
    angles = [0, 60, 90, 120, 180];
  function patterns(lon) {
    const templates = [
      ['大三角', [0, 120, 240]],
      ['T 三角', [0, 90, 270], '顶点'],
      ['大十字', [0, 90, 180, 270]],
      ['风筝', [0, 60, 180, 300], '两六合端'],
      ['Yod', [0, 150, 210], '顶点'],
      ['神秘矩形', [0, 60, 180, 240]],
      ['小三角', [0, 60, 300], '顶点'],
      ['摇篮', [0, 60, 120, 180]],
    ];
    const rows = [],
      seen = new Set();
    for (const [name, shape, role] of templates) {
      const visit = (arr, edges, max) => {
        const k = arr.length;
        if (k === shape.length) {
          const key = name + arr.slice().sort().join(',');
          if (!seen.has(key)) {
            seen.add(key);
            rows.push([
              name + (max > 3 ? ' 近似' : ' 完整'),
              join(arr.map((i) => P[i])) + (role ? '，' + role + P[arr[0]] : ''),
              edges.join('，'),
              deg(max),
            ]);
          }
          return;
        }
        for (const i of ids) {
          if (arr.includes(i)) continue;
          const next = [],
            errors = [];
          for (let j = 0; j < k; j++) {
            const want = dist(shape[k], shape[j]),
              actual = dist(lon[i], lon[arr[j]]),
              err = Math.abs(want - actual);
            if (err > 5) break;
            errors.push(err);
            next.push(P[i] + '/' + P[arr[j]] + ' ' + want + '°→' + deg(actual) + ' Δ' + deg(err));
          }
          if (next.length === k) visit([...arr, i], [...edges, ...next], Math.max(max, ...errors));
        }
      };
      visit([], [], 0);
    }
    return rows;
  }
  R.patterns = patterns;
  function distribution(c, houses) {
    const { natal: l } = c;
    function tally(labels, fn) {
      return join([...labels].map((x, k) => x + ids.filter((i) => fn(i) === k).length));
    }
    const sortedIds = ids.slice().sort((i, j) => l[i] - l[j]);
    const gaps = sortedIds.map((i, k) => N(l[sortedIds[(k + 1) % 10]] - l[i]));
    const gap = Math.max(...gaps),
      wide = gaps.filter((x) => x >= 60).length;
    const groups = [];
    for (let j = 0; j < 12; j++)
      for (const mode of [0, 1]) {
        const a = ids.filter((k) => (mode ? houses[k] === j + 1 : sign(l[k]) === j));
        if (a.length >= 3) groups.push((mode ? 'H' + (j + 1) : S[j]) + ' ' + join(a.map((k) => P[k])));
      }
    return [
      tally('火土风水', (i) => sign(l[i]) % 4),
      tally(['基本', '固定', '变动'], (i) => sign(l[i]) % 3),
      tally('阳阴', (i) => sign(l[i]) % 2),
      tally('上下', (i) => +(houses[i] <= 6)),
      tally('东西', (i) => +(houses[i] >= 4 && houses[i] <= 9)),
      tally('ⅠⅡⅢⅣ', (i) => Math.floor((houses[i] - 1) / 3)),
      '群星（同座或同宫至少三星）' + join(groups),
      `最大空弧 ${deg(gap)}，不小于 60° 的空弧共 ${wide} 段。`,
    ].join(' · ');
  }
  function nearestChange(c, k, dir) {
    const test = (t) => C.whichHouse(c.longitude(k, t), c.houses(t).cusps);
    let a = c.birth,
      first = test(a);
    for (let j = 1; j <= 180; j++) {
      let b = c.birth + (j * dir) / 1440;
      if (test(b) !== first) {
        const target = test(b);
        for (let i = 0; i < 9; i++) {
          const m = (a + b) / 2;
          if (test(m) === first) a = m;
          else b = m;
        }
        return ((b - c.birth) * 1440).toFixed(2) + ' 分 → H' + target;
      }
      a = b;
    }
    return '180 分内未见';
  }
  function transitWindowsIn(orbit, start, end, target, angle) {
    const orb = 1,
      windows = [];
    for (const delta of angle === 0 || angle === 180 ? [angle] : [angle, -angle]) {
      const aim = N(target + delta),
        f = (t) => Math.abs(diff(orbit.fn(t), aim));
      const hits = orbit.hits(aim),
        bounds = [...orbit.hits(N(aim - orb)), ...orbit.hits(N(aim + orb))];
      for (const [a, b, m] of splits(start, end, bounds)) {
        if (f(m) > orb) continue;
        const exact = hits.filter((t) => t >= a && t < b);
        windows.push({ a, b, exact, aim });
      }
    }
    return windows.sort((a, b) => a.a - b.a);
  }
  function transitWindows(c, k, target, angle) {
    return transitWindowsIn(c.orbit(k), c.start, c.end, target, angle);
  }
  function slowOrbit(c, k, a, b) {
    const step = k === 5 ? 10 : k === 6 ? 15 : 20,
      fn = (t) => c.longitude(k, t),
      points = grid(a, b, step),
      velocity = (t) => diff(fn(t + 0.001), fn(t - 0.001)) / 0.002,
      extra = [];
    let v = velocity(a);
    for (let i = 1; i < points.length; i++) {
      const w = velocity(points[i]);
      if (v * w < 0 || (v === 0 && w !== 0)) extra.push(root(velocity, points[i - 1], points[i], v, w));
      v = w;
    }
    return track(sorted([...points, ...extra]), fn);
  }
  R.transitWindows = transitWindows;
  function transits(c) {
    const modern = Array.isArray(c.o.daily);
    const full = !modern && c.o.fullTransits !== false;
    const { date, natal, axes, start, end, longitude } = c;
    const birthday = c.includesYear('western') && c.o.west?.period === 'birthday';
    const focusStart = birthday ? anniversary(c, c.year - 10) : c.jd(c.year - 10, 1);
    const focusEnd = birthday ? anniversary(c, c.year + 11) : c.jd(c.year + 11, 1);
    const targets = [...natal, ...axes];
    const rows = [],
      major = [];
    const fmtHit = (k) => (t) =>
      date(t) + (diff(longitude(k, t + 0.001), longitude(k, t - 0.001)) < 0 ? ' 逆' : ' 顺');

    // ±10-year (21-year) key outer-planet transit windows (Jupiter..Pluto vs Sun, Moon & 4 angles)
    const focusTargets = [0, 1, 10, 11, 12, 13];
    const focusAngles = [0, 90, 120, 180];
    for (let k = 5; k < 10; k++) {
      const orbit21 = slowOrbit(c, k, focusStart, focusEnd);
      for (const j of focusTargets) {
        for (const angle of focusAngles) {
          const windows = transitWindowsIn(orbit21, focusStart, focusEnd, targets[j], angle);
          if (!windows.length) continue;
          const label = P[k] + ' ' + angle + '° ' + points[j];
          const total = windows.reduce((s, w) => s + w.exact.length, 0);
          windows.forEach(({ a, b, exact }) => {
            const text = exact.map(fmtHit(k));
            major.push([
              a,
              (a === focusStart ? '截入 ' : '') + date(a),
              date(b) + (b === focusEnd ? ' 截止' : ''),
              label,
              total,
              join(text),
            ]);
            if (a < end && b > start) {
              c.event('western', Math.max(a, start), label, Math.min(b, end));
            }
          });
        }
      }
    }

    if (full) {
      for (const k of ids) {
        targets.forEach((target, j) => {
          for (const angle of angles) {
            const windows = transitWindows(c, k, target, angle);
            if (!windows.length) continue;
            const label = P[k] + ' ' + angle + '° ' + points[j];
            windows.forEach(({ a, b, exact, aim }, n) => {
              const text = exact.map(fmtHit(k));
              rows.push([
                label + ' · ' + (n + 1) + '/' + windows.length,
                deg(aim),
                (a === start ? '截入 ' : '') + date(a),
                join(text),
                date(b) + (b === end ? ' 截止' : ''),
              ]);
            });
          }
        });
      }
    }
    return [
      '### 行运重点窗口',
      `前后 10 年（${c.year - 10}–${c.year + 10}，共 21 年，${c.span(focusStart, focusEnd)}），容许度 ±1°，收录木星至冥王星对日月及四轴的合、刑、拱、冲（与 AI 精炼版同窗；截入/截止表示窗口跨界）。重复命中按行运星、目标及相位汇总。`,
      table(
        '进入|离开|相位|21年总命中|本段精确点',
        major.sort((a, b) => a[0] - b[0]).map(([, ...r]) => r)
      ),
      ...(full ? ['### 行运全表 · '+c.o.year+' 年',
      '热带视黄经，十星对本命十星与四轴，双向取相，统一 ±1°。逐日扫描（月亮半日），加留点后分段求根。精确点为空表示该段仅进入容许度。年界截断不代表实际入相或离相。',
      table('组合与段号|目标黄经|入界|精确点与行向|出界', rows)] : []),
    ].join('\n\n');
  }
  function releasing(c) {
    const withDaily = c.includesDaily('western');
    const levels=[], jumps=[];
    const units = [360, 30, 2.5, 5 / 24],
      years = [15, 8, 20, 25, 19, 20, 8, 15, 12, 27, 30, 12];
    const rows = [];
    function visit(path, level, s, a, b) {
      let cur = s;
      for (let j = 0; a < b && a < c.end; j++) {
        const lb = level > 0 && j > 0 && cur === s;
        if (lb) cur = mod(s + 6);
        const end = Math.min(b, a + years[cur] * units[level]),
          signal = [...path, S[cur] + (lb ? ' LB' : '')];
        if (end > c.start) {
          const clipped = c.span(Math.max(c.start,a), Math.min(c.end,end));
          const label = 'L'+(level+1);
          if(level<3)levels.push([signal[0],label,S[cur],lb?'跳脱':(a<c.start?'延续':'起段'),c.span(a,end),clipped]);
          if(withDaily && a>=c.start)jumps.push([c.date(a),signal[0],label,lb?'跳脱 LB':(j?'换座':'起段'),signal.slice(1).join(' / ')]);
          if (level === 3) rows.push([...signal, c.span(Math.max(c.start, a), Math.min(c.end, end))]);
          else if (withDaily || level < 2) visit(signal, level + 1, cur, a, end);
        }
        cur = mod(cur + 1);
        a = end;
      }
    }
    for (const [n, lot] of [
      ['精神', c.d.western.zrSpirit],
      ['福点', c.d.western.zrFortune],
    ])
      visit([n], 0, S.indexOf(lot.rows[0].sign), c.jd(c.i.year, c.i.month, c.i.day), Infinity);
    const modern = Array.isArray(c.o.daily);
    if (!withDaily) {
      return [
        '### 黄道释放 · 主期与次级区间',
        '以精神点和福点分别起算，默认列出 L1–L3 主次周期与本期交集（勾选「展开全年日级明细」可展开按天/时的 L4 四级切片）。',
        table('起点|层级|星座|类型|原始起止|本期区间', levels),
      ].join('\n\n');
    }
    return [
      '### 黄道释放 · 主期与次级区间',
      '以精神点和福点分别起算。L1–L3 列出原始周期与本期交集，L4 的逐段区间见下表。',
      table('起点|层级|星座|类型|原始起止|本期区间',levels),
      '### 黄道释放 L3 / L4',
      '沿原档案出生日期零点起算，各级年数乘 360 日、30 日、2.5 日、5 小时。子级绕回首座跳至对宫（LB），截于上级终点。',
      table('起点|L1|L2|L3|L4|选年内区间', rows),
      ...(!modern ? [
        '### 黄道释放 · 四级交接与跳脱',
        table('时刻|起点|层级|交接|交接后路径',jumps.sort()),
      ] : []),
    ].join('\n\n');
  }
  function firdaria(c, window = null) {
    const { birth, span } = c;
    const start = window ? window.start : birth, end = window ? window.end : Infinity;
    const day = c.d.western.sect.startsWith('日'),
      seq = day ? [0, 3, 2, 1, 6, 5, 4, 7, 8] : [1, 6, 5, 4, 0, 3, 2, 7, 8];
    const years = [10, 9, 13, 8, 7, 12, 11, 3, 2],
      names = [...P.slice(0, 7), '北交', '南交'],
      segments = [];
    let t = birth;
    for (let k = 0; window ? t < end : k < seq.length; k++) {
      const id = seq[k % 9],
        n = id >= 7 ? 1 : 7,
        len = (years[id] * 365.2422) / n;
      for (let j = 0; j < n; j++) {
        const e = t + len;
        if (t < end && e > start)
          segments.push({
            start: Math.max(start, t), end: Math.min(end, e), major: names[id],
            minor: n === 1 ? '—' : names[seq[((k % 9) + j) % 7]],
          });
        t = e;
      }
    }
    return { day, segments, fir:segments.map(f=>[span(f.start,f.end),f.major,f.minor]) };
  }
  R.firdariaCycle = c => firdaria(c).fir;
  // Anniversary boundaries use the same fixed local offset and birth time as the natal chart.
  function anniversary(c, y) {
    const i = c.i;
    const day = Math.min(i.day, new Date(Date.UTC(y, i.month, 0)).getUTCDate());
    return c.jd(y, i.month, day, i.hour + i.minute / 60 + (i.second || 0) / 3600);
  }
  function profection(c, age) {
    const y = c.i.year + age, s = mod(sign(c.axes[0]) + age);
    return { age, house:mod(age)+1, sign:S[s], lord:P[lords[s]],
      start:anniversary(c,y), end:anniversary(c,y+1) };
  }
  // Ten full twelve-house rounds, independent of the selected report year.
  function profectionYears(c) {
    const periods = firdaria(c, {start:c.birth,end:anniversary(c,c.i.year+120)}).segments;
    let cursor = 0;
    return range(120).map(age=>{
      const p = profection(c,age);
      while (cursor < periods.length && periods[cursor].end <= p.start) cursor++;
      const changes = [];
      for (let j=cursor; j<periods.length && periods[j].start<p.end; j++) {
        const f=periods[j];
        changes.push({start:c.date(Math.max(p.start,f.start)),end:c.date(Math.min(p.end,f.end)),
          major:f.major,minor:f.minor});
      }
      return {...p,start:c.date(p.start),end:c.date(p.end),changes};
    });
  }
  R.profectionYears = profectionYears;
  function yearTable(c) {
    return [
      '### 逐年小限与法达 · 0–119 周岁',
      '从出生时刻起，每逢生日按当地出生时间换宫。2 月 29 日出生者在平年按 2 月 28 日。0 岁由上升星座的整宫第一宫起算，每岁顺推一宫，12 年一轮。区间含起点、不含终点。',
      '法达列先写生日当刻的主星 / 副星，其后列出该岁内的交接时刻。每轮 75 年，下一轮沿用同一昼夜顺序。交点主期不分副星。',
      table('周岁|起始时间|结束时间|小限宫|星座|古典年主|法达主星 / 副星及年内交接',
        profectionYears(c).map(p=>[p.age,p.start,p.end,'H'+p.house,p.sign,p.lord,
          p.changes.map((f,j)=>(j?f.start+' 起 ':'')+f.major+' / '+f.minor).join('；')]))
    ].join('\n\n');
  }

  function annual(c) {
    const west = R.westYear(c,{profection,anniversary,firdaria,transitWindows});
    const { year, natal, axes, orbit, houses, birth, date, start, end, longitude, i, span } = c,
      body = [],
      returns = [];
    for (const k of [0, 1])
      for (const t of orbit(k).hits(natal[k])) {
        const h = west.returnHouses?.(t);
        if(!h) returns.push([P[k],date(t)]);
        else returns.push([
          P[k],
          date(t),
          h.system,
          pos(h.asc),
          pos(h.mc),
          join(ids.map((j) => P[j] + pos(longitude(j, t)) + ' H' + C.whichHouse(longitude(j, t), h.cusps))),
        ]);
        if (!k) c.event('western', t, '太阳返照');
      }
    body.push(
      '### 太阳与月亮返照',
      west.locationNote+'摘要只列区间内发生的返照。'+(west.returnHouses?'生日对应的日返可能在区间外，另见下方太阳返照盘。':''),
      table(west.returnHouses?'返照|时刻|宫制|上升|中天|十星位置':'返照|回归时刻', returns)
    );
    const modern = Array.isArray(c.o.daily);
    const pro = [];
    for (const y of [year - 1, year]) {
      if (y < i.year) continue;
      const p = profection(c, y - i.year);
      const a = Math.max(start,p.start), b = Math.min(end,p.end);
      if (a < b) pro.push([span(a,b),p.age,p.house,p.sign,p.lord]);
    }
    const { day, fir } = firdaria(c, {start,end});
    if (!modern) {
      body.push(
        '### 年度小限与法达',
        '周岁生日换整宫，闰日逢平年取二月末。法达按' +
          (day ? '昼' : '夜') +
          '序，交点置末，年长 365.2422 日，七星主期等分七段。',
        table('时段|周岁|宫|星座|古典年主', pro),
        table('法达时段|主星|副星', fir)
      );
    }
    if (!modern && end > birth) {
      const epoch = Math.max(west.target??birth, birth),
        age = (epoch - birth) / 365.2422,
        t = birth + age,
        arc = N(longitude(0, t) - natal[0]);
      const h = houses(birth);

      const hits = [];
      for (let k = 0; k < 10; k++) {
        const a = N(E.calcBody(birth, k).ra - h.armc);
        for (const delta of [0, 180])
          for (let cycle = 0; cycle <= 1; cycle++) {
            const yrs = (N(a - delta) + 360 * cycle) / 0.98564736,
              at = birth + yrs * 365.2422;
            if (at >= start && at < end) hits.push([date(at), P[k], delta ? 'IC' : 'MC', yrs.toFixed(4)]);
          }
      }
      const links = [];
      if(west.target!=null)for (const k of ids) {
        for (const [method, lon] of [
          ['次限', longitude(k, t)],
          ['太阳弧', N(natal[k] + arc)],
        ]) {
          [...natal, ...axes].forEach((target, j) => {
            for (const a of angles) {
              const err = Math.abs(dist(lon, target) - a);
              if (err <= 1 && !(k === j && a === 0 && (method === '太阳弧' || age < 1e-4))) links.push([method, P[k], points[j], a + '°', deg(err)]);
            }
          });
        }
      }
      body.push(
        ...(west.target==null?['### 主限 · 年内过轴','仅列赤经顺向过 MC / IC。']:[
        '### 次限、太阳弧与主限',
        `${date(epoch)} 取样。次限一日一年，推至 ${date(t)}。太阳弧用次限太阳减本命太阳，弧长 ${deg(
          arc
        )}。主限仅算天体赤经顺向过子午圈，Naibod 键每年 0.98564736°，不含地平与纬度校正的其他方向法。`,
        table(
          '对象|本命|次限|太阳弧',
          ids.map((k) => [P[k], pos(natal[k]), pos(longitude(k, t)), pos(natal[k] + arc)])
        ),
        table('取样方法|推运星|本命点|相位（±1°）|偏差', links)]),
        table('主限时刻|天体|轴|年龄', hits)
      );
    }
    const A = globalThis.Astronomy,
      eclipses = [];
    if (A)
      for (const [name, k, search, next] of [
        ['日食', 0, A.SearchGlobalSolarEclipse, A.NextGlobalSolarEclipse],
        ['月食', 1, A.SearchLunarEclipse, A.NextLunarEclipse],
      ]) {
        let x = search(start - 2451545);
        while (x.peak.ut + 2451545 < end) {
          const t = x.peak.ut + 2451545,
            lon = longitude(k, t),
            near = [];
          [...natal, ...axes].forEach((v, j) => {
            for (const a of [0, 90, 180])
              if (Math.abs(dist(lon, v) - a) <= 2)
                near.push(points[j] + ' ' + a + '° Δ' + deg(Math.abs(dist(lon, v) - a)));
          });
          eclipses.push([date(t), name + ' ' + x.kind, pos(lon), join(near), 'H'+C.whichHouse(lon,c.hp.cusps)]);
          c.event('western', t, name);
          x = next(x.peak);
        }
      }
    body.push(
      '### 食相触发',
      A ? '全球食甚时刻，以日食太阳、月食月亮对本命点查合刑冲 ±2°，未限定当地可见。' : '星历不支持，未计算。',
      ...(A ? [table('食甚|食类|黄经|命中|本命宫', eclipses.sort())] : []),
      releasing(c),
      west.report()
    );
    return [west.overview(),...body].join('\n\n');
  }
  R.western = function (c) {
    if (c.includesYear('western') && c.o.west?.period==='birthday') {
      const civil=c;
      c=R.context(c.d,c.o,{start:anniversary(c,c.year),end:anniversary(c,c.year+1)});
      c.westCharts=civil.westCharts;
      // Scan civil-year Jan 1..birthday window separately so the shared index covers the full civil year.
      if (civil.start < c.start) {
        const pre = R.context(civil.d, civil.o, { start: civil.start, end: c.start });
        pre.event = (system, a, label, b = a) => {
          if (a < civil.end && (b === a ? a >= civil.start : b > civil.start)) civil.event(system, a, label, b);
        };
        transits(pre);
        const A = globalThis.Astronomy;
        if (A) {
          for (const [name, search, next] of [
            ['日食', A.SearchGlobalSolarEclipse, A.NextGlobalSolarEclipse],
            ['月食', A.SearchLunarEclipse, A.NextLunarEclipse],
          ]) {
            let x = search(civil.start - 2451545);
            while (x.peak.ut + 2451545 < c.start) {
              civil.event('western', x.peak.ut + 2451545, name);
              x = next(x.peak);
            }
          }
        }
      }
      // The shared index still describes January–December of the selected civil year.
      c.event=(system,a,label,b=a)=>{
        if(a<civil.end && (b===a?a>=civil.start:b>civil.start))civil.event(system,a,label,b);
      };
    }
    const { natal: l, hp, houses, axes, birth } = c,
      modern = [...lords];
    modern[7] = 9;
    modern[10] = 7;
    modern[11] = 8;
    const hpR = houses(birth, 'R'),
      hpW = houses(birth, 'W'),
      house = l.map((x) => C.whichHouse(x, hp.cusps));
    const chainRows = ids.map((k) => [
      P[k],
      ...[lords, modern].map((r) =>
        chain(
          k,
          (i) => r[sign(l[i])],
          (i) => P[i]
        )
      ),
    ]);
    return [
      '### 定位星与闭环',
      table('天体|古典守护|现代守护', chainRows),
      distribution(c, house),
      '### 相位图形',
      '十星几何组合逐边核对，全部误差 ≤3° 为完整，最大误差 >3° 且 ≤5° 为近似。检索大三角、T 三角、大十字、风筝、Yod、神秘矩形、小三角和摇篮。',
      table('组合|星体|目标与实测边|最大偏差', patterns(l)),
      '### 宫头、四轴与分宫对照',
      '角距取黄经短弧，出生偏移向两侧各查 180 分钟并重算星位与宫头。宫序依次为 ' +
        hp.system +
        ' / ' +
        hpR.system +
        ' / 整宫。',
      table(
        '天体|三种宫位|本宫头 / 下宫头|ASC / MC / DSC / IC|向前换宫|向后换宫',
        ids.map((k) => [
          P[k],
          [house[k], C.whichHouse(l[k], hpR.cusps), C.whichHouse(l[k], hpW.cusps)].join('/'),
          [house[k] - 1, house[k] % 12].map((i) => deg(dist(l[k], hp.cusps[i]))).join('/'),
          axes.map((x) => deg(dist(x, l[k]))).join('/'),
          nearestChange(c, k, -1),
          nearestChange(c, k, 1),
        ])
      ),
      '### 法达完整周期',
      '从出生起列首轮 75 年。按昼夜序轮转，交点置末，每年 365.2422 日，七星主期各等分七段。',
      table('法达时段|主星|副星', R.firdariaCycle(c)),
      ...(c.o.yearTables !== false ? [yearTable(c)] : []),
      ...(c.includesYear('western') ? [annual(c)] : []),
      transits(c),
      R.progressionWindow(c),
    ].join('\n\n');
  };
})(AstroReport);
