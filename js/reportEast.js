(function (R) {
  'use strict';
  const { C, E, mod, join, range, table, uniq, pairs, splits } = R;
  const { STEMS: G, BRANCHES: B, GZ60: gz } = C,
    { HIDDEN_STEMS: hidden, JIE_DEFS: jie } = BaZiEngine;
  const wx = '木火土金水',
    el = (g) => Math.floor(G.indexOf(g) / 2),
    phase = (b) => el(hidden[b][0]);
  const groups = [
    '申子辰水',
    '亥卯未木',
    '寅午戌火',
    '巳酉丑金',
    '亥子丑水',
    '寅卯辰木',
    '巳午未火',
    '申酉戌金',
  ];
  const stemPairs = ['甲己土', '乙庚金', '丙辛水', '丁壬木', '戊癸火'];
  const match = (list, a, b) => a !== b && list.find((s) => s.includes(a) && s.includes(b));
  const collide = (a, b) => mod(B.indexOf(a) - B.indexOf(b)) === 6;
  function relations(rows, month) {
    const out = [],
      stems = rows.map((r) => r[1][0]),
      branches = rows.map((r) => r[1][1]);
    const supports = (e) => (wx[phase(month)] === e ? '得月支本气' : '月支本气不同');
    for (const [[l, p], [r, q]] of pairs(rows)) {
      const [a, b] = p,
        [u, v] = q,
        items = [];
      const tie = match(stemPairs, a, u);
      if (p === q) items.push(l === '运' && r === '岁' ? '岁运并临' : '伏吟');
      if (tie) {
        const rivals = stems.filter((x) => x === a || x === u).length > 2;
        const position = R.natalSpacing(l, r);
        items.push('干合' + tie[2] + '（' + supports(tie[2]) +
          (rivals ? '，多干同合' : '') + (position ? '，' + position : '') + '）');
      }
      const clash = match(['甲庚', '乙辛', '丙壬', '丁癸'], a, u);
      if (clash) items.push('干冲');
      if (collide(b, v)) items.push(clash ? '反吟（天冲地冲）' : '支冲');
      if (match(['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'], b, v)) items.push('六合');
      if (match(['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'], b, v)) items.push('害');
      if (match(['子酉', '卯午', '辰丑', '未戌', '寅亥', '巳申'], b, v)) items.push('破');
      if (match(['子卯', '寅巳申', '丑戌未'], b, v) || (b === v && '辰午酉亥'.includes(b)))
        items.push(b === v ? '自刑' : '刑');
      if (items.length) out.push(l + p + '/' + r + q + ' ' + items.join('·'));
    }
    const formed = [],
      waiting = [];
    groups.forEach((s, j) => {
      const set = [...s.slice(0, 3)],
        missing = set.filter((b) => !branches.includes(b)),
        e = s[3];
      const tag = s + (j < 4 ? '三合' : '三会');
      if (missing.length === 1) waiting.push(tag + '待' + missing[0]);
      if (!missing.length) {
        const sources = rows.filter((x) => set.includes(x[1][1])).map(([k, p]) => k + p);
        const clash = branches.filter((b) => set.some((v) => collide(b, v)));
        const exposed = stems.some((a) => wx[el(a)] === e);
        formed.push(
          tag +
            '（' +
            sources.join('/') +
            '，' +
            supports(e) +
            (exposed ? '，透' : '，未透') +
            (clash.length ? '，受冲' + clash.join('') : '，未见支冲') +
            '）'
        );
      }
    });
    if ([...'辰戌丑未'].every(b => branches.includes(b))) {
      formed.push('辰戌丑未四库齐列（' + rows.filter(([,p])=>'辰戌丑未'.includes(p[1])).map(([l,p])=>l+p).join('/') + '）');
    }
    return { out, formed, waiting };
  }
  R.relations = relations;
  const orderA = [
    '壬10癸20',
    '癸9辛3己18',
    '戊7丙7甲16',
    '甲10乙20',
    '乙9癸3戊18',
    '戊5庚9丙16',
    '丙10己9丁11',
    '丁9乙3己18',
    '戊10壬3庚17',
    '庚10辛20',
    '辛9丁3戊18',
    '戊7甲5壬18',
  ];
  const orderB = [
    '壬7癸23',
    '癸7庚5己18',
    '戊5丙5甲20',
    '甲7乙23',
    '乙7壬5戊18',
    '戊7庚5丙18',
    '丙7丁23',
    '丁7甲5己18',
    '戊5壬5庚20',
    '庚7辛23',
    '辛7丙5戊18',
    '戊5甲5壬20',
  ];
  function command(order, b, prev, next, t, date) {
    const str = order[B.indexOf(b)],
      steps = [...str.matchAll(/(.)(\d+)/g)];
    let a = prev;
    for (const [, s, n] of steps) {
      const end = s === steps.at(-1)[1] ? next : Math.min(next, a + Number(n));
      if (t < end) return [str, s, date(a), date(end) + (end === next ? ' 换节' : '')];
      a = end;
    }
    throw Error('司令超出节令');
  }
  R.bazi = function (c) {
    const { d, birth, year, start, end, date, span, i, jd, o } = c,
      b = d.bazi;
    const nat = b.pillars.slice(0, 4).map(({ gz }, j) => ['年月日时'[j], gz]),
      dm = nat[2][1][0],
      m = nat[1][1][1];
    const god = (s) => BaZiEngine.tenGod(G.indexOf(dm), G.indexOf(s));
    const stems = nat.map((x) => x[1][0]),
      hiddenRows = nat.flatMap(([l, p]) => hidden[p[1]].map((s, k) => [l + p[1] + '本中余'[k] + '气', s]));
    const same = (s, rows, exact) =>
      join(rows.filter(([, t]) => (exact ? s === t : el(s) === el(t))).map(([label, t]) => label + t));
    const roots = nat.map(([l, p]) => [
      l + p[0],
      same(p[0], hiddenRows, true),
      same(p[0], hiddenRows, false),
    ]);
    const exposed = hiddenRows.map(([l, s]) => [
      l + s,
      god(s),
      same(
        s,
        nat.map(([l, p]) => [l, p[0]]),
        true
      ),
    ]);
    const deg = jie.find((r) => B[(r[3] + 1) % 12] === m)[0],
      prev = E.findSolarTerm(birth, deg),
      next = E.findSolarTerm(prev + 30, (deg + 30) % 360);
    const cmd = [orderA, orderB].map((v, j) => [
      j ? '卷二对照表' : '分日表 A',
      ...command(v, m, prev, next, birth, date),
    ]);
    const weights = G.map(
      (s) =>
        stems.filter((x) => x === s).length +
        hiddenRows.reduce((sum, [l, t]) => sum + (s === t ? 1 / hidden[l[1]].length : 0), 0)
    );
    const season = phase(m);
    const power = G.map((s, j) => [
      s,
      god(s),
      wx[el(s)],
      '旺相死囚休'[mod(el(s) - season, 5)],
      weights[j].toFixed(2),
    ]);
    const rel=relations(nat,m);
    const body = [
      '### 通根与透干',
      table('透干|同干根|同五行根（含同干）', roots),
      table('支位藏干|十神|同干透出（含日干）', exposed),
      '### 分日司令与力量',
      `${m}月，交节后 ${(birth - prev).toFixed(
        5
      )} 日。按整 24 小时递进，末段延至下节。A 表与[《三命通会》卷二](https://zh.wikisource.org/wiki/三命通會/卷二)分别排算。${
        cmd[0][2] === cmd[1][2] ? '司令一致' : '司令不同'
      }。`,
      table('规则|分日（干及天数）|当令|起点|下一界', cmd),
      '月支本气为旺，按生克排相休囚死。四透干各 1，四支各 1 均分给藏干，含日主。只量化分布，未将权重当作传统旺衰定论。',
      table('干|十神|五行|季态|份额', power),
      '### 原局干支关系',
      '仅原局四柱标记相邻或隔位。干合及三合三会对照本命月支本气，列出对应五行，不判断是否化成。',
      '配对 ' + join(rel.out) + '。支齐 ' + join(rel.formed) + '。缺一支 ' + join(rel.waiting) + '。',
    ];
    const forward = b.meta.genderLabel.includes('顺'),
      ratio = (forward ? next - birth : birth - prev) / 3;
    const luck = range(10).map((k) => birth + (ratio + 10 * k) * 365.2422),
      alt = range(10).map((k) => birth + (ratio + 10 * k) * 360);
    const luckAt = (t, edges) =>
      t < birth
        ? '出生前'
        : t < edges[0]
        ? '童限'
        : b.daYunRows[edges.filter((x) => t >= x).length - 1]?.gz || '超出九运';
    if (c.includesYear('bazi')) {
      const terms = jie
        .map(([lon, name, month]) => [E.findSolarTerm(jd(year, month, 5), lon), name])
        .sort((a, b) => a[0] - b[0]);
      const indices = terms.map((x) => x[0]),
        rows = [];
      let last = null;
      for (const [a, e, mid] of splits(start, end, [birth, ...indices, ...luck])) {
        const [yr, mo] = BaZiEngine.calculate(c.at(mid)).pillars.map((x) => x.gz),
          dy = luckAt(mid, luck);
        const all = [...nat, ...(gz.includes(dy) ? [['运', dy]] : []), ['岁', yr], ['流月', mo]];
        const current = relations(all, m);
        const actions = [
          ...current.out.filter((v) => !rel.out.includes(v)),
          ...current.formed.filter((v) => !rel.formed.includes(v)),
        ];
        const plus = actions.filter((x) => !last?.includes(x)),
          minus = (last || []).filter((x) => !actions.includes(x));
        const mark =
          terms.find((x) => x[0] === a)?.[1] || (a === start ? '年初' : a === birth ? '出生' : '交运');
        rows.push([
          mark + ' ' + span(a, e),
          dy + ' / ' + yr + ' / ' + mo,
          god(mo[0]) + ' / ' + hidden[mo[1]].map(god).join('·'),
          join(plus),
          join(minus),
        ]);
        last = actions;
        c.event('bazi', a, mark + mo, e);
      }
      body.push(
        '### 节令流月与四层作用',
        '按太阳视黄经交节，立春换年，大运交接另切段。五行对照本命月支本气。首段列当前作用，此后只列变动，未解除条目延续。',
        table('界点与区间|大运 / 流年 / 流月|月干十神 / 藏干十神|成立或改变|解除', rows)
      );

      // All 24 Solar Terms of selected year + Day-Master seasonal strength (旺相休囚死)
      const TERMS24 = [
        [285, '小寒', 1], [300, '大寒', 1], [315, '立春', 2], [330, '雨水', 2],
        [345, '惊蛰', 3], [0, '春分', 3], [15, '清明', 4], [30, '谷雨', 4],
        [45, '立夏', 5], [60, '小满', 5], [75, '芒种', 6], [90, '夏至', 6],
        [105, '小暑', 7], [120, '大暑', 7], [135, '立秋', 8], [150, '处暑', 8],
        [165, '白露', 9], [180, '秋分', 9], [195, '寒露', 10], [210, '霜降', 10],
        [225, '立冬', 11], [240, '小雪', 11], [255, '大雪', 12], [270, '冬至', 12],
      ];
      const dmEl = el(nat[2][1][0]);
      const seasonState = (mBr) => {
        const mEl = phase(mBr);
        const diffEl = mod(dmEl - mEl, 5);
        return ['旺（当令）', '相（得生）', '死（受克）', '囚（耗力）', '休（泄气）'][diffEl];
      };
      const t24Rows = TERMS24.map(([lon, nm, mo]) => {
        const jt = E.findSolarTerm(jd(year, mo, lon % 30 === 15 ? 6 : 21), lon);
        const [, mGz] = BaZiEngine.calculate(c.at(jt + 0.02)).pillars.map((x) => x.gz);
        return [nm, `${lon}°`, date(jt), mGz, seasonState(mGz[1])];
      });
      body.push(
        '### 二十四节气精确交节与月令旺衰',
        table('节气|黄经|当地交节时刻|当令月柱|日元月令状态', t24Rows)
      );

      // 12 Solar-Term Months ShenSha & Key Triggers (aligned with BaZiEngine rules)
      const natYrSt = nat[0][1][0], natYrBr = nat[0][1][1], natDySt = nat[2][1][0], natDyBr = nat[2][1][1];
      const TY_MAP = { 甲:'丑未', 戊:'丑未', 庚:'丑未', 乙:'子申', 己:'子申', 丙:'亥酉', 丁:'亥酉', 壬:'卯巳', 癸:'卯巳', 辛:'午寅' };
      const LU_MAP = { 甲:'寅', 乙:'卯', 丙:'巳', 丁:'午', 戊:'巳', 己:'午', 庚:'申', 辛:'酉', 壬:'亥', 癸:'子' };
      const YR_MAP = { 甲:'卯', 乙:'辰', 丙:'午', 丁:'未', 戊:'午', 己:'未', 庚:'酉', 辛:'戌', 壬:'子', 癸:'亥' };
      const YM_MAP = { 寅:'申', 午:'申', 戌:'申', 申:'寅', 子:'寅', 辰:'寅', 巳:'亥', 酉:'亥', 丑:'亥', 亥:'巳', 卯:'巳', 未:'巳' };
      const TH_MAP = { 寅:'卯', 午:'卯', 戌:'卯', 申:'酉', 子:'酉', 辰:'酉', 巳:'午', 酉:'午', 丑:'午', 亥:'子', 卯:'子', 未:'子' };
      const HG_MAP = { 寅:'戌', 午:'戌', 戌:'戌', 申:'辰', 子:'辰', 辰:'辰', 巳:'丑', 酉:'丑', 丑:'丑', 亥:'未', 卯:'未', 未:'未' };
      const JS_MAP = { 寅:'亥', 午:'亥', 戌:'亥', 申:'巳', 子:'巳', 辰:'巳', 巳:'寅', 酉:'寅', 丑:'寅', 亥:'申', 卯:'申', 未:'申' };
      const WS_MAP = { 寅:'巳', 午:'巳', 戌:'巳', 申:'亥', 子:'亥', 辰:'亥', 巳:'申', 酉:'申', 丑:'申', 亥:'寅', 卯:'寅', 未:'寅' };
      const buildShaRow = (nm, a, bT) => {
        const mid = (a + bT) / 2;
        const [yGz, mGz] = BaZiEngine.calculate(c.at(mid)).pillars.map((x) => x.gz);
        const mb = mGz[1];
        const hits = [];
        if (TY_MAP[natYrSt]?.includes(mb) || TY_MAP[natDySt]?.includes(mb)) hits.push('天乙贵人');
        if (LU_MAP[natDySt] === mb) hits.push('禄神');
        if (YR_MAP[natDySt] === mb) hits.push('羊刃');
        if (YM_MAP[natYrBr] === mb || YM_MAP[natDyBr] === mb) hits.push('驿马');
        if (TH_MAP[natYrBr] === mb || TH_MAP[natDyBr] === mb) hits.push('桃花');
        if (HG_MAP[natYrBr] === mb || HG_MAP[natDyBr] === mb) hits.push('华盖');
        if (JS_MAP[natYrBr] === mb || JS_MAP[natDyBr] === mb) hits.push('劫煞');
        if (WS_MAP[natYrBr] === mb || WS_MAP[natDyBr] === mb) hits.push('亡神');
        if (mb === yGz[1]) hits.push('月值太岁');
        else if (collide(mb, yGz[1])) hits.push('月冲太岁');
        return [nm, span(a, bT), mGz, god(mGz[0]), seasonState(mb), join(hits)];
      };
      const moShaRows = [
        ...(terms[0][0] > start ? [buildShaRow('年初续段', start, terms[0][0])] : []),
        ...terms.map(([jt, nm], idx) => buildShaRow(nm, jt, idx + 1 < terms.length ? terms[idx + 1][0] : end)),
      ];
      body.push(
        '### 当年流月神煞与月令分段',
        `含年初续段与当年十二节令共 ${moShaRows.length} 段。`,
        table('节令|区间|流月|月干十神|日元旺衰|当月神煞与岁冲', moShaRows)
      );
      if (o.month) {
        const days = new Date(Date.UTC(year, o.month, 0)).getUTCDate();
        body.push(
          '### 流日 · 当地正午快照',
          table(
            '当地公历日|日柱|日干十神|大运 / 年柱 / 月柱|与原局及运年月作用',
            range(days).map((k) => {
              const t = jd(year, o.month, k + 1, 12),
                [y, lm, day] = BaZiEngine.calculate(c.at(t)).pillars.map((x) => x.gz),
                dy = luckAt(t, luck);
              const r = relations(
                [...nat, ...(gz.includes(dy) ? [['运', dy]] : []), ['岁', y], ['流月', lm], ['流日', day]],
                m
              );
              return [
                c.iso(t),
                day,
                god(day[0]),
                [dy,y,lm].join(' / '),
                join([...r.out, ...r.formed].filter((s) => s.includes('流日'))),
              ];
            })
          )
        );
      } else if (c.includesDaily('bazi')) {
        const allDays = [];
        for (let mo = 1; mo <= 12; mo++) {
          const days = new Date(Date.UTC(year, mo, 0)).getUTCDate();
          for (let k = 0; k < days; k++) {
            const t = jd(year, mo, k + 1, 12),
              [y, lm, day] = BaZiEngine.calculate(c.at(t)).pillars.map((x) => x.gz),
              dy = luckAt(t, luck);
            const r = relations(
              [...nat, ...(gz.includes(dy) ? [['运', dy]] : []), ['岁', y], ['流月', lm], ['流日', day]],
              m
            );
            allDays.push([
              c.iso(t),
              day,
              god(day[0]),
              [dy, y, lm].join(' / '),
              join([...r.out, ...r.formed].filter((s) => s.includes('流日'))),
            ]);
          }
        }
        body.push(
          '### 全年流日 · 逐日干支与作用',
          '全年逐日当地正午干支与四层关系（含与原局、大运、流年、流月之刑冲合害）。',
          table('当地公历日|日柱|日干十神|大运 / 年柱 / 月柱|与原局及运年月作用', allDays)
        );
      }
    }
    body.push(
      '### 换日与起运规则对照',
      table(
        '时间口径|四柱|日时变化',
        [
          [{}, '真太阳时 23 时'],
          [{ clock: true }, '标准时 23 时'],
          [{ midnight: true }, '真太阳时 0 时'],
          [{ clock: true, midnight: true }, '标准时 0 时'],
        ].map(([rules, n]) => {
          const v = BaZiEngine.calculate(i, rules)
            .pillars.slice(0, 4)
            .map((x) => x.gz);
          return [
            n,
            v.join(' '),
            join(v.map((x, k) => (x !== nat[k][1] ? nat[k][0] + nat[k][1] + '→' + x : ''))),
          ];
        })
      ),
      table(
        '运界|365.2422 日年|360 日年|相差天数',
        luck.map((x, k) => [b.daYunRows[k]?.gz || '九运结束', date(x), date(alt[k]), (x - alt[k]).toFixed(3)])
      ),
      c.includesYear('bazi') ? '选年运柱不同的时段 ' +
        join(
          splits(start, end, [...luck, ...alt, birth])
            .filter(([a, b, t]) => luckAt(t, luck) !== luckAt(t, alt))
            .map(([a, b, t]) => span(a, b) + ' ' + luckAt(t, luck) + ' / ' + luckAt(t, alt))
        ) +
        '。' : ''
    );
    return body.join('\n\n');
  };

  R.ziwei = function (c) {
    const { i, d, start, end, year, iso, at, o } = c,
      { SIHUA, PALACE_NAMES: H } = ZiWeiEngine;
    if (d.ziwei.meta.lunarOutOfRange) {
      if (c.meta) {
        c.meta.ziwei = { daysCount: 0, fullYearDays: Math.round(end - start), monthsCount: 0, firstIso: '', lastIso: '', lunarOutOfRange: true };
      }
      return '出生日期超出农历表覆盖范围，新增飞化与限流专题未计算。';
    }
    const z = ZiWeiEngine.calculate(i, { facts: true }),
      p = z.palaces;
    const { ly, mingBi: ming, bureauNum, yStem, ziDouBi, majors, aux, starBranch } = z.facts;
    const where = Object.fromEntries(Object.entries(starBranch).map(([k, b]) => [k, B.indexOf(b)]));
    aux.forEach((stars, bi) => stars.forEach((s) => (where[s.name] = bi)));
    const palace = (bi, ref = ming) => H[mod(ref - bi)],
      h = '禄权科忌';
    const fly = (from, s) => SIHUA[s].map((star, k) => ({ from, star, k, to: where[star] }));
    const edges = p.flatMap((x) => fly(x.bi, x.gz[0]));
    const incoming = p.map((x) => [
      x.baseName,
      ...range(4).map((k) => {
        const a = edges.filter((r) => r.to === x.bi && r.k === k);
        if (!a.length) return '—';
        return (
          uniq(a.map((r) => r.from)).length +
          ' 个来源宫，' +
          uniq(a.map((r) => r.star)).length +
          ' 颗星 · ' +
          join(a.map((r) => palace(r.from) + '（' + r.star + '）'))
        );
      }),
    ]);
    const self = edges.filter((e) => e.from === e.to).map((e) => palace(e.to) + ' ' + e.star + h[e.k]);
    const paths = [];
    for (const e of edges.filter((e) => e.from !== e.to)) {
      for (const f of edges.filter((f) => f.from === e.to && f.from !== f.to)) {
        if ((f.to === e.from && e.from < f.from) || (f.k === 3 && [0, 3].includes(e.k))) {
          paths.push([
            f.to === e.from ? '互飞回路' : h[e.k] + '转忌',
            palace(e.from) +
              ' → ' +
              e.star +
              h[e.k] +
              ' → ' +
              palace(e.to) +
              ' → ' +
              f.star +
              h[f.k] +
              ' → ' +
              palace(f.to),
          ]);
        }
        if (
          e.k === 3 &&
          f.k === 3 &&
          e.from < e.to &&
          e.from < f.to &&
          edges.some((x) => x.from === f.to && x.to === e.from && x.k === 3)
        )
          paths.push(['三宫忌环', [e.from, e.to, f.to, e.from].map((b) => palace(b)).join(' → ')]);
      }
    }
    const around = (b) => [0, 4, 6, 8].map((j) => mod(b + j));
    const flank = (s, t, b = ming) =>
      (mod(where[s] - b) === 1 && mod(where[t] - b) === 11) ||
      (mod(where[s] - b) === 11 && mod(where[t] - b) === 1);
    const body = [
      '### 飞化来源与回路',
      table('接收宫|禄|权|科|忌', incoming),
      '自化单列 ' + join(self) + '。列两跳互飞、禄转忌与忌转忌，另查三宫忌环。',
      table('分类|路径', paths),
      '### 夹宫与三方会照',
      table(
        '宫名|三方及对宫|借星原宫|成对夹宫',
        p.map((x) => [
          x.baseName,
          join(
            around(x.bi)
              .slice(1)
              .map((b) => palace(b))
          ),
          majors[x.bi].length ? '实坐' : palace(x.bi + 6) + ' ' + join(majors[mod(x.bi + 6)]),
          join(
            [
              ['左辅', '右弼'],
              ['文昌', '文曲'],
              ['天魁', '天钺'],
              ['擎羊', '陀罗'],
              ['地空', '地劫'],
              ['火星', '铃星'],
            ]
              .filter((a) => flank(...a, x.bi))
              .map((a) => a.join(''))
          ),
        ])
      ),
    ];
    if (c.includesYear('ziwei')) {
      const fmt = (s) => SIHUA[s].map((x, k) => x + h[k] + B[where[x]]).join(' ');
      const days = [],
        months = [],
        seen = new Set(),
        years = new Set();
      for (let t = start; t < end; t++) {
        const { month, day } = at(t),
          l = E.solarToLunar(year, month, day);
        if (l.outOfRange) continue;
        const y = l.lunarYear,
          stem = mod(y - 4, 10),
          yearBi = mod(y - 4),
          dj = mod(ziDouBi + yearBi);
        const m = l.lunarMonth,
          eff = l.isLeap && l.lunarDay > 15 ? (m % 12) + 1 : m;
        const mb = mod(dj + eff - 1),
          mg = C.wuHuDun(stem, mod(eff + 1)),
          name =
            y +
            '年' +
            (l.isLeap ? '闰' : '') +
            m +
            '月' +
            (l.isLeap ? (l.lunarDay <= 15 ? '上段' : '下段') : '');
        years.add(y);
        if (!seen.has(name)) {
          months.push({ name, a: t, e: t + 1, dj, mb, mg, alt: mod(dj + m - 1), yearBi, y });
          seen.add(name);
        } else months.at(-1).e = t + 1;
        if (month === o.month || (!o.month && c.includesDaily('ziwei'))) {
          const db = mod(mb + l.lunarDay - 1),
            dg = gz[mod(Math.floor(E.julday(year, month, day, 12) + 0.5) - 2451545 + 54, 60)];
          days.push({ t, day, db, dg, l });
        }
      }
      if (c.meta) {
        c.meta.ziwei = {
          daysCount: days.length,
          fullYearDays: Math.round(end - start),
          monthsCount: months.length,
          firstIso: days.length ? iso(days[0].t) : (months.length ? iso(months[0].a) : ''),
          lastIso: days.length ? iso(days.at(-1).t) : (months.length ? iso(months.at(-1).e - 1) : ''),
          lunarOutOfRange: Boolean(z.meta.lunarOutOfRange),
        };
      }
      const dxAt = (y) => z.daXianRows[Math.floor((y - ly + 1 - bureauNum) / 10)];
      for (const y of years) {
        const dx = dxAt(y),
          bi = mod(y - 4),
          ln = gz[mod(y - 4, 60)];
        const layers = [...fly('本', yStem), ...(dx ? fly('限', dx.gz[0]) : []), ...fly('年', ln[0])];
        body.push(
          '### 农历 ' + y + ' ' + ln + ' · 十二宫叠盘',
          dx ? '大限 ' + dx.gz : '未进入或超出原大限表，仅列本命与流年。',
          table(
            '支|本命|大限|流年|同名叠宫|四化落点',
            B.map((b, j) => {
              const col = [palace(j), dx ? palace(j, dx.bi) : '—', palace(j, bi)];
              const entries = layers.filter((e) => e.to === j);
              return [
                b,
                ...col,
                join(uniq(col.filter((x, k) => col.indexOf(x) < k))),
                join(entries.map((e) => e.from + e.star + h[e.k])),
              ];
            })
          )
        );
        const combos = [];
        for (const [a, b] of pairs(layers)) {
          if (a.from === b.from || ![0, 6].includes(mod(a.to - b.to))) continue;
          combos.push([
            b.from === '年' ? '本年加入' : '本限已有',
            a.to !== b.to ? '对冲' : a.star !== b.star ? '同宫异星' : a.k === b.k ? '同星同化' : '同星异化',
            ...[a, b].map((x) => x.from + x.star + h[x.k] + B[x.to]),
          ]);
        }
        body.push(table('来源|叠加|甲|乙', combos));

        // Annual 10 Dynamic Stars (流禄/流羊/流陀/流魁/流钺/流昌/流曲/流马/流鸾/流喜)
        const LC = { 甲:'寅', 乙:'卯', 丙:'巳', 丁:'午', 戊:'巳', 己:'午', 庚:'申', 辛:'酉', 壬:'亥', 癸:'子' };
        const KY = { 甲:['丑','未'], 戊:['丑','未'], 庚:['丑','未'], 乙:['子','申'], 己:['子','申'], 丙:['亥','酉'], 丁:['亥','酉'], 壬:['卯','巳'], 癸:['卯','巳'], 辛:['午','寅'] };
        const CQ = { 甲:['巳','酉'], 乙:['午','申'], 丙:['申','午'], 丁:['酉','巳'], 戊:['申','午'], 己:['酉','巳'], 庚:['亥','卯'], 辛:['子','寅'], 壬:['寅','子'], 癸:['卯','亥'] };
        const TM = { 寅:'申', 午:'申', 戌:'申', 申:'寅', 子:'寅', 辰:'寅', 巳:'亥', 酉:'亥', 丑:'亥', 亥:'巳', 卯:'巳', 未:'巳' };
        const lci = B.indexOf(LC[ln[0]]);
        const [kui, yue] = KY[ln[0]];
        const [chang, qu] = CQ[ln[0]];
        const yStarList = [
          ['流禄', LC[ln[0]]],
          ['流羊', B[mod(lci + 1)]],
          ['流陀', B[mod(lci + 11)]],
          ['流魁', kui],
          ['流钺', yue],
          ['流昌', chang],
          ['流曲', qu],
          ['流马', TM[ln[1]]],
          ['流鸾', B[mod(3 - bi)]],
          ['流喜', B[mod(9 - bi)]],
        ].map(([sn, br]) => {
          const idxB = B.indexOf(br);
          return [sn, br, palace(idxB), dx ? palace(idxB, dx.bi) : '—', palace(idxB, bi)];
        });
        body.push(
          '### 农历 ' + y + ' ' + ln + ' · 流年十大运曜落宫',
          table('流曜|地支|本命宫|大限宫|流年宫', yStarList)
        );
      }
      body.push(
        '### 斗君流月',
        '选年按当地公历日期映射农历，正月初一换年，流年斗君起正月顺行，五虎遁定月干。闰月十五日止沿本月，十六日起作下月。末列对照闰月全沿本月。农历表外不推算。',
        table(
          '月段|起止日期|斗君|流月命宫（流 / 限 / 本）|月干支与四化|不拆闰月',
          months.map((x) => {
            const dx = dxAt(x.y);
            c.event('ziwei', x.a, x.name + B[x.mb], x.e);
            const mbPal = dx
              ? `流${palace(x.mb, x.yearBi)} / 限${palace(x.mb, dx.bi)} / 本${palace(x.mb)}`
              : `流${palace(x.mb, x.yearBi)} / 本${palace(x.mb)}`;
            return [
              x.name,
              iso(x.a) + ' → ' + iso(x.e),
              B[x.dj],
              B[x.mb] + ' ' + mbPal,
              x.mg + ' ' + fmt(x.mg[0]),
              x.mb === x.alt
                ? '一致'
                : B[x.alt] + ' ' + fmt(C.wuHuDun(mod(x.y - 4, 10), mod(x.alt - x.dj + 2))[0]),
            ];
          })
        )
      );

      // Monthly SiHua landing across LiuNian / DaXian / Natal + independent same-palace & opposite-palace alerts
      if (months.length) {
        const moShRows = months.map((x) => {
          const dx = dxAt(x.y), ln = gz[mod(x.y - 4, 60)];
          const baseLayers = [...fly('本', yStem), ...(dx ? fly('限', dx.gz[0]) : []), ...fly('年', ln[0])];
          const mFly = fly('月', x.mg[0]);
          const cols = mFly.map((e) => {
            const palStr = dx
              ? `流${palace(e.to, x.yearBi)} / 限${palace(e.to, dx.bi)} / 本${palace(e.to)}`
              : `流${palace(e.to, x.yearBi)} / 本${palace(e.to)}`;
            const pLbl = `${e.star}→${B[e.to]}（${palStr}）`;
            const same = baseLayers.filter((b) => b.to === e.to && b.k === e.k);
            const opp = baseLayers.filter((b) => mod(b.to - e.to) === 6 && e.k === 3 && b.k === 3);
            const tags = [];
            if (same.length) tags.push(`叠${h[e.k]}（${same.map(s => s.from).join('、')}）`);
            if (opp.length) tags.push(`对冲重忌（${opp.map(s => s.from).join('、')}）`);
            return tags.length ? `${pLbl} ${tags.join(' · ')}` : pLbl;
          });
          return [x.name, x.mg, ...cols];
        });
        body.push(
          '### 流月四化',
          '括号内依次为落入的「流年宫 / 大限宫 / 本命宫」（未入大限时略大限层），同宫同化标叠禄/叠权/叠科/叠忌，对宫化忌标对冲重忌，均注明来源层。',
          table('月段|月干支|流月禄|流月权|流月科|流月忌', moShRows)
        );
      }
      if (!months.length) body.push('选年超出 1900–2115 农历表，年度十二宫叠盘与农历流月/流日/流时未推算（固定 103 行流年附表仅依规则延算）。');
      else if (months[0].a > start || months.at(-1).e < end)
        body.push(
          '选年仅部分日期在农历表内，已截取 ' + iso(months[0].a) + ' 至 ' + iso(months.at(-1).e) + '（不含）。'
        );
      if (days.length && o.month) {
        body.push(
          '### 流日与流时',
          '流月命宫起初一顺行，流日命宫起子时。日干按公历日序，子时归该干支日，时干按五鼠遁。时段按当地钟表时间列出，子时跨午夜。',

          table(
            '公历|农历日|日柱 / 命宫|四化',
            days.map((x) => [iso(x.t), x.l.lunarDay, x.dg + ' ' + B[x.db], fmt(x.dg[0])])
          )
        );
        const x = days.find((x) => x.day === o.day);
        if (x)
          body.push(
            table(
              iso(x.t) + ' 时柱|当地时段|流时命宫|四化',
              B.map((b, j) => {
                const stem = G[(G.indexOf(x.dg[0]) * 2 + j) % 10];
                const clock = n => String(n).padStart(2,'0')+':00';
                return [stem + b, clock((2*j+23)%24)+'–'+clock(2*j+1), B[mod(x.db + j)], fmt(stem)];
              })
            )
          );
      } else if (days.length && c.includesDaily('ziwei')) {
        body.push(
          '### 全年流日 · 逐日命宫与四化',
          '全年按公历逐日列出农历月日、日柱、流日命宫（含本命对应宫位）及日干四化落宫。',
          table(
            '公历|农历|日柱|流日命宫（本命宫）|日干四化',
            days.map((x) => [
              iso(x.t),
              `${x.l.isLeap ? '闰' : ''}${x.l.lunarMonth}月${x.l.lunarDay}日`,
              x.dg,
              `${B[x.db]}（${palace(x.db)}）`,
              fmt(x.dg[0]),
            ])
          )
        );
      }
    }
    body.push(
      '### 出生口径对照',
      table(
        '规则|农历|命宫|身宫|局|主星变宫',
        [
          [{}, '真太阳时 23 时换日'],
          [{ sameLeap: true }, '闰月不拆'],
          [{ clock: true }, '标准时 23 时换日'],
          [{ midnight: true }, '真太阳时 0 时换日'],
        ].map(([r, n]) => {
          const a = ZiWeiEngine.calculate(i, { ...r, facts: true });
          if (a.meta.lunarOutOfRange) return [n, '表外', '—', '—', '—', '—'];
          return [
            n,
            a.meta.lunarStr,
            a.meta.mingGong,
            a.meta.shenGong,
            a.meta.bureauName,
            join(
              majors
                .flat()
                .filter((s) => starBranch[s] !== a.facts.starBranch[s])
                .map((s) => s + starBranch[s] + '→' + a.facts.starBranch[s])
            ),
          ];
        })
      )
    );
    return body.join('\n\n');
  };
})(AstroReport);
