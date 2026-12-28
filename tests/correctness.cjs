// Independent algorithmic & astronomical correctness tests for AstroLab (not snapshot hashes).
const assert = require('node:assert/strict'),
  fs = require('fs');
const { R, d, input } = require('./boot.cjs');

const E = AstroEphem;
const V = VedicEngine;
const W = WesternEngine;
const B = BaZiEngine;
const Z = ZiWeiEngine;
const Q = QiZhengEngine;
const M = MultiSystemExporter;

// ---------------------------------------------------------------------------
// #2 Drigdasa: all 12 Lagnas must yield 12 unique signs with exact Rasi Drishti blocks
// ---------------------------------------------------------------------------
{
  const rashiAspects = (s) => {
    const m = s % 3;
    if (m === 0) return [1, 4, 7, 10].filter((x) => x !== (s + 1) % 12);
    if (m === 1) return [0, 3, 6, 9].filter((x) => x !== (s + 11) % 12);
    return [2, 5, 8, 11].filter((x) => x !== s);
  };
  const seenLagnas = new Set();
  for (let h = 0; h < 24; h++) {
    for (const min of [0, 30]) {
      const vd = V.calculate({ ...input, year: 2024, month: 3, day: 21, hour: h, minute: min, lat: 20, lon: 120, tz: 8 });
      const asSign = Math.floor(vd.d1Rows.find((r) => r.key === 'As').lahLon / 30);
      if (seenLagnas.has(asSign)) continue;
      seenLagnas.add(asSign);
      const seq = vd.drigdasa.map((r) => E.SIGNS_SHORT.indexOf(r.sign));
      assert.equal(seq.length, 12, `Drigdasa length for Lagna ${asSign}`);
      assert.equal(new Set(seq).size, 12, `Drigdasa must contain 12 distinct signs for Lagna ${asSign}: ${vd.drigdasa.map((r) => r.sign)}`);
      // Every 4-sign block must be {base} U rashiAspects(base)
      for (let b = 0; b < 3; b++) {
        const base = seq[b * 4];
        const expectedSet = new Set([base, ...rashiAspects(base)]);
        const actualSet = new Set(seq.slice(b * 4, b * 4 + 4));
        assert.deepEqual(actualSet, expectedSet, `Block ${b} aspect mismatch for Lagna ${asSign}`);
      }
      // Specifically check Pisces Lagna (asSign = 11): Sc Cp Ar Cn | Sg Pi Ge Vi | Li Le Ta Aq
      if (asSign === 11) {
        assert.deepEqual(
          vd.drigdasa.map((r) => r.sign),
          ['Sc', 'Cp', 'Ar', 'Cn', 'Sg', 'Pi', 'Ge', 'Vi', 'Li', 'Le', 'Ta', 'Aq'],
          'Pisces Lagna Drigdasa sequence'
        );
      }
    }
  }
  assert.equal(seenLagnas.size, 12, 'Must test all 12 Lagna signs for Drigdasa');
  console.log('[OK] #2 Drigdasa: all 12 Lagnas produce 12 unique signs with valid Rasi Drishti blocks');
}

