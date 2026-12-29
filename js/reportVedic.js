(function (R) {
  'use strict';
  const {
    E,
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
    table,
    track,
    splits,
  } = R;
  const K = ['Su', 'Mo', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Ra', 'Ke', 'As'],
    P = [...planets.slice(0, 7), '罗睺', '计都', '上升'];
  const vim = ['Sun', 'Moon', 'Merc', 'Ven', 'Mars', 'Jup', 'Sat', 'Rah', 'Ket'];
  const seven = range(7),
    houses = range(12).map((k) => k + 1),
    exalt = [0, 1, 5, 11, 9, 3, 6];
  const aspects = (k) => ({ 4: [4, 7, 8], 5: [5, 7, 9], 6: [3, 7, 10] }[k] || [7]);
  const aspect = (k, a, b) => aspects(k).includes(mod(b - a) + 1);
  const dignity = (k, s) =>
    k >= 7
      ? '—'
      : exalt[k] === s
      ? '擢升'
      : mod(exalt[k] + 6) === s
      ? '落陷'
      : lords[s] === k
      ? '本座'
      : '一般';
  function periods(v, c) {
    const t = (str) => c.jd(...str.split('-').map(Number));
    return v.vimshottari
      .flatMap((md) =>
        md.ads.map((ad) => ({
          m: vim.indexOf(md.lord),
          a: vim.indexOf(ad.lord),
          start: Math.max(c.birth, t(ad.start)),
          end: t(ad.end),
        }))
      )
      .filter((x) => x.end > x.start && x.end > c.start && x.start < c.end);
  }
  function annual(c, sg, own, period, sunLon) {
    const { start, end, span, orbit, longitude, birth } = c;
    const v = c.d.vedic;
    const bavJh = v.bavJh || {};
    const savJh = v.savJh || [];
    const pav = v.pav || {};
    const sid = (k, t) => N(longitude(k, t) - E.getAyanamsa(t, 'LAHIRI', { apparent: true }));
    const tags = [5, 6, 7, 8],
      cross = [],
      ingress = [],
      records = [];
    const signsAt = (t) => tags.map((k) => sign(sid(k >= 7 ? 10 : k, t) + (k === 8 ? 180 : 0)));
    const bavKey = ['Su', 'Mo', 'Me', 'Ve', 'Ma', 'Ju', 'Sa'];
    const fmtBav = (k, s) => {
      const bk = bavKey[k];
      const bv = bk && bavJh[bk] ? bavJh[bk][s] : null;
      const sv = savJh[s];
      return (bv != null ? bv : '—') + ' / ' + (sv != null ? sv : '—');
    };
    const moonSign = sg[1];

    // Classical Phaladeepika Vedha (obstruction) pairs from Natal Moon (favourable house -> Vedha house)
    const VEDHA = {
      0: { 3: 9, 6: 12, 10: 4, 11: 5 },
      1: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
      2: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
      3: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
      4: { 3: 12, 6: 9, 11: 5 },
      5: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
      6: { 3: 12, 6: 9, 11: 5 },
    };
    // Precompute exact sidereal sign intervals for all 7 planets so Vedha checks the entire [a, b] window accurately
    const planetTracks = seven.map((pk) => track(orbit(pk).times, (t) => sid(pk, t)));
    const planetSignSegs = seven.map((pk) => {
      const tr = planetTracks[pk];
      const cuts = range(12).flatMap((s) => tr.hits(s * 30));
      return splits(start, end, cuts).map(([a, b, m]) => ({ a, b, s: sign(tr.fn(m)) }));
    });
    const vedhaStatus = (k, s, a, b) => {
      if (k > 6) return '—';
      const mh = mod(s - moonSign) + 1;
      const vh = VEDHA[k]?.[mh];
      if (!vh) return '常规';
      const vSign = mod(moonSign + vh - 1);
      const blockers = [];
      for (const o of seven) {
        if (o === k || o === 1) continue; // exclude self and fast-cycling Moon from multi-month Vedha summary
        // Classical exceptions: Sun/Saturn and Moon/Mercury do not cause Vedha to each other
        if ((k === 0 && o === 6) || (k === 6 && o === 0)) continue;
        if ((k === 1 && o === 2) || (k === 2 && o === 1)) continue;
        let overlap = 0;
        for (const seg of planetSignSegs[o]) {
          if (seg.s !== vSign) continue;
          const lo = Math.max(a, seg.a), hi = Math.min(b, seg.b);
          if (hi > lo) overlap += hi - lo;
        }
        if (overlap >= 0.5) blockers.push(`${P[o]}${Math.round(overlap)}d`);
      }
      return blockers.length ? `经典生效宫（被${blockers.join('、')}遮蔽 H${vh}）` : '经典生效宫（无遮蔽）';
    };
    const murtiAt = (t) => {
      const mm = mod(sign(sid(1, t)) - moonSign) + 1;
      if (mm === 1 || mm === 6 || mm === 11) return '金像';
      if (mm === 2 || mm === 5 || mm === 9) return '银像';
      if (mm === 3 || mm === 7 || mm === 10) return '铜像';
      return '铁像';
    };

    const NAK27 = [
      '娄宿', '胃宿', '昴宿', '毕宿', '觜宿', '参宿', '井宿', '鬼宿', '柳宿',
      '星宿', '张宿', '翼宿', '轸宿', '角宿', '亢宿', '氐宿', '房宿', '心宿',
      '尾宿', '箕宿', '斗宿', '女宿', '虚宿', '危宿', '室宿', '壁宿', '奎宿',
    ];
    const TARA9 = [
      '1命宿（Janma）', '2财宿（Sampat）', '3危宿（Vipat）',
      '4安宿（Kshema）', '5阻宿（Pratyak）', '6成宿（Sadhaka）',
      '7死宿（Naidhana）', '8友宿（Mitra）', '9极友（Parama）',
    ];
    const fmtNak = (l) => {
      const n = N(l) / (360 / 27);
      const idx = Math.floor(n) % 27;
      const pada = Math.floor((n - Math.floor(n)) * 4) + 1;
      return `${NAK27[idx]} ${pada}足`;
    };
    const natalBy = Object.fromEntries(v.d1Rows.map((x) => [x.key, x.lahLon]));
    const natalMoonNak = Math.floor(N(natalBy.Mo) / (360 / 27)) % 27;
    // Exact Khara 64th Navamsha (single 3°20' arc from natal Moon) & 22nd Drekkana (single 10° arc from natal Asc)
    const nav64Idx = (Math.floor(N(natalBy.Mo) / (360 / 108)) + 63) % 108;
    const nav64Lo = nav64Idx * (360 / 108), nav64Hi = (nav64Idx + 1) * (360 / 108);
    const drek22Idx = (Math.floor(N(natalBy.As) / 10) + 21) % 36;
    const drek22Lo = drek22Idx * 10, drek22Hi = (drek22Idx + 1) * 10;
    const hitsArc = (tr, a, b, lo, hi) => {
      const inArc = (x) => { const v = N(x); return v >= lo && v < hi; };
      if (inArc(tr.fn(a + 1e-4)) || inArc(tr.fn(b - 1e-4)) || inArc(tr.fn((a + b) / 2))) return true;
      return tr.hits(lo).some((t) => t > a && t < b) || tr.hits(hi % 360).some((t) => t > a && t < b);
    };

    // 1) Slow planets + Nodes sign ingress with Moon-house, Vedha, Murti, and BAV/SAV
    const slowNakRows = [];
    for (const [j, k] of tags.entries()) {
      const id = k >= 7 ? 10 : k,
        tr = track(orbit(id).times, (t) => sid(id, t) + (k === 8 ? 180 : 0));
      const cuts = range(12).flatMap((s) => tr.hits(s * 30));
      cross.push(...cuts);
      const seen = new Set();
      for (const [a, b, m] of splits(start, end, cuts)) {
        const s = signsAt(m)[j],
          retro = diff(tr.fn(a + 0.001), tr.fn(a - 0.001)) < 0;
        const desc = a === start ? '年初在宫' : (retro ? '逆入' : '顺入') + (seen.has(s) ? ' · 回入' : '');
        const name = P[k] + ' ' + S[s] + ' H' + (mod(s - sg[9]) + 1);
        const murti = k === 5 || k === 6 ? (a === start ? '—' : murtiAt(a)) : '—';
        ingress.push([
          name,
          'Mo-H' + (mod(s - moonSign) + 1),
          vedhaStatus(k, s, a, b),
          murti,
          fmtBav(k, s),
          span(a, b),
          desc,
          (b - a).toFixed(2),
          b === end ? '年末截断' : '离宫',
        ]);
        seen.add(s);
        if (a !== start) c.event('vedic', a, name + desc);
      }

      // 27-Nakshatra transits + Tara Bala + exact 64th Navamsha / 22nd Drekkana traversal (merged with sign boundaries so sign/house never conflicts)
      const nakCuts = [...cuts, ...range(27).flatMap((ni) => tr.hits(ni * (360 / 27)))];
      for (const [a, b, m] of splits(start, end, nakCuts)) {
        const lv = N(tr.fn(m));
        const ni = Math.floor(lv / (360 / 27)) % 27;
        const sv = sign(lv);
        const tara = TARA9[mod(ni - natalMoonNak, 9)];
        const sens = [];
        if (hitsArc(tr, a, b, nav64Lo, nav64Hi)) sens.push('段内触及 64th D9');
        if (hitsArc(tr, a, b, drek22Lo, drek22Hi)) sens.push('段内触及 22nd D3');
        slowNakRows.push([
          P[k],
          `${NAK27[ni]}（${S[sv]} H${mod(sv - sg[9]) + 1}）`,
          tara,
          sens.length ? sens.join(' · ') : '—',
          span(a, b),
          (b - a).toFixed(1),
        ]);
      }
    }

    // 2) Fast planet sidereal sign ingresses (Sun, Mars, Mercury, Venus) with Vedha & BAV/SAV
    const fastIng = [];
    for (const k of [0, 4, 2, 3]) {
      const tr = planetTracks[k];
      const cuts = range(12).flatMap((s) => tr.hits(s * 30));
      const seen = new Set();
      for (const [a, b, m] of splits(start, end, cuts)) {
        const s = sign(sid(k, m));
        const retro = diff(tr.fn(a + 0.001), tr.fn(a - 0.001)) < 0;
        const desc = a === start ? '年初在宫' : (retro ? '逆入' : '顺入') + (seen.has(s) ? ' · 回入' : '');
        fastIng.push([
          P[k] + ' ' + S[s],
          'H' + (mod(s - sg[9]) + 1),
          'Mo-H' + (mod(s - moonSign) + 1),
          vedhaStatus(k, s, a, b),
          fmtBav(k, s),
          span(a, b),
          desc,
          (b - a).toFixed(1),
        ]);
        seen.add(s);
      }
    }

    // 3) Kaksha (8 x 3°45' Ashtakavarga trigger windows): Jupiter & Saturn in lite; Sun/Mars/Jup/Sat in daily
    const KAKSHA_KEYS = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As'];
    const KAKSHA_CN = ['土', '木', '火', '日', '金', '水', '月', '升'];
    const buildKakshaRows = (planetKeys) => {
      const rows = [];
      for (const k of planetKeys) {
        const bk = bavKey[k];
        if (!pav[bk]) continue;
        const tr = track(orbit(k).times, (t) => sid(k, t));
        const kCuts = range(96).flatMap((idx) => tr.hits(idx * 3.75));
        for (const [a, b, m] of splits(start, end, kCuts)) {
          const lv = N(tr.fn(m));
          const s = sign(lv);
          const ki = Math.floor((lv % 30) / 3.75) % 8;
          const kl = KAKSHA_KEYS[ki];
          const bindu = pav[bk][kl]?.[s];
          rows.push([
            P[k],
            `${S[s]} H${mod(s - sg[9]) + 1}`,
            `第${ki + 1}分 · ${KAKSHA_CN[ki]}`,
            bindu === 1 ? '有分（1）' : '空档（0）',
            fmtBav(k, s),
            span(a, b),
            (b - a).toFixed(1),
          ]);
        }
      }
      return rows;
    };
    const kakshaSlow = buildKakshaRows([5, 6]);

    // 4) Double transit & Vimshottari MD/AD intersection
    const cuts = [...cross, ...period.flatMap((x) => [x.start, x.end])];
    for (const [a, b, m] of splits(start, end, cuts)) {
      const ss = signsAt(m);
      const reaches = (k, s, h) => s === h || aspect(k, s, h);
      const doubles = houses.filter((h) => [5, 6].every((k, j) => reaches(k, ss[j], mod(sg[9] + h - 1))));
      const p = period.find((x) => x.start <= m && x.end > m);
      const active = p ? uniq([...own[p.m], ...own[p.a]]) : [];
      const hits = active.filter((h) => doubles.includes(h));
      const touched = active.map((h) => {
        const s = mod(sg[9] + h - 1),
          actors = tags.filter((k, j) => ss[j] === s || (k < 7 && aspect(k, ss[j], s)));
        return actors.length ? 'H' + h + actors.map((k) => P[k]).join('') : '';
      });
      records.push([
        span(a, b),
        (b - a).toFixed(2),
        p ? P[p.m] + '/' + P[p.a] + ' 掌 ' + join(active) : '运表外',
        join(touched),
        join(doubles),
        join(hits),
      ]);
      if (hits.length) c.event('vedic', a, '木土与运主 H' + hits.join('/'), b);
    }

    // 5) Multi-system annual Dasha detail (FIXED PD end-date + MD/AD for all active systems)
    const parseIso = (str) => {
      const pts = String(str || '').split('-').map(Number);
      return pts.length === 3 && pts.every(Number.isFinite) ? c.jd(pts[0], pts[1], pts[2]) : NaN;
    };
    const SIGN_CODE_CN = {
      Ar: '白羊', Ta: '金牛', Ge: '双子', Cn: '巨蟹', Le: '狮子', Vi: '处女',
      Li: '天秤', Sc: '天蝎', Sg: '射手', Cp: '摩羯', Aq: '水瓶', Pi: '双鱼',
    };
    const LORD_CN = {
      Sun: '太阳', Moon: '月亮', Merc: '水星', Mer: '水星', Ven: '金星', Mars: '火星',
      Jup: '木星', Sat: '土星', Rah: '罗睺', Rahu: '罗睺', Ket: '计都', Ketu: '计都',
      Su: '太阳', Mo: '月亮', Me: '水星', Ve: '金星', Ma: '火星',
      Ju: '木星', Sa: '土星', Ra: '罗睺', Ke: '计都',
    };
    const natVargaPos = (pk) => {
      if (pk < 0 || pk > 8) return '—';
      const lv = natalBy[K[pk]];
      const vg = VedicEngine.calcVargas20(lv);
      const d9Asc = VedicEngine.calcVargas20(natalBy.As)['D-9'];
      const d10Asc = VedicEngine.calcVargas20(natalBy.As)['D-10'];
      return `D1:H${mod(vg['D-1'] - sg[9]) + 1} · D9:${S[vg['D-9']]}H${mod(vg['D-9'] - d9Asc) + 1} · D10:${S[vg['D-10']]}H${mod(vg['D-10'] - d10Asc) + 1}`;
    };

    const pdRows = [];
    for (const md of v.vimshottari || []) {
      const mi = vim.indexOf(md.lord);
      for (const ad of md.ads || []) {
        const ai = vim.indexOf(ad.lord);
        const pds = ad.pds || [];
        for (let idx = 0; idx < pds.length; idx++) {
          const pd = pds[idx];
          const pdEndStr = pd.end || (idx + 1 < pds.length ? pds[idx + 1].start : ad.end);
          const rawA = parseIso(pd.start), rawB = parseIso(pdEndStr);
          if (!Number.isFinite(rawA) || !Number.isFinite(rawB)) continue;
          const lo = Math.max(rawA, start, birth), hi = Math.min(rawB, end);
          if (hi <= lo) continue;
          const pi = vim.indexOf(pd.lord);
          pdRows.push([
            `${P[mi]}/${P[ai]}/${P[pi]}`,
            `${c.iso(lo)} ~ ${c.iso(hi)}`,
            (hi - lo).toFixed(1),
            pi >= 0 && own[pi]?.length ? 'H' + own[pi].join('/H') : '—',
            natVargaPos(pi),
          ]);
        }
      }
    }

    const otherDashas = [];
    const sliceMdAd = (label, list, fmtMd, fmtAd) => {
      for (const md of list || []) {
        const ma = parseIso(md.start), mb = parseIso(md.end);
        if (!Number.isFinite(ma) || !Number.isFinite(mb) || mb <= start || ma >= end) continue;
        const ads = md.ads || [];
        if (ads.length && fmtAd) {
          let matchedAd = false;
          for (let j = 0; j < ads.length; j++) {
            const ad = ads[j];
            const adEndStr = ad.end || (j + 1 < ads.length ? ads[j + 1].start : md.end);
            const aa = parseIso(ad.start), ab = parseIso(adEndStr);
            if (!Number.isFinite(aa) || !Number.isFinite(ab) || ab <= start || aa >= end) continue;
            matchedAd = true;
            otherDashas.push([label, `${fmtMd(md)} / ${fmtAd(ad)}`, `${ad.start} ~ ${adEndStr}`]);
          }
          if (!matchedAd) otherDashas.push([label, fmtMd(md), `${md.start} ~ ${md.end}`]);
        } else {
          otherDashas.push([label, fmtMd(md), `${md.start} ~ ${md.end}`]);
        }
      }
    };
    const fmtSign = (x) => x.signCn || SIGN_CODE_CN[x.sign] || x.sign || '—';
    const fmtLord = (x) => LORD_CN[x.lord] || x.lord || '—';
    const YOGINI_NAME = {
      Moon: 'Mangala', Sun: 'Pingala', Jup: 'Dhanya', Mars: 'Bhramari',
      Merc: 'Bhadrika', Sat: 'Ulka', Ven: 'Siddha', Rah: 'Sankata',
    };
    const fmtYogini = (x) => {
      const yn = x.yogini || YOGINI_NAME[x.lord];
      return yn ? `${yn}（${fmtLord(x)}）` : fmtLord(x);
    };
    sliceMdAd('Narayana Dasa', v.narayanaDasa, (x) => `${fmtSign(x)}（${x.years}年）`, fmtSign);
    sliceMdAd('Jaimini Chara Dasa', v.charaDasa, (x) => `${fmtSign(x)}（${x.years}年）`, fmtSign);
    sliceMdAd('Yogini Dasha', v.yogini, fmtYogini, fmtYogini);
    sliceMdAd('Ashtottari Dasha', v.ashtottari, (x) => `${fmtLord(x)}（${x.years}年）`, fmtLord);
    sliceMdAd('Kalachakra Dasa', v.kalachakra?.rows, (x) => `${fmtSign(x)}${x.years ? `（${x.years}年）` : ''}`, fmtSign);
    for (const ss of v.sadeSati || []) {
      const a = parseIso(ss.start), b = parseIso(ss.end);
      if (Number.isFinite(a) && Number.isFinite(b) && b > start && a < end) {
        otherDashas.push(['Sade Sati', `${ss.type} ${ss.sign}（${ss.phase || '—'}）`, `${ss.start} ~ ${ss.end}`]);
      }
    }
    for (const lk of v.lalKitabDasha || []) {
      const pts = String(lk.range || '').split('~').map((x) => x.trim());
      if (pts.length === 2) {
        const a = parseIso(pts[0]), b = parseIso(pts[1]);
        if (Number.isFinite(a) && Number.isFinite(b) && b > start && a < end) {
          const subs = [lk.ad1, lk.ad2, lk.ad3].filter(Boolean).join(' · ');
          otherDashas.push(['Lal Kitab 大运', `${LORD_CN[lk.lord] || lk.lord}（${lk.cycle} ${lk.years} · 节点 ${subs}）`, lk.range]);
        }
      }
    }

    // 6) Sidereal Eclipses (Grahana) & Retrograde Stations (Stambhana) + Combustion (Asta)
    const A = globalThis.Astronomy;
    const grahanaRows = [];
    if (A) {
      for (const [name, k, search, next] of [
        ['日食', 0, A.SearchGlobalSolarEclipse, A.NextGlobalSolarEclipse],
        ['月食', 1, A.SearchLunarEclipse, A.NextLunarEclipse],
      ]) {
        let x = search(start - 2451545);
        while (x.peak.ut + 2451545 < end) {
          const t = x.peak.ut + 2451545;
          const slon = sid(k, t);
          const sv = sign(slon);
          const near = [];
          for (const nk of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
            const nl = natalBy[K[nk]];
            for (const ang of [0, 180]) {
              const dA = Math.abs(dist(slon, nl) - ang);
              if (dA <= 3) near.push(`${P[nk]} ${ang ? '冲' : '合'} Δ${deg(dA)}`);
            }
          }
          grahanaRows.push([
            c.date(t),
            `${name} ${x.kind}`,
            pos(slon),
            fmtNak(slon),
            `H${mod(sv - sg[9]) + 1} / Mo-H${mod(sv - moonSign) + 1}`,
            join(near),
          ]);
          x = next(x.peak);
        }
      }
      grahanaRows.sort((a, b) => a[0].localeCompare(b[0]));
    }

    const stambhaRows = [];
    const combOrb = { 2: 14, 3: 10, 4: 17, 5: 11, 6: 15 };
    const astaRows = [];
    for (const k of [2, 3, 4, 5, 6]) {
      const tr = track(orbit(k).times, (t) => sid(k, t));
      const vel = (t) => diff(sid(k, t + 0.01), sid(k, t - 0.01)) / 0.02;
      let u = vel(tr.times[0]);
      for (let idx = 1; idx < tr.times.length; idx++) {
        const vv = vel(tr.times[idx]);
        if (u * vv < 0) {
          const st = R.root(vel, tr.times[idx - 1], tr.times[idx], u, vv);
          const slv = sid(k, st);
          const ssv = sign(slv);
          stambhaRows.push([
            c.date(st),
            P[k],
            vv < 0 ? '顺转逆（Vakri）' : '逆转顺（Margi）',
            pos(slv),
            fmtNak(slv),
            `H${mod(ssv - sg[9]) + 1}`,
          ]);
        }
        u = vv;
      }
      // Combustion (Asta) intervals
      const orb = combOrb[k];
      const sepFn = (t) => dist(sid(k, t), sid(0, t)) - orb;
      let inComb = sepFn(tr.times[0]) < 0;
      let combStart = inComb ? tr.times[0] : null;
      for (let idx = 1; idx < tr.times.length; idx++) {
        const curIn = sepFn(tr.times[idx]) < 0;
        if (curIn !== inComb) {
          const ct = R.root(sepFn, tr.times[idx - 1], tr.times[idx]);
          if (curIn) {
            combStart = ct;
          } else if (combStart != null) {
            const ms = sign(sid(k, (combStart + ct) / 2));
            astaRows.push([P[k], `${S[ms]} H${mod(ms - sg[9]) + 1}`, span(combStart, ct), (ct - combStart).toFixed(1)]);
            combStart = null;
          }
          inComb = curIn;
        }
      }
      if (inComb && combStart != null) {
        const ms = sign(sid(k, (combStart + end) / 2));
        astaRows.push([P[k], `${S[ms]} H${mod(ms - sg[9]) + 1}`, span(combStart, end), (end - combStart).toFixed(1)]);
      }
    }
    stambhaRows.sort((a, b) => a[0].localeCompare(b[0]));

    // 7) Full Varshaphala (Tajaka Solar Return): Varsheshwara + Pancha-Vargiya Bala, D1/D9/D10, Mudda + Patyayini Dasha, Tajaka Yogas, Sahams
    const MUDDA_SEQ = [
      [8, 7], [3, 20], [0, 6], [1, 10], [4, 7], [7, 18], [5, 16], [6, 19], [2, 17],
    ]; // Ke, Ve, Su, Mo, Ma, Ra, Ju, Sa, Me (sum = 120 -> scaled to 365.25636d)
    const TAJAKA_ORB = [15, 12, 7, 7, 8, 9, 9]; // Su, Mo, Me, Ve, Ma, Ju, Sa
    const TAJAKA_ASP = [[0, '合'], [60, '六合'], [90, '刑'], [120, '拱'], [180, '冲']];
    const EXALT_DEG = [10, 33, 165, 357, 298, 95, 200]; // Su, Mo, Me, Ve, Ma, Ju, Sa
    // Classical Tajaka / Egyptian Hadda (Terms) bounds per sign: [endDeg, planetIdx]
    const HADDA = [
      [[6, 5], [12, 3], [20, 2], [25, 4], [30, 6]],
      [[8, 3], [14, 2], [22, 5], [27, 6], [30, 4]],
      [[6, 2], [12, 5], [17, 3], [24, 4], [30, 6]],
      [[7, 4], [13, 3], [19, 2], [26, 5], [30, 6]],
      [[6, 5], [11, 3], [18, 6], [24, 2], [30, 4]],
      [[7, 2], [17, 3], [21, 5], [28, 4], [30, 6]],
      [[6, 6], [14, 2], [21, 5], [28, 3], [30, 4]],
      [[7, 4], [11, 3], [19, 2], [24, 5], [30, 6]],
      [[12, 5], [17, 3], [21, 2], [26, 6], [30, 4]],
      [[7, 2], [14, 5], [22, 3], [26, 6], [30, 4]],
      [[7, 2], [13, 3], [20, 5], [25, 4], [30, 6]],
      [[12, 3], [16, 5], [19, 2], [28, 4], [30, 6]],
    ];
    // Natural friendship (Naisargika Maitri): 1 = friend, 0 = neutral, -1 = enemy
    const NAT_FRIEND = [
      [0, 1, 0, -1, 1, 1, -1],   // Su
      [1, 0, 1, 0, 0, 0, 0],     // Mo
      [1, -1, 0, 1, 0, 0, 0],    // Me
      [-1, -1, 1, 0, 0, 0, 1],   // Ve
      [1, 1, -1, 0, 0, 1, 0],    // Ma
      [1, 1, -1, -1, 1, 0, 0],   // Ju
      [-1, -1, 1, 1, -1, 0, 0],  // Sa
    ];
    // Tri-Rashi Pati (Day / Night) by element (0 Fire, 1 Earth, 2 Air, 3 Water)
    const TRIRASHI_DAY = [0, 3, 6, 3];   // Su, Ve, Sa, Ve
    const TRIRASHI_NIGHT = [5, 1, 2, 4]; // Ju, Mo, Me, Ma

    let returns = track(orbit(0).times, (t) => sid(0, t)).hits(sunLon).filter((t) => t >= birth - 1e-6);
    if (!returns.length && c.year >= c.i.year) {
      const approx = birth + (c.year - c.i.year) * 365.25636;
      const srTr = track(R.grid(approx - 12, approx + 12, 1), (t) => sid(0, t));
      returns = srTr.hits(sunLon).filter((t) => t >= birth - 1e-6).slice(0, 1);
    }
    const r = [];
    const varshaDetails = [];
    for (const t of returns) {
      const age = Math.round((t - birth) / 365.25636),
        h = E.houses(t, c.i.lat, c.i.lon, 'P', 'LAHIRI_APP'),
        va = N(h.asc),
        vaSign = sign(va),
        ms = mod(sg[9] + age);
      const pLons = seven.map((k) => sid(k, t));
      const pSigns = pLons.map(sign);
      const raLon = sid(10, t);
      const keLon = N(raLon + 180);
      const all10 = [...pLons, raLon, keLon, va];
      const pSpd = seven.map((k) => diff(sid(k, t + 0.05), sid(k, t - 0.05)) / 0.1);
      const vaVargas = all10.map((lv) => VedicEngine.calcVargas20(lv));
      const vaD9Asc = vaVargas[9]['D-9'], vaD10Asc = vaVargas[9]['D-10'];

      const sunH = mod(pSigns[0] - vaSign) + 1;
      const isDayRet = sunH >= 7 && sunH <= 12;

      // Pancha-Vargiya Bala (5-fold Tajaka strength, 0-20 Vishwa)
      const rel5 = (a, b) => {
        if (a === b) return 3; // own
        const dH = mod(pSigns[b] - pSigns[a]) + 1;
        const temp = [2, 3, 4, 10, 11, 12].includes(dH) ? 1 : -1;
        return NAT_FRIEND[a][b] + temp; // -2 Great Enemy, -1 Enemy, 0 Neutral, 1 Friend, 2 Great Friend
      };
      const weightByRel = (maxVal, rVal) => {
        if (rVal === 3) return maxVal;
        if (rVal >= 2) return maxVal * 0.75;
        if (rVal === 1) return maxVal * 0.5;
        if (rVal === 0) return maxVal / 3;
        if (rVal === -1) return maxVal * 0.25;
        return maxVal * 0.125;
      };
      const pvb = seven.map((k) => {
        const lv = pLons[k], sv = pSigns[k], degIn = lv % 30;
        const ks = weightByRel(30, rel5(k, lords[sv]));
        const deb = N(EXALT_DEG[k] + 180);
        const uch = (dist(lv, deb) / 180) * 20;
        const hLord = HADDA[sv].find(([lim]) => degIn < lim)?.[1] ?? HADDA[sv][4][1];
        const hd = weightByRel(15, rel5(k, hLord));
        const d3Lord = lords[vaVargas[k]['D-3']];
        const dr = weightByRel(10, rel5(k, d3Lord));
        const d9Lord = lords[vaVargas[k]['D-9']];
        const nv = weightByRel(5, rel5(k, d9Lord));
        return (ks + uch + hd + dr + nv) / 4;
      });
      // Five Varsheshwara candidates (Pancha-Adhikari)
      const elem = vaSign % 4;
      const candList = [
        ['Muntha 主', lords[ms]],
        ['本命升主', lords[sg[9]]],
        ['岁盘升主', lords[vaSign]],
        ['三主星（Tri-Rashi）', isDayRet ? TRIRASHI_DAY[elem] : TRIRASHI_NIGHT[elem]],
        ['昼夜主（Din-Ratri）', isDayRet ? lords[pSigns[0]] : lords[pSigns[1]]],
      ];
      const aspectsVaLagna = (pk) => {
        const vh = mod(pSigns[pk] - vaSign) + 1;
        return [1, 3, 4, 5, 7, 9, 10, 11].includes(vh);
      };
      const eligible = candList.filter(([, pk]) => aspectsVaLagna(pk));
      const pool = eligible.length ? eligible : candList;
      const bestCand = pool.reduce((best, cur) => (pvb[cur[1]] > pvb[best[1]] ? cur : best), pool[0]);
      const varsheshwara = bestCand[1];
      let markedLord = false;
      const candRows = candList.map(([role, pk]) => {
        let tag = '—';
        if (pk === varsheshwara) {
          tag = markedLord ? '同星兼任' : (eligible.length ? '★ 年主星' : '★ 年主星（均未照岁升，按最高分取）');
          markedLord = true;
        }
        return [
          role,
          P[pk],
          `${S[pSigns[pk]]} VH${mod(pSigns[pk] - vaSign) + 1}`,
          aspectsVaLagna(pk) ? '照岁升' : '不照',
          pvb[pk].toFixed(2),
          tag,
        ];
      });

      r.push([
        c.date(t),
        age,
        pos(va),
        S[ms] + ' H' + (mod(ms - vaSign) + 1),
        `${P[lords[ms]]} / 年主 ${P[varsheshwara]}`,
        join(seven.map((k) => P[k] + pos(pLons[k]))),
      ]);

      // 1) Varshaphala planet table (with Varsha D-9 & D-10 + PVB)
      const vpRows = [9, 0, 1, 4, 2, 5, 3, 6, 7, 8].map((k) => {
        const lv = all10[k], sv = sign(lv);
        const spd = k < 7 ? pSpd[k] : (k === 9 ? null : -0.05);
        const motion = k === 9 ? '—' : (spd < 0 ? '逆' : '顺');
        const d9s = vaVargas[k]['D-9'], d10s = vaVargas[k]['D-10'];
        return [
          P[k],
          pos(lv),
          'VH' + (mod(sv - vaSign) + 1),
          'NH' + (mod(sv - sg[9]) + 1),
          `${S[d9s]} H${mod(d9s - vaD9Asc) + 1}`,
          `${S[d10s]} H${mod(d10s - vaD10Asc) + 1}`,
          fmtNak(lv),
          motion,
          k < 7 ? `${dignity(k, sv)} · ${pvb[k].toFixed(1)}` : '—',
        ];
      });

      // 2) Mudda Dasha (365.25636d) from Varshaphala Moon Nakshatra
      const mNakF = N(pLons[1]) / (360 / 27);
      const startIdx = Math.floor(mNakF) % 9;
      const remFrac = 1 - (mNakF - Math.floor(mNakF));
      const yearDays = 365.25636;
      const fmtMuddaSpan = (a, b, days) => days < 0.25 ? `${c.date(a).slice(0, 16)} ~ ${c.date(b).slice(0, 16)}` : `${c.iso(a)} ~ ${c.iso(b)}`;
      const fmtMuddaDays = (days) => days < 0.1 ? `${(days * 24).toFixed(2)}时` : days.toFixed(1);
      const muddaRows = [];
      let curT = t;
      for (let step = 0; step < 9; step++) {
        const [pk, yrs] = MUDDA_SEQ[(startIdx + step) % 9];
        const days = (yrs / 120) * yearDays * (step === 0 ? remFrac : 1);
        const nxtT = curT + days;
        const pvh = mod(sign(all10[pk]) - vaSign) + 1;
        muddaRows.push([P[pk], fmtMuddaSpan(curT, nxtT, days), fmtMuddaDays(days), `VH${pvh}`]);
        curT = nxtT;
      }
      const remTail = (MUDDA_SEQ[startIdx][1] / 120) * yearDays * (1 - remFrac);
      if (remTail > 1e-5) {
        const [pk] = MUDDA_SEQ[startIdx];
        const nxtT = curT + remTail;
        const pvh = mod(sign(all10[pk]) - vaSign) + 1;
        muddaRows.push([P[pk] + '（余段）', fmtMuddaSpan(curT, nxtT, remTail), fmtMuddaDays(remTail), `VH${pvh}`]);
      }

      // 3) Patyayini Dasha (classical second Tajaka annual dasha sorted by degree in sign)
      const patItems = [...seven.map((k) => ({ k, deg: pLons[k] % 30 })), { k: 9, deg: va % 30 }]
        .sort((a, b) => a.deg - b.deg);
      const maxDeg = patItems[patItems.length - 1].deg || 30;
      const patRows = [];
      let patT = t, prevDeg = 0;
      for (const item of patItems) {
        const dDeg = item.deg - prevDeg;
        const days = (dDeg / maxDeg) * yearDays;
        const nxtT = patT + days;
        const vh = mod(sign(all10[item.k]) - vaSign) + 1;
        patRows.push([P[item.k], deg(item.deg), `${c.iso(patT)} ~ ${c.iso(nxtT)}`, days.toFixed(1), `VH${vh}`]);
        patT = nxtT;
        prevDeg = item.deg;
      }

      // 4) Tajaka Aspects & Yogas (Ithasala / Muthashila / Kamboola / Ishrafa)
      const isTajakaApplying = (i, j, ang, orb) => {
        const eps = 1e-4;
        const dNow = Math.abs(dist(pLons[i], pLons[j]) - ang);
        const dNext = Math.abs(dist(N(pLons[i] + pSpd[i] * eps), N(pLons[j] + pSpd[j] * eps)) - ang);
        return dNext < dNow && orb > 1e-6;
      };
      const moonAppliesTo = new Set();
      for (const b of [0, 2, 3, 4, 5, 6]) {
        const dAng = dist(pLons[1], pLons[b]);
        const maxOrb = (TAJAKA_ORB[1] + TAJAKA_ORB[b]) / 2;
        for (const [ang] of TAJAKA_ASP) {
          const orb = Math.abs(dAng - ang);
          if (orb <= maxOrb) {
            if (isTajakaApplying(1, b, ang, orb)) moonAppliesTo.add(b);
            break;
          }
        }
      }
      const tjRows = [];
      for (const [a, b] of pairs(seven)) {
        const dAng = dist(pLons[a], pLons[b]);
        const maxOrb = (TAJAKA_ORB[a] + TAJAKA_ORB[b]) / 2;
        for (const [ang, lbl] of TAJAKA_ASP) {
          const orb = Math.abs(dAng - ang);
          if (orb <= maxOrb) {
            const applying = isTajakaApplying(a, b, ang, orb);
            let state = applying ? (orb <= 1 ? '紧入相（Muthashila）' : '入相（Ithasala）') : '出相（Ishrafa）';
            if (applying && a !== 1 && b !== 1 && (moonAppliesTo.has(a) || moonAppliesTo.has(b))) {
              state += ' · Kamboola';
            }
            tjRows.push([`${P[a]} - ${P[b]}`, lbl, deg(orb), state]);
            break;
          }
        }
      }

      // 5) Classical Tajaka Sahams (Day/Night formula with aligned +30° arc adjustment)
      const saham = (x, y, reverseAtNight = true) => {
        const rev = !isDayRet && reverseAtNight;
        const A = rev ? y : x, B = rev ? x : y;
        let vLon = N(va + A - B);
        if (N(va - B) > N(A - B)) vLon = N(vLon + 30);
        return vLon;
      };
      const h9Lord = lords[mod(vaSign + 8)];
      const pun = saham(pLons[1], pLons[0], true);
      const sahams = [
        ['Punya（福点）', pun],
        ['Vidya（学业点）', saham(pLons[0], pLons[1], true)],
        ['Karma（事业点）', saham(pLons[4], pLons[2], true)],
        ['Vivaha（婚姻点）', saham(pLons[3], pLons[6], false)],
        ['Putra（子女点）', saham(pLons[5], pLons[1], true)],
        ['Paradesa（远行点）', saham(pLons[h9Lord], pLons[6], false)],
      ].map(([nm, lv]) => {
        const sv = sign(lv);
        return [nm, pos(lv), 'VH' + (mod(sv - vaSign) + 1), 'NH' + (mod(sv - sg[9]) + 1), P[lords[sv]]];
      });

      varshaDetails.push([
        `**${c.date(t).slice(0, 10)} 岁盘详表（${age} 岁 · ${isDayRet ? '昼盘' : '夜盘'} · 年主星 ${P[varsheshwara]} · Muntha ${S[ms]} VH${mod(ms - vaSign) + 1}）**`,
        table('星体|岁盘恒星黄经|年盘宫|本命宫|岁盘 D-9|岁盘 D-10|二十七宿（足）|顺逆|庙旺 · 五分力', vpRows),
        '**Varsheshwara（年主星五候选 · Pancha-Vargiya Bala 满 20）**',
        table('候选身份|星体|岁盘落宫|照岁升|五分力（PVB）|判定', candRows),
        '**Mudda Dasha（岁盘流年分运）**',
        table('主星|起止日期|日数|岁盘落宫', muddaRows),
        '**Patyayini Dasha（岁盘度数分运）**',
        table('星体|座内度数|起止日期|日数|岁盘落宫', patRows),
        '**Tajaka 相位与关联（Ithasala / Muthashila / Kamboola / Ishrafa）**',
        table('星体对|相位|容许度|状态与关联', tjRows),
        '**经典岁盘敏感点（Sahams）**',
        table('敏感点|恒星黄经|年盘宫|本命宫|定位星', sahams),
      ].join('\n\n'));
    }

    const dailyBlocks = [];
    if (c.includesDaily('vedic')) {
      // 1) 12 Monthly Masaphala (Sidereal Solar Monthly Returns)
      const masaRows = [];
      const sunTr = track(orbit(0).times, (t) => sid(0, t));
      const masaTargets = range(12).map((m) => N(sunLon + m * 30));
      const masaHits = masaTargets.flatMap((tgt) => sunTr.hits(tgt).map((t) => ({ t, tgt }))).filter((x) => x.t >= birth - 1e-6).sort((a, b) => a.t - b.t);
      for (const { t } of masaHits) {
        const mh = E.houses(t, c.i.lat, c.i.lon, 'P', 'LAHIRI_APP');
        const ma = N(mh.asc), maSign = sign(ma);
        const sunS = sign(sid(0, t));
        const yrAge = Math.max(0, Math.floor((t - birth + 0.5) / 365.25636));
        const mIdx = mod(Math.round(N(sid(0, t) - sunLon) / 30));
        const mMuntha = mod(sg[9] + yrAge + mIdx);
        masaRows.push([
          c.date(t),
          S[sunS],
          pos(ma),
          `${S[mMuntha]} H${mod(mMuntha - maSign) + 1}`,
          P[lords[mMuntha]],
          join([1, 4, 2, 5, 3, 6].map((k) => P[k] + pos(sid(k, t)))),
        ]);
      }
      dailyBlocks.push(
        '### 十二个月 Masaphala（月度恒星返照）',
        '太阳每月行经本命太阳同度数（每 30° 一返）的出生地月盘，含月度上升、月度 Muntha 与六星恒星位置。',
        table('月返时刻|太阳座|月盘上升|月度 Muntha|主星|月火水木金土', masaRows)
      );

      // 2) Vimshottari Sookshma Dasha (Level 4, FIXED end-date)
      const sdRows = [];
      for (const md of v.vimshottari || []) {
        const mi = vim.indexOf(md.lord);
        for (const ad of md.ads || []) {
          const ai = vim.indexOf(ad.lord);
          const pds = ad.pds || [];
          for (let idx = 0; idx < pds.length; idx++) {
            const pd = pds[idx];
            const pdEndStr = pd.end || (idx + 1 < pds.length ? pds[idx + 1].start : ad.end);
            const rawA = parseIso(pd.start), b = parseIso(pdEndStr);
            if (!Number.isFinite(rawA) || !Number.isFinite(b) || b <= Math.max(start, birth) || rawA >= end) continue;
            const pi = vim.indexOf(pd.lord);
            const pdDur = b - rawA;
            const startS = MUDDA_SEQ.findIndex(([pk]) => pk === pi);
            let cur = rawA;
            for (let s = 0; s < 9; s++) {
              const [sk, yrs] = MUDDA_SEQ[(startS + s) % 9];
              const len = pdDur * (yrs / 120);
              const nxt = cur + len;
              const lo = Math.max(cur, start, birth), hi = Math.min(nxt, end);
              if (hi > lo) {
                sdRows.push([
                  `${P[mi]}/${P[ai]}/${P[pi]}/${P[sk]}`,
                  `${c.iso(lo)} ~ ${c.iso(hi)}`,
                  (hi - lo).toFixed(1),
                  own[sk]?.length ? 'H' + own[sk].join('/H') : '—',
                ]);
              }
              cur = nxt;
            }
          }
        }
      }
      dailyBlocks.push(
        '### Vimshottari 四限（Sookshma Dasha · 日级切片）',
        '在选年覆盖的三限（PD）内按 Vimshottari 比例展开四级日限。',
        table('MD/AD/PD/SD|起止日期|日数|四限主掌宫', sdRows)
      );

      // 3) Sun & Mars Kaksha trigger windows (in addition to Jupiter/Saturn)
      const kakshaFast = buildKakshaRows([0, 4]);
      dailyBlocks.push(
        '### 日火 Kaksha 精确触发窗口（3°45′ 八分法）',
        '太阳与火星全年经过每个 3°45′ Kaksha 分段的 Bindu（本命 PAV 贡献分）状态。',
        table('星体|星座与本命宫|Kaksha（主星）|Bindu|BAV/SAV|区间|日数', kakshaFast)
      );

      // 4) Full-year Gochar exact sidereal contacts (Sun/Mars/Merc/Ven/Jup/Sat 0/90/120/180 — unified without Transit Moon)
      const natTargets = [0, 1, 4, 2, 5, 3, 6, 9].map((k) => ({ k, lon: natalBy[K[k]] }));
      const gHits = [];
      const gAngles = [[0, '合'], [90, '刑'], [120, '拱'], [180, '冲']];
      for (const pk of [0, 4, 2, 3, 5, 6]) {
        const tr = planetTracks[pk];
        for (const nt of natTargets) {
          for (const [ang, lbl] of gAngles) {
            const aims = ang === 0 || ang === 180 ? [N(nt.lon + ang)] : [N(nt.lon + ang), N(nt.lon - ang)];
            for (const aim of aims) {
              for (const t of tr.hits(aim)) {
                if (t < start || t >= end) continue;
                const s = sign(sid(pk, t));
                const retro = diff(tr.fn(t + 0.001), tr.fn(t - 0.001)) < 0 ? '逆' : '顺';
                gHits.push([c.date(t), P[pk], lbl, P[nt.k], `${S[s]} H${mod(s - sg[9]) + 1}`, fmtBav(pk, s), retro]);
              }
            }
          }
        }
      }
      gHits.sort((a, b) => a[0].localeCompare(b[0]));
      dailyBlocks.push(
        '### 全年六星过境精确触发本命点（Gochar 日级正相）',
        '日、火、水、金、木、土恒星黄经精确触及本命七星及上升的合/刑/拱/冲时刻（附 BAV/SAV 得分）。',
        table('精确时刻|过境星|相位|本命点|落座与本命宫|BAV/SAV|行向', gHits)
      );
    }

    return [
      '### 木土与交点过境（含 Vedha 遮蔽与 Murti 四像）',
      'Lahiri 视黄经，平交点。含相对本命月亮宫位（Mo-H）、古典 Vedha 遮蔽检查、木土入座 Murti 四像（金/银/铜/铁）及本命 BAV / SAV 八分法得分。',
      table('星座与本命宫|月亮宫|Vedha 遮蔽|Murti 四像|BAV/SAV|区间|状态|日数|末界', ingress),
      '### 木土 Kaksha 八分法触发窗口（3°45′）',
      '每座均分为 8 份（每份 3°45′，依次属土/木/火/日/金/水/月/升）。当本命 PAV 在该 Kaksha 贡献 Bindu=1 时，木土过境真正兑现触发。',
      table('星体|星座与本命宫|Kaksha（主星）|Bindu|BAV/SAV|区间|日数', kakshaSlow),
      '### 慢星与交点过境换宿（二十七宿 · Tara Bala · 敏感分盘）',
      '木、土、罗、计全年经过二十七宿及相对本命月亮宿的九星 Tara Bala 分组；同时标记进入本命第 64 个 D-9 宫与第 22 个 D-3 宫的敏感期。',
      table('星体|宿与本命宫|Tara Bala|64th D9 / 22nd D3|区间|日数', slowNakRows),
      '### 内行星过境与 BAV / Vedha 评分',
      '太阳、火星、水星、金星选年内恒星换座与本命宫、月亮宫、Vedha 遮蔽及 BAV / SAV 得分。',
      table('星体与星座|本命宫|月亮宫|Vedha 遮蔽|BAV/SAV|区间|状态|日数', fastIng),
      '### 恒星食相、停滞与燃烧（Grahana / Stambhana / Asta）',
      ...(grahanaRows.length ? ['**恒星日月食相（Grahana）**', table('食甚时刻|食类|恒星黄经|二十七宿（足）|本命宫/月亮宫|命中本命 ±3°', grahanaRows)] : ['**恒星日月食相（Grahana）**', '本年未检索到食相数据。']),
      '**五星恒星停滞（Vakri / Margi）**',
      table('停滞时刻|星体|转向|恒星黄经|二十七宿（足）|本命宫', stambhaRows),
      '**五星过境燃烧（Asta · 固定阈值：水14°/金10°/火17°/木11°/土15°）**',
      table('星体|星座与本命宫|燃烧区间|日数', astaRows),
      '### 运限交集',
      '按原 Vimshottari 表当地起始日零点接续，首段裁至出生时。木土同达包括占据和整宫照射，交点只计占据，不赋宫主。',
      table('区间|日数|大运 / 分运|过境触达运主所掌宫|木土同达宫|交集宫', records),
      '### 当年多体系运限明细',
      '**Vimshottari 三限（PD）及分盘定位**',
      table('MD / AD / PD|区间|选年日数|三限主掌宫|三限主 D1 / D9 / D10', pdRows),
      '**多体系主次运对照（Narayana / Chara / Yogini / Ashtottari / Kalachakra / Sade Sati / Lal Kitab）**',
      table('体系|当值主 / 次运|起止区间', otherDashas),
      '### Varshaphala 年盘',
      '出生地恒星太阳返照，含五分力年主星（Varsheshwara）、Muntha、岁盘 D-1/D-9/D-10、Mudda 与 Patyayini 双分运、Tajaka 相位及经典 Sahams。',
      table('返照|年数|上升|Muntha 与年盘宫|Muntha 主 / 年主星|七星', r),
      ...varshaDetails,
      ...dailyBlocks,
    ].join('\n\n');
  }
  R.vedic = function (c) {
    const v = c.d.vedic,
      by = Object.fromEntries(v.d1Rows.map((x) => [x.key, x]));
    const lon = K.map((k) => by[k].lahLon),
      sg = lon.map(sign),
      as = sg[9],
      h = sg.map((s) => mod(s - as) + 1);

    const lord = (n) => lords[mod(as + n - 1)],
      own = range(9).map((k) => houses.filter((x) => lord(x) === k)),
      period = c.includesYear('vedic') ? periods(v, c) : [];
    const see = (k, j) => aspect(k, sg[k], sg[j]);
    const swaps = (k, j) => k !== j && lords[sg[k]] === j && lords[sg[j]] === k;
    const signs = houses.map((n) => mod(as + n - 1));
    const graph = houses.map((n, j) => {
      const s = signs[j],
        k = lord(n),
        p = seven.filter((a) => aspect(a, sg[a], s));
      return [
        n,
        S[s],
        P[k] + ' H' + h[k],
        join(own[k]),
        join(p.map((a) => P[a])),
        aspect(k, sg[k], s) ? '回照' : sg[k] === s ? '自守' : '—',
        swaps(k, lords[sg[k]]) && sg[lords[sg[k]]] === s ? P[lords[sg[k]]] : '—',
      ];
    });
    const planetsAt = (s) => join(seven.filter((k) => sg[k] === s).map((k) => P[k]));
    const ra = signs.map((s) => [
      S[s],
      planetsAt(s),
      join(
        range(12)
          .filter(
            (x) =>
              x !== s && (s % 3 === 2 ? x % 3 === 2 : x % 3 === 1 - (s % 3) && ![1, 11].includes(mod(x - s)))
          )
          .map((x) => S[x] + '（' + planetsAt(x) + '）')
      ),
    ]);
    const arg = signs.map((s) => [
      S[s],
      ...[
        [2, 12],
        [4, 10],
        [11, 3],
        [5, 9],
      ].map(([a, b]) => {
        const at = (n) => planetsAt(mod(s + n - 1));
        return at(a) + ' / ' + at(b);
      }),
    ]);
    const varga = (x) => VedicEngine.calcVargas20(x);
    const divisions = lon.map(varga);
    const vargas = K.map((k, j) => {
      const div = [1, 9, 10].map((n) => divisions[j]['D-' + n]);
      const label = div.map(
        (s, k) =>
          S[s] +
          ' H' +
          (mod(s - divisions[9]['D-' + [1, 9, 10][k]]) + 1) +
          ' ' +
          dignity(j, s) +
          ' 主' +
          P[lords[s]]
      );
      return [
        P[j],
        ...label,
        join([div[0] === div[1] ? 'D1/D9 同座' : '', div[0] === div[2] ? 'D1/D10 同座' : '']),
        deg(Math.min(...[0, 120, 240].map((x) => dist(lon[j], x)))),
      ];
    });
    const clashes = pairs([2, 3, 4, 5, 6])
      .filter(([a, b]) => dist(lon[a], lon[b]) <= 1)
      .map(([a, b]) => P[a] + P[b] + deg(dist(lon[a], lon[b])));
    const combustion = [0, 12, 14, 10, 17, 11, 15];
    const strengths = seven.map((k) => [
      P[k],
      deg(dist(lon[k], lon[0])),
      k === 0
        ? '不适用'
        : (dist(lon[k], lon[0]) < combustion[k] ? '近合' : '界外') + '（' + combustion[k] + '°）',
      by[K[k]].retro,
      join([4, 6].filter((j) => j !== k && see(j, k)).map((j) => P[j])),
      join([3, 5].filter((j) => j !== k && see(j, k)).map((j) => P[j])),
    ]);
    const variants = K.map((k, j) => {
      const variants = [
        by[k].lahLon,
        by[k].jhLon,
        N(
          lon[j] +
            E.getAyanamsa(c.birth, 'LAHIRI', { apparent: true }) -
            E.getAyanamsa(c.birth, 'KP', { apparent: true })
        ),
      ];
      if (j === 7 || j === 8) variants.push(by[k + 'T'].lahLon);
      const terms = variants.map((x) => pos(x) + ' / ' + S[varga(x)['D-9']] + ' / ' + S[varga(x)['D-60']]);
      return [P[j], ...terms, ...(terms.length === 3 ? ['—'] : [])];
    });
    return [
      '### 宫主与照射',
      'Lahiri 视黄经整宫，平交点。七星照对宫，火加四八、木加五九、土加第三、十宫。',
      table('宫|座|宫主落宫|所掌宫|受照|本主|互换星', graph),
      '### 星座照射',
      '动定互照排除相邻，双体互照。交点不参与照射与干预。',
      table('座|占星|受照座及星', ra),
      '### Argala / Virodhargala',
      '各宫一律顺数，左为干预、右为阻隔，列星不裁胜负。',
      table('座|2 / 12|4 / 10|11 / 3|5 / 9', arg),
      '### 分盘稳定性',
      '为分离规则影响，此表 D1、D9、D10 统一以 Lahiri 重排。Gandanta 取水火交界最近距离。',
      table('星体|D1|D9|D10|同座|Gandanta', vargas),
      '行星战按五星黄经差 ≤1° 筛选，未判胜负 ' + join(clashes) + '。',
      '### 距日与受照',
      '近合按表中固定角距检查，不作逆行阈值修正。',
      table('星体|距日|近合筛选|行向|火土照|金木照', strengths),
      '### 岁差与交点对照',
      '依次列 D1 黄经、D9 与 D60 星座。True Citra 同步使用原分盘的真位置，差异也包含位置口径。',
      table('星体|Lahiri 平交|True Citra 平交|KP 平交|Lahiri 真交', variants),
      ...(c.includesYear('vedic') ? [annual(c, sg, own, period, lon[0])] : []),
    ].join('\n\n');
  };
})(AstroReport);
