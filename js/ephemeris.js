/**
 * Multi-System High-Precision Astronomical & Calendar Ephemeris Engine (ephemeris.js)
 * Uses vendored astronomy-engine (VSOP87 / ELP2000-82 / IAU nutation & Delta-T) as primary
 * multi-century engine with Meeus ELP-2000/82 + Standish JPL J2000 analytical fallback.
 */
;(function (global) {
  'use strict';

  const C = global.AstroCommon;
  const DEG = Math.PI / 180.0;
  const RAD = 180.0 / Math.PI;

  const BODY = {
    SUN: 0, MOON: 1, MERCURY: 2, VENUS: 3, MARS: 4,
    JUPITER: 5, SATURN: 6, URANUS: 7, NEPTUNE: 8, PLUTO: 9,
    MEAN_NODE: 10, TRUE_NODE: 11, MEAN_APOG: 12, OSCU_APOG: 13
  };

  const norm360 = C ? C.norm360 : function (x) {
    let r = x % 360.0;
    if (r < 0) r += 360.0;
    return r >= 360.0 ? 0.0 : r;
  };

  function diff180(a, b) {
    return ((((a - b + 180.0) % 360.0) + 360.0) % 360.0) - 180.0;
  }

  // Wrap-safe longitude time correction in seconds (handles International Date Line e.g. lon=-157.4, tz=+14)
  function longTimeCorrectionSec(lon, tz) {
    return diff180(lon, tz * 15.0) * 240.0;
  }

  // 1. Julian Day & Calendar Conversions (Gregorian)
  function julday(year, month, day, utHours = 0.0) {
    let y = year, m = month;
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5 + utHours / 24.0;
  }

  function revjul(jd) {
    const z0 = jd + 0.5;
    const Z = Math.floor(z0);
    const F = z0 - Z;
    // Proleptic Gregorian, matching julday even before 1582.
    const alpha = Math.floor((Z - 1867216.25) / 36524.25);
    const A = Z + 1 + alpha - Math.floor(alpha / 4);
    const B = A + 1524;
    const C = Math.floor((B - 122.1) / 365.25);
    const D = Math.floor(365.25 * C);
    const E = Math.floor((B - D) / 30.6001);
    const day = B - D - Math.floor(30.6001 * E);
    const month = E < 14 ? E - 1 : E - 13;
    const year = month > 2 ? C - 4716 : C - 4715;
    return { year, month, day, hour: F * 24.0 };
  }

  // 2. Delta-T in seconds. The analytical fallback uses the local annual spline.
  function deltaTSec(jdUt) {
    // Keep TT consistent with the engine used for planetary positions.
    if (global.Astronomy && typeof global.Astronomy.MakeTime === 'function') {
      const time = global.Astronomy.MakeTime(jdUt - 2451545.0);
      return (time.tt - time.ut) * 86400.0;
    }
    const data = global.EPHEM_DATA && global.EPHEM_DATA.deltat_1900_2110;
    const yFloat = 2000.0 + (jdUt - 2451544.5) / 365.2425;
    if (data && yFloat >= 1901 && yFloat < 2109) {
      const idx = Math.floor(yFloat - 1900);
      const u = (yFloat - 1900) - idx;
      const p0 = data[idx - 1], p1 = data[idx], p2 = data[idx + 1], p3 = data[idx + 2];
      return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    }
    if (data && yFloat >= 1900 && yFloat < 2110) {
      const idx = Math.floor(yFloat - 1900);
      const frac = (yFloat - 1900) - idx;
      return data[idx] * (1 - frac) + data[idx + 1] * frac;
    }
    // Piecewise Espenak & Meeus polynomials anchored continuously at EPHEM_DATA endpoints (1900 & 2110)
    if (yFloat < 1900) {
      let val;
      if (yFloat < 1860) {
        const t = yFloat - 1800;
        val = 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t * t * t
          - 0.00037436 * t * t * t * t + 0.0000121272 * t * t * t * t * t
          - 0.0000001699 * t * t * t * t * t * t + 0.000000000875 * t * t * t * t * t * t * t;
      } else {
        const t = yFloat - 1860;
        val = 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t * t * t
          - 0.0004473624 * t * t * t * t + (t * t * t * t * t) / 233174;
      }
      if (data) {
        const at1900 = 7.62 + 0.5737 * 40 - 0.251754 * 1600 + 0.01680668 * 64000
          - 0.0004473624 * 2560000 + 102400000 / 233174;
        const delta = data[0] - at1900;
        const blend = yFloat > 1860 ? (yFloat - 1860) / 40 : 0;
        val += delta * blend;
      }
      return val;
    }
    const u = (yFloat - 2050) / 100.0;
    const post = -20 + 32 * u * u;
    if (data) {
      const u0 = (2110 - 2050) / 100.0;
      const base = data[data.length - 1] - (-20 + 32 * u0 * u0);
      return post + base;
    }
    const t = (yFloat - 2000) / 100.0;
    return 62.92 + 32.217 * t + 55.89 * t * t;
  }

  // 3. IAU 1980 Nutation & Obliquity (matches swe.ECL_NUT to < 0.005")
  const NUT_TERMS = [
    [0,0,0,0,1,-171996,-174.2,92025,8.9],
    [-2,0,0,2,2,-13187,-1.6,5736,-3.1],
    [0,0,0,2,2,-2274,-0.2,977,-0.5],
    [0,0,0,0,2,2062,0.2,-895,0.5],
    [0,1,0,0,0,1426,-3.4,54,-0.1],
    [0,0,1,0,0,712,0.1,-7,0],
    [-2,1,0,2,2,-517,1.2,224,-0.6],
    [0,0,0,2,1,-386,-0.4,200,0],
    [0,0,1,2,2,-301,0,129,-0.1],
    [-2,-1,0,2,2,217,-0.5,-95,0.3],
    [-2,0,1,0,0,-158,0,0,0],
    [-2,0,0,2,1,129,0.1,-70,0],
    [0,0,-1,2,2,123,0,-53,0],
    [2,0,0,0,0,63,0,0,0],
    [0,0,1,0,1,63,0.1,-33,0],
    [2,0,-1,2,2,-59,0,26,0],
    [0,0,-1,0,1,-58,-0.1,32,0],
    [0,0,1,2,1,-51,0,27,0],
    [-2,0,2,0,0,48,0,0,0],
    [0,0,-2,2,1,46,0,-24,0],
    [2,0,0,2,2,-38,0,16,0],
    [0,0,2,2,2,-31,0,13,0],
    [0,0,2,0,0,29,0,0,0],
    [-2,0,1,2,2,29,0,-12,0],
    [0,0,0,2,0,26,0,0,0],
    [-2,0,0,2,0,-22,0,0,0],
    [0,0,-1,2,1,21,0,-10,0],
    [0,2,0,0,0,17,-0.1,0,0],
    [2,0,-1,0,1,16,0,-8,0],
    [-2,2,0,2,2,-16,0.1,7,0],
    [0,1,0,0,1,-15,0,9,0],
    [-2,0,1,0,1,-13,0,7,0],
    [0,-1,0,0,1,-12,0,6,0],
    [0,0,2,-2,0,11,0,0,0],
    [2,0,-1,2,1,-10,0,5,0],
    [2,0,1,2,2,-8,0,3,0],
    [0,1,0,2,2,7,0,-3,0],
    [-2,1,1,0,0,-7,0,0,0],
    [0,-1,0,2,2,-7,0,3,0],
    [2,0,0,2,1,-7,0,3,0]
  ];

  const _eclCache = new Map();
  function eclNut(jdUt) {
    const cached = _eclCache.get(jdUt);
    if (cached) return cached;
    const jdEt = jdUt + deltaTSec(jdUt) / 86400.0;
    const T = (jdEt - 2451545.0) / 36525.0;
    const D = norm360(297.85036 + 445267.111480 * T - 0.0019142 * T * T + T * T * T / 189474.0) * DEG;
    const M = norm360(357.52772 + 35999.050340 * T - 0.0001603 * T * T - T * T * T / 300000.0) * DEG;
    const Mp = norm360(134.96298 + 477198.867398 * T + 0.0086972 * T * T + T * T * T / 56250.0) * DEG;
    const F = norm360(93.27191 + 483202.017538 * T - 0.0036825 * T * T + T * T * T / 327270.0) * DEG;
    const Om = norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000.0) * DEG;

    let dPsi = 0.0, dEps = 0.0;
    for (let i = 0; i < NUT_TERMS.length; i++) {
      const r = NUT_TERMS[i];
      const arg = r[0] * D + r[1] * M + r[2] * Mp + r[3] * F + r[4] * Om;
      dPsi += (r[5] + r[6] * T) * Math.sin(arg);
      dEps += (r[7] + r[8] * T) * Math.cos(arg);
    }
    const nutLon = (dPsi * 0.0001) / 3600.0;
    const nutObl = (dEps * 0.0001) / 3600.0;
    // IAU 2006 mean obliquity matching Swiss Ephemeris 2.10
    const meanEps = (84381.406 - 46.836769 * T - 0.0001831 * T * T + 0.00200340 * T * T * T) / 3600.0;
    const trueEps = meanEps + nutObl;
    const res = { trueEps, meanEps, nutLon, nutObl };
    if (_eclCache.size >= 256) _eclCache.delete(_eclCache.keys().next().value);
    _eclCache.set(jdUt, res);
    return res;
  }

  // 4. Apparent Sidereal Time at Greenwich (hours, matching swe.sidtime GAST)
  function sidtimeHours(jdUt) {
    const jd0 = Math.floor(jdUt - 0.5) + 0.5;
    const hUt = (jdUt - jd0) * 24.0;
    const T0 = (jd0 - 2451545.0) / 36525.0;
    const T = (jdUt - 2451545.0) / 36525.0;
    let gmstSec = 24110.54841 + 8640184.812866 * T0 + 0.093104 * T * T - 6.2e-6 * T * T * T + hUt * 3600.0 * 1.002737909350795;
    const { trueEps, nutLon } = eclNut(jdUt);
    gmstSec += (nutLon * Math.cos(trueEps * DEG) + 0.000004) * 240.0;
    gmstSec = ((gmstSec % 86400.0) + 86400.0) % 86400.0;
    return gmstSec / 3600.0;
  }

  // 5. Universal Multi-Century Analytical Planetary Ephemeris (Meeus / ELP-2000/82 / Standish J2000)
  const MOON_LON_TERMS = [
    [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],
    [0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],
    [2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],
    [0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],
    [4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
    [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],
    [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],
    [2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],
    [0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],
    [2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],
    [2,1,1,0,-810],[4,-1,-2,0,759],[0,2,-1,0,-713],[2,2,-1,0,-700],
    [2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],
    [4,-1,0,0,520],[1,0,-2,0,-487],[2,1,0,-2,-399],[0,0,2,-2,-381],
    [1,1,1,0,351],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327],
    [0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294]
  ];
  const MOON_LAT_TERMS = [
    [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],
    [2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],
    [2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
    [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],
    [2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794]
  ];

  function calcAnalytical(jdUt, bodyId, truePos) {
    const jdEt = jdUt + deltaTSec(jdUt) / 86400.0;
    const T = (jdEt - 2451545.0) / 36525.0;
    const { nutLon } = eclNut(jdUt);

    if (bodyId === BODY.MEAN_NODE) {
      const om = norm360(125.0445550 - 1934.1361849 * T + 0.0020762 * T * T + T * T * T / 467410.0);
      return { lon: truePos ? om : norm360(om + nutLon), lat: 0.0 };
    }
    if (bodyId === BODY.MEAN_APOG) {
      // Swiss Ephemeris SE_MEAN_APOG: mean lunar apogee on the inclined mean lunar orbit (i = 5°08'43.427"),
      // projected onto the ecliptic relative to the mean ascending node.
      const om = norm360(125.0445550 - 1934.1361849 * T + 0.0020762 * T * T + T * T * T / 467410.0);
      const lp = norm360(263.3532430 + 4069.0137111 * T - 0.0103238 * T * T - T * T * T / 80053.0);
      const inc = 5.1453964 * DEG;
      const u = (lp - om) * DEG;
      const lat = Math.asin(Math.max(-1, Math.min(1, Math.sin(inc) * Math.sin(u)))) * RAD;
      const lonEcl = norm360(om + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) * RAD);
      return { lon: truePos ? lonEcl : norm360(lonEcl + nutLon), lat };
    }
    if (bodyId === BODY.SUN) {
      const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
      const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG;
      const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
              + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
              + 0.000289 * Math.sin(3 * M);
      const sunTrue = norm360(L0 + C);
      const aberr = -20.4898 / 3600.0;
      return { lon: truePos ? sunTrue : norm360(sunTrue + aberr + nutLon), lat: 0.0 };
    }
    if (bodyId === BODY.MOON || bodyId === BODY.TRUE_NODE || bodyId === BODY.OSCU_APOG) {
      const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
      const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0);
      const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0) * DEG;
      const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0) * DEG;
      const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0) * DEG;
      const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0) * DEG;
      if (bodyId === BODY.TRUE_NODE) {
        const om = 125.0445550 - 1934.1361849 * T
          - 1.4979 * Math.sin(2 * (D - F))
          - 0.1500 * Math.sin(M)
          - 0.1226 * Math.sin(2 * D)
          + 0.1176 * Math.sin(2 * F)
          - 0.0801 * Math.sin(2 * (Mp - F));
        return { lon: truePos ? norm360(om) : norm360(om + nutLon), lat: 0.0 };
      }
      if (bodyId === BODY.OSCU_APOG) {
        const ma = 263.3532430 + 4069.0137111 * T - 12.3 * Math.sin(2 * (D - Mp)) + 2.5 * Math.sin(4 * (D - Mp)) - 15.4 * Math.sin(2 * D - Mp);
        return { lon: norm360(ma + (truePos ? 0 : nutLon)), lat: 0.0 };
      }
      const A1 = norm360(119.75 + 131.849 * T) * DEG;
      const A2 = norm360(53.09 + 479264.290 * T) * DEG;
      const A3 = norm360(313.45 + 481266.484 * T) * DEG;
      const E = 1.0 - 0.002516 * T - 0.0000074 * T2;
      const E2 = E * E;
      const LpRad = Lp * DEG;
      let sumL = 0.0;
      for (let i = 0; i < MOON_LON_TERMS.length; i++) {
        const [d, m, mp, f, c] = MOON_LON_TERMS[i];
        let term = c * Math.sin(d * D + m * M + mp * Mp + f * F);
        if (m === 1 || m === -1) term *= E;
        else if (m === 2 || m === -2) term *= E2;
        sumL += term;
      }
      sumL += 3958.0 * Math.sin(A1) + 1962.0 * Math.sin(LpRad - F) + 318.0 * Math.sin(A2);
      let sumB = 0.0;
      for (let i = 0; i < MOON_LAT_TERMS.length; i++) {
        const [d, m, mp, f, c] = MOON_LAT_TERMS[i];
        let term = c * Math.sin(d * D + m * M + mp * Mp + f * F);
        if (m === 1 || m === -1) term *= E;
        else if (m === 2 || m === -2) term *= E2;
        sumB += term;
      }
      sumB += -2235.0 * Math.sin(LpRad) + 382.0 * Math.sin(A3)
            + 175.0 * Math.sin(A1 - F) + 175.0 * Math.sin(A1 + F)
            + 127.0 * Math.sin(LpRad - Mp) - 115.0 * Math.sin(LpRad + Mp);
      const mLon = norm360(Lp + sumL / 1000000.0);
      const mLat = sumB / 1000000.0;
      return { lon: truePos ? mLon : norm360(mLon + nutLon), lat: mLat };
    }
    // Heliocentric Keplerian elements for planets Me..Pl (Standish JPL J2000)
    const ELEMS = {
      [BODY.MERCURY]: [0.38709927,0.00000037,0.20563593,0.00001906,7.00497902,-0.00594749,252.25032350,149472.67411175,77.45779628,0.16047689,48.33076593,-0.12534081],
      [BODY.VENUS]:   [0.72333566,0.00000390,0.00677672,-0.00004107,3.39467605,-0.00078890,181.97909950,58517.81538729,131.60246718,0.00268329,76.67984255,-0.27769418],
      [BODY.MARS]:    [1.52371034,0.00001847,0.09339410,0.00007882,1.84969142,-0.00813131,-4.55343205,19140.30268499,-23.94362959,0.44441088,49.55953891,-0.29257343],
      [BODY.JUPITER]: [5.20288700,-0.00011607,0.04838624,-0.00013253,1.30439695,-0.00183714,34.39644051,3034.74612775,14.72847983,0.21252668,100.47390909,0.20469106],
      [BODY.SATURN]:  [9.53667594,-0.00125060,0.05386179,-0.00050991,2.48599187,0.00193609,49.95424423,1222.49362201,92.59887831,-0.41897216,113.66242448,-0.28867794],
      [BODY.URANUS]:  [19.18916464,-0.00196176,0.04725744,-0.00004397,0.77263783,-0.00242939,313.23810451,428.48202785,170.95427630,0.40805281,74.01692503,0.04240589],
      [BODY.NEPTUNE]: [30.06992276,0.00026291,0.00859048,0.00005105,1.77004347,0.00035372,-55.12002969,218.45945325,44.96476227,-0.32241464,131.78422574,-0.00508664],
      [BODY.PLUTO]:   [39.48211675,-0.00031596,0.24882730,0.00005170,17.14001206,0.00004818,238.92903833,145.20780515,224.06891629,-0.04062942,110.30393684,-0.01183482]
    };
    const EARTH_EL = [1.00000261,0.00000562,0.01671123,-0.00004392,-0.00001531,-0.01294668,100.46457166,35999.37244981,102.93768193,0.32327364,0.0,0.0];
    function helioXYZ(el) {
      const a = el[0] + el[1] * T, e = el[2] + el[3] * T, inc = (el[4] + el[5] * T) * DEG;
      const L = norm360(el[6] + el[7] * T), wb = el[8] + el[9] * T, Om = (el[10] + el[11] * T) * DEG;
      const om = (wb - (el[10] + el[11] * T)) * DEG;
      const M = norm360(L - wb) * DEG;
      let E = M;
      for (let k = 0; k < 12; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      const xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
      const v = Math.atan2(yv, xv), r = Math.hypot(xv, yv), u = v + om;
      return [
        r * (Math.cos(Om) * Math.cos(u) - Math.sin(Om) * Math.sin(u) * Math.cos(inc)),
        r * (Math.sin(Om) * Math.cos(u) + Math.cos(Om) * Math.sin(u) * Math.cos(inc)),
        r * (Math.sin(u) * Math.sin(inc))
      ];
    }
    const pe = helioXYZ(EARTH_EL);
    const pp = helioXYZ(ELEMS[bodyId]);
    const dx = pp[0] - pe[0], dy = pp[1] - pe[1], dz = pp[2] - pe[2];
    const dist = Math.hypot(dx, dy, dz);
    const lonJ2000 = Math.atan2(dy, dx) * RAD;
    const latJ2000 = Math.asin(dz / dist) * RAD;
    const prec = 1.396971 * T + 0.0003086 * T * T;
    const lonDate = norm360(lonJ2000 + prec);
    return { lon: truePos ? lonDate : norm360(lonDate + nutLon), lat: latJ2000 };
  }

  const _aeRotCache = new Map();
  let _aeBodyMap = null;
  function _aeGetRot(jdUt) {
    const Astro = global.Astronomy;
    if (!Astro || typeof Astro.MakeTime !== 'function') return null;
    const hit = _aeRotCache.get(jdUt);
    if (hit) return hit;
    const time = Astro.MakeTime(jdUt - 2451545.0);
    const rot = Astro.Rotation_EQJ_ECT(time);
    const res = { time, rot };
    if (_aeRotCache.size >= 512) _aeRotCache.delete(_aeRotCache.keys().next().value);
    _aeRotCache.set(jdUt, res);
    return res;
  }

  function calcAstroEngine(jdUt, bodyId, truePos) {
    const Astro = global.Astronomy;
    const tr = _aeGetRot(jdUt);
    if (!Astro || !tr) return null;

    if (bodyId === BODY.TRUE_NODE) {
      // Osculating lunar orbital angular momentum h = r x v in true ecliptic of date (ECT)
      const st = Astro.GeoMoonState(tr.time);
      const rEct = Astro.RotateVector(tr.rot, st);
      const vEct = Astro.RotateVector(tr.rot, { x: st.vx, y: st.vy, z: st.vz, t: st.t });
      const hx = rEct.y * vEct.z - rEct.z * vEct.y;
      const hy = rEct.z * vEct.x - rEct.x * vEct.z;
      const nodeTrue = norm360(Math.atan2(hx, -hy) * RAD);
      return { lon: norm360(truePos ? (nodeTrue - eclNut(jdUt).nutLon) : nodeTrue), lat: 0.0 };
    }
    if (bodyId === BODY.MEAN_NODE || bodyId === BODY.MEAN_APOG || bodyId === BODY.OSCU_APOG) {
      return calcAnalytical(jdUt, bodyId, truePos);
    }

    if (!_aeBodyMap) {
      _aeBodyMap = {
        [BODY.SUN]: Astro.Body.Sun,
        [BODY.MOON]: Astro.Body.Moon,
        [BODY.MERCURY]: Astro.Body.Mercury,
        [BODY.VENUS]: Astro.Body.Venus,
        [BODY.MARS]: Astro.Body.Mars,
        [BODY.JUPITER]: Astro.Body.Jupiter,
        [BODY.SATURN]: Astro.Body.Saturn,
        [BODY.URANUS]: Astro.Body.Uranus,
        [BODY.NEPTUNE]: Astro.Body.Neptune,
        [BODY.PLUTO]: Astro.Body.Pluto
      };
    }
    const aeName = _aeBodyMap[bodyId];
    if (!aeName) return null;

    let vecEqj;
    if (truePos && aeName !== Astro.Body.Moon) {
      const earthVec = Astro.HelioVector(Astro.Body.Earth, tr.time);
      if (aeName === Astro.Body.Sun) {
        vecEqj = { x: -earthVec.x, y: -earthVec.y, z: -earthVec.z, t: tr.time };
      } else {
        const bodyVec = Astro.HelioVector(aeName, tr.time);
        vecEqj = { x: bodyVec.x - earthVec.x, y: bodyVec.y - earthVec.y, z: bodyVec.z - earthVec.z, t: tr.time };
      }
    } else {
      vecEqj = Astro.GeoVector(aeName, tr.time, !truePos);
    }
    const vecEct = Astro.RotateVector(tr.rot, vecEqj);
    const sph = Astro.SphereFromVector(vecEct);
    let lon = sph.lon;
    if (truePos) {
      lon -= eclNut(jdUt).nutLon;
    }
    return { lon: norm360(lon), lat: sph.lat };
  }

  // Primary Planetary Position Calculator (Tropical Apparent, Geometric True, Equatorial, Speed)
  function calcRaw(jdUt, bodyId, truePos = false) {
    const ae = calcAstroEngine(jdUt, bodyId, truePos);
    if (ae) return ae;
    return calcAnalytical(jdUt, bodyId, truePos);
  }

  const _bodyBaseCache = new Map();
  function calcBodyBase(jdUt, bodyId, truePos) {
    const key = `${jdUt}|${bodyId}|${truePos ? 1 : 0}`;
    const hit = _bodyBaseCache.get(key);
    if (hit) return hit;
    const p0 = calcRaw(jdUt, bodyId, truePos);
    const dtStep = 0.001; // 86.4 seconds central difference for daily speed
    const pMinus = calcRaw(jdUt - dtStep, bodyId, truePos);
    const pPlus = calcRaw(jdUt + dtStep, bodyId, truePos);
    const speed = diff180(pPlus.lon, pMinus.lon) / (2.0 * dtStep);

    const { trueEps, meanEps } = eclNut(jdUt);
    const epsRad = (truePos ? meanEps : trueEps) * DEG;
    const lRad = p0.lon * DEG, bRad = p0.lat * DEG;
    const sinDec = Math.sin(bRad) * Math.cos(epsRad) + Math.cos(bRad) * Math.sin(epsRad) * Math.sin(lRad);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD;
    const yEq = Math.sin(lRad) * Math.cos(epsRad) - Math.tan(bRad) * Math.sin(epsRad);
    const xEq = Math.cos(lRad);
    const ra = norm360(Math.atan2(yEq, xEq) * RAD);
    const base = { tropLon: p0.lon, lat: p0.lat, speed, ra, dec };
    if (_bodyBaseCache.size >= 512) _bodyBaseCache.delete(_bodyBaseCache.keys().next().value);
    _bodyBaseCache.set(key, base);
    return base;
  }

  function calcBody(jdUt, bodyId, opts) {
    opts = opts || {};
    const truePos = !!opts.truePos;
    const base = calcBodyBase(jdUt, bodyId, truePos);
    let lon = base.tropLon;
    if (opts.sidMode) {
      const baseMode = String(opts.sidMode).replace('_APP', '').replace('_JH', '');
      const apparent = String(opts.sidMode).endsWith('_APP') ? true : (String(opts.sidMode).endsWith('_JH') ? false : !truePos);
      const aya = getAyanamsa(jdUt, baseMode, { apparent, truePos });
      lon = norm360(lon - aya);
    }
    return { lon, tropLon: base.tropLon, lat: base.lat, speed: base.speed, ra: base.ra, dec: base.dec };
  }

  function calcSunSidLonFast(jdUt, sidMode = 'TRUE_CITRA') {
    const trop = calcRaw(jdUt, BODY.SUN, true).lon;
    const aya = getAyanamsa(jdUt, sidMode, { apparent: false, truePos: true });
    return norm360(trop - aya);
  }

  function calcSunSidLonApprox(jdUt, sidMode = 'TRUE_CITRA') {
    const jdEt = jdUt + deltaTSec(jdUt) / 86400.0;
    const T = (jdEt - 2451545.0) / 36525.0;
    const L0 = 280.4664567 + 36000.76982779 * T + 0.0003032028 * T * T;
    const M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * DEG;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
            + (0.019993 - 0.000101 * T) * Math.sin(2.0 * M)
            + 0.000289 * Math.sin(3.0 * M);
    const aya = getAyanamsa(jdUt, sidMode, { apparent: false, truePos: true });
    return norm360(L0 + C - aya);
  }

  // 6. Ayanamsas matching Swiss Ephemeris (Lahiri IAE 1985, True Citra, KP)
  function getAyanamsa(jdUt, mode = 'LAHIRI', opts) {
    opts = opts || {};
    const jdEt = jdUt + deltaTSec(jdUt) / 86400.0;
    const T = (jdEt - 2451545.0) / 36525.0;
    const nutLon = opts.apparent ? eclNut(jdUt).nutLon : 0.0;

    let meanAya = 0.0;
    if (mode === 'LAHIRI') {
      // Swiss Ephemeris SE_SIDM_LAHIRI: 23°51'25.5324" at J2000 + general precession
      meanAya = 23.85709233 + 1.396971278 * T + 0.0003086 * T * T;
      return opts.apparent ? (meanAya + nutLon) : meanAya;
    }
    if (mode === 'KP') {
      // Swiss Ephemeris SE_SIDM_KRISHNAMURTI: 23.76023992° at J2000
      meanAya = 23.76023992 + 1.396971278 * T + 0.0003086 * T * T;
      return opts.apparent ? (meanAya + nutLon) : meanAya;
    }
    if (mode === 'TRUE_CITRA') {
      // Spica (Alpha Virginis) fixed at 180°00'00"
      if (opts.truePos) {
        return 23.84139 + 1.395471278 * T + 0.0003086 * T * T;
      }
      meanAya = 23.835746 + 1.395471278 * T + 0.0003086 * T * T;
      return opts.apparent ? (meanAya + nutLon) : meanAya;
    }
    return 0.0;
  }

  // 7. Equation of Time (seconds, matching swe.time_equ)
  function equationOfTimeSec(jdUt) {
    const jdEt = jdUt + deltaTSec(jdUt) / 86400.0;
    const T = (jdEt - 2451545.0) / 36525.0;
    const tau = T / 10.0;
    // Mean longitude of Sun affected by aberration + nutation in RA vs Sun's apparent RA:
    const L0 = norm360(280.4664567 + 360007.6982779 * tau + 0.03032028 * tau * tau - 20.4898 / 3600.0 - 0.00087);
    const { trueEps, nutLon } = eclNut(jdUt);
    const sunApp = calcBody(jdUt, BODY.SUN);
    const alphaMean = norm360(L0 + nutLon * Math.cos(trueEps * DEG));
    let diffDeg = diff180(alphaMean, sunApp.ra);
    return diffDeg * 240.0; // 1 deg = 4 min = 240 sec
  }

  // 8. Exact House Cusp Solvers (Placidus, Regiomontanus, Sripati/Porphyry, Whole Sign)
  function houses(jdUt, lat, lon, sys = 'P', sidMode = null) {
    const safeLat = Math.max(-89.99, Math.min(89.99, lat));
    const { trueEps } = eclNut(jdUt);
    const eps = trueEps * DEG;
    const phi = safeLat * DEG;
    const gstHours = sidtimeHours(jdUt);
    const armc = norm360(gstHours * 15.0 + lon);
    const ramc = armc * DEG;

    // MC: tan(MC) = sin(RAMC) / (cos(RAMC) * cos(eps)) => atan2(sin(RAMC), cos(RAMC)*cos(eps))
    let mc = norm360(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * RAD);
    // Ensure MC is in the same RA quadrant as RAMC:
    if (Math.abs(diff180(mc, armc)) > 90) mc = norm360(mc + 180.0);

    // ASC: Swiss Ephemeris convention: atan2(cos(RAMC), -(sin(RAMC)*cos(eps) + tan(phi)*sin(eps)))
    let asc = norm360(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * RAD);

    // Inside the polar circles the two horizon intersections can reverse.
    // Keep the MC -> ASC -> IC quadrants in increasing ecliptic order.
    const reversed = norm360(asc - mc) > 180;
    if (reversed) asc = norm360(asc + 180);

    // Equatorial Ascendant (East Point on Ecliptic, phi = 0):
    const eastPoint = norm360(Math.atan2(Math.cos(ramc), -Math.sin(ramc) * Math.cos(eps)) * RAD);

    // Vertex: Ascendant on Prime Vertical in the Western hemisphere (within 90° of DSC)
    const raIc = (armc + 180.0) * DEG;
    const safeCoPhiDeg = Math.abs(safeLat) < 1e-6 ? 89.9999 : (safeLat >= 0 ? (90.0 - safeLat) : (-90.0 - safeLat));
    const coPhi = safeCoPhiDeg * DEG;
    let vertex = norm360(Math.atan2(Math.cos(raIc), -(Math.sin(raIc) * Math.cos(eps) + Math.tan(coPhi) * Math.sin(eps))) * RAD);
    if (Math.abs(diff180(vertex, norm360(asc + 180.0))) > 90.0) {
      vertex = norm360(vertex + 180.0);
    }

    // Ecliptic declination helper (beta = 0)
    const eclDec = (lam) => Math.asin(Math.sin(lam * DEG) * Math.sin(eps)) * RAD;

    let cusps = new Array(12).fill(0);
    cusps[0] = asc;
    cusps[3] = norm360(mc + 180.0);
    cusps[6] = norm360(asc + 180.0);
    cusps[9] = mc;

    let system = { P: 'Placidus', R: 'Regiomontanus', W: 'Whole Sign', O: 'Porphyry' }[sys];
    const validCircle = () => {
      const widths = cusps.map((x, i) => norm360(cusps[(i + 1) % 12] - x));
      return widths.every(w => w > 1e-8) && Math.abs(widths.reduce((a,b) => a+b,0) - 360) < 1e-6;
    };
    function porphyry() {
      system = 'Porphyry';
      for (const start of [0, 3, 6, 9]) {
        const step = norm360(cusps[(start + 3) % 12] - cusps[start]) / 3;
        for (let i = 1; i <= 2; i++) cusps[start + i] = norm360(cusps[start] + step * i);
      }
    }
    if (sys === 'W') {
      const s0 = Math.floor(asc / 30.0) * 30.0;
      for (let i = 0; i < 12; i++) cusps[i] = norm360(s0 + i * 30.0);
    } else if (sys === 'O' || (sys === 'P' && Math.abs(lat) >= 66.5)) {
      porphyry();
    } else if (sys === 'R') {
      // Exact Regiomontanus spherical formula (H = +30=C11, +60=C12, +120=C2, +150=C3 from RAMC)
      const calcRegio = (hDeg) => {
        const H = hDeg * DEG;
        const raM = (armc + hDeg) * DEG;
        const y = Math.sin(raM);
        const x = Math.cos(raM) * Math.cos(eps) - Math.sin(H) * Math.tan(phi) * Math.sin(eps);
        return norm360(Math.atan2(y, x) * RAD);
      };
      cusps[10] = calcRegio(30.0);
      cusps[11] = calcRegio(60.0);
      cusps[1]  = calcRegio(120.0);
      cusps[2]  = calcRegio(150.0);
      cusps[4]  = norm360(cusps[10] + 180.0);
      cusps[5]  = norm360(cusps[11] + 180.0);
      cusps[7]  = norm360(cusps[1] + 180.0);
      cusps[8]  = norm360(cusps[2] + 180.0);
    } else {
      // Placidus ('P'): exact fixed-point iteration on semi-arc!
      // C11: RAMC + 1/3 DSA, C12: RAMC + 2/3 DSA (eastern diurnal quadrant MC -> ASC)
      // C2:  IC - 2/3 NSA,   C3:  IC - 1/3 NSA   (eastern nocturnal quadrant ASC -> IC)
      const solvePlacidus = (frac, isAfterAsc) => {
        let lam = isAfterAsc ? norm360(cusps[3] - (1 - frac) * 90.0) : norm360(mc + frac * 90.0);
        for (let it = 0; it < 40; it++) {
          const sinD = Math.sin(lam * DEG) * Math.sin(eps);
          const tanD = sinD / Math.sqrt(1 - sinD * sinD);
          const ad = Math.asin(Math.max(-1, Math.min(1, Math.tan(phi) * tanD))) * RAD;
          let raTarget;
          if (!isAfterAsc) {
            // Diurnal semi-arc from MC (RAMC): f = 1/3 -> C11, f = 2/3 -> C12
            raTarget = norm360(armc + frac * (90.0 + ad));
          } else {
            // Nocturnal semi-arc before IC (RAMC + 180): f = 1/3 -> C2 (IC - 2/3 NSA), f = 2/3 -> C3 (IC - 1/3 NSA)
            raTarget = norm360(armc + 180.0 - (1.0 - frac) * (90.0 - ad));
          }
          const raRad = raTarget * DEG;
          const nextLam = norm360(Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps)) * RAD);
          if (Math.abs(diff180(nextLam, lam)) < 1e-11) {
            lam = nextLam;
            break;
          }
          lam = nextLam;
        }
        return lam;
      };
      cusps[10] = solvePlacidus(1.0 / 3.0, false); // H11
      cusps[11] = solvePlacidus(2.0 / 3.0, false); // H12
      cusps[1]  = solvePlacidus(1.0 / 3.0, true);  // H2
      cusps[2]  = solvePlacidus(2.0 / 3.0, true);  // H3
      cusps[4]  = norm360(cusps[10] + 180.0);      // H5
      cusps[5]  = norm360(cusps[11] + 180.0);      // H6
      cusps[7]  = norm360(cusps[1] + 180.0);       // H8
      cusps[8]  = norm360(cusps[2] + 180.0);       // H9
    }

    if (!validCircle()) porphyry();
    if (!validCircle()) {
      // Coincident axes have no finite quadrant division.
      system = 'Equal';
      cusps = cusps.map((_, i) => norm360(asc + i * 30));
    }
    let outCusps = cusps.slice();
    let outAsc = asc, outMc = mc, outEp = eastPoint, outVtx = vertex;
    if (sidMode) {
      const baseMode = sidMode.replace('_APP', '').replace('_JH', '');
      const aya = getAyanamsa(jdUt, baseMode, { apparent: sidMode.endsWith('_APP'), truePos: baseMode === 'TRUE_CITRA' });
      outCusps = outCusps.map(c => norm360(c - aya));
      outAsc = norm360(outAsc - aya);
      outMc = norm360(outMc - aya);
      outEp = norm360(outEp - aya);
      outVtx = norm360(outVtx - aya);
      if (sys === 'W') {
        const s0 = Math.floor(outAsc / 30.0) * 30.0;
        for (let i = 0; i < 12; i++) outCusps[i] = norm360(s0 + i * 30.0);
      }
    }

    return {
      cusps: outCusps,
      asc: outAsc,
      mc: outMc,
      armc,
      eastPoint: outEp,
      vertex: outVtx,
      ascDec: eclDec(asc),
      mcDec: eclDec(mc),
      epDec: eclDec(eastPoint),
      system, reversed,
      porphyryFallback: system === 'Porphyry' && sys !== 'O'
    };
  }

  function solarAltitude(jd, lat, lon, geometric = false) {
    const sun = calcBody(jd, BODY.SUN, { truePos: geometric });
    const ha = (sidtimeHours(jd) * 15 + lon - sun.ra) * DEG;
    const phi = lat * DEG, dec = sun.dec * DEG;
    const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha);
    return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD;
  }

  // 9. Exact Iterative Sunrise & Sunset Solver
  function riseSet(jdMorningUt, lat, lon, geometric = false) {
    // Target geocentric altitude h0: -0.83275° (-50' apparent upper limb + refraction - parallax) or +8.794"/3600 (disc center)
    const h0 = (geometric ? (8.794 / 3600.0) : -0.83275) * DEG;
    const safeLat = Math.max(-89.99, Math.min(89.99, lat));
    const phi = safeLat * DEG;
    const sunMid = calcBody(jdMorningUt + 0.5, BODY.SUN, geometric ? { truePos: true } : {});
    const lstMid = norm360(sidtimeHours(jdMorningUt + 0.5) * 15.0 + lon);
    const jdNoon = (jdMorningUt + 0.5) - diff180(lstMid, sunMid.ra) / 360.985647;
    // Near the polar circles, solve actual crossings instead of clipping acos.
    // Bracket the upper and lower transits separately, including one-event days.
    if (Math.abs(lat) >= 65) {
      const height = j => solarAltitude(j, lat, lon, geometric) - h0 * RAD;
      const transit = (j, target) => {
        for (let i = 0; i < 3; i++) {
          const sun = calcBody(j, BODY.SUN, { truePos: geometric });
          j -= diff180(norm360(sidtimeHours(j)*15 + lon - sun.ra), target) / 360;
        }
        return j;
      };
      const noon = transit(jdNoon, 0);
      const times = [transit(noon - 0.5, 180), noon, transit(noon + 0.5, 180)];
      const heights = times.map(height);
      let riseJd = null, setJd = null;
      for (let i = 0; i < 2; i++) {
        const up = heights[i] >= 0;
        if (up === (heights[i+1] >= 0)) continue;
        let lo = times[i], hi = times[i+1];
        for (let k = 0; k < 22; k++) {
          const mid = (lo + hi)/2;
          if ((height(mid) >= 0) === up) lo = mid;
          else hi = mid;
        }
        if (up) setJd = (lo + hi)/2;
        else riseJd = (lo + hi)/2;
      }
      return { riseJd, setJd, polarDay: heights.every(h => h >= 0), polarNight: heights.every(h => h < 0) };
    }

    function solveEvent(isRise) {
      let jd = jdNoon + (isRise ? -0.25 : 0.25);
      for (let it = 0; it < 15; it++) {
        const sun = calcBody(jd, BODY.SUN, geometric ? { truePos: true } : {});
        const dec = sun.dec * DEG;
        const cosH = (Math.sin(h0) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
        const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * RAD; // 0..180 deg
        const targetHa = isRise ? -H : H; // hour angle in degrees
        const lstDeg = norm360(sidtimeHours(jd) * 15.0 + lon);
        const curHa = diff180(lstDeg, sun.ra);
        const dDeg = diff180(targetHa, curHa);
        jd += dDeg / 360.985647;
        if (Math.abs(dDeg) < 1e-6) break;
      }
      return jd;
    }
    return { riseJd: solveEvent(true), setJd: solveEvent(false), polarDay: false, polarNight: false };
  }

  // 10. Exact 24 Solar Term & Prenatal Syzygy Newton-Raphson Solvers
  // Exact 360-deg Sidereal Solar Year Solver (JHora default: 1 year = Sun advances 360 deg sidereal)
  function addSolarYears(jdBase, years, sidMode = 'TRUE_CITRA') {
    if (!years) return jdBase;
    const s0 = calcSunSidLonFast(jdBase, sidMode);
    const targetLon = norm360(s0 + years * 360.0);
    let jd = jdBase + years * 365.256363;
    // Pre-step with fast analytical Sun so astronomy-engine converges in 1-2 iterations
    for (let i = 0; i < 3; i++) {
      const sFast = norm360(calcAnalytical(jd, BODY.SUN, true).lon - getAyanamsa(jd, sidMode, { apparent: false, truePos: true }));
      const df = diff180(targetLon, sFast);
      jd += df / 0.9856;
      if (Math.abs(df) < 1e-3) break;
    }
    for (let i = 0; i < 10; i++) {
      const sLon = calcSunSidLonFast(jd, sidMode);
      const d = diff180(targetLon, sLon);
      jd += d / 0.9856;
      if (Math.abs(d) < 1e-5) break;
    }
    return jd;
  }

  function findSolarTerm(jdApprox, targetLon) {
    let jd = jdApprox;
    for (let i = 0; i < 20; i++) {
      const lon = calcRaw(jd, BODY.SUN, false).lon;
      const d = diff180(targetLon, lon);
      jd += d / 0.9856;
      if (Math.abs(d) < 1e-8) break;
    }
    return jd;
  }

  function findPrenatalNewMoon(jdBirthUt) {
    const s0 = calcBody(jdBirthUt, BODY.SUN);
    const m0 = calcBody(jdBirthUt, BODY.MOON);
    const elong = norm360(m0.lon - s0.lon);
    let jd = jdBirthUt - elong / 12.19075;
    for (let i = 0; i < 25; i++) {
      const s = calcBody(jd, BODY.SUN);
      const m = calcBody(jd, BODY.MOON);
      const d = diff180(m.lon, s.lon);
      jd -= d / (m.speed - s.speed);
      if (Math.abs(d) < 1e-8) break;
    }
    const sunAtNm = calcBody(jd, BODY.SUN);
    return { jd, lon: sunAtNm.lon };
  }

  // 11. Exact Astronomical Chinese Lunar Calendar (1900-2115, UTC+8)
  function solarToLunar(year, month, day) {
    const jdn = Math.floor(julday(year, month, day, 12.0) + 0.5);
    const tbl = global.EPHEM_DATA && global.EPHEM_DATA.lunar_1900_2115;
    if (!tbl) return { lunarYear: year, lunarMonth: month, lunarDay: day, isLeap: false };
    let ly = year;
    if (!tbl[ly] || jdn < tbl[ly][0]) ly -= 1;
    if (tbl[ly + 1] && jdn >= tbl[ly + 1][0]) ly += 1;
    if (!tbl[ly]) {
      return { lunarYear: year, lunarMonth: month, lunarDay: day, isLeap: false, outOfRange: true };
    }
    const [cnyJdn, leapMonth, bits] = tbl[ly];
    let rem = jdn - cnyJdn;
    const totalMonths = leapMonth > 0 ? 13 : 12;
    let mNum = 1;
    for (let i = 0; i < totalMonths; i++) {
      const mDays = (bits & (1 << i)) ? 30 : 29;
      const isLeap = (leapMonth > 0 && i === leapMonth);
      if (rem < mDays) {
        return { lunarYear: ly, lunarMonth: isLeap ? leapMonth : mNum, lunarDay: rem + 1, isLeap };
      }
      rem -= mDays;
      if (!isLeap) mNum++;
    }
    return { lunarYear: year, lunarMonth: month, lunarDay: day, isLeap: false, outOfRange: true };
  }

  // Formatting Helpers (delegating sign constants to AstroCommon when loaded)
  const SIGNS_EN = C ? C.SIGNS_EN : ['Ari','Tau','Gem','Can','Leo','Vir','Lib','Sco','Sag','Cap','Aqu','Pis'];
  const SIGNS_SHORT = C ? C.SIGNS_SHORT : ['Ar','Ta','Ge','Cn','Le','Vi','Li','Sc','Sg','Cp','Aq','Pi'];
  const SIGNS_CN = C ? C.SIGNS_CN : ['白羊','金牛','双子','巨蟹','狮子','处女','天秤','天蝎','射手','摩羯','水瓶','双鱼'];

  function fmtDeg(lon, withZuo = true, decimals = 1) {
    lon = norm360(lon);
    let s = Math.floor(lon / 30.0);
    let rem = lon - s * 30.0;
    let d = Math.floor(rem);
    let mFloat = (rem - d) * 60.0;
    let m = Math.floor(mFloat);
    let sec = (mFloat - m) * 60.0;
    const factor = Math.pow(10, decimals);
    sec = Math.round(sec * factor) / factor;
    if (sec >= 60.0) { sec -= 60.0; m += 1; }
    if (m >= 60) { m -= 60; d += 1; }
    if (d >= 30) { d -= 30; s = (s + 1) % 12; }
    const secStr = decimals > 0 ? sec.toFixed(decimals).padStart(3 + decimals, '0') : String(Math.round(sec)).padStart(2, '0');
    return `${SIGNS_CN[s]}${withZuo ? '座' : ''} ${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${secStr}"`;
  }

  function fmtDmsSigned(deg, decimals = 1) {
    const sign = deg < 0 ? '-' : '+';
    let a = Math.abs(deg);
    let d = Math.floor(a);
    let mf = (a - d) * 60.0;
    let m = Math.floor(mf);
    let s = (mf - m) * 60.0;
    const factor = Math.pow(10, decimals);
    s = Math.round(s * factor) / factor;
    if (s >= 60) { s -= 60; m += 1; }
    if (m >= 60) { m -= 60; d += 1; }
    const secStr = decimals > 0 ? s.toFixed(decimals).padStart(3 + decimals, '0') : String(Math.round(s)).padStart(2, '0');
    return `${sign}${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${secStr}"`;
  }

  function fmtHms(totalSec, decimals = 1) {
    let s = ((totalSec % 86400.0) + 86400.0) % 86400.0;
    let hh = Math.floor(s / 3600.0);
    let mm = Math.floor((s % 3600.0) / 60.0);
    let ss = s - hh * 3600.0 - mm * 60.0;
    if (decimals === 0) {
      ss = Math.round(ss);
      if (ss >= 60) { ss -= 60; mm += 1; }
      if (mm >= 60) { mm -= 60; hh = (hh + 1) % 24; }
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    }
    const factor = Math.pow(10, decimals);
    ss = Math.round(ss * factor) / factor;
    if (ss >= 60) { ss -= 60; mm += 1; }
    if (mm >= 60) { mm -= 60; hh = (hh + 1) % 24; }
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${ss.toFixed(decimals).padStart(3 + decimals, '0')}`;
  }

  function jdToLocalStr(jdUt, tzHours = 8.0, decimals = 1) {
    const r = revjul(jdUt + tzHours / 24.0);
    let sec = r.hour * 3600.0;
    let dOffset = 0;
    const factor = Math.pow(10, decimals);
    if (Math.round(sec * factor) / factor >= 86400.0) {
      sec = 0;
      dOffset = 1;
    }
    const rAdj = dOffset ? revjul(jdUt + tzHours / 24.0 + 0.01) : r;
    const yrStr = rAdj.year < 0 ? `-${String(-rAdj.year).padStart(4, '0')}` : String(rAdj.year).padStart(4, '0');
    return `${yrStr}-${String(rAdj.month).padStart(2, '0')}-${String(rAdj.day).padStart(2, '0')} ${fmtHms(sec, decimals)}`;
  }

  global.AstroEphem = {
    BODY, DEG, RAD, SIGNS_EN, SIGNS_SHORT, SIGNS_CN,
    norm360, diff180, longTimeCorrectionSec, julday, revjul, deltaTSec, eclNut, sidtimeHours,
    longitude: (jd, id) => calcRaw(jd, id, false).lon, calcBody, calcSunSidLonFast, calcSunSidLonApprox, getAyanamsa, equationOfTimeSec, houses, riseSet, solarAltitude,
    addSolarYears,
    findSolarTerm, findPrenatalNewMoon, solarToLunar,
    fmtDeg, fmtDmsSigned, fmtHms, jdToLocalStr
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