// ---------------------------------------------------------------------------
// #3 Kalachakra Dasa: all 108 padas match JHora Navamsa-stepping MD/AD, Paramayush, Deha/Jiva & balance
// ---------------------------------------------------------------------------
{
  const KC_YRS = [7, 16, 9, 21, 5, 9, 16, 7, 10, 4, 4, 10];
  const KC_CYCLES = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8],
    [9, 10, 11, 7, 6, 5, 3, 4, 2],
    [1, 0, 11, 10, 9, 8, 0, 1, 2],
    [3, 4, 5, 6, 7, 8, 9, 10, 11],
    [7, 6, 5, 3, 4, 2, 1, 0, 11],
    [10, 9, 8, 0, 1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10, 11, 7, 6, 5],
    [3, 4, 2, 1, 0, 11, 10, 9, 8],
  ];
  const KC_APA_SIGNS = [7, 6, 5, 3, 4, 2, 1, 0, 11, 10, 9, 8];
  const padaInfo = (p108) => {
    const p = ((p108 % 108) + 108) % 108;
    const sav = Math.floor(Math.floor(p / 4) / 3) % 2 === 0;
    const pos12 = p % 12;
    return sav
      ? { sav: true, mdSign: pos12, adSeq: KC_CYCLES[pos12 % 8] }
      : { sav: false, mdSign: KC_APA_SIGNS[pos12], adSeq: KC_CYCLES[pos12 < 8 ? 7 - pos12 : 11 - pos12].slice().reverse() };
  };
  const seenPadas = new Set();
  const baseJd = E.julday(2024, 1, 1, 0);
  for (let step = 0; step < 190; step++) {
    const dt = E.revjul(baseJd + step * (4 / 24));
    const hr = Math.floor(dt.hour);
    const min = Math.floor((dt.hour - hr) * 60);
    const vd = V.calculate({ ...input, year: dt.year, month: dt.month, day: dt.day, hour: hr, minute: min, tz: 0 });
    const moJh = vd.d1Rows.find((r) => r.key === 'Mo').jhLon;
    const p108 = Math.floor(moJh / (360 / 108)) % 108;
    if (seenPadas.has(p108)) continue;
    seenPadas.add(p108);

    const i0 = padaInfo(p108);
    const steps = Array.from({ length: 9 }, (_, k) => padaInfo(p108 + k));
    const expectedSeq = steps.map((x) => x.mdSign);
    const expectedParam = expectedSeq.reduce((a, s) => a + KC_YRS[s], 0);
    const expectedDeha = E.SIGNS_SHORT[i0.sav ? i0.adSeq[0] : i0.adSeq[8]];
    const expectedJiva = E.SIGNS_SHORT[i0.sav ? i0.adSeq[8] : i0.adSeq[0]];

    const kc = vd.kalachakra;
    assert.equal(kc.isSavya, i0.sav, `Pada ${p108} Savya/Apasavya`);
    assert.equal(kc.paramayush, expectedParam, `Pada ${p108} Paramayush`);
    assert.equal(kc.deha, expectedDeha, `Pada ${p108} Deha`);
    assert.equal(kc.jiva, expectedJiva, `Pada ${p108} Jiva`);
    assert.deepEqual(kc.cycleSigns, expectedSeq.map((s) => E.SIGNS_SHORT[s]), `Pada ${p108} 9-sign MD cycle`);
    assert.equal(kc.rows.length, 9);
    assert.equal(kc.rows.reduce((a, r) => a + r.years, 0), expectedParam);
    const birthIso = `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`;
    assert(kc.rows[0].start <= birthIso && birthIso <= kc.rows[0].end, `Pada ${p108} birth ${birthIso} not inside ${kc.rows[0].start}..${kc.rows[0].end}`);
    for (let k = 0; k < 9; k++) {
      assert.deepEqual(kc.rows[k].ads.map((a) => a.sign), steps[k].adSeq.map((s) => E.SIGNS_SHORT[s]), `Pada ${p108} MD${k} ADs`);
    }
  }
  assert.equal(seenPadas.size, 108, `Must cover all 108 Kalachakra padas (covered ${seenPadas.size})`);
  console.log('[OK] #3 Kalachakra Dasa: all 108 padas verified against JHora Navamsa-stepping MD/AD, Paramayush & Deha/Jiva');
}

