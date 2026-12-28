(function (R) {
  'use strict';
  const {
    E,
    C,
    N,
    S,
    mod,
    diff,
    dist,
    range,
    sign,
    uniq,
    join,
    deg,
    pos,
    pairs,
    chain,
    table,
    root,
    grid,
    sorted,
    track,
    splits,
  } = R;
  const ids = range(11),
    names = '日月水金火木土计罗孛气',
    gong = '戌酉申未午巳辰卯寅丑子亥',
    lords = '火金水月日水金火木土土木';
  const drift = 50.288 / 3600 / 365.25;
  function motion(c) {
    const { birth, date, longitude, start, end, span } = c;
    const rows = [],
      intervals = [];
    for (const k of [2, 3, 4, 5, 6]) {
      const limit = k === 2 ? 8.5 : 6.5;
      const v = (t) => diff(longitude(k, t + 0.001), longitude(k, t - 0.001)) / 0.002;
      const sun = (t) => diff(longitude(k, t), longitude(0, t)),
        f = (t) => Math.abs(sun(t)) - limit;
      const events = (a, b, fn, plus, minus) => {
        const times = grid(a, b, 1),
          out = [];
        let prev = fn(a);
        for (let j = 1; j < times.length; j++) {
          const w = fn(times[j]);
          if (prev >= 0 !== w >= 0)
            out.push([root(fn, times[j - 1], times[j], prev, w), w > 0 ? plus : minus]);
          prev = w;
        }
        return out;
      };
      const calc = (a, b) =>
        [...events(a, b, v, '留转顺', '留转逆'), ...events(a, b, f, '出伏', '入伏')].sort(
          (x, y) => x[0] - y[0]
        );
      const near = calc(birth - 850, birth + 850);
      const desc = (x) => (x ? date(x[0]) + ' ' + x[1] : '850 日内未见');
      const nearest = (type) => {
        const sub = near.filter((x) => x[1].includes(type));
        return desc(sub.filter((x) => x[0] <= birth).at(-1)) + ' / ' + desc(sub.find((x) => x[0] > birth));
      };
      rows.push([
        names[k],
        v(birth).toFixed(5),
        deg(sun(birth)) + (sun(birth) > 0 ? ' 昏方' : ' 晨方') + (f(birth) < 0 ? ' 伏' : ''),
        nearest('留'),
        nearest('伏'),
      ]);
      if (!c.includesYear('qizheng')) continue;
      const list = calc(start, end);
      for (const [a, b, t] of splits(
        start,
        end,
        list.map((x) => x[0])
      )) {
        const first = list.find((x) => x[0] === a)?.[1] || '年初',
          last = list.find((x) => x[0] === b)?.[1] || '年末';
        const state = (v(t) < 0 ? '逆' : '顺') + (f(t) < 0 ? '伏' : '行');
        intervals.push([names[k], span(a, b), first, state, last]);
        if (v(t) < 0 || f(t) < 0) c.event('qizheng', a, names[k] + state, b);
      }
    }
    return [
      '### 留逆与合伏',
      '仅排水金火木土。以中心差分速度过零作留点，水星距日小于 8.5°、其余小于 6.5° 作伏。距日正为东侧，负为西侧，晨昏方位不等同肉眼可见。',
      table('曜|速度 °/日|出生距日|前后留|前后伏界', rows),
      ...(c.includesYear('qizheng') ? [table('曜|选年区间|起|状态|止', intervals)] : []),
    ].join('\n\n');
  }
  function annual(c, l, xiu) {
    const { start, end, birth, year, longitude, orbit, date, span, hp, d } = c;
    const fn = (k, t) =>
      k === 10
        ? N(230.5 + 0.0352003219 * (t - 2442485.166667))
        : N(longitude([0, 1, 2, 3, 4, 5, 6, 11, 11, 12][k], t) + (k === 8 ? 180 : 0));
    const tracks = !c.includesYear('qizheng') ? [] : ids.map((k) =>
      k <= 6 ? orbit(k) : track(k === 10 ? [start, end] : orbit(k === 9 ? 12 : 11).times, (t) => fn(k, t))
    );
    const fixed = [],
      moving = [],
      next = [],
      limits = [],
      touch = [];
    const targets = [...l, hp.asc],
      labels = [...names, '命'];
    for (const k of ids) {
      const tr = tracks[k];
      if (tr) targets.forEach((v, j) => {
        for (const t of tr.hits(v)) {
          fixed.push([
            date(t),
            names[k],
            labels[j],
            deg(v),
            diff(tr.fn(t + 0.001), tr.fn(t - 0.001)) < 0 ? '逆' : '顺',
          ]);
          if (j === 11) c.event('qizheng', t, names[k] + '过命度');
        }
      });
      const step = [1, 0.125, 0.5, 0.5, 1, 2, 2, 0.5, 0.5, 2, 2][k],
        max = [40, 4, 160, 200, 330, 800, 1700, 1400, 1400, 370, 1000][k];
      let g = '',
        x = '',
        a = birth;
      const gongAt = (t) => gong[sign(fn(k, t))],
        starAt = (t) => xiu(fn(k, t) - drift * (t - birth)).name;
      function solve(f, b) {
        let lo = a,
          hi = b;
        const prev = f(a);
        while (hi - lo > 1 / 86400) {
          const t = (lo + hi) / 2;
          if (f(t) === prev) lo = t;
          else hi = t;
        }
        return date(hi) + ' ' + prev + '→' + f(hi);
      }
      for (let t = birth + step; t <= birth + max && (!g || !x); t += step) {
        if (!g && gongAt(t) !== gongAt(a)) g = solve(gongAt, t);
        if (!x && starAt(t) !== starAt(a)) x = solve(starAt, t);
        a = t;
      }
      next.push([names[k], g || max + ' 日未见', x || max + ' 日未见']);
    }
    const first = [
      '### 出生后首次过宫与过宿',
      '按运动方向重新搜索，不以角距除以出生速度。宿界依原模型每年东移 50.288″。',
      table('曜|过宫|过宿', next),
    ].join('\n\n');
    if (!c.includesYear('qizheng')) return first;
    const solar = E.findSolarTerm(c.jd(year, 2, 4), 315),
      birthYear = c.i.year - (birth < E.findSolarTerm(c.jd(c.i.year, 2, 4), 315) ? 1 : 0);
    for (const lim of d.qizheng.dongWeiLimits) {
      const t0 = birth + lim.startAge * 365.2425,
        t1 = birth + lim.endAge * 365.2425;
      const a = Math.max(t0, start),
        b = Math.min(t1, end);
      if (b <= a) continue;
      const path = (mode, t) => {
        const f = (t - t0) / (t1 - t0);
        return N(
          mode ? lim.gIdx * 30 + (hp.asc % 30) - 30 * f : lim.startLon + (lim.endLon - lim.startLon) * f
        );
      };
      for (const [u, v, t] of splits(a, b, [solar])) {
        const yr = year - (t < solar ? 1 : 0),
          tS = mod(yr - 4),
          xX = mod(sign(hp.asc) + yr - birthYear);
        limits.push([
          span(u, v),
          lim.house,
          C.BRANCHES[tS],
          gong[xX],
          ...[0, 1].map((k) => pos(path(k, u)) + ' → ' + pos(path(k, v))),
          deg(dist(path(0, t), path(1, t))),
        ]);
      }
      for (const mode of [0, 1]) {
        const label = mode ? '量天尺' : '统限',
          limit = (t) => path(mode, t);
        const limTr = track([a, b], limit);
        targets.forEach((v, j) => {
          for (const t of limTr.hits(v)) touch.push([date(t), label, labels[j], deg(v)]);
        });
        for (const k of ids) {
          const rel = (t) => N(fn(k, t) - limit(t));
          const points = [a, ...tracks[k].times.filter((t) => t > a && t < b), b];
          const velocity = (t) => diff(rel(t + 0.001), rel(t - 0.001)) / 0.002;
          const knots = [];
          if (k >= 2 && k < 9) {
            let prev = velocity(a);
            for (let j = 1; j < points.length; j++) {
              const v = velocity(points[j]);
              if (v * prev < 0) knots.push(root(velocity, points[j - 1], points[j], prev, v));
              prev = v;
            }
          }
          for (const t of track(sorted([...points, ...knots]), rel).hits(0)) {
            moving.push([date(t), label, names[k], pos(limit(t)), xiu(limit(t) - drift * (t - birth)).name]);
            c.event('qizheng', t, names[k] + '会' + label);
          }
        }
      }
    }
    const dailyQi = [];
    if (c.includesDaily('qizheng')) {
      const mTr = tracks[1];
      const relMoon = track(mTr.times, (t) => N(mTr.fn(t) - drift * (t - birth)));
      const mEvents = [];
      for (const m of d.qizheng.mansions) {
        for (const t of relMoon.hits(m.startLon)) {
          if (t < start || t >= end) continue;
          mEvents.push([date(t), '入宿', m.name, gong[sign(mTr.fn(t + 0.001))], pos(mTr.fn(t))]);
        }
      }
      for (let i = 0; i < 12; i++) {
        for (const t of mTr.hits(i * 30)) {
          if (t < start || t >= end) continue;
          const mLon = mTr.fn(t + 0.0001);
          mEvents.push([date(t), '过宫', gong[i], gong[i], xiu(mLon - drift * (t - birth)).name]);
        }
      }
      mEvents.sort((a, b) => a[0].localeCompare(b[0]));
      dailyQi.push(
        '### 全年太阴逐宿过宫历表',
        '按事件时刻宿界岁差（50.288″/年）求太阴（月亮）入二十八宿，并列太阴过十二宫精确时刻；太阴过本命十一曜及命度见上表「流曜过本命十一曜及命度」。',
        table('时刻|类型|目标宿 / 宫|所在宫|位置 / 当时宿', mEvents)
      );
    }

    return [
      first,
      '### 洞微路径、太岁与小限',
      '太岁与小限按立春换岁，小限自命宫顺黄道。年长 365.2425 日。统限沿原限段的起止度数，量天尺每限从命宫内同度逆行 30°。限表外不延算。',
      table('区间|限|太岁|小限|统限|量天尺|中点差', limits),
      '### 流曜与移动限度交会',
      table('时刻|路径|流曜|交点|当时宿', moving.sort()),
      '### 限度触及本命点对照',
      table('时刻|路径|本命点|黄经', touch.sort()),
      '### 流曜过本命十一曜及命度',
      '以回归黄经相等为准，计为真北交，罗为真南交，孛用平远地点，气沿用原恒速式。',
      table('时刻|流曜|本命点|黄经|方向', fixed.sort()),
      ...dailyQi,
    ].join('\n\n');
  }
  R.qizheng = function (c) {
    const q = c.d.qizheng,
      l = q.bodies11.map((b) => b.lon),
      xiu = (x) => QiZhengEngine.locateMansion(x, q.mansions);
    const asc = c.hp.asc,
      points = [...l, asc, l[1]],
      labels = [...names, '命度', '身度'];
    const bounds = points.map((v, j) => {
      const x = xiu(v),
        a = x.deg,
        b = x.width - a;
      const ref = QiZhengEngine.locateMansion(v, QiZhengEngine.buildMansions(2451545));
      return [
        labels[j],
        x.name,
        deg(a),
        deg(b),
        (a <= b ? '起界 ' : '终界 ') + q.mansions[mod(x.idx + (a <= b ? -1 : 1), 28)].name,
        ref.name + deg(ref.deg),
      ];
    });
    const rows = pairs(ids).map(([a, b]) => {
      const s = sign(l[a]) === sign(l[b]),
        x = xiu(l[a]).idx === xiu(l[b]).idx,
        d = dist(l[a], l[b]);
      return [
        names[a] + names[b],
        (s ? '同宫' : '异宫') + (x ? '同宿' : '异宿'),
        deg(N(l[b] - l[a])),
        ...[0, 180, 120, 90].map((t) => deg(Math.abs(d - t))),
      ];
    });
    const owner = (v, mode) => (mode ? xiu(v).lord : lords[sign(v)]);
    const routes = [
      ['命宫', asc, 0],
      ['命度', asc, 1],
      ['身宫', l[1], 0],
      ['身度', l[1], 1],
    ].map(([n, v, m]) => [
      n,
      owner(v, m),
      chain(
        owner(v, m),
        (s) => owner(l[names.indexOf(s)], m),
        (s) => {
          const x = l[names.indexOf(s)];
          return s + '（' + gong[sign(x)] + xiu(x).name + '）';
        }
      ),
    ]);
    const element = '火水水金火木土土火水木',
      wx = '木火土金水';
    const relation = routes.map(([n, s]) => [
      n + s,
      ...[0, 4, 1, 2, 3].map((j) =>
        join(
          ids
            .filter((k) => mod(wx.indexOf(element[k]) - wx.indexOf(element[names.indexOf(s)]), 5) === j)
            .map((k) => names[k])
        )
      ),
    ]);
    const arc = (a) => {
      const sorted = a.map((k) => l[k]).sort((a, b) => a - b);
      return 360 - Math.max(...sorted.map((x, j) => N(sorted[(j + 1) % sorted.length] - x)));
    };
    const a = sign(asc),
      gather = range(12)
        .map((k) => ids.slice(0, 7).filter((j) => sign(l[j]) === k))
        .filter((arr) => arr.length >= 3);
    const adjacent = [11, 1, 4, 8].map((k) =>
      ids
        .filter((j) => sign(l[j]) === mod(a + k))
        .map((j) => names[j])
        .join('')
    );
    return [
      '### 宿界距离与岁差对照',
      '身度按太阴。角距沿本宿实际宽度量至两界，末列固定 J2000 宿界重排。',
      table('点|本宿|距起|距终|近界与邻宿|J2000 固定界', bounds),
      '### 宫度主链与五行',
      '宫主循宫，度主循宿。四余依计土、罗火、孛水、气木，日火月水。按同我、生我、我生、我克、克我分列。',
      table('起点|首主|追踪', routes),
      table('起点|同我|生我|我生|我克|克我', relation),
      '### 聚会与黄经覆盖弧',
      `日月五星至少三星同宫 ${join(gather.map((a) => a.map((k) => names[k]).join('')))}。五星最小覆盖弧 ${deg(
        arc([2, 3, 4, 5, 6])
      )}，七政覆盖弧 ${deg(arc(range(7)))}。命宫两邻 ${adjacent[0] || '空'} / ${
        adjacent[1] || '空'
      }，三方两翼 ${adjacent[2] || '空'} / ${adjacent[3] || '空'}。`,
      '### 十一曜 55 对',
      '黄经差按后者减前者取 0–360°，四列偏差按短弧量至 0°、180°、120°、90°。',
      table('曜对|宫宿|黄经差|守|对照|三方|正方', rows),
      motion(c),
      annual(c, l, xiu),
    ].join('\n\n');
  };
})(AstroReport);
