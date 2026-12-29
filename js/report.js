/* Shared numerical tools and Markdown sections. All dates inside the solver are UT Julian days. */
(function (g) {
  'use strict';
  const E = g.AstroEphem,
    C = g.AstroCommon,
    N = E.norm360,
    S = E.SIGNS_CN;
  const mod = (x, n = 12) => ((x % n) + n) % n,
    diff = (x, y) => N(x - y + 180) - 180,
    dist = (x, y) => Math.abs(diff(x, y));
  const sign = (x) => Math.floor(N(x) / 30),
    range = (n) => Array.from({ length: n }, (_, i) => i);
  const uniq = (a) => [...new Set(a)],
    join = (a) => a.filter((x) => x !== '' && x != null).join('、') || '—';
  const deg = (x) => x.toFixed(3) + '°',
    pos = (x) => S[sign(x)] + deg(N(x) % 30);
  const planets = '太阳 月亮 水星 金星 火星 木星 土星 天王星 海王星 冥王星'.split(' ');
  const lords = [4, 3, 2, 1, 0, 2, 3, 4, 5, 6, 6, 5];
  const pairs = (arr) => arr.flatMap((a, i) => arr.slice(i + 1).map((b) => [a, b]));
  function chain(start, next, label) {
    const arr = [];
    while (!arr.includes(start)) {
      arr.push(start);
      start = next(start);
    }
    const len = arr.length - arr.indexOf(start);
    return (
      [...arr, start].map(label).join(' → ') +
      (len === 1 ? '（定主）' : len === 2 ? '（互主）' : '（' + len + '星环）')
    );
  }
  function table(head, rows) {
    if (!rows.length) return '检索范围内未命中。';
    const h = head.split('|');
    const line = (cells) =>
      '| ' + cells.map((x) => String(x).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |';
    return [line(h), line(h.map(() => '---')), ...rows.map(line)].join('\n');
  }
  function root(f, a, b, x = f(a), y = f(b)) {
    if (Math.abs(x) < 1e-10) return a;
    if (Math.abs(y) < 1e-10) return b;
    if (!Number.isFinite(x + y) || x * y > 0) throw new Error('求根区间异常');
    for (let k = 0; k < 48 && b - a > 1e-7; k++) {
      const u = -x / (y - x),
        t = a + (b - a) * (k >= 5 || u <= 0 || u >= 1 ? 0.5 : u),
        v = f(t);
      if (Math.abs(v) < 1e-9) return t;
      if (v * x > 0) {
        a = t;
        x = v;
      } else {
        b = t;
        y = v;
      }
    }
    return (a + b) / 2;
  }
  function grid(a, b, step) {
    const arr = [];
    for (let j = 0; a + j * step < b; j++) arr.push(a + j * step);
    return [...arr, b];
  }
  function sorted(times) {
    return uniq(times).sort((x, y) => x - y);
  }
  function track(times, fn) {
    const values = times.map(fn);
    // Each angular segment is unwrapped locally. A crossing at the right endpoint belongs to the next segment.
    function hits(target) {
      const list = [];
      for (let i = 1; i < times.length; i++) {
        const a = times[i - 1],
          b = times[i],
          x = diff(values[i - 1], target),
          y = diff(values[i], target);
        if (Math.abs(y - x) >= 180 || x * y > 0 || y === 0) continue;
        const t = root((j) => diff(fn(j), target), a, b, x, y);
        if (!list.length || t - list.at(-1) > 1e-6) list.push(t);
      }
      return list;
    }
    return { times, values, hits, fn };
  }
  function changes(times, fn) {
    const list = [];
    let last = fn(times[0]);
    for (let j = 1; j < times.length; j++) {
      let a = times[j - 1],
        b = times[j],
        v = fn(b);
      if (v !== last) {
        while (b - a > 1 / 172800) {
          const m = (a + b) / 2;
          if (fn(m) === last) a = m;
          else b = m;
        }
        list.push({ t: b, from: last, to: v });
        last = v;
      }
    }
    return list;
  }
  function splits(a, b, dates) {
    const t = sorted([a, ...dates.filter((x) => x > a && x < b), b]);
    return t.slice(1).map((e, i) => [t[i], e, (t[i] + e) / 2]);
  }
  const names = {
    vedic: '印度占星',
    western: '西方占星',
    bazi: '四柱八字',
    ziwei: '紫微斗数',
    qizheng: '七政四余',
  };
  function context(d, o, interval) {
    const i = { tz: 8, minute: 0, second: 0, ...d.input },
      { tz, lat, lon } = i,
      year = o.year;
    const jd = (y, m, day = 1, h = 0) => E.julday(y, m, day, h - tz),
      date = (t) => E.jdToLocalStr(t, tz, 0),
      iso = (t) => date(t).slice(0, 10);
    const birth = jd(i.year, i.month, i.day, i.hour + i.minute / 60 + (i.second || 0) / 3600);
    const start = interval?.start ?? jd(year, 1),
      end = interval?.end ?? jd(year + 1, 1),
      span = (a, b) => date(a) + ' → ' + date(b);
    const at = (t) => {
      const [year, month, day, hour, minute, second] = date(t).split(/[- :]/).map(Number);
      return { ...i, year, month, day, hour, minute, second };
    };
    const cache = new Map(),
      tracks = new Map(),
      events = [];
    function longitude(id, t) {
      if (!cache.has(id)) cache.set(id, new Map());
      const m = cache.get(id);
      if (!m.has(t)) m.set(t, E.longitude(t, id));
      return m.get(t);
    }
    const natal = range(10).map((id) => longitude(id, birth)),
      houses = (t, sys = 'P') => E.houses(t, lat, lon, sys),
      hp = houses(birth);
    const axes = [hp.asc, hp.mc, N(hp.asc + 180), N(hp.mc + 180)];
    function orbit(id) {
      if (!tracks.has(id)) {
        const points = grid(start, end, id === 1 ? 0.5 : 1),
          fn = (t) => longitude(id, t);
        const extra = [];
        if (id >= 2 && id !== 10 && id !== 12) {
          const velocity = (t) => diff(fn(t + 0.001), fn(t - 0.001)) / 0.002;
          let v = velocity(start);
          for (let k = 1; k < points.length; k++) {
            const w = velocity(points[k]);
            if (v * w < 0) extra.push(root(velocity, points[k - 1], points[k], v, w));
            v = w;
          }
        }
        tracks.set(id, track(sorted([...points, ...extra]), fn));
      }
      return tracks.get(id);
    }
    const event = (sys, t, label, e = t) => {
      if (t < end && (e === t ? t >= start : e > start)) events.push({ sys, t: Math.max(t, start), e: Math.min(end, e), label });
    };
    return {
      d,
      o,
      includesYear: key => !o.annual || o.annual.includes(key),
      includesDaily: key => (o.daily == null ? key === 'western' : o.daily.includes(key)),
      i,
      year,
      birth,
      start,
      end,
      jd,
      date,
      iso,
      span,
      at,
      longitude,
      houses,
      hp,
      axes,
      natal,
      orbit,
      event,
      events,
      meta: {},
      westCharts: [],
    };
  }
  const sensSaved = new WeakMap();
  const VIM_LORDS = ['Ket', 'Ven', 'Sun', 'Moon', 'Mars', 'Rah', 'Jup', 'Sat', 'Merc'];
  const VIM_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
  function scanSensitivity(d, minutes) {
    const mins = Math.round(Number(minutes || 0));
    if (!Number.isInteger(mins) || mins < 1 || mins > 60) return null;
    const i = { tz: 8, minute: 0, second: 0, ...d.input };
    const { tz, lat, lon } = i;
    const cacheKey = `${mins}|${i.year}-${i.month}-${i.day}-${i.hour}-${i.minute}-${i.second}|${tz}|${lat}|${lon}|${i.gender || 'M'}`;
    let map = sensSaved.get(d);
    if (map && map.has(cacheKey)) return map.get(cacheKey);
    const jd = (y, m, day = 1, h = 0) => E.julday(y, m, day, h - tz);
    const date = (t) => E.jdToLocalStr(t, tz, 0);
    const birth = jd(i.year, i.month, i.day, i.hour + i.minute / 60 + (i.second || 0) / 3600);
    const at = (t) => {
      const [year, month, day, hour, minute, second] = date(t).split(/[- :]/).map(Number);
      return { ...i, year, month, day, hour, minute, second };
    };
    const jdToIso = (j) => {
      if (C && C.jdToIso) return C.jdToIso(j, E.revjul, tz);
      const r = E.revjul(j + tz / 24);
      return `${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
    };
    const addSol = (j, yrs) => {
      if (!yrs) return j;
      const s0 = E.calcSunSidLonFast(j, 'TRUE_CITRA');
      const targetLon = N(s0 + yrs * 360);
      let t = j + yrs * 365.256363;
      for (let k = 0; k < 2; k++) t += diff(targetLon, E.calcSunSidLonApprox(t, 'TRUE_CITRA')) / 0.9856;
      for (let k = 0; k < 6; k++) {
        const dl = diff(targetLon, E.calcSunSidLonFast(t, 'TRUE_CITRA'));
        t += dl / 0.9856;
        if (Math.abs(dl) < 1e-5) break;
      }
      return t;
    };
    const samples = new Map();
    const calcVedicAt = (t) => {
      const hLah = E.houses(t, lat, lon, 'P', 'LAHIRI_APP');
      const hTc = E.houses(t, lat, lon, 'P', 'TRUE_CITRA_JH');
      const v20 = g.VedicEngine.calcVargas20(hTc.asc);
      const moTc = E.calcBody(t, E.BODY.MOON, { sidMode: 'TRUE_CITRA', truePos: true }).lon;
      const span = 360 / 27;
      const nIdx = Math.floor(moTc / span) % 27;
      const lIdx = nIdx % 9;
      const fracElapsed = (moTc - nIdx * span) / span;
      const mdStart = addSol(t, -fracElapsed * VIM_YEARS[lIdx]);
      const mdEnd = addSol(mdStart, VIM_YEARS[lIdx]);
      return {
        '印占本命上升（Lahiri）': S[sign(hLah.asc)],
        '印占 D1 上升': S[v20['D-1']],
        '印占 D9 上升': S[v20['D-9']],
        '印占 D10 上升': S[v20['D-10']],
        '印占 D60 上升': S[v20['D-60']],
        '印占首运主': VIM_LORDS[lIdx],
        '首运截止日': jdToIso(mdEnd),
      };
    };
    function fields(sec) {
      if (samples.has(sec)) return samples.get(sec);
      const t = birth + sec / 86400;
      const b = at(t);
      if (b.year < 1800 || b.year > 2200) return null;
      const f = {};
      if (sec === 0) {
        const { vedic: v, western: w, bazi, ziwei: z, qizheng: q } = d;
        f['印占本命上升（Lahiri）'] = S[sign(v.d1Rows[0].lahLon)];
        for (const n of [1, 9, 10, 60])
          f['印占 D' + n + ' 上升'] = v.vargaTable.find((r) => r.vKey === 'D-' + n).cells.As;
        f['印占首运主'] = v.vimshottari[0].lord;
        f['首运截止日'] = v.vimshottari[0].end;
        f['西占上升'] = S[sign(w.angleRows[0].lon)];
        w.planetRows.slice(0, 10).forEach((r, k) => (f['西占' + planets[k]] = r.hp));
        for (const r of bazi.pillars.slice(0, 4)) f['八字' + r.title] = r.gz;
        for (const [key, value] of Object.entries({
          紫微命宫: z.meta.mingGong,
          紫微身宫: z.meta.shenGong,
          紫微局: z.meta.bureauName,
        }))
          f[key] = z.meta.lunarOutOfRange ? '表外未算' : value;
        f['七政命宿'] = g.QiZhengEngine.locateMansion(w.angleRows[0].lon, q.mansions).name;
        f['七政身宿'] = q.bodies11[1].shortXiu.split(' ')[0];
        f['七政昼夜'] = q.meta.sectSummary.startsWith('昼') ? '昼生' : '夜生';
      } else {
        Object.assign(f, calcVedicAt(t));
        const hP = E.houses(t, lat, lon, 'P');
        f['西占上升'] = S[sign(hP.asc)];
        for (let k = 0; k < 10; k++) f['西占' + planets[k]] = 'H' + C.whichHouse(E.longitude(t, k), hP.cusps);
        const bz = g.BaZiEngine.calculate(b);
        for (const r of bz.pillars.slice(0, 4)) f['八字' + r.title] = r.gz;
        const z = g.ZiWeiEngine.calculate(b);
        for (const [key, value] of Object.entries({
          紫微命宫: z.meta.mingGong,
          紫微身宫: z.meta.shenGong,
          紫微局: z.meta.bureauName,
        }))
          f[key] = z.meta.lunarOutOfRange ? '表外未算' : value;
        const mans = g.QiZhengEngine.buildMansions(t);
        f['七政命宿'] = g.QiZhengEngine.locateMansion(hP.asc, mans).name;
        f['七政身宿'] = g.QiZhengEngine.locateMansion(E.longitude(t, 1), mans).name;
        f['七政昼夜'] = E.solarAltitude(t, lat, lon) >= 0 ? '昼生' : '夜生';
      }
      samples.set(sec, f);
      return f;
    }
    function refine(sec, key) {
      if (sec === 0) return fields(0)[key];
      const t = birth + sec / 86400;
      if (key === '印占本命上升（Lahiri）') return S[sign(E.houses(t, lat, lon, 'P', 'LAHIRI_APP').asc)];
      if (key.startsWith('印占 D')) {
        const v = E.houses(t, lat, lon, 'P', 'TRUE_CITRA_JH');
        return S[g.VedicEngine.calcVargas20(v.asc)['D-' + key.match(/\d+/)[0]]];
      }
      if (key === '印占首运主') {
        const moTc = E.calcBody(t, E.BODY.MOON, { sidMode: 'TRUE_CITRA', truePos: true }).lon;
        return VIM_LORDS[Math.floor(moTc / (360 / 27)) % 9];
      }
      if (key === '首运截止日') return calcVedicAt(t)[key];
      if (key === '西占上升') return S[sign(E.houses(t, lat, lon, 'P').asc)];
      if (key.startsWith('西占')) {
        const hP = E.houses(t, lat, lon, 'P');
        return 'H' + C.whichHouse(E.longitude(t, planets.indexOf(key.slice(2))), hP.cusps);
      }
      if (key.startsWith('八字')) {
        const bz = g.BaZiEngine.calculate(at(t));
        const r = bz.pillars.slice(0, 4).find((p) => '八字' + p.title === key);
        return r ? r.gz : '';
      }
      if (key.startsWith('紫微')) {
        const z = g.ZiWeiEngine.calculate(at(t));
        if (z.meta.lunarOutOfRange) return '表外未算';
        if (key === '紫微命宫') return z.meta.mingGong;
        if (key === '紫微身宫') return z.meta.shenGong;
        return z.meta.bureauName;
      }
      if (key === '七政命宿' || key === '七政身宿') {
        const mans = g.QiZhengEngine.buildMansions(t);
        return g.QiZhengEngine.locateMansion(
          key === '七政命宿' ? E.houses(t, lat, lon, 'P').asc : E.longitude(t, 1),
          mans
        ).name;
      }
      if (key === '七政昼夜') return E.solarAltitude(t, lat, lon) >= 0 ? '昼生' : '夜生';
      return fields(sec)[key];
    }
    const reqMinSec = -mins * 60, reqMaxSec = mins * 60;
    const times = range(2 * mins + 1)
      .map((j) => (j - mins) * 60)
      .filter((s) => fields(s));
    if (!times.length) return null;
    const truncatedBefore = times[0] > reqMinSec;
    const truncatedAfter = times.at(-1) < reqMaxSec;
    const crossesYear =
      at(birth + reqMinSec / 86400).year !== at(birth + reqMaxSec / 86400).year ||
      at(birth + times[0] / 86400).year !== at(birth + times.at(-1) / 86400).year;
    const stamp = (s) => date(birth + s / 86400).slice(crossesYear ? 0 : 5);
    const baseFields = fields(0);
    const allKeys = Object.keys(baseFields);
    const rows = [], stable = [], unassessable = [], cuts = [];
    const fieldRuns = {};
    const fieldUnassessable = {};
    for (const key of allKeys) {
      const values = times.map((s) => fields(s)[key]);
      const isUnassessable = values.every((v) => v === '表外未算');
      fieldUnassessable[key] = isUnassessable;
      if (isUnassessable) {
        fieldRuns[key] = ['表外未算'];
        unassessable.push(key);
        continue;
      }
      if (key === '首运截止日') {
        const seq = [values[0]];
        for (let k = 1; k < values.length; k++) if (values[k] !== values[k - 1]) seq.push(values[k]);
        fieldRuns[key] = seq;
        if (uniq(values).length > 1) {
          rows.push([
            key,
            uniq(values).length,
            values[0] + ' → ' + baseFields[key] + ' → ' + values.at(-1),
            '窗口首、出生、窗口尾',
          ]);
        } else {
          stable.push(key);
        }
        continue;
      }
      const seq = [values[0]];
      for (let k = 1; k < times.length; k++) {
        if (values[k] !== values[k - 1]) {
          let a = times[k - 1],
            b = times[k];
          while (b - a > 1) {
            const mid = Math.floor((a + b) / 2);
            if (refine(mid, key) === values[k - 1]) a = mid;
            else b = mid;
          }
          seq.push(values[k]);
          cuts.push([b, key, values[k - 1] + ' → ' + values[k], stamp(times[k])]);
        }
      }
      fieldRuns[key] = seq;
      if (seq.length === 1) stable.push(key + ' ' + seq[0]);
      else rows.push([key, uniq(values).length, seq.join(' → '), baseFields[key]]);
    }
    cuts.sort((a, b) => a[0] - b[0]);
    const prefix = { vedic: '印占', western: '西占', bazi: '八字', ziwei: '紫微', qizheng: '七政' };
    const systems = {};
    for (const sys of Object.keys(prefix)) {
      const take = (key) => key.startsWith(prefix[sys]) || (sys === 'vedic' && key === '首运截止日');
      systems[sys] = {
        fields: allKeys.filter(take).map((key) => ({
          key,
          values: times.map((s) => fields(s)[key]),
          baseValue: baseFields[key],
          runs: fieldRuns[key],
          unassessable: !!fieldUnassessable[key],
        })),
        cuts: cuts.filter((x) => take(x[1])).map(([s, key, change, firstObs]) => ({
          stamp: stamp(s),
          key,
          change,
          offset: s,
          firstObserved: firstObs,
        })),
      };
    }
    const result = {
      minutes: mins,
      baseStamp: stamp(0),
      requestedStart: stamp(reqMinSec),
      requestedEnd: stamp(reqMaxSec),
      actualStart: stamp(times[0]),
      actualEnd: stamp(times.at(-1)),
      truncatedBefore,
      truncatedAfter,
      times: times.map((s) => ({ offset: s / 60, sec: s, stamp: stamp(s) })),
      systems,
      _rows: rows,
      _stable: stable,
      _unassessable: unassessable,
      _cuts: cuts,
      _stamp: stamp,
    };
    if (!map) { map = new Map(); sensSaved.set(d, map); }
    map.set(cacheKey, result);
    return result;
  }
  function sensitivity(c, analysis) {
    const scan = scanSensitivity(c.d, c.o.minutes);
    if (!scan) return () => '';
    Object.assign(analysis, {
      minutes: scan.minutes,
      baseStamp: scan.baseStamp,
      requestedStart: scan.requestedStart,
      requestedEnd: scan.requestedEnd,
      actualStart: scan.actualStart,
      actualEnd: scan.actualEnd,
      truncatedBefore: scan.truncatedBefore,
      truncatedAfter: scan.truncatedAfter,
      times: scan.times,
      systems: scan.systems,
    });
    const prefix = { vedic: '印占', western: '西占', bazi: '八字', ziwei: '紫微', qizheng: '七政' };
    const truncNote = scan.truncatedBefore || scan.truncatedAfter
      ? `（请求 ${scan.requestedStart} 至 ${scan.requestedEnd}，受 1800–2200 边界${scan.truncatedBefore && scan.truncatedAfter ? '双端' : scan.truncatedBefore ? '前端' : '后端'}截断，实际采样 ${scan.actualStart} 至 ${scan.actualEnd}，共 ${scan.times.length} 个整分钟偏移样本）`
      : `（${scan.actualStart} 至 ${scan.actualEnd}，共 ${scan.times.length} 个整分钟偏移样本）`;
    return function forSystem(system) {
      const take = (key) =>
        !system || key.startsWith(prefix[system]) || (system === 'vedic' && key === '首运截止日');
      const changed = scan._rows.filter((r) => take(r[0])),
        fixed = scan._stable.filter(take),
        unav = scan._unassessable.filter(take);
      return [
        '### 出生时间敏感性',
        `原时刻 ${scan.baseStamp}。只比较不同出生时刻的盘面变化，不校正出生时间。当地钟表时间 ±${scan.minutes} 分钟${truncNote}。保留输入秒数，超出 1800–2200 的样本截去。相邻样本变化时二分至 1 秒，分钟内往返可能漏检。` +
          (!system || system === 'vedic' ? '印占 D1/D9/D10/D60 上升沿用 True Citra 分盘口径，另单列 Lahiri 本命上升对照；首运截止仅比较日期。' : ''),
        changed.length
          ? table('项目|不同值数|采样顺序|中心或说明', changed)
          : (fixed.length ? '已检可评估字段在采样范围内均保持一致。' : '所查字段均超出可评估范围。'),
        fixed.length ? '已检未变字段包括 ' + join(fixed) + '。' : '',
        unav.length ? '不可评估字段（出生超出 1900–2115 农历表）：' + join(unav) + '。' : '',
        '### 临界点复算',
        table(
          '估计切换秒|项目|前后值|首次观察样本',
          scan._cuts.filter((x) => take(x[1])).map(([s, ...r]) => [scan._stamp(s), ...r])
        ),
      ]
        .filter(Boolean)
        .join('\n\n');
    };
  }
  function calendar(c) {
    const keys = Object.keys(names).filter(c.includesYear);
    if (!keys.length) return '';
    const { iso, date, jd, year } = c;
    const events = c.events.filter(ev => keys.includes(ev.sys));
    events.sort((a, b) => a.t - b.t);
    const months = range(12).map((k) => {
      const a = jd(year, k + 1),
        b = k === 11 ? c.end : jd(year, k + 2);
      return [
        k + 1 + '月',
        ...keys.map((sys) => {
          const ev = events.filter((x) => x.sys === sys && x.t < b && (x.e > a || x.t >= a));
          if (ev.length) {
            return ev.length + ' 项 · ' + (ev[0].t < a ? '上月延续 ' : iso(ev[0].t).slice(5) + ' ') + ev[0].label;
          }
          if (sys === 'ziwei') {
            if (c.d.ziwei.meta.lunarOutOfRange) return '表外';
            const lastDay = new Date(Date.UTC(year, k + 1, 0)).getUTCDate();
            if (E.solarToLunar(year, k + 1, 1).outOfRange && E.solarToLunar(year, k + 1, lastDay).outOfRange) return '表外';
          }
          return '无命中';
        }),
      ];
    });
    const byDay = new Map();
    for (const ev of events) {
      const key = iso(ev.t);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(ev);
    }
    const overlap = [];
    for (const [day, ev] of byDay) {
      if (uniq(ev.map((x) => x.sys)).length < 2) continue;
      overlap.push([
        day,
        join(ev.map((x) => ({vedic:'印占',western:'西占',bazi:'八字',ziwei:'紫微',qizheng:'七政'})[x.sys] + ' ' + date(x.t).slice(11) + ' ' + x.label)),
      ]);
    }
    const scopeText = {
      vedic: '印占含慢星/交点换座与木土双过境叠运主（不含普通三限交接）',
      western: '西占含 21 年外行星重点窗口、太阳返照与日月食',
      bazi: '八字含节令流月与大运交接',
      ziwei: '紫微含农历流月分段',
      qizheng: '七政含五星留逆合伏、过命度与流曜会本命',
    };
    return [
      '## 年度交会索引',
      `按当地公历月份汇总索引事件，每格列出数量和首项。收录范围：${keys.map(k => scopeText[k]).join('；')}。跨月窗口每月计一次，延续项沿用原始名称。年初截入的窗口统一列在 1 月 1 日，实际起点可能早于该日。同日表只列当天开始的项目。格内「无命中」表示当月无上述收录项（不代表未收录项无变化），「表外」表示超出历表未推算。共享天体或地平轴的变化可能关联，次数不代表独立证据或概率。`,
      table(['月份',...keys.map(k => ({vedic:'印占',western:'西占',bazi:'八字',ziwei:'紫微',qizheng:'七政'})[k])].join('|'), months),
      ...(keys.length > 1 ? ['### 同日触发与窗口起点', table('日期|同日项目', overlap)] : []),
    ].join('\n\n');
  }
  const saved = new WeakMap();

  function build(d, opts = {}) {
    const minutes = opts.minutes !== undefined
      ? opts.minutes
      : (d.input.uncertaintyMinutes === 0 ? null : d.input.uncertaintyMinutes);
    const o = {
      year: Number(opts.year ?? new Date().getFullYear()),
      minutes: minutes == null || minutes === '' ? null : Number(minutes),
      month: Number(opts.month ?? 0),
      day: Number(opts.day ?? 1),
      annual: opts.annual == null || opts.annual === true ? Object.keys(names) :
        Object.keys(names).filter(k => Array.isArray(opts.annual) && opts.annual.includes(k)),
      daily: opts.daily == null ? null : (opts.daily === true ? Object.keys(names) :
        Object.keys(names).filter(k => Array.isArray(opts.daily) && opts.daily.includes(k))),
      fullTransits: opts.fullTransits !== false,
      yearTables: opts.yearTables !== false,
      west: opts.west ?? {},
    };
    for (const [k, a, b] of [
      ['year', 1799, 2320],
      ['minutes', 1, 60],
      ['month', 0, 12],
      ['day', 1, 31],
    ]) {
      if (k === 'minutes' && o.minutes === null) continue;
      if (!Number.isInteger(o[k]) || o[k] < a || o[k] > b)
        throw new RangeError('请检查专题年份、误差范围或月份');
    }
    if (o.month && o.day > new Date(Date.UTC(o.year, o.month, 0)).getUTCDate())
      throw new RangeError('所选月份没有该日');
    const key = JSON.stringify([o, d.input]);
    if (saved.get(d)?.key === key) return saved.get(d).value;
    const c = context(d, o),
      parts = {},
      header = [
        `> **专题年份 ${o.year}**${o.minutes ? ` · 出生误差 ±${o.minutes} 分钟` : ''} · ${C.utcOffset(c.i.tz)} · ${g.Astronomy ? 'Astronomy Engine 主星历' : '解析备用星历'}`,
        '>',
        '> 计算规则 1.1　时间沿用出生地点及固定时区，不另推夏令时。年度窗口含起点、不含终点，跨年时按年界截取。时刻精度受模型限制。',
        '>',
        '> 读表说明　H1–H12 表示宫位，°、′、″ 分别表示度、角分、角秒。— 表示无对应项或无可用值。',
      ].join('\n');
    const analysis = o.minutes ? {} : null;
    const sensitivityFor = analysis ? sensitivity(c, analysis) : () => '';
    for (const k of Object.keys(names)) parts[k] = R[k](c);
    const value = {
      parts,
      meta: c.meta,
      westCharts:c.westCharts,
      options: o,
      header,
      scan: sensitivityFor(),
      scans: Object.fromEntries(Object.keys(names).map((k) => [k, sensitivityFor(k)])),
      analysis,
      index: calendar(c),
      events: c.events.map(({sys,t,e,label}) => ({
        sys, start:c.date(t), end:c.date(e), label,
        months:range(12).filter(k => {
          const a = c.jd(c.year,k+1), b = k === 11 ? c.end : c.jd(c.year,k+2);
          return t < b && (e > a || t >= a);
        }),
      })),
    };
    saved.set(d, { key, value });
    return value;
  }
  const R = (g.AstroReport = {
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
    planets,
    lords,
    pairs,
    chain,
    table,
    root,
    grid,
    sorted,
    track,
    changes,
    splits,
    context,
    scanSensitivity,
    build,
  });
})(globalThis);