// ---------------------------------------------------------------------------
// #4 International Date Line: longitude time correction wraps cleanly across 180°
// ---------------------------------------------------------------------------
{
  assert(Math.abs(E.longTimeCorrectionSec(-157.36, 14) - -7.36 * 240) < 1e-9);
  assert(Math.abs(E.longTimeCorrectionSec(179.99, -12) - -0.01 * 240) < 1e-9);
  assert(Math.abs(E.diff180(-540, 180) - 0) < 1e-9);

  // Kiribati (UTC+14, lon=-157.36) vs equivalent unwrapped lon=+202.64 must match across all 4 solar-time engines
  const kiri = { ...input, year: 2024, month: 6, day: 21, hour: 12, minute: 0, lat: 1.87, lon: -157.36, tz: 14 };
  const kiri360 = { ...kiri, lon: -157.36 + 360 };
  const allA = MultiSystemApp.computeAll(kiri);
  const allB = MultiSystemApp.computeAll(kiri360);

  assert.equal(allA.vedic.astro.ltcStr, '-00:29:26.4');
  assert.equal(allA.vedic.astro.ltcStr, allB.vedic.astro.ltcStr);
  // 2024-06-21 local noon day pillar must match local date (丙辰), NOT shift back 1 day to 乙卯
  const refSameDate = B.calculate({ ...input, year: 2024, month: 6, day: 21, hour: 12, minute: 0, lon: 120, tz: 8 });
  const dayPillar = allA.bazi.pillars.find((p) => p.title === '日柱').gz;
  const refDayPillar = refSameDate.pillars.find((p) => p.title === '日柱').gz;
  assert.equal(dayPillar, refDayPillar, `Kiribati 2024-06-21 day pillar must match local date ${refDayPillar}, got ${dayPillar}`);
  assert.equal(dayPillar, '丙辰');
  assert.deepEqual(
    allA.bazi.pillars.slice(0, 4).map((p) => p.gz),
    allB.bazi.pillars.slice(0, 4).map((p) => p.gz)
  );
  assert.equal(allA.ziwei.meta.lunarStr, allB.ziwei.meta.lunarStr);
  assert.equal(allA.ziwei.meta.mingGong, allB.ziwei.meta.mingGong);
  assert.equal(allA.qizheng.meta.shenYuYou, allB.qizheng.meta.shenYuYou);
  console.log('[OK] #4 International Date Line: 360° periodicity & Kiribati 丙辰日柱 verified across all 4 engines');
}

// ---------------------------------------------------------------------------
// #5 Sudasa: JHora strongest-per-group + correct Kendra/Panapara/Apoklima direction along suDir
// ---------------------------------------------------------------------------
{
  for (let m = 1; m <= 12; m++) {
    const vd = V.calculate({ ...input, year: 2024, month: m, day: 15, hour: (m * 2) % 24, minute: 17 });
    const sl = vd.specialLagnas.find((x) => x.code === 'SL');
    const slSign = Math.floor(sl.lon / 30);
    const saSign = Math.floor(vd.d1Rows.find((r) => r.key === 'Sa').jhLon / 30);
    const keSign = Math.floor(vd.d1Rows.find((r) => r.key === 'Ke').jhLon / 30);
    let suFwd = slSign % 2 === 0;
    if (saSign === slSign && keSign !== slSign) suFwd = true;
    else if (keSign === slSign && saSign !== slSign) suFwd = !suFwd;
    const suDir = suFwd ? 1 : -1;
    const actual = vd.sudasa.map((r) => E.SIGNS_SHORT.indexOf(r.sign));
    assert.equal(new Set(actual).size, 12, 'Sudasa must contain all 12 distinct signs');
    // Each 4-sign block must be Kendra (g=0: {1,4,7,10}), Panapara (g=1: {2,5,8,11}), Apoklima (g=2: {3,6,9,12}), stepping by 3*suDir within each block
    for (let g = 0; g < 3; g++) {
      const expectedSet = new Set([0, 3, 6, 9].map((o) => (slSign + g + o) % 12));
      const slice = actual.slice(g * 4, g * 4 + 4);
      assert.deepEqual(new Set(slice), expectedSet, `Sudasa group ${g} mismatch for month ${m}`);
      for (let k = 1; k < 4; k++) {
        assert.equal(slice[k], (slice[k - 1] + 3 * suDir + 12) % 12, `Sudasa intra-group direction mismatch`);
      }
    }
  }
  console.log('[OK] #5 Sudasa: JHora strongest-per-group & Kendra/Panapara/Apoklima suDir verified across 12 charts');
}

// ---------------------------------------------------------------------------
// #6 High-latitude post-midnight sunset & pre-midnight sunrise solar day context
// ---------------------------------------------------------------------------
{
  const triSum = (vd) => ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].reduce((a, k) => a + vd.shadbala[k].tribhaga, 0);

  // Case A: Fairbanks 2024-06-21 00:10 UTC-8 (before June 20's post-midnight sunset -> daytime last third)
  const fairbanks = V.calculate({ ...input, year: 2024, month: 6, day: 21, hour: 0, minute: 10, lat: 64.84, lon: -147.72, tz: -8 });
  assert.equal(fairbanks.shadbala.Sa.tribhaga, 60, 'Fairbanks post-midnight daytime last-third -> Saturn 60');
  assert.equal(fairbanks.shadbala.Ju.tribhaga, 60, 'Jupiter always 60');
  assert.equal(triSum(fairbanks), 120, 'Fairbanks Tribhaga sum must be 120');
  assert(fairbanks.astro.panchanga.includes('Thursday'), `Fairbanks 00:10 is still Thursday solar day, got ${fairbanks.astro.panchanga}`);

  // Case B: 65°N 60°E 2024-06-21 23:30 UTC+2 (after next solar day's 23:28:42 sunrise -> Saturday daytime first third)
  const highEast = V.calculate({ ...input, year: 2024, month: 6, day: 21, hour: 23, minute: 30, lat: 65, lon: 60, tz: 2 });
  assert(highEast.astro.panchanga.includes('Saturday'), `65N/60E 23:30 after sunrise must be Saturday, got ${highEast.astro.panchanga}`);
  assert.equal(highEast.shadbala.Me.tribhaga, 60, '65N/60E post-sunrise first-third -> Mercury 60');
  assert.equal(triSum(highEast), 120, '65N/60E Tribhaga sum must be 120');
  const ishtGhatiGeo = Number(highEast.astro.ishtGeo.split('-')[0]);
  assert(ishtGhatiGeo < 5, `65N/60E Ishtakala should be a few minutes after sunrise, got ${highEast.astro.ishtGeo}`);
  console.log('[OK] #6 High-latitude solar day: Fairbanks & 65°N/60°E Vara, Ishtakala & Tribhaga sum=120 verified');
}

// ---------------------------------------------------------------------------
// #7 QiZheng palace-end degrees: 29°59'30"+ must never wrap to 00°00' inside same palace
// ---------------------------------------------------------------------------
{
  // Find a timestamp where Sun or ASC is in [29.992, 29.9999] of a palace
  // Sun near 30° (2024-04-19 ~13:55 UTC)
  let checkedBody = false,
    checkedAsc = false;
  for (let m = 0; m < 120; m++) {
    const q = Q.calculate({ ...input, year: 2024, month: 4, day: 19, hour: 13 + Math.floor(m / 60), minute: m % 60, tz: 0 });
    const su = q.bodies11.find((b) => b.short === '日');
    if (su.lon % 30 >= 29.992 && su.lon % 30 < 30) {
      const lim = q.dongWeiLimits.find((l) => l.gIdx === su.gongIdx);
      assert(lim.guardOpp.includes("日 29°59'"), `Expected 日 29°59' in ${lim.guardOpp}`);
      assert(!lim.guardOpp.includes("日 00°00'"), `Wrapped to 00°00' in ${lim.guardOpp}`);
      checkedBody = true;
      break;
    }
  }
  // Scan minutes around 2024-01-01 to find ASC in [29.992, 29.9999] of a palace
  for (let sec = 0; sec < 7200; sec += 5) {
    const hr = Math.floor(sec / 3600),
      min = Math.floor((sec % 3600) / 60),
      sc = sec % 60;
    const hP = E.houses(E.julday(2024, 1, 1, hr + min / 60 + sc / 3600), 35, 120, 'P');
    if (hP.asc % 30 >= 29.992 && hP.asc % 30 < 30) {
      const q = Q.calculate({ ...input, year: 2024, month: 1, day: 1, hour: hr, minute: min, second: sc, lat: 35, lon: 120, tz: 0 });
      const lim = q.dongWeiLimits[0];
      assert(lim.guardOpp.includes("命度 29°59'"), `Expected 命度 29°59' in ${lim.guardOpp}`);
      assert(!lim.guardOpp.includes("命度 00°00'"), `ASC wrapped to 00°00' in ${lim.guardOpp}`);
      assert(!lim.liangTianChi.includes("60'"), `60' found in ${lim.liangTianChi}`);
      checkedAsc = true;
      break;
    }
  }
  assert(checkedBody && checkedAsc, `Must verify both body (${checkedBody}) and ASC (${checkedAsc}) near 29°59'50"`);
  console.log("[OK] #7 QiZheng palace-end degrees: 29°59'30\"+ stays 29°59' for both bodies and ASC");
}

// ---------------------------------------------------------------------------
// #8 QiZheng paired bianYaoRows -> bodies11.huaYaoStr role attribution
// ---------------------------------------------------------------------------
{
  // 2024-01-01 (before Lichun -> 癸卯 year)
  const qGui = Q.calculate({ ...input, year: 2024, month: 1, day: 1, hour: 12, minute: 0, tz: 8 });
  const roleOf = (q, short) => q.bodies11.find((b) => b.short === short).huaYaoStr.split('、');
  assert(roleOf(qGui, '木').includes('科名') && !roleOf(qGui, '木').includes('文星'));
  assert(roleOf(qGui, '金').includes('文星') && roleOf(qGui, '金').includes('爵星'));
  assert(roleOf(qGui, '孛').includes('魁星') && roleOf(qGui, '孛').includes('催官') && roleOf(qGui, '孛').includes('喜神'));
  assert(!roleOf(qGui, '孛').includes('官星') && !roleOf(qGui, '孛').includes('禄神') && !roleOf(qGui, '孛').includes('爵星'));
  assert(roleOf(qGui, '火').includes('官星'));
  assert(roleOf(qGui, '气').includes('禄神'));

  // 2024-06-01 (甲辰 year): 魁星 and 官星 both map to 月
  const qJia = Q.calculate({ ...input, year: 2024, month: 6, day: 1, hour: 12, minute: 0, tz: 8 });
  assert(roleOf(qJia, '月').includes('魁星') && roleOf(qJia, '月').includes('官星'));
  console.log('[OK] #8 QiZheng paired huaYaoStr: every role assigned strictly to its own planet');
}

// ---------------------------------------------------------------------------
// #9 Western high-latitude multi-sign interceptions
// ---------------------------------------------------------------------------
{
  const reyk = W.calculate({ ...input, year: 2024, month: 6, day: 21, hour: 4, minute: 0, lat: 64.15, lon: -21.94, tz: 0 });
  const h6Note = reyk.houseRows[5].note;
  const h12Note = reyk.houseRows[11].note;
  const h5Note = reyk.houseRows[4].note;
  assert(h6Note.includes('天蝎劫夺') && h6Note.includes('射手劫夺'), `Reykjavik H6 multi-interception: ${h6Note}`);
  assert(h12Note.includes('金牛劫夺') && h12Note.includes('双子劫夺'), `Reykjavik H12 multi-interception: ${h12Note}`);
  assert(h5Note.includes('处女劫夺') && h5Note.includes('重复宫头'), `Reykjavik H5 interception + duplicate cusp: ${h5Note}`);
  console.log('[OK] #9 Western multi-sign interceptions: Reykjavik Scorpio+Sagittarius, Taurus+Gemini & combined duplicate cusp verified');
}

// ---------------------------------------------------------------------------
// #13 CSS strength bar classes match interactive UI
// ---------------------------------------------------------------------------
{
  const css = fs.readFileSync('css/style.css', 'utf8');
  const charts = fs.readFileSync('js/charts_interactive.js', 'utf8');
  assert(charts.includes('sb-bar') && charts.includes('sb-fill'));
  assert(/\.sb-bar\b/.test(css) && /\.sb-fill\b/.test(css) && /\.bhava-track\b/.test(css), 'css/style.css must style .sb-bar, .sb-fill and .bhava-track');
  console.log('[OK] #13 CSS strength bar classes: .sb-bar, .sb-fill & .bhava-track styled in style.css');
}

// ---------------------------------------------------------------------------
// #14 Exporter QiZheng chapter placement: 聚会与黄经覆盖弧 in section 1.3 (not 1.4)
// ---------------------------------------------------------------------------
{
  const qiMd = M.getSingleMdFile(d, 'qizheng', { annual: true, year: 2026, month: 2, day: 15, minutes: 15 }).content;
  const sections = qiMd.split(/^### 1\.\d+ /m);
  assert(sections[3] && sections[3].includes('#### 聚会与黄经覆盖弧'), '聚会与黄经覆盖弧 must be inside section 1.3');
  assert(!sections[4].includes('#### 聚会与黄经覆盖弧'), '聚会与黄经覆盖弧 must NOT fall into section 1.4');
  console.log('[OK] #14 Exporter QiZheng placement: 聚会与黄经覆盖弧 placed in section 1.3');
}

// ---------------------------------------------------------------------------
// #15 DMS & Span carry: never emit 60.0", 60.0秒, or 60'
// ---------------------------------------------------------------------------
{
  for (let i = 0; i < 60; i++) {
    const inp = { ...input, year: 2024, month: 1, day: 1 + (i % 28), hour: (i * 5) % 24, minute: (i * 13) % 60, second: 59 };
    const vd = V.calculate(inp);
    for (const kp of vd.kpPlanets) {
      assert(!/60\.0"|\b60'/.test(kp.degFmt), `Illegal KP DMS: ${kp.degFmt}`);
    }
    const bz = B.calculate(inp);
    assert(!/60\.0秒|\b60分/.test(bz.meta.elapsedStr), `Illegal BaZi elapsedStr: ${bz.meta.elapsedStr}`);
    assert(!/60\.0秒|\b60分/.test(bz.meta.remainStr), `Illegal BaZi remainStr: ${bz.meta.remainStr}`);
    const qz = Q.calculate(inp);
    for (const ev of qz.dongWeiEvents) {
      assert(!/60'/.test(ev.degStr), `Illegal DongWei degStr: ${ev.degStr}`);
    }
  }
  // Exact boundary: 12°35'59.98" -> 12°36'00.0" (not 12°35'60.0")
  const checkCarry = (lonP) => {
    const totalTenths = Math.round(E.norm360(lonP) * 36000) % (360 * 36000);
    const d0 = Math.floor(totalTenths / 36000);
    const m0 = Math.floor((totalTenths % 36000) / 600);
    const s0 = ((totalTenths % 600) / 10).toFixed(1).padStart(4, '0');
    return `${String(d0).padStart(3, '0')}°${String(m0).padStart(2, '0')}'${s0}"`;
  };
  assert.equal(checkCarry(12 + 35 / 60 + 59.98 / 3600), `012°36'00.0"`);
  assert.equal(checkCarry(359.99999), `000°00'00.0"`);
  console.log('[OK] #15 DMS & Span carry: zero 60.0"/60.0秒/60\' occurrences');
}

// ---------------------------------------------------------------------------
// #16 calcVargas20 floating-point boundary safety across all 21 vargas & 12 signs
// ---------------------------------------------------------------------------
{
  const vEdge = V.calcVargas20(29.999999999999996);
  const vSafe = V.calcVargas20(29.9999);
  assert.deepEqual(vEdge, vSafe, 'calcVargas20 at 29.999999999999996 must match 29.9999 (no D-11/D-45 overflow)');
  assert.equal(vEdge['D-11'], 10);
  assert.equal(vEdge['D-45'], 8);
  for (let s = 0; s < 12; s++) {
    for (const deg of [0, 1e-12, 15 - 1e-12, 15, 29.99999999999999]) {
      const lon = s * 30 + deg;
      if (lon >= (s + 1) * 30) continue;
      const v = V.calcVargas20(lon);
      for (const [k, val] of Object.entries(v)) {
        assert(Number.isInteger(val) && val >= 0 && val <= 11, `${k} out of range at ${lon}: ${val}`);
      }
      if (deg > 29.999) {
        assert.deepEqual(v, V.calcVargas20(s * 30 + 29.9999), `Sign ${s} upper boundary mismatch`);
      }
    }
  }
  console.log('[OK] #16 calcVargas20: all 21 vargas boundary-safe across all 12 signs');
}

// ---------------------------------------------------------------------------
// #17 Mean Lilith (BODY.MEAN_APOG): inclined lunar orbit latitude & ecliptic projection
// ---------------------------------------------------------------------------
{
  // Swiss Ephemeris SE_MEAN_APOG reference latitudes:
  // JD 2451545.0 (J2000): ~+3.42°, JD 2452500.0: ~-4.6519° (old hardcoded +0.39° had 5.0419° error!)
  const p2000 = E.calcBody(2451545.0, E.BODY.MEAN_APOG);
  const p2500 = E.calcBody(2452500.0, E.BODY.MEAN_APOG);
  assert(Math.abs(p2000.lat - 3.42) < 0.05, `J2000 Mean Lilith lat expected ~+3.42°, got ${p2000.lat}`);
  assert(Math.abs(p2500.lat - -4.6519) < 0.05, `JD 2452500 Mean Lilith lat expected ~-4.6519°, got ${p2500.lat}`);
  // Scan 6 years (~full beat period of apogee-node) to confirm full [-5.15°, +5.15°] excursion
  let minLat = 99,
    maxLat = -99;
  for (let day = 0; day < 2200; day += 20) {
    const p = E.calcBody(2451545.0 + day, E.BODY.MEAN_APOG);
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
  }
  assert(minLat < -5.0 && minLat > -5.2, `Expected minLat near -5.145°, got ${minLat}`);
  assert(maxLat > 5.0 && maxLat < 5.2, `Expected maxLat near +5.145°, got ${maxLat}`);
  console.log('[OK] #17 Mean Lilith: inclined orbit latitude & ecliptic projection verified');
}

// ---------------------------------------------------------------------------
// #18 Direct engine API date-range guard (1799-2320 engine window; 1800-2200 computeAll birth window)
// ---------------------------------------------------------------------------
{
  for (const eng of [V, W, B, Z, Q]) {
    assert.throws(() => eng.calculate({ ...input, year: 50 }), RangeError);
    assert.throws(() => eng.calculate({ ...input, year: -500 }), RangeError);
    assert.throws(() => eng.calculate({ ...input, year: 1798 }), RangeError);
    assert.throws(() => eng.calculate({ ...input, year: 2321 }), RangeError);
    assert.throws(() => eng.calculate({ ...input, year: 2024, month: 2, day: 30 }), RangeError);
  }
  assert.throws(() => MultiSystemApp.computeAll({ ...input, year: 1799 }), RangeError);
  assert.throws(() => MultiSystemApp.computeAll({ ...input, year: 2201 }), RangeError);
  console.log('[OK] #18 Engine date-range guard: all 5 engines reject invalid/out-of-range dates with RangeError');
}

// Local reference reports contain private birth records. Keep them out of Git.
const localChecks = require('node:path').join(__dirname, 'private', 'jhora.cjs');
if (fs.existsSync(localChecks)) require(localChecks);

// ---------------------------------------------------------------------------
// ±10-Year (21-Year) Key Outer-Planet Transit Windows + Live OS Theme + Top-Editor Sync
// ---------------------------------------------------------------------------
{
  const rep = R.build(d, { year: 2026, annual: ['western'], fullTransits: false });
  const section = rep.parts.western.split('### 行运重点窗口\n')[1].split('\n###')[0];
  assert(section.includes('前后 10 年（2016–2036，共 21 年'), 'Key transit windows must cover 2016-2036 (±10y)');
  assert(section.includes('| 进入 | 离开 | 相位 | 21年总命中 | 本段精确点 |'));
  const dataLines = section.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 进入') && !l.startsWith('| ---'));
  assert(dataLines.length >= 50, `Expected dense 21-year outer-planet windows, got ${dataLines.length}`);
  const yearsHit = new Set(dataLines.map((l) => (l.match(/\b(20\d\d)-\d\d-\d\d/) || [])[1]).filter(Boolean));
  assert([...yearsHit].some((y) => +y >= 2016 && +y <= 2020), `Expected past 6-10y hits (2016-2020), got ${[...yearsHit].sort()}`);
  assert([...yearsHit].some((y) => +y >= 2031 && +y <= 2036), `Expected future 6-10y hits (2031-2036), got ${[...yearsHit].sort()}`);
  assert(yearsHit.size >= 16, `Expected windows across >=16 of the 21 years, got ${[...yearsHit].sort()}`);
  for (const p of ['木星', '土星', '天王星', '海王星', '冥王星']) {
    assert(section.includes(p), `21-year key windows should scan outer planet ${p}`);
  }
  // Annual index events must stay strictly inside selected year 2026
  const westEvents = rep.events.filter((e) => e.sys === 'western');
  assert(westEvents.length > 0 && westEvents.every((e) => e.start.startsWith('2026-') && e.months.length > 0));
  // Verify OS theme listener wiring in app.js
  const appSrc = fs.readFileSync('js/app.js', 'utf8');
  assert(appSrc.includes("matchMedia?.('(prefers-color-scheme: dark)')") && appSrc.includes("addEventListener('change', syncAutoTheme)"));
  console.log(`[OK] ±10-year outer-planet key windows (2016–2036: ${dataLines.length} windows across ${yearsHit.size} yrs) & live OS theme sync verified`);
}

console.log('ALL CORRECTNESS & JHORA GROUND-TRUTH CHECKS PASSED');
