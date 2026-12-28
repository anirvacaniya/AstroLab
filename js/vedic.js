/**
 * 01. Vedic / Jyotish Complete Calculation Module (vedic.js)
 * Implements all revised first-principles Jyotish algorithms (JHora-aligned):
 * - D-1 (Lahiri FLG_SIDEREAL unified across all inner & outer planets + JHora True Citra)
 * - Sripati Chalit, Special Lagnas (revised VL & Kunda), 12 Arudha Padas (with Jaimini own-lord Rasi Drishti), Karakamsa/Swamsa
 * - All 20 Vargas (D-1..D-60) with complete Mean & True Node boundary annotations (incl. D-6, D-16, D-40, D-45)
 * - JHora-aligned Shadbala (D-2 Uma Shambhu Saptavargaja, Equal-angle Dig Bala, Moon 2x Paksha, Sun/Moon non-doubled Cheshta, dynamic Me/Mo Drig Bala)
 * - 5-fold Friendship, 7 PAV Matrices + SAV + Sodhya Pindas, Western Aspect Weights
 * - KP 12 Cusps, 12 Planets (unified Mean/True Node display), Ruling Planets, A/B/C/D Significators
 * - Vimshottari (MD/AD/PD), Ashtottari, Tribhagi, Yogini, K.N. Rao Chara Dasa (9-graha dual lordship), Sade Sati, Lal Kitab
 */
;(function (global) {
  'use strict';

  const E = global.AstroEphem;
  const C = global.AstroCommon;
  const { BODY, SIGNS_CN, SIGNS_SHORT, norm360, diff180, fmtDeg } = E;
  const SIGN_S_LIST = C ? C.SIGNS_SHORT : SIGNS_SHORT;
  const SIGN_E_LIST = C ? C.SIGNS_EN : E.SIGNS_EN;

  // BPHS / JHora Continuous Sputa Drishti with Vishesha Drishti (+15 Ma, +30 Ju, +45 Sa)
  function sputaDrishti(angle, aspP) {
    const a = norm360(angle);
    let base = 0.0;
    if (a < 30 || a >= 300) base = 0.0;
    else if (a < 60) base = (a - 30.0) / 2.0;
    else if (a < 90) base = (a - 60.0) + 15.0;
    else if (a < 120) base = (120.0 - a) / 2.0 + 30.0;
    else if (a < 150) base = 150.0 - a;
    else if (a < 180) base = (a - 150.0) * 2.0;
    else base = (300.0 - a) / 2.0;
    const tri = (ang, center, peak) => {
      const d = Math.abs(ang - center);
      return d < 30.0 ? peak * (1.0 - d / 30.0) : 0.0;
    };
    if (aspP === 'Ma') base += tri(a, 90, 15.0) + tri(a, 210, 15.0);
    else if (aspP === 'Ju') base += tri(a, 120, 30.0) + tri(a, 240, 30.0);
    else if (aspP === 'Sa') base += tri(a, 60, 45.0) + tri(a, 270, 45.0);
    return Math.min(60.0, base);
  }

  const BPHS_AV = {
    Su: { Su:[1,2,4,7,8,9,10,11], Mo:[3,6,10,11], Ma:[1,2,4,7,8,9,10,11], Me:[3,5,6,9,10,11,12], Ju:[5,6,9,11], Ve:[6,7,12], Sa:[1,2,4,7,8,9,10,11], As:[3,4,6,10,11,12] },
    Mo: { Su:[3,6,7,8,10,11], Mo:[1,3,6,7,10,11], Ma:[2,3,5,6,9,10,11], Me:[1,3,4,5,7,8,10,11], Ju:[1,4,7,8,10,11,12], Ve:[3,4,5,7,9,10,11], Sa:[3,5,6,11], As:[3,6,10,11] },
    Ma: { Su:[3,5,6,10,11], Mo:[3,6,11], Ma:[1,2,4,7,8,10,11], Me:[3,5,6,11], Ju:[6,10,11,12], Ve:[6,8,11,12], Sa:[1,4,7,8,9,10,11], As:[1,3,6,10,11] },
    Me: { Su:[5,6,9,11,12], Mo:[2,4,6,8,10,11], Ma:[1,2,4,7,8,9,10,11], Me:[1,3,5,6,9,10,11,12], Ju:[6,8,11,12], Ve:[1,2,3,4,5,8,9,11], Sa:[1,2,4,7,8,9,10,11], As:[1,2,4,6,8,10,11] },
    Ju: { Su:[1,2,3,4,7,8,9,10,11], Mo:[2,5,7,9,11], Ma:[1,2,4,7,8,10,11], Me:[1,2,4,5,6,9,10,11], Ju:[1,2,3,4,7,8,10,11], Ve:[2,5,6,9,10,11], Sa:[3,5,6,12], As:[1,2,4,5,6,7,9,10,11] },
    Ve: { Su:[8,11,12], Mo:[1,2,3,4,5,8,9,11,12], Ma:[3,5,6,9,11,12], Me:[3,5,6,9,11], Ju:[5,8,9,10,11], Ve:[1,2,3,4,5,8,9,10,11], Sa:[3,4,5,8,9,10,11], As:[1,2,3,4,5,8,9,11] },
    Sa: { Su:[1,2,4,7,8,10,11], Mo:[3,6,11], Ma:[3,5,6,10,11,12], Me:[6,8,9,10,11,12], Ju:[5,6,11,12], Ve:[6,11,12], Sa:[3,5,6,11], As:[1,3,4,6,10,11] },
    As: { Su:[3,4,6,10,11,12], Mo:[3,6,10,11,12], Ma:[1,3,6,10,11], Me:[1,2,4,6,8,10,11], Ju:[1,2,4,5,6,7,9,10,11], Ve:[1,2,3,4,5,8,9], Sa:[1,3,4,6,10,11], As:[3,6,10,11] }
  };
  const JHORA_AV = {
    ...BPHS_AV,
    Mo: { ...BPHS_AV.Mo, Mo:[1,3,6,7,9,10,11], Ma:[2,3,5,6,10,11], Ju:[1,2,4,7,8,10,11] },
    Ve: { ...BPHS_AV.Ve, Ma:[3,4,6,9,11,12] }
  };

  const NAKS = [
    ['Ashwini','娄宿'],['Bharani','胃宿'],['Krittika','昴宿'],['Rohini','毕宿'],['Mrigashira','觜宿'],
    ['Ardra','参宿'],['Punarvasu','井宿'],['Pushya','鬼宿'],['Ashlesha','柳宿'],
    ['Magha','星宿'],['Purva Phalguni','张宿'],['Uttara Phalguni','翼宿'],['Hasta','轸宿'],['Chitra','角宿'],
    ['Swati','亢宿'],['Vishakha','氐宿'],['Anuradha','房宿'],['Jyeshtha','心宿'],
    ['Mula','尾宿'],['Purva Ashadha','箕宿'],['Uttara Ashadha','斗宿'],['Shravana','女宿'],['Dhanishta','虚宿'],
    ['Shatabhisha','危宿'],['Purva Bhadrapada','室宿'],['Uttara Bhadrapada','壁宿'],['Revati','奎宿']
  ];

  const VIM_LORDS_CN = ['计都','金星','太阳','月亮','火星','罗睺','木星','土星','水星'];
  const VIM_LORDS_EN = ['Ket','Ven','Sun','Moon','Mars','Rah','Jup','Sat','Merc'];
  const VIM_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
  const RASHI_LORDS_CN = ['火星','金星','水星','月亮','太阳','水星','金星','火星','木星','土星','土星','木星'];
  const RASHI_LORDS_KEY = ['Ma','Ve','Me','Mo','Su','Me','Ve','Ma','Ju','Sa','Sa','Ju'];

  const D60_NAMES = [
    '1-Ghora','2-Rakshasa','3-Deva','4-Kubera','5-Yaksha','6-Kinnara','7-Bhrashta','8-Kulaghna','9-Garala','10-Vahni',
    '11-Maya','12-Purishaka','13-Apampati','14-Marutwan','15-Kaala','16-Sarpa','17-Amrita','18-Indu','19-Mridu','20-Komala',
    '21-Heramba','22-Brahma','23-Vishnu','24-Maheshwara','25-Deva','26-Ardra','27-Kalinasa','28-Kshitishwara','29-Kamalakara','30-Mandagni',
    '31-Mrityu','32-Kaala','33-Davagni','34-Ghora','35-Yama','36-Kantaka','37-Sudha','38-Amrita','39-Purnachandra','40-Vishadagdha',
    '41-Kulanasa','42-Vamsakshaya','43-Utpata','44-Kaala','45-Saumya','46-Komala','47-Sheetala','48-Karaladamshtra','49-Chandramukhi','50-Praveena',
    '51-Kaalapavaka','52-Dandayudha','53-Nirmala','54-Saumya','55-Krura','56-Atisheetala','57-Amrita','58-Payodhi','59-Bhramana','60-Chandrarekha'
  ];

  const YOGA_NAMES = [
    'Vishkumbha','Priti','Ayushman','Saubhagya','Sobhana','Atiganda','Sukarma','Dhriti','Shula',
    'Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan',
    'Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'
  ];

  const TITHI_NAMES = [
    'Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Sapthami','Ashtami','Navami','Dashami',
    'Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Purnima/Amavasya'
  ];

  const KARANA_MOVABLE = ['Bava','Balava','Kaulava','Taitila','Gara','Vanija','Vishti'];

  function kpSubLords(lon) {
    lon = norm360(lon);
    const spanNak = 360.0 / 27.0;
    const nakIdx = Math.floor(lon / spanNak);
    const remDeg = lon - nakIdx * spanNak;
    const pada = Math.floor(remDeg / (spanNak / 4.0)) + 1;
    const starIdx = nakIdx % 9;

    let acc = 0.0, subIdx = starIdx, remSub = 0.0, subSpan = 0.0;
    for (let k = 0; k < 9; k++) {
      const idx = (starIdx + k) % 9;
      const w = spanNak * (VIM_YEARS[idx] / 120.0);
      if (remDeg < acc + w || k === 8) {
        subIdx = idx; remSub = remDeg - acc; subSpan = w; break;
      }
      acc += w;
    }
    let acc2 = 0.0, ssIdx = subIdx;
    for (let k = 0; k < 9; k++) {
      const idx = (subIdx + k) % 9;
      const w2 = subSpan * (VIM_YEARS[idx] / 120.0);
      if (remSub < acc2 + w2 || k === 8) {
        ssIdx = idx; break;
      }
      acc2 += w2;
    }
    return {
      nakIdx,
      nakEn: NAKS[nakIdx][0],
      nakCn: NAKS[nakIdx][1],
      pada,
      rashiLord: RASHI_LORDS_CN[Math.floor(lon / 30.0)],
      starLord: VIM_LORDS_CN[starIdx],
      subLord: VIM_LORDS_CN[subIdx],
      ssLord: VIM_LORDS_CN[ssIdx],
      starIdx, subIdx, ssIdx
    };
  }

  function d60Deity(lon) {
    lon = norm360(lon);
    const s = Math.floor(lon / 30.0);
    const rem = lon - s * 30.0;
    let idx = Math.floor(rem * 2.0);
    if (idx > 59) idx = 59;
    if (s % 2 === 1) idx = 59 - idx;
    return D60_NAMES[idx];
  }

  // All 20 Vargas (Parashari + JHora D-2 US, D-5 Panchamsa, D-11 Rudramsa)
  function calcVargas20(lon) {
    lon = norm360(lon);
    const s = Math.floor(lon / 30.0);
    const d = lon - s * 30.0;
    const isOdd = (s % 2 === 0); // 0=Ar(odd), 1=Ta(even)...
    // Clamp equal-division varga index to [0, n - 1] so IEEE-754 rounding near 30° cannot overflow
    const vIdx = (n) => Math.max(0, Math.min(n - 1, Math.floor((d * n) / 30.0)));

    // D-2 Parashari
    const d2 = isOdd ? (d < 15.0 ? 4 : 3) : (d < 15.0 ? 3 : 4);
    // D-2 Uma Shambhu (JHora)
    const d2_us = isOdd ? ((2 * s + (d >= 15.0 ? 1 : 0)) % 12) : ((2 * s + (d < 15.0 ? 1 : 0)) % 12);

    // D-3 Parashari
    const d3 = (s + vIdx(3) * 4) % 12;
    // D-4 Chaturthamsa
    const d4 = (s + vIdx(4) * 3) % 12;
    // D-5 Panchamsa (Hadda / Traditional JHora)
    const p5Idx = vIdx(5);
    const d5 = isOdd ? [0, 10, 8, 2, 6][p5Idx] : [1, 5, 11, 9, 7][p5Idx];
    // D-6 Shashthamsa
    const d6 = ((isOdd ? 0 : 6) + vIdx(6)) % 12;
    // D-7 Saptamsa
    const d7 = ((isOdd ? s : (s + 6) % 12) + vIdx(7)) % 12;
    // D-8 Ashtamsa
    const d8 = ([0, 8, 4][s % 3] + vIdx(8)) % 12;
    // D-9 Navamsa
    const d9 = ([0, 9, 6, 3][s % 4] + vIdx(9)) % 12;
    // D-10 Dasamsa
    const d10 = ((isOdd ? s : (s + 8) % 12) + vIdx(10)) % 12;
    // D-11 Rudramsa (JHora Rath method)
    const d11 = (((12 - s) % 12) + vIdx(11)) % 12;
    // D-12 Dwadasamsa
    const d12 = (s + vIdx(12)) % 12;
    // D-16 Shodasamsa
    const d16 = ([0, 4, 8][s % 3] + vIdx(16)) % 12;
    // D-20 Vimsamsa
    const d20 = ([0, 8, 4][s % 3] + vIdx(20)) % 12;
    // D-24 Siddhamsa
    const d24 = ((isOdd ? 4 : 3) + vIdx(24)) % 12;
    // D-27 Nakshatramsa
    const d27 = ([0, 3, 6, 9][s % 4] + vIdx(27)) % 12;
    // D-30 Trimsamsa
    let d30;
    if (isOdd) d30 = d < 5 ? 0 : (d < 10 ? 10 : (d < 18 ? 8 : (d < 25 ? 2 : 6)));
    else d30 = d < 5 ? 1 : (d < 12 ? 5 : (d < 20 ? 11 : (d < 25 ? 9 : 7)));
    // D-40 Khavedamsa
    const d40 = ((isOdd ? 0 : 6) + vIdx(40)) % 12;
    // D-45 Akshavedamsa
    const d45 = ([0, 4, 8][s % 3] + vIdx(45)) % 12;
    // D-60 Shashtyamsa
    const d60 = (s + vIdx(60)) % 12;

    return {
      'D-1': s, 'D-2': d2, 'D-2 (US)': d2_us, 'D-3': d3, 'D-4': d4, 'D-5': d5, 'D-6': d6,
      'D-7': d7, 'D-8': d8, 'D-9': d9, 'D-10': d10, 'D-11': d11, 'D-12': d12, 'D-16': d16,
      'D-20': d20, 'D-24': d24, 'D-27': d27, 'D-30': d30, 'D-40': d40, 'D-45': d45, 'D-60': d60
    };
  }

  // Arudha Padas (AL .. UL) for any Varga sign map {As, Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke}
  function calcArudhaPadas(signMap, degInSignMap) {
    const occ = Array.from({ length: 12 }, () => []);
    for (const p of ['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke']) {
      occ[signMap[p]].push(p);
    }
    // Dual lordship resolver for Sc(7: Ma vs Ke) and Aq(10: Sa vs Ra)
    function resolveLord(signIdx) {
      if (signIdx !== 7 && signIdx !== 10) return RASHI_LORDS_KEY[signIdx];
      const p1 = signIdx === 7 ? 'Ma' : 'Sa';
      const p2 = signIdx === 7 ? 'Ke' : 'Ra';
      const s1 = signMap[p1], s2 = signMap[p2];
      if (s1 === signIdx && s2 !== signIdx) return p2;
      if (s2 === signIdx && s1 !== signIdx) return p1;
      if (s1 === signIdx && s2 === signIdx) return p1;
      const c1 = occ[s1].length, c2 = occ[s2].length;
      if (c1 !== c2) return c1 > c2 ? p1 : p2;
      // Jaimini Benefic (Ju/Me) + Own Sign Lord conjunction + Rasi Drishti count (Rule 2, before Exaltation)
      const rasiAsp = (s) => {
        const m = s % 3;
        if (m === 0) return [s, ...[1,4,7,10].filter(x => x !== (s + 1) % 12)];
        if (m === 1) return [s, ...[0,3,6,9].filter(x => x !== (s + 11) % 12)];
        return [s, ...[2,5,8,11].filter(x => x !== s)];
      };
      const benScore = (s) => {
        const set = new Set(rasiAsp(s));
        const ownLord = RASHI_LORDS_KEY[s];
        return (set.has(signMap.Ju) ? 1 : 0) + (set.has(signMap.Me) ? 1 : 0) + (set.has(signMap[ownLord]) ? 1 : 0);
      };
      const b1 = benScore(s1), b2 = benScore(s2);
      if (b1 !== b2) return b1 > b2 ? p1 : p2;
      // Exaltation check (Rule 3, JHora / SJC standard: Ma=Cp, Sa=Li, Ra=Ge, Ke=Sg)
      const ARUDHA_EXALT = { Ma: 9, Sa: 6, Ra: 2, Ke: 8 };
      const ex1 = (s1 === ARUDHA_EXALT[p1]), ex2 = (s2 === ARUDHA_EXALT[p2]);
      if (ex1 !== ex2) return ex1 ? p1 : p2;
      // Sign Nature strength: Dual (2) > Fixed (1) > Movable (0)
      const natRank = (s) => (s % 3 === 2 ? 2 : (s % 3 === 1 ? 1 : 0));
      const n1 = natRank(s1), n2 = natRank(s2);
      if (n1 !== n2) return n1 > n2 ? p1 : p2;
      // Final tie-breaker by sign-advancement degrees (nodes advance retrograde: 30 - deg)
      if (degInSignMap && degInSignMap[p1] !== undefined && degInSignMap[p2] !== undefined) {
        const d1 = degInSignMap[p1];
        const d2 = (p2 === 'Ra' || p2 === 'Ke') ? (30.0 - degInSignMap[p2]) : degInSignMap[p2];
        if (d1 !== d2) return d1 > d2 ? p1 : p2;
      }
      return p1;
    }

    const asSign = signMap.As;
    const padas = [];
    for (let h = 0; h < 12; h++) {
      const hSign = (asSign + h) % 12;
      const lord = resolveLord(hSign);
      const lSign = signMap[lord];
      const dist = (lSign - hSign + 12) % 12; // 0..11
      let pada;
      if (dist === 0) {
        pada = (hSign + 9) % 12; // 10th from house
      } else if (dist === 6) {
        pada = (hSign + 9) % 12; // 7th -> 4th from lord = 10th from house
      } else if (dist === 3) {
        pada = lSign; // 4th itself (Parashara / JHora standard)
      } else if (dist === 9) {
        pada = (hSign + 3) % 12; // 10th -> 4th from house
      } else {
        pada = (lSign + dist) % 12;
      }
      padas.push({ code: h === 0 ? 'AL' : (h === 11 ? 'UL' : `A${h + 1}`), sign: pada, signCn: SIGNS_CN[pada], house: (pada - asSign + 12) % 12 + 1 });
    }
    return padas;
  }

  const addDaysIso = C ? C.addDaysIso : function (isoStr, daysFloat) {
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + Math.round(daysFloat)));
    return dt.toISOString().slice(0, 10);
  };

  function daysBetweenIso(s1, s2) {
    const [y1, m1, d1] = s1.split('-').map(Number);
    const [y2, m2, d2] = s2.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  }

  // Main Vedic Calculation Entry
  function calculate(input) {
    if (C && C.assertSupportedDate) C.assertSupportedDate(input);
    const { year, month, day, hour, minute, second = 0, tz = 8.0, lat, lon } = input;
    const utHours = hour + minute / 60.0 + second / 3600.0 - tz;
    const jdUt = E.julday(year, month, day, utHours);
    const dT = E.deltaTSec(jdUt);
    const { trueEps } = E.eclNut(jdUt);

    // Solar time & Sunrise/Sunset (unified timeline across neighboring solar days for high latitudes & timezone offsets)
    const ltcSec = E.longTimeCorrectionSec(lon, tz);
    const eotSec = E.equationOfTimeSec(jdUt);
    const clockSec = hour * 3600.0 + minute * 60.0 + second;
    const lmtSec = clockSec + ltcSec;
    const tstSec = lmtSec + eotSec;

    const jdLocalMidUt = E.julday(year, month, day, 0.0 - tz);
    // Never present a proxy time as an observed sunrise. Only sunrise-based
    // conventions that require a complete day/night span use the civil proxy.
    const solarDay = (offset, geometric) => {
      const midnight = jdLocalMidUt + offset;
      const events = E.riseSet(midnight, lat, lon, geometric);
      const { riseJd, setJd, polarDay, polarNight } = events;
      const missing = riseJd == null || setJd == null || setJd <= riseJd;
      const status = polarDay ? '极昼' : polarNight ? '极夜' : '无事件';
      const clock = j => j == null ? status : E.jdToLocalStr(j, tz, 0).split(' ')[1];
      const seconds = Math.round((setJd - riseJd) * 86400);
      const duration = polarDay ? '24:00:00' : polarNight ? '00:00:00' :
        missing ? '—' : seconds >= 86400 ? '24:00:00' : E.fmtHms(seconds, 0);
      return {
        off: offset,
        rise: clock(riseJd), set: clock(setJd), duration, missing,
        riseJd: missing ? midnight + 0.25 : riseJd,
        setJd: missing ? midnight + 0.75 : setJd
      };
    };
    const resolveSolarContext = (geometric) => {
      const days = [-1, 0, 1].map(off => solarDay(off, geometric));
      if (jdUt < days[0].riseJd) days.unshift(solarDay(-2, geometric));
      if (jdUt >= days[days.length - 1].riseJd) days.push(solarDay(2, geometric));
      let activeIdx = 0;
      for (let i = 0; i < days.length; i++) {
        if (days[i].riseJd <= jdUt) activeIdx = i;
      }
      const active = days[activeIdx];
      const next = days[activeIdx + 1] || solarDay(active.off + 1, geometric);
      const civilToday = days.find(d => d.off === 0);
      const isDay = jdUt >= active.riseJd && jdUt < active.setJd;
      const spanStart = isDay ? active.riseJd : active.setJd;
      const spanEnd = isDay ? active.setJd : next.riseJd;
      const usedProxy = civilToday.missing || active.missing || (!isDay && next.missing) || spanEnd <= spanStart;
      return {
        civilToday, active, next,
        dayShift: active.off,
        isDay, spanStart, spanEnd,
        spanDur: Math.max(1e-6, spanEnd - spanStart),
        usedProxy
      };
    };
    const appCtx = resolveSolarContext(false), geoCtx = resolveSolarContext(true);
    const rsApp = appCtx.civilToday, rsGeo = geoCtx.civilToday;
    const vedicRiseApp = appCtx.active;
    const vedicRiseGeo = geoCtx.active;
    const usedProxy = appCtx.usedProxy || geoCtx.usedProxy;
    const solarNote = usedProxy ?
      '日出或日落不完整。受影响的历日、时主、特殊上升点和力量计算采用当地 06:00、18:00 作近似分界。' : '';
    const fmtIsht = (dayInfo) => {
      if (dayInfo.missing) return '—';
      const elapsed = Math.max(0, jdUt * 86400 - Math.round(dayInfo.riseJd * 86400));
      const units = Math.round(elapsed * 2.5 + 0.0001);
      return [Math.floor(units / 3600), Math.floor(units / 60) % 60, units % 60]
        .map((v, i) => String(v).padStart(i ? 2 : 3, '0')).join('-');
    };

    // Ayanamsas
    const ayaLahiriMean = E.getAyanamsa(jdUt, 'LAHIRI', { apparent: false });
    const ayaLahiriApp = E.getAyanamsa(jdUt, 'LAHIRI', { apparent: true });
    const ayaTcTrue = E.getAyanamsa(jdUt, 'TRUE_CITRA', { truePos: true });
    const ayaTcMean = E.getAyanamsa(jdUt, 'TRUE_CITRA', { apparent: false });
    const ayaKpMean = E.getAyanamsa(jdUt, 'KP', { apparent: false });
    const ayaKpApp = E.getAyanamsa(jdUt, 'KP', { apparent: true });

    // Houses (unified FLG_SIDEREAL with nutation cancellation matching planets!)
    const hTrop = E.houses(jdUt, lat, lon, 'P');
    const hLah = E.houses(jdUt, lat, lon, 'P', 'LAHIRI_APP');
    const hJhTc = E.houses(jdUt, lat, lon, 'P', 'TRUE_CITRA_JH');
    const hSripati = E.houses(jdUt, lat, lon, 'O', 'LAHIRI_APP');
    const hKp = E.houses(jdUt, lat, lon, 'P', 'KP_APP');

    // D-1 Planets (unified FLG_SIDEREAL for all inner & outer planets!)
    const P_DEFS = [
      { key: 'Su', name: 'Sun 太阳', cn: '太阳', id: BODY.SUN },
      { key: 'Mo', name: 'Moon 月亮', cn: '月亮', id: BODY.MOON },
      { key: 'Ma', name: 'Mars 火星', cn: '火星', id: BODY.MARS },
      { key: 'Me', name: 'Mercury 水星', cn: '水星', id: BODY.MERCURY },
      { key: 'Ju', name: 'Jupiter 木星', cn: '木星', id: BODY.JUPITER },
      { key: 'Ve', name: 'Venus 金星', cn: '金星', id: BODY.VENUS },
      { key: 'Sa', name: 'Saturn 土星', cn: '土星', id: BODY.SATURN },
      { key: 'Ra', name: 'Rahu 平罗睺', cn: '罗睺', id: BODY.MEAN_NODE },
      { key: 'RaT', name: 'Rahu 真罗睺', cn: '真罗睺', id: BODY.TRUE_NODE },
      { key: 'Ur', name: 'Uranus 天王星', cn: '天王星', id: BODY.URANUS },
      { key: 'Ne', name: 'Neptune 海王星', cn: '海王星', id: BODY.NEPTUNE },
      { key: 'Pl', name: 'Pluto 冥王星', cn: '冥王星', id: BODY.PLUTO }
    ];

    const lah = { As: hLah.asc };
    const jh = { As: hJhTc.asc };
    const speeds = { As: 0 };
    const decs = {};

    for (const pd of P_DEFS) {
      const bLah = E.calcBody(jdUt, pd.id, { sidMode: 'LAHIRI' });
      const bJh = E.calcBody(jdUt, pd.id, { sidMode: 'TRUE_CITRA', truePos: true });
      lah[pd.key] = bLah.lon;
      jh[pd.key] = bJh.lon;
      speeds[pd.key] = bLah.speed;
      decs[pd.key] = bLah.dec;
    }
    lah.Ke = norm360(lah.Ra + 180.0);
    jh.Ke = norm360(jh.Ra + 180.0);
    speeds.Ke = speeds.Ra;
    lah.KeT = norm360(lah.RaT + 180.0);
    jh.KeT = norm360(jh.RaT + 180.0);
    speeds.KeT = speeds.RaT;

    const asSign = Math.floor(lah.As / 30.0);

    // Chara Karakas (7 & 8)
    const c7Order = ['AK','AmK','BK','MK','PK','GK','DK'];
    const c8Order = ['AK','AmK','BK','MK','PiK','PK','GK','DK'];
    const s7 = ['Su','Mo','Ma','Me','Ju','Ve','Sa'].map(k => ({ k, deg: lah[k] % 30.0 })).sort((a, b) => b.deg - a.deg);
    const s8 = [...s7, { k: 'Ra', deg: 30.0 - (lah.Ra % 30.0) }].sort((a, b) => b.deg - a.deg);
    const karaka7 = {}, karaka8 = {};
    s7.forEach((x, i) => { karaka7[x.k] = c7Order[i]; });
    s8.forEach((x, i) => { karaka8[x.k] = c8Order[i]; });

    // Build D-1 rows
    const d1Rows = [
      { key: 'As', label: 'Lagna 上升', lahLon: lah.As, jhLon: jh.As, retro: '—' },
      { key: 'Su', label: 'Sun 太阳', lahLon: lah.Su, jhLon: jh.Su, retro: speeds.Su < 0 ? '逆' : '顺' },
      { key: 'Mo', label: 'Moon 月亮', lahLon: lah.Mo, jhLon: jh.Mo, retro: '顺' },
      { key: 'Ma', label: 'Mars 火星', lahLon: lah.Ma, jhLon: jh.Ma, retro: speeds.Ma < 0 ? '逆' : '顺' },
      { key: 'Me', label: 'Mercury 水星', lahLon: lah.Me, jhLon: jh.Me, retro: speeds.Me < 0 ? '逆' : '顺' },
      { key: 'Ju', label: 'Jupiter 木星', lahLon: lah.Ju, jhLon: jh.Ju, retro: speeds.Ju < 0 ? '逆' : '顺' },
      { key: 'Ve', label: 'Venus 金星', lahLon: lah.Ve, jhLon: jh.Ve, retro: speeds.Ve < 0 ? '逆' : '顺' },
      { key: 'Sa', label: 'Saturn 土星', lahLon: lah.Sa, jhLon: jh.Sa, retro: speeds.Sa < 0 ? '逆' : '顺' },
      { key: 'Ra', label: 'Rahu 平罗睺', lahLon: lah.Ra, jhLon: jh.Ra, retro: '逆' },
      { key: 'Ke', label: 'Ketu 平计都', lahLon: lah.Ke, jhLon: jh.Ke, retro: '逆' },
      { key: 'RaT', label: 'Rahu 真罗睺', lahLon: lah.RaT, jhLon: jh.RaT, retro: speeds.RaT < 0 ? '逆' : '顺' },
      { key: 'KeT', label: 'Ketu 真计都', lahLon: lah.KeT, jhLon: jh.KeT, retro: speeds.RaT < 0 ? '逆' : '顺' }
    ].map(r => {
      const kpl = kpSubLords(r.lahLon);
      const sIdx = Math.floor(r.lahLon / 30.0);
      return {
        ...r,
        signCn: SIGNS_CN[sIdx] + '座',
        lahFmt: fmtDeg(r.lahLon, false, 1),
        jhFmt: fmtDeg(r.jhLon, false, 2),
        house: (sIdx - asSign + 12) % 12 + 1,
        nakStr: `${kpl.nakEn}（${kpl.nakCn}）P${kpl.pada}`,
        starLord: kpl.starLord,
        subLord: kpl.subLord,
        ssLord: kpl.ssLord,
        c7: karaka7[r.key] || '—',
        c8: karaka8[r.key] || '—',
        d60: d60Deity(r.lahLon)
      };
    });

    const outerRows = ['Ur','Ne','Pl'].map(k => {
      const names = { Ur: 'Uranus 天王星', Ne: 'Neptune 海王星', Pl: 'Pluto 冥王星' };
      const kpl = kpSubLords(lah[k]);
      const sIdx = Math.floor(lah[k] / 30.0);
      return {
        key: k, label: names[k],
        lahFmt: fmtDeg(lah[k], true, 1),
        jhFmt: fmtDeg(jh[k], true, 1),
        retro: speeds[k] < 0 ? '逆' : '顺',
        house: (sIdx - asSign + 12) % 12 + 1,
        nakStr: `${kpl.nakEn}（${kpl.nakCn}）P${kpl.pada}`,
        starLord: kpl.starLord, subLord: kpl.subLord, ssLord: kpl.ssLord
      };
    });

    // Panchanga & Dasa Balance
    const diffMoSu = norm360(lah.Mo - lah.Su);
    const tithiNum = Math.floor(diffMoSu / 12.0) + 1;
    const tithiLeftPct = ((1.0 - (diffMoSu % 12.0) / 12.0) * 100.0).toFixed(2);
    const moNakSpan = 360.0 / 27.0;
    const nakFracLeftJh = 1.0 - (jh.Mo % moNakSpan) / moNakSpan;
    const yogaIdx = Math.floor(norm360(lah.Su + lah.Mo) / moNakSpan);
    const karanaHalf = Math.floor(diffMoSu / 6.0); // 0..59
    const karanaName = karanaHalf === 0 ? 'Kimstughna' : (karanaHalf >= 57 ? ['Shakuni','Chatushpada','Naga'][karanaHalf - 57] : KARANA_MOVABLE[(karanaHalf - 1) % 7]);
    const civilJdn = Math.floor(E.julday(year, month, day, 12.0) + 0.5);
    const weekdayIdx = ((civilJdn + 1 + geoCtx.dayShift) % 7 + 7) % 7; // Vedic sunrise-to-sunrise Vara (0=Sun..6=Sat)
    const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

    // Sripati Chalit
    const madhyas = hSripati.cusps;
    const sandhis = madhyas.map((curr, i) => {
      const prev = madhyas[(i + 11) % 12];
      return norm360(prev + norm360(curr - prev) / 2.0);
    });
    const whichChalit = C ? (l) => C.whichHouse(l, sandhis) : (l) => {
      for (let i = 0; i < 12; i++) {
        const b = sandhis[i], e = sandhis[(i + 1) % 12];
        if (b < e ? (l >= b && l < e) : (l >= b || l < e)) return i + 1;
      }
      return 1;
    };
    const chalitRows = madhyas.map((mid, i) => {
      const hNum = i + 1;
      const pList = [
        ['Su','太阳（Su）'],['Mo','月亮（Mo）'],['Ma','火星（Ma）'],['Me','水星（Me）'],
        ['Ju','木星（Ju）'],['Ve','金星（Ve）'],['Sa','土星（Sa）'],['Ra','罗睺（Ra）'],
        ['Ke','计都（Ke）'],['Ur','天王星（Ur）'],['Ne','海王星（Ne）'],['Pl','冥王星（Pl）']
      ];
      const occ = [];
      const shifts = [];
      for (const [pk, plabel] of pList) {
        if (whichChalit(lah[pk]) === hNum) {
          occ.push(plabel);
          const rashiH = (Math.floor(lah[pk] / 30.0) - asSign + 12) % 12 + 1;
          if (rashiH !== hNum) shifts.push(`${plabel.split(/[（(]/)[0]}由 H${rashiH} 移入`);
        }
      }
      return { house: hNum, beginFmt: fmtDeg(sandhis[i]), midFmt: fmtDeg(mid), occ: occ.join('、') || '—', shift: shifts.join('；') || '无' };
    });

    // Special Lagnas (with Vedic sunrise rollover for pre-sunrise births)
    const sunSrJh = E.calcBody(vedicRiseGeo.riseJd, BODY.SUN, { sidMode: 'TRUE_CITRA', truePos: true }).lon;
    const dtRise = jdUt - vedicRiseGeo.riseJd;
    const bl = norm360(sunSrJh + dtRise * 360.0);
    const hl = norm360(sunSrJh + dtRise * 720.0);
    const gl = norm360(sunSrJh + dtRise * 1800.0);
    const vl = norm360(sunSrJh + dtRise * 7200.0);
    const sl = norm360(jh.As + ((jh.Mo % moNakSpan) / moNakSpan) * 360.0);
    const suSignMod3 = Math.floor(lah.Su / 30.0) % 3;
    const ppOffset = suSignMod3 === 0 ? 0 : (suSignMod3 === 1 ? 240.0 : 120.0);
    const pp = norm360(lah.Su + ppOffset + dtRise * 7200.0);
    const kundaLah = norm360(lah.As * 81.0);
    const kundaJh = norm360(jh.As * 81.0);
    const bbTrue = norm360(lah.RaT + norm360(lah.Mo - lah.RaT) / 2.0);
    const bbMean = norm360(lah.Ra + norm360(lah.Mo - lah.Ra) / 2.0);

    // Gulika & Maandi (Saturn's 8th-part of day/night, Vedic Vara sequence)
    const isDayBirth = geoCtx.isDay;
    const CHALDEAN_ORDER = [0, 5, 3, 1, 6, 4, 2];
    const satPartIdx = isDayBirth ? (6 - weekdayIdx) : ((2 - weekdayIdx + 7) % 7);
    const spanStart = geoCtx.spanStart;
    const spanDur = geoCtx.spanDur;
    const gkLon = E.houses(spanStart + spanDur * (satPartIdx / 8.0), lat, lon, 'P', 'TRUE_CITRA_JH').asc;
    const mdLon = E.houses(spanStart + spanDur * ((satPartIdx + 0.5) / 8.0), lat, lon, 'P', 'TRUE_CITRA_JH').asc;

    // Varnada Lagna helper for any (asSign, hlSign)
    const calcVarnadaSign = (sAs, sHl) => {
      const asO = (sAs % 2 === 0), hlO = (sHl % 2 === 0);
      const cA = asO ? (sAs + 1) : (12 - sAs);
      const cH = hlO ? (sHl + 1) : (12 - sHl);
      const vc = (asO === hlO) ? (cA + cH) : Math.abs(cA - cH);
      return ((asO ? (vc - 1) : (12 - vc)) % 12 + 12) % 12;
    };
    const varnadaSign = calcVarnadaSign(Math.floor(jh.As / 30.0), Math.floor(hl / 30.0));
    const varnada = varnadaSign * 30.0 + (jh.As % 30.0);
    const varnadaD9Sign = calcVarnadaSign(calcVargas20(jh.As)['D-9'], calcVargas20(hl)['D-9']);

    const specialLagnas = [
      { code: 'BL', name: 'Bhava Lagna', lon: bl, desc: '宫位上升点（每 2 小时移一宫）' },
      { code: 'HL', name: 'Hora Lagna', lon: hl, desc: '小时上升点（每 1 小时移一宫）' },
      { code: 'GL', name: 'Ghati Lagna', lon: gl, desc: '刻上升点（每 24 分钟移一宫）' },
      { code: 'VL', name: 'Vighati Lagna', lon: vl, desc: '分刻上升点（Su_sr + 20 × (BL - Su_sr)，每 6 分钟移一宫）' },
      { code: 'Varnada', name: 'Varnada Lagna', lon: varnada, forceD9: varnadaD9Sign, desc: '社会职分上升点' },
      { code: 'SL', name: 'Sree Lagna', lon: sl, desc: '吉祥天女上升点（按月亮宿内进度推算）' },
      { code: 'PP', name: 'Pranapada Lagna', lon: pp, desc: `生命气息上升点（Su + ${ppOffset}° + Δt × 7200°/d）` },
      { code: 'Kunda', name: 'Kunda (81 × Lagna)', lon: kundaLah, extra: `平岁差: ${fmtDeg(norm360(E.houses(jdUt, lat, lon, 'P', 'LAHIRI').asc * 81.0), false, 1)} / JHora: ${fmtDeg(kundaJh, false, 1)}`, desc: '上升黄经 81 倍余数点' },
      { code: 'BB', name: 'Bhrigu Bindu', lon: bbTrue, extra: `Lahiri平交点: ${fmtDeg(bbMean, false, 1)} / JHora平交点: ${fmtDeg(norm360(jh.Ra + norm360(jh.Mo - jh.Ra) / 2.0), false, 0)}`, desc: '月亮至罗睺弧段中点' },
      { code: 'Md', name: 'Maandi', lon: mdLon, desc: '土星时段副星（Upagraha）' },
      { code: 'Gk', name: 'Gulika', lon: gkLon, desc: '土星八分时段起点副星（Upagraha）' }
    ].map(sp => {
      const kpl = kpSubLords(sp.lon);
      const s1 = Math.floor(sp.lon / 30.0);
      const s9 = sp.forceD9 !== undefined ? sp.forceD9 : calcVargas20(sp.lon)['D-9'];
      return { ...sp, fmt: fmtDeg(sp.lon, true, 1), nak: `${kpl.nakEn} P${kpl.pada}`, h1: (s1 - asSign + 12) % 12 + 1, s1Cn: SIGNS_CN[s1], d9Cn: sp.code === 'Kunda' ? '—' : SIGNS_CN[s9] };
    });

    // D-1 Arudha Padas
    const d1SignMap = {}, d1DegMap = {};
    for (const k of ['As','Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke']) {
      d1SignMap[k] = Math.floor(jh[k] / 30.0);
      d1DegMap[k] = jh[k] % 30.0;
    }
    const ARUDHA_SANSKRIT = [
      'Arudha Lagna（第一宫显像）', 'Dhana Pada（第二宫显像）', 'Vikrama Pada（第三宫显像）',
      'Matri / Sukha Pada（第四宫显像）', 'Mantra / Putra Pada（第五宫显像）', 'Roga / Shatru Pada（第六宫显像）',
      'Dara Pada（第七宫显像）', 'Mrityu / Randhra Pada（第八宫显像）', 'Bhagya / Dharma Pada（第九宫显像）',
      'Karma / Rajya Pada（第十宫显像）', 'Labha Pada（第十一宫显像）', 'Upapada Lagna（第十二宫显像）'
    ];
    const arudhaD1 = calcArudhaPadas(d1SignMap, d1DegMap);
    const D1_P_CN = { As:'Lagna', Su:'太阳', Mo:'月亮', Ma:'火星', Me:'水星', Ju:'木星', Ve:'金星', Sa:'土星', Ra:'罗睺', Ke:'计都' };
    arudhaD1.forEach((ap, idx) => {
      ap.sanskrit = ARUDHA_SANSKRIT[idx];
      const co = [];
      for (const k of ['As','Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke']) {
        if (d1SignMap[k] === ap.sign) co.push(D1_P_CN[k]);
      }
      specialLagnas.forEach(sp => {
        if (Math.floor(sp.lon / 30.0) === ap.sign && !['Kunda'].includes(sp.code)) co.push(sp.code);
      });
      arudhaD1.forEach(other => {
        if (other.code !== ap.code && other.sign === ap.sign) co.push(other.code);
      });
      ap.coBodies = co.join('、') || '—';
    });

    // 20 Vargas Matrix (with revised True Node crossings on ALL 20 vargas!)
    const VARGA_LIST = [
      ['D-1', 'D-1 Rashi（本命盘）'],
      ['D-2', 'D-2 Hora（Parashari 二分盘）'],
      ['D-2 (US)', 'D-2 (US)（Uma Shambhu 二分盘）'],
      ['D-3', 'D-3 (Trd) Drekkana（三分盘）'],
      ['D-4', 'D-4 Chaturthamsha（四分盘）'],
      ['D-5', 'D-5 Panchamsha（五分盘）'],
      ['D-6', 'D-6 Shashthamsha（六分盘）'],
      ['D-7', 'D-7 (Trd) Saptamsha（七分盘）'],
      ['D-8', 'D-8 Ashtamsha（八分盘）'],
      ['D-9', 'D-9 Navamsha（九分盘）'],
      ['D-10', 'D-10 (Trd) Dashamsha（十分盘）'],
      ['D-11', 'D-11 Rudramsha（十一分盘）'],
      ['D-12', 'D-12 (Trd) Dwadashamsha（十二分盘）'],
      ['D-16', 'D-16 (Trd) Shodashamsha（十六分盘）'],
      ['D-20', 'D-20 (Trd) Vimshamsha（二十分盘）'],
      ['D-24', 'D-24 (Trd) Siddhamsha（二十四分盘）'],
      ['D-27', 'D-27 (Trd) Nakshatramsha（二十七分盘）'],
      ['D-30', 'D-30 Trimshamsha（三十分盘）'],
      ['D-40', 'D-40 Khavedamsha（四十分盘）'],
      ['D-45', 'D-45 Akshavedamsha（四十五分盘）'],
      ['D-60', 'D-60 (Trd) Shashtiamsha（六十分盘）']
    ];

    const vargaByBodyJh = {}, vargaByBodyLah = {};
    for (const k of ['As','Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke','RaT','KeT','Ur','Ne','Pl']) {
      vargaByBodyJh[k] = calcVargas20(jh[k]);
      vargaByBodyLah[k] = calcVargas20(lah[k]);
    }

    const vargaTable = VARGA_LIST.map(([vKey, vTitle]) => {
      const cells = {};
      for (const k of ['As','Su','Mo','Ma','Me','Ju','Ve','Sa']) {
        cells[k] = SIGNS_CN[vargaByBodyJh[k][vKey]];
      }
      for (const [mk, tk] of [['Ra','RaT'],['Ke','KeT']]) {
        const sMeanJh = vargaByBodyJh[mk][vKey];
        const sTrueJh = vargaByBodyJh[tk][vKey];
        const sMeanLah = vargaByBodyLah[mk][vKey];
        let txt = SIGNS_CN[sMeanJh];
        if (sTrueJh !== sMeanJh) txt += `（${SIGNS_CN[sTrueJh]}）`;
        else if (sMeanLah !== sMeanJh) txt += `（Lahiri平:${SIGNS_CN[sMeanLah]}）`;
        cells[mk] = txt;
      }
      return { vKey, vTitle, cells };
    });

    // 1.3.B & 1.3.C & 1.3.D: 20-Varga Special Lagnas, 20-Varga Arudhas, 16-Varga Outer Planets
    const spLons = { HL: hl, GL: gl, SL: sl, PP: pp, BB: bbMean, Md: mdLon, Gk: gkLon };
    const spVargaByKey = {};
    for (const [sk, slon] of Object.entries(spLons)) spVargaByKey[sk] = calcVargas20(slon);
    const VARGA_20_PDF = VARGA_LIST.filter(([k]) => k !== 'D-2');
    const spVargaTable = VARGA_20_PDF.map(([vKey, vTitle]) => ({
      vKey, vTitle,
      HL: SIGNS_CN[spVargaByKey.HL[vKey]], GL: SIGNS_CN[spVargaByKey.GL[vKey]],
      SL: SIGNS_CN[spVargaByKey.SL[vKey]], PP: SIGNS_CN[spVargaByKey.PP[vKey]],
      BB: SIGNS_CN[spVargaByKey.BB[vKey]], Md: SIGNS_CN[spVargaByKey.Md[vKey]],
      Gk: SIGNS_CN[spVargaByKey.Gk[vKey]]
    }));

    const arudhaVargaTable = VARGA_20_PDF.map(([vKey, vTitle]) => {
      const sm = {};
      for (const k of ['As','Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke']) sm[k] = vargaByBodyJh[k][vKey];
      const padas = calcArudhaPadas(sm, d1DegMap);
      const row = { vKey, vTitle };
      padas.forEach(p => { row[p.code] = p.signCn; });
      return row;
    });

    const SHODASA_16 = ['D-1','D-2','D-3','D-4','D-7','D-9','D-10','D-12','D-16','D-20','D-24','D-27','D-30','D-40','D-45','D-60'];
    const outerVargaTable = SHODASA_16.map(vk => {
      const vAs = vargaByBodyLah.As[vk];
      const fmtOut = (pk) => {
        const ps = vargaByBodyLah[pk][vk];
        return `${SIGNS_CN[ps]}（H${(ps - vAs + 12) % 12 + 1}）`;
      };
      return { vKey: vk, asCn: SIGNS_CN[vAs], Ur: fmtOut('Ur'), Ne: fmtOut('Ne'), Pl: fmtOut('Pl') };
    });

    // Karakamsa & Swamsa (from AK's D-9 sign)
    const akKey = s7[0].k;
    const akD9Sign = vargaByBodyLah[akKey]['D-9'];
    const karakamsaRows = Array.from({ length: 12 }, (_, h) => {
      const s = (akD9Sign + h) % 12;
      const pMap = [['As','上升'],['Su','太阳'],['Mo','月亮'],['Ma','火星'],['Me','水星'],['Ju','木星'],['Ve','金星'],['Sa','土星'],['Ra','罗睺'],['Ke','计都'],['Ur','天王星'],['Ne','海王星'],['Pl','冥王星']];
      const d1Occ = pMap.filter(([k]) => vargaByBodyLah[k]['D-1'] === s).map(([, n]) => n);
      const d9Occ = pMap.filter(([k]) => vargaByBodyLah[k]['D-9'] === s).map(([, n]) => n);
      return { house: h + 1, signCn: SIGNS_CN[s] + '座', d1: d1Occ.join('、') || '—', d9: d9Occ.join('、') || '—' };
    });

    // 5-Fold Friendship Table (1.4.E)
    const P7 = ['Su','Mo','Ma','Me','Ju','Ve','Sa'];
    const NAT_F = {
      Su: { F: ['Mo','Ma','Ju'], N: ['Me'], E: ['Ve','Sa'] },
      Mo: { F: ['Su','Me'], N: ['Ma','Ju','Ve','Sa'], E: [] },
      Ma: { F: ['Su','Mo','Ju'], N: ['Ve','Sa'], E: ['Me'] },
      Me: { F: ['Su','Ve'], N: ['Ma','Ju','Sa'], E: ['Mo'] },
      Ju: { F: ['Su','Mo','Ma'], N: ['Sa'], E: ['Me','Ve'] },
      Ve: { F: ['Me','Sa'], N: ['Ma','Ju'], E: ['Su','Mo'] },
      Sa: { F: ['Me','Ve'], N: ['Ju'], E: ['Su','Mo','Ma'] }
    };
    const pSignD1 = {};
    P7.forEach(k => { pSignD1[k] = Math.floor(lah[k] / 30.0); });
    const friendship = {};
    const compScore = {};
    for (const p1 of P7) {
      friendship[p1] = {};
      compScore[p1] = {};
      for (const p2 of P7) {
        if (p1 === p2) { friendship[p1][p2] = '—'; continue; }
        const nat = NAT_F[p1].F.includes(p2) ? 1 : (NAT_F[p1].N.includes(p2) ? 0 : -1);
        const dist = (pSignD1[p2] - pSignD1[p1] + 12) % 12 + 1;
        const temp = [2,3,4,10,11,12].includes(dist) ? 1 : -1;
        const tot = nat + temp;
        compScore[p1][p2] = tot;
        const nStr = nat === 1 ? '友' : (nat === 0 ? '中' : '敌');
        const tStr = temp === 1 ? '友' : '敌';
        const cStr = { 2: '极友', 1: '友', 0: '中', '-1': '敌', '-2': '极敌' }[tot];
        friendship[p1][p2] = `${nStr}/${tStr}→${cStr}`;
      }
    }

    // JHora-aligned Shadbala (1.4.D: D-2(US) Saptavargaja, Equal-angle Dig Bala, Moon 2x Paksha, Sun/Moon non-doubled Cheshta, dynamic Me/Mo Drig Bala)
    const EXALT_DEG = { Su: 10, Mo: 33, Ma: 298, Me: 165, Ju: 95, Ve: 357, Sa: 200 };
    const MOOLATRIKONA = { Su: [4,0,20], Mo: [1,3,30], Ma: [0,0,12], Me: [5,15,20], Ju: [8,0,10], Ve: [6,0,15], Sa: [10,0,20] };
    const MIN_RUPAS = { Su: 5.0, Mo: 6.0, Ma: 5.0, Me: 7.0, Ju: 6.5, Ve: 5.5, Sa: 5.0 };
    const NAISARGIKA = { Su: 60.0, Mo: 51.43, Ma: 17.14, Me: 25.71, Ju: 34.29, Ve: 42.86, Sa: 8.57 };

    // JHora Equal-House 4-angle Dig Bala zero points: Su/Ma -> As+90°, Me/Ju -> As+180°, Mo/Ve -> As+270°, Sa -> As
    const digZeroLon = {
      Su: hLah.cusps[3], Ma: hLah.cusps[3],
      Me: hLah.cusps[6], Ju: hLah.cusps[6],
      Mo: hLah.cusps[9], Ve: hLah.cusps[9],
      Sa: hLah.cusps[0]
    };
    const digZeroLonJh = {
      Su: norm360(lah.As + 90.0), Ma: norm360(lah.As + 90.0),
      Me: norm360(lah.As + 180.0), Ju: norm360(lah.As + 180.0),
      Mo: norm360(lah.As + 270.0), Ve: norm360(lah.As + 270.0),
      Sa: norm360(lah.As)
    };

    // Natonnata Bala using LMT distance from local midnight (0 at LMT midnight, 60 at LMT noon):
    const lmtHoursNorm = (((lmtSec % 86400.0) + 86400.0) % 86400.0) / 3600.0;
    const distMidNightHrs = Math.min(lmtHoursNorm, 24.0 - lmtHoursNorm);
    const unnataBala = distMidNightHrs * 5.0; // (hrs * 15 deg/hr) / 3
    const nataBala = 60.0 - unnataBala;

    const unnataBalaJh = Math.abs(diff180(lah.Su, norm360(lah.As + 90.0))) / 3.0;
    const nataBalaJh = 60.0 - unnataBalaJh;

    // Paksha Bala (JHora/BPHS: Moon Paksha is doubled; Moon is benefic between 84° and 264° elongation)
    const moElong360 = norm360(lah.Mo - lah.Su);
    const moIsBenefic = (moElong360 >= 84.0 && moElong360 <= 264.0);
    const malForMe = moIsBenefic ? ['Su','Ma','Sa','Ra','Ke'] : ['Su','Mo','Ma','Sa','Ra','Ke'];
    const meWithMalefic = malForMe.some(mk => Math.abs(diff180(lah.Me, lah[mk])) <= 15.0);
    const meIsBenefic = !meWithMalefic;
    let elong = moElong360 > 180.0 ? (360.0 - moElong360) : moElong360;
    const beneficPaksha = elong / 3.0;
    const maleficPaksha = 60.0 - beneficPaksha;

    // Tribhaga Bala (uses unified solar-day day/night span so post-midnight sunsets & pre-midnight sunrises stay accurate)
    const tribhagaPart = Math.max(0, Math.min(2, Math.floor(((jdUt - geoCtx.spanStart) / geoCtx.spanDur) * 3)));
    const tribhagaLord = (geoCtx.isDay ? ['Me', 'Su', 'Sa'] : ['Mo', 'Ve', 'Ma'])[tribhagaPart];

    // Hora Lord (equal 1h horas from Vedic sunrise) & Kaliyuga Midnight Ahargana Abda/Masa Lords
    const horasElapsed = Math.floor((jdUt - vedicRiseGeo.riseJd) * 24.0);
    const wStartIdx = CHALDEAN_ORDER.indexOf(weekdayIdx);
    const horaPlanetIdx = CHALDEAN_ORDER[((wStartIdx + horasElapsed) % 7 + 7) % 7];
    const WK_TO_KEY = ['Su','Mo','Ma','Me','Ju','Ve','Sa'];
    const varaKey = WK_TO_KEY[weekdayIdx];
    const horaKey = WK_TO_KEY[horaPlanetIdx];
    const ahargana = Math.floor(jdUt - 588465.5);
    const abdaKey = WK_TO_KEY[((4 + Math.floor(ahargana / 360) * 360) % 7 + 7) % 7];
    const masaKey = WK_TO_KEY[((4 + Math.floor(ahargana / 30) * 30) % 7 + 7) % 7];

    // IAU J2000 Mean Longitudes (Simon et al. 1994) for first-principles BPHS Chesta Bala
    const T2000 = (jdUt - 2451545.0) / 36525.0;
    const MEAN_LON_TROP = {
      Su: norm360(280.46646 + 36000.76983 * T2000),
      Ma: norm360(355.43300 + 19140.29930 * T2000),
      Me: norm360(252.25091 + 149472.67464 * T2000),
      Ju: norm360(34.35152  + 3034.90566  * T2000),
      Ve: norm360(181.97980 + 58517.81568 * T2000),
      Sa: norm360(50.07744  + 1222.11385  * T2000)
    };
    // Classical Surya Siddhanta + Standard Bija (for JHora Classical Cheshta Bala track only)
    const _aharganaSs = jdUt - 588465.5;
    const _CY_SS = 1577917828.0;
    const _SS_BIJA = { Su: 4320000, Ma: 2296832, Me: 17937060 + 16, Ju: 364220 - 8, Ve: 7022376 - 8, Sa: 146568 + 12 };
    const MEAN_LON_SS = {};
    for (const [k, rev] of Object.entries(_SS_BIJA)) MEAN_LON_SS[k] = norm360((_aharganaSs * rev / _CY_SS) * 360.0);

    // Saptavargaja Bala (JHora default: D-1, D-2(US), D-3, D-7, D-9, D-12, D-30 using D-1 Panchadha Maitri)
    const SAPTA_V = ['D-1','D-2 (US)','D-3','D-7','D-9','D-12','D-30'];
    function calcSaptavargaja(pk) {
      let tot = 0.0;
      const d1Deg = lah[pk] % 30.0;
      const [mtSign, mtStart, mtEnd] = MOOLATRIKONA[pk];
      for (const vk of SAPTA_V) {
        const vs = vargaByBodyLah[pk][vk];
        if (vk === 'D-1' && vs === mtSign && d1Deg >= mtStart && d1Deg < mtEnd) {
          tot += 45.0;
        } else if (RASHI_LORDS_KEY[vs] === pk) {
          tot += 30.0;
        } else {
          const lord = RASHI_LORDS_KEY[vs];
          const sc = compScore[pk][lord];
          tot += { 2: 22.5, 1: 15.0, 0: 7.5, '-1': 3.75, '-2': 1.875 }[sc];
        }
      }
      return tot;
    }

    const shadbala = {};
    const shadbalaJhora = {};
    for (const pk of P7) {
      const lonP = lah[pk];
      const debil = (EXALT_DEG[pk] + 180.0) % 360.0;
      const uchcha = Math.abs(diff180(lonP, debil)) / 3.0;
      const saptavargaja = calcSaptavargaja(pk);
      const d1S = vargaByBodyLah[pk]['D-1'], d9S = vargaByBodyLah[pk]['D-9'];
      const isFem = (pk === 'Mo' || pk === 'Ve');
      const ojayugma = (((d1S % 2 === 1) === isFem) ? 15 : 0) + (((d9S % 2 === 1) === isFem) ? 15 : 0);
      const hRel = ((d1S - asSign) % 12 + 12) % 12 + 1;
      const kendra = [1,4,7,10].includes(hRel) ? 60 : ([2,5,8,11].includes(hRel) ? 30 : 15);
      const dec = Math.floor((lonP % 30.0) / 10.0);
      const drekkana = ((['Su','Ma','Ju'].includes(pk) && dec === 0) || (['Me','Sa'].includes(pk) && dec === 1) || (['Mo','Ve'].includes(pk) && dec === 2)) ? 15 : 0;
      const sthana = uchcha + saptavargaja + ojayugma + kendra + drekkana;

      // Dig Bala: Modern Primary (unequal cusps) vs JHora Classical Secondary (equal-angle)
      const dig = Math.abs(diff180(lonP, digZeroLon[pk])) / 3.0;
      const digJh = Math.abs(diff180(lonP, digZeroLonJh[pk])) / 3.0;

      // Natonnata Bala: Modern Primary (continuous LMT) vs JHora Classical (continuous from As+90° solar horizon arc)
      const natonnata = pk === 'Me' ? 60.0 : (['Su','Ju','Ve'].includes(pk) ? unnataBala : nataBala);
      const natonnataJh = pk === 'Me' ? 60.0 : (['Su','Ju','Ve'].includes(pk) ? unnataBalaJh : nataBalaJh);

      // Paksha Bala: Moon doubled; Mo/Me dynamic benefic/malefic
      const paksha = pk === 'Mo' ? (2.0 * (moIsBenefic ? beneficPaksha : maleficPaksha))
                   : (pk === 'Me' ? (meIsBenefic ? beneficPaksha : maleficPaksha)
                   : (['Ju','Ve'].includes(pk) ? beneficPaksha : maleficPaksha));
      const tribhaga = (pk === 'Ju' || pk === tribhagaLord) ? 60.0 : 0.0;

      // Ayana Bala (Modern Primary): True astronomical declination (incl. ecliptic latitude), Sun doubled
      const decP = decs[pk];
      let ayanaSingleMod;
      if (pk === 'Me') ayanaSingleMod = ((24.0 + Math.abs(decP)) / 48.0) * 60.0;
      else if (['Su','Ma','Ju','Ve'].includes(pk)) ayanaSingleMod = ((24.0 + decP) / 48.0) * 60.0;
      else ayanaSingleMod = ((24.0 - decP) / 48.0) * 60.0;
      ayanaSingleMod = Math.max(0, Math.min(60, ayanaSingleMod));
      const ayana = pk === 'Su' ? (2.0 * ayanaSingleMod) : ayanaSingleMod;

      // Ayana Bala (JHora Classical Secondary): BPHS 27.15 Sayana Kranti table, Sun doubled
      const tropLonP = norm360(lonP + ayaLahiriMean);
      let bhuja = tropLonP >= 180.0 ? (tropLonP - 180.0) : tropLonP;
      const kSign = tropLonP >= 180.0 ? -1.0 : 1.0;
      if (bhuja > 90.0) bhuja = 180.0 - bhuja;
      const KRANTI_TBL = [0, 362, 703, 1002, 1238, 1388, 1440];
      const kIdx = Math.min(5, Math.floor(bhuja / 15.0));
      const kFrac = (bhuja - kIdx * 15.0) / 15.0;
      const krantiDeg = kSign * ((KRANTI_TBL[kIdx] + kFrac * (KRANTI_TBL[kIdx + 1] - KRANTI_TBL[kIdx])) / 60.0);
      let ayanaSingleJh;
      if (pk === 'Me') ayanaSingleJh = ((24.0 + Math.abs(krantiDeg)) / 48.0) * 60.0;
      else if (['Su','Ma','Ju','Ve'].includes(pk)) ayanaSingleJh = ((24.0 + krantiDeg) / 48.0) * 60.0;
      else ayanaSingleJh = ((24.0 - krantiDeg) / 48.0) * 60.0;
      ayanaSingleJh = Math.max(0, Math.min(60, ayanaSingleJh));
      const ayanaJh = pk === 'Su' ? (2.0 * ayanaSingleJh) : ayanaSingleJh;

      const abdaB = pk === abdaKey ? 15.0 : 0.0;
      const masaB = pk === masaKey ? 30.0 : 0.0;
      const varaB = pk === varaKey ? 45.0 : 0.0;
      const horaB = pk === horaKey ? 60.0 : 0.0;

      const kala = natonnata + paksha + tribhaga + abdaB + masaB + varaB + horaB + ayana;
      const kalaJh = natonnataJh + paksha + tribhaga + abdaB + masaB + varaB + horaB + ayanaJh;

      // Drig Bala: continuous triangle Vishesha Drishti + dynamic Mo/Me benefic/malefic
      let drikSum = 0.0;
      for (const aspP of P7) {
        if (aspP === pk) continue;
        const ang = norm360(lonP - lah[aspP]);
        const vDr = sputaDrishti(ang, aspP);
        const isBen = (aspP === 'Ju' || aspP === 'Ve' || (aspP === 'Mo' && moIsBenefic) || (aspP === 'Me' && meIsBenefic));
        drikSum += (isBen ? 0.25 : -0.25) * vDr;
      }

      let chesta, chestaJh;
      if (pk === 'Su') { chesta = ayanaSingleMod; chestaJh = Math.abs(diff180(tropLonP, 270.0)) / 3.0; }
      else if (pk === 'Mo') { chesta = beneficPaksha; chestaJh = beneficPaksha; }
      else {
        const isOuter = ['Ma','Ju','Sa'].includes(pk);
        const madhya = norm360(MEAN_LON_TROP[isOuter ? pk : 'Su'] - ayaLahiriMean);
        const sighra = norm360(MEAN_LON_TROP[isOuter ? 'Su' : pk] - ayaLahiriMean);
        const avgMs = norm360(madhya + diff180(lonP, madhya) / 2.0);
        chesta = Math.abs(diff180(sighra, avgMs)) / 3.0;

        const madhyaJh = isOuter ? MEAN_LON_SS[pk] : MEAN_LON_SS.Su;
        const sighraJh = isOuter ? MEAN_LON_SS.Su : MEAN_LON_SS[pk];
        const avgMsJh = norm360(madhyaJh + diff180(lonP, madhyaJh) / 2.0);
        chestaJh = Math.abs(diff180(sighraJh, avgMsJh)) / 3.0;
      }

      const naisargika = NAISARGIKA[pk];
      const chestaInTotal = (pk === 'Su' || pk === 'Mo') ? 0.0 : chesta;
      const chestaInTotalJh = (pk === 'Su' || pk === 'Mo') ? 0.0 : chestaJh;
      const total = sthana + dig + kala + chestaInTotal + naisargika + drikSum;
      const rupas = total / 60.0;
      const ratio = rupas / MIN_RUPAS[pk];
      shadbala[pk] = {
        uchcha, saptavargaja, ojayugma, kendra, drekkana, sthana,
        dig, natonnata, paksha, tribhaga, amvh: `${abdaB}/${masaB}/${varaB}/${horaB}`, ayana, kala,
        chesta, naisargika, drik: drikSum, total, rupas, minRupas: MIN_RUPAS[pk], ratio
      };

      const totalJh = sthana + digJh + kalaJh + chestaInTotalJh + naisargika + drikSum;
      const rupasJh = totalJh / 60.0;
      const ratioJh = rupasJh / MIN_RUPAS[pk];
      shadbalaJhora[pk] = {
        uchcha, saptavargaja, ojayugma, kendra, drekkana, sthana,
        dig: digJh, natonnata: natonnataJh, paksha, tribhaga, amvh: `${abdaB}/${masaB}/${varaB}/${horaB}`, ayana: ayanaJh, kala: kalaJh,
        chesta: chestaJh, naisargika, drik: drikSum, total: totalJh, rupas: rupasJh, minRupas: MIN_RUPAS[pk], ratio: ratioJh
      };
    }
    const rankedP7 = [...P7].sort((a, b) => shadbala[b].ratio - shadbala[a].ratio);
    rankedP7.forEach((pk, i) => { shadbala[pk].rank = i + 1; });
    const rankedP7Jh = [...P7].sort((a, b) => shadbalaJhora[b].ratio - shadbalaJhora[a].ratio);
    rankedP7Jh.forEach((pk, i) => { shadbalaJhora[pk].rank = i + 1; });

    // Ashtakavarga (using module-level BPHS_AV & JHORA_AV tables)
    const pSign8 = { ...pSignD1, As: asSign };
    const pav = {}, bav = {}, bavJh = {};
    const sav = new Array(12).fill(0), savJh = new Array(12).fill(0);
    for (const tgt of [...P7, 'As']) {
      pav[tgt] = {};
      bav[tgt] = new Array(12).fill(0);
      bavJh[tgt] = new Array(12).fill(0);
      for (const src of ['Su','Mo','Ma','Me','Ju','Ve','Sa','As']) {
        const row = new Array(12).fill(0);
        const base = pSign8[src];
        for (const h of BPHS_AV[tgt][src]) {
          const s = (base + h - 1) % 12;
          row[s] = 1;
          bav[tgt][s] += 1;
        }
        for (const h of JHORA_AV[tgt][src]) {
          bavJh[tgt][(base + h - 1) % 12] += 1;
        }
        pav[tgt][src] = row;
      }
      if (tgt !== 'As') {
        for (let i = 0; i < 12; i++) { sav[i] += bav[tgt][i]; savJh[i] += bavJh[tgt][i]; }
      }
    }

    // Sodhya Pinda (Trikona + Ekadhipatya Sodhana on JHora BAV)
    const RASI_MULT = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];
    const GRAHA_MULT = { Su: 5, Mo: 5, Ma: 8, Me: 5, Ju: 10, Ve: 7, Sa: 5 };
    const occSigns7 = new Set(Object.values(pSignD1));
    const pindas = {};
    for (const tgt of ['As', ...P7]) {
      const b = bavJh[tgt].slice();
      for (const [g0, g1, g2] of [[0,4,8],[1,5,9],[2,6,10],[3,7,11]]) {
        const m = Math.min(b[g0], b[g1], b[g2]);
        b[g0] -= m; b[g1] -= m; b[g2] -= m;
      }
      for (const [s1, s2] of [[0,7],[1,6],[2,5],[8,11],[9,10]]) {
        const o1 = occSigns7.has(s1), o2 = occSigns7.has(s2);
        const v1 = b[s1], v2 = b[s2];
        if (v1 === 0 || v2 === 0) continue;
        if (!o1 && !o2) {
          if (v1 === v2) { b[s1] = 0; b[s2] = 0; }
          else { const mn = Math.min(v1, v2); b[s1] = mn; b[s2] = mn; }
        } else if (o1 && !o2) {
          b[s2] = v2 <= v1 ? 0 : v1;
        } else if (o2 && !o1) {
          b[s1] = v1 <= v2 ? 0 : v2;
        }
      }
      let rp = 0, gp = 0;
      for (let i = 0; i < 12; i++) rp += b[i] * RASI_MULT[i];
      for (const p of P7) gp += b[pSignD1[p]] * GRAHA_MULT[p];
      pindas[tgt] = { rasi: rp, graha: gp, sodhya: rp + gp };
    }

    // 1.4.G Sidereal Western Aspect Weights (7.1 Planetary, 7.2 Bhav Madhya, 7.3 KP Cusp)
    const W_ASPS = [
      ['CONJ 合', '合', 0, 15, 10], ['OPPN 冲', '冲', 180, 15, 10], ['TRIN 拱', '拱', 120, 6, 3],
      ['SQUR 刑', '刑', 90, 6, 3], ['SEXT 六合', '六合', 60, 6, 3], ['SSXT 半六合', '半六合', 30, 1, 1],
      ['SSQU 半刑', '半刑', 45, 1, 1], ['QUIN 五分', '五分', 72, 1, 1], ['SESQ 补半刑', '补半刑', 135, 1, 1], ['QCUN 梅花', '梅花', 150, 1, 1]
    ];
    const P12_W = [['Su','太阳'],['Mo','月亮'],['Ma','火星'],['Me','水星'],['Ju','木星'],['Ve','金星'],['Sa','土星'],['Ra','罗睺'],['Ke','计都'],['Ur','天王星'],['Ne','海王星'],['Pl','冥王星']];
    const wPlanetary = [];
    for (let i = 0; i < P12_W.length; i++) {
      for (let j = i + 1; j < P12_W.length; j++) {
        const [k1, n1] = P12_W[i], [k2, n2] = P12_W[j];
        const dist = Math.abs(diff180(lah[k2], lah[k1]));
        const distDt = Math.abs(diff180(lah[k2] + speeds[k2] * 0.001, lah[k1] + speeds[k1] * 0.001));
        for (const [fullNm, , ang, maxO, maxW] of W_ASPS) {
          const orb = Math.abs(dist - ang);
          if (orb <= maxO) {
            const app = Math.abs(distDt - ang) < orb ? '入（A）' : '出（S）';
            const w = maxW * (1.0 - orb / maxO);
            wPlanetary.push({ a: `${n1}（${k1}）`, b: `${n2}（${k2}）`, type: fullNm, orb: `${orb.toFixed(2)}°`, app, weight: w.toFixed(2) });
          }
        }
      }
    }
    const buildPointAsps = (pts, prefix, useKp) => P12_W.map(([pk, pn]) => {
      const pLon = useKp ? (pk === 'Ke' ? norm360(E.calcBody(jdUt, BODY.MEAN_NODE, { sidMode: 'KP' }).lon + 180) : E.calcBody(jdUt, P_DEFS.find(d => d.key === pk).id, { sidMode: 'KP' }).lon) : lah[pk];
      const hits = [];
      pts.forEach((ptLon, idx) => {
        const dist = Math.abs(diff180(ptLon, pLon));
        for (const [, shortNm, ang, maxO, maxW] of W_ASPS) {
          const orb = Math.abs(dist - ang);
          if (orb <= maxO) {
            const w = maxW * (1.0 - orb / maxO);
            hits.push(`${prefix}${idx + 1} ${shortNm}（${orb.toFixed(2)}°, W=${w.toFixed(2)}）`);
          }
        }
      });
      return { planet: `${pn}（${pk}）`, hits: hits.join('；') || '—' };
    });
    const wBhavMadhya = buildPointAsps(madhyas, 'H', false);
    const wKpCusp = buildPointAsps(hKp.cusps, 'C', true);

    // KP System (1.5: unified FLG_SIDEREAL & Mean/True Node display)
    const kpCusps = hKp.cusps.map((c, i) => {
      const lds = kpSubLords(c);
      return { cusp: i + 1, lon: c, fmt: fmtDeg(c, true, 1), ...lds };
    });
    const whichKpHouse = C ? (l) => C.whichHouse(l, hKp.cusps) : (l) => {
      for (let i = 0; i < 12; i++) {
        const b = hKp.cusps[i], e = hKp.cusps[(i + 1) % 12];
        if (b < e ? (l >= b && l < e) : (l >= b || l < e)) return i + 1;
      }
      return 1;
    };
    const KP_P_LIST = [
      ['Su','Sun 太阳',BODY.SUN],['Mo','Moon 月亮',BODY.MOON],['Ma','Mars 火星',BODY.MARS],
      ['Me','Mercury 水星',BODY.MERCURY],['Ju','Jupiter 木星',BODY.JUPITER],['Ve','Venus 金星',BODY.VENUS],
      ['Sa','Saturn 土星',BODY.SATURN],['Ra','Rahu 平罗睺',BODY.MEAN_NODE],['Ke','Ketu 平计都',null],
      ['Ur','Uranus 天王星',BODY.URANUS],['Ne','Neptune 海王星',BODY.NEPTUNE],['Pl','Pluto 冥王星',BODY.PLUTO]
    ];
    const kpRaTrueLon = E.calcBody(jdUt, BODY.TRUE_NODE, { sidMode: 'KP' }).lon;
    const kpRaTrueSS = kpSubLords(kpRaTrueLon).ssLord;
    const kpKeTrueSS = kpSubLords(norm360(kpRaTrueLon + 180.0)).ssLord;
    const kpPlanets = KP_P_LIST.map(([k, label, bid]) => {
      const lonP = bid !== null ? E.calcBody(jdUt, bid, { sidMode: 'KP' }).lon : norm360(E.calcBody(jdUt, BODY.MEAN_NODE, { sidMode: 'KP' }).lon + 180.0);
      const lds = kpSubLords(lonP);
      const house = whichKpHouse(lonP);
      const ssNote = k === 'Ra' ? `${lds.ssLord}（真交点: ${kpRaTrueSS}）` : (k === 'Ke' ? `${lds.ssLord}（真交点: ${kpKeTrueSS}）` : lds.ssLord);
      const totalTenths = Math.round(norm360(lonP) * 36000) % (360 * 36000);
      const d = Math.floor(totalTenths / 36000);
      const m = Math.floor((totalTenths % 36000) / 600);
      const s = ((totalTenths % 600) / 10).toFixed(1).padStart(4, '0');
      return { key: k, label, degFmt: `${String(d).padStart(3, '0')}°${String(m).padStart(2, '0')}'${s}"`, signFmt: fmtDeg(lonP, true, 1), house, ...lds, ssDisplay: ssNote, lon: lonP };
    });
    kpCusps.forEach(c => {
      const occs = kpPlanets.slice(0, 9).filter(p => p.house === c.cusp).map(p => p.label.split(' ')[1].replace('平', ''));
      c.occ = occs.join('、') || '—';
    });

    // KP Ruling Planets & Significators (1.5.C & 1.5.D)
    const kpMoObj = kpPlanets[1];
    const DAY_LORD_CN = ['太阳（Sunday）','月亮（Monday）','火星（Tuesday）','水星（Wednesday）','木星（Thursday）','金星（Friday）','土星（Saturday）'][weekdayIdx];
    const kpRulingPlanets = [
      { item: 'Lagna 上升', rashi: kpCusps[0].rashiLord, star: kpCusps[0].starLord, sub: kpCusps[0].subLord, day: DAY_LORD_CN },
      { item: 'Moon 月亮', rashi: kpMoObj.rashiLord, star: kpMoObj.starLord, sub: kpMoObj.subLord, day: '—' }
    ];
    const kp9 = kpPlanets.slice(0, 9);
    const occByKpH = Array.from({ length: 13 }, () => []);
    kp9.forEach(p => occByKpH[p.house].push(p.label.split(' ')[1].replace('平', '')));
    const starOfP = {};
    kp9.forEach(p => { starOfP[p.label.split(' ')[1].replace('平', '')] = p.starLord; });
    const pNames9Cn = kp9.map(p => p.label.split(' ')[1].replace('平', ''));
    const kpSignificators = kpCusps.map(c => {
      const lord = c.rashiLord;
      const B = occByKpH[c.cusp];
      const A = pNames9Cn.filter(pn => B.includes(starOfP[pn]));
      const C = pNames9Cn.filter(pn => starOfP[pn] === lord);
      const D = [lord];
      const allList = [...new Set([...A, ...B, ...C, ...D])];
      return { house: c.cusp, lord, A: A.join('、') || '—', B: B.join('、') || '—', C: C.join('、') || '—', D: lord, all: allList.join('、'), allList };
    });
    const kpPlanetSignification = kp9.map(p => {
      const cn = p.label.split(' ')[1].replace('平', '');
      const sigHouses = kpSignificators.filter(s => s.allList.includes(cn)).map(s => `H${s.house}`);
      const ownCusps = kpCusps.filter(c => c.rashiLord === cn).map(c => `H${c.cusp}`);
      return { label: p.label.replace('平', ''), sig: sigHouses.join(', '), house: `H${p.house}`, own: ownCusps.join(', ') || '—' };
    });

    // Vimshottari Dasha (120y, 9 MD x 9 AD x 9 PD!) using JHora True Citra Moon & fast exact 360-deg Solar Year
    const YR_DAYS = 365.2425;
    const moTc = jh.Mo;
    const moNakIdx = Math.floor(moTc / moNakSpan);
    const startLordIdx = moNakIdx % 9;
    const fracElapsed = (moTc - moNakIdx * moNakSpan) / moNakSpan;

    const sunSidAtJd = new Map();
    const solYearCache = new Map();
    const addSol = (j, yrs, isAnchor = false) => {
      if (!yrs) return j;
      const cKey = `${j}|${yrs}`;
      const hit = solYearCache.get(cKey);
      if (hit && (!isAnchor || hit.exact)) return hit.jd;

      let s0 = sunSidAtJd.get(j);
      if (s0 === undefined) {
        s0 = E.calcSunSidLonFast(j, 'TRUE_CITRA');
        sunSidAtJd.set(j, s0);
      }
      const targetLon = norm360(s0 + yrs * 360.0);
      let jd = hit ? hit.jd : (j + yrs * 365.256363);
      if (!hit) {
        for (let i = 0; i < 2; i++) {
          const sf = E.calcSunSidLonApprox(jd, 'TRUE_CITRA');
          jd += diff180(targetLon, sf) / 0.9856;
        }
      }
      const localFrac = (((jd + 0.5 + tz / 24.0) % 1.0) + 1.0) % 1.0;
      const isExact = isAnchor || localFrac < 0.025 || localFrac > 0.975;
      if (isExact) {
        for (let i = 0; i < 6; i++) {
          const sLon = E.calcSunSidLonFast(jd, 'TRUE_CITRA');
          const d = diff180(targetLon, sLon);
          jd += d / 0.9856;
          if (Math.abs(d) < 1e-5) break;
        }
        sunSidAtJd.set(jd, targetLon);
      }
      solYearCache.set(cKey, { jd, exact: isExact });
      return jd;
    };
    let curMdStartJd = addSol(jdUt, -fracElapsed * VIM_YEARS[startLordIdx], true);

    const jdToIso = C ? (j) => C.jdToIso(j, E.revjul, tz) : (j) => {
      const r = E.revjul(j + tz / 24.0);
      return `${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
    };

    const vimshottari = [];
    for (let m = 0; m < 9; m++) {
      const lIdx = (startLordIdx + m) % 9;
      const mdYears = VIM_YEARS[lIdx];
      const mdEndJd = addSol(curMdStartJd, mdYears, true);
      const mdStartIso = jdToIso(curMdStartJd);
      const mdEndIso = jdToIso(mdEndJd);
      const ads = [];
      let adCurJd = curMdStartJd;
      let adCurIso = mdStartIso;
      for (let a = 0; a < 9; a++) {
        const aIdx = (lIdx + a) % 9;
        const adYrs = mdYears * (VIM_YEARS[aIdx] / 120.0);
        const adEndJd = (a === 8) ? mdEndJd : addSol(adCurJd, adYrs, true);
        const adStartIso = adCurIso;
        const adEndIso = jdToIso(adEndJd);
        const totalAdIntDays = daysBetweenIso(adStartIso, adEndIso);
        let accPd = 0.0;
        const pds = [];
        for (let p = 0; p < 9; p++) {
          const pIdx = (aIdx + p) % 9;
          pds.push({ lord: VIM_LORDS_EN[pIdx], start: addDaysIso(adStartIso, accPd) });
          accPd += totalAdIntDays * (VIM_YEARS[pIdx] / 120.0);
        }
        ads.push({ lord: VIM_LORDS_EN[aIdx], start: adStartIso, end: adEndIso, pds });
        adCurJd = adEndJd;
        adCurIso = adEndIso;
      }
      vimshottari.push({ lord: VIM_LORDS_EN[lIdx], years: mdYears, start: mdStartIso, end: mdEndIso, ads });
      curMdStartJd = mdEndJd;
    }

    // Tribhagi Vimshottari (1/3 duration, 27 segments) & Yogini Dasa (36y cycle, 24 segments)
    const tribhagi = [];
    let curTriJd = addSol(jdUt, -fracElapsed * (VIM_YEARS[startLordIdx] / 3.0), true);
    const TRI_SHORT = ['Ke','Ve','Su','Mo','Ma','Ra','Ju','Sa','Me'];
    for (let m = 0; m < 27; m++) {
      const lIdx = (startLordIdx + m) % 9;
      const mdYrs = VIM_YEARS[lIdx] / 3.0;
      const mdEndJd = addSol(curTriJd, mdYrs, true);
      const ads = [];
      let accAdYrs = 0.0;
      for (let a = 0; a < 9; a++) {
        const aIdx = (lIdx + a) % 9;
        ads.push({ lord: TRI_SHORT[aIdx], start: jdToIso(addSol(curTriJd, accAdYrs)) });
        accAdYrs += mdYrs * (VIM_YEARS[aIdx] / 120.0);
      }
      tribhagi.push({ lord: TRI_SHORT[lIdx], start: jdToIso(curTriJd), end: jdToIso(mdEndJd), ads });
      curTriJd = mdEndJd;
    }

    // Yogini Dasa
    const YOG_LORDS = ['Moon','Sun','Jup','Mars','Merc','Sat','Ven','Rah'];
    const YOG_YRS = [1, 2, 3, 4, 5, 6, 7, 8];
    const yogStart = (moNakIdx + 3) % 8;
    let curYogJd = addSol(jdUt, -fracElapsed * YOG_YRS[yogStart], true);
    const yogini = [];
    for (let m = 0; m < 24; m++) {
      const yIdx = (yogStart + m) % 8;
      const mdYrs = YOG_YRS[yIdx];
      const mdEndJd = addSol(curYogJd, mdYrs, true);
      let accAdYrs = 0.0;
      const ads = [];
      for (let a = 0; a < 8; a++) {
        const aIdx = (yIdx + a) % 8;
        ads.push({ lord: YOG_LORDS[aIdx], start: jdToIso(addSol(curYogJd, accAdYrs)) });
        accAdYrs += mdYrs * (YOG_YRS[aIdx] / 36.0);
      }
      yogini.push({ lord: YOG_LORDS[yIdx], start: jdToIso(curYogJd), end: jdToIso(mdEndJd), ads });
      curYogJd = mdEndJd;
    }

    // Jaimini Chara Dasa (K.N. Rao 9-graha dual-lordship method)
    const SAVYA = new Set([0, 1, 2, 6, 7, 8]);
    const ninthFromAs = (asSign + 8) % 12;
    const mdDirect = SAVYA.has(ninthFromAs);
    const charaDasa = [];
    let curCharaJd = jdUt;
    for (let step = 0; step < 12; step++) {
      const s = mdDirect ? (asSign + step) % 12 : (asSign - step + 12) % 12;
      let lordKey = RASHI_LORDS_KEY[s];
      if (s === 7 || s === 10) {
        const p1 = s === 7 ? 'Ma' : 'Sa';
        const p2 = s === 7 ? 'Ke' : 'Ra';
        const s1 = Math.floor(lah[p1] / 30.0), s2 = Math.floor(lah[p2] / 30.0);
        if (s1 === s && s2 !== s) lordKey = p2;
        else if (s2 === s && s1 !== s) lordKey = p1;
        else {
          const ALL9 = ['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'];
          const c1 = ALL9.filter(k => k !== p1 && Math.floor(lah[k] / 30) === s1).length;
          const c2 = ALL9.filter(k => k !== p2 && Math.floor(lah[k] / 30) === s2).length;
          if (c1 !== c2) lordKey = c2 > c1 ? p2 : p1;
          // K.N. Rao school compares direct ecliptic sign-degrees for Rahu/Ketu (unlike Rath/JHora 30-deg in calcNineDashas)
          else lordKey = (lah[p2] % 30.0) > (lah[p1] % 30.0) ? p2 : p1;
        }
      }
      const lSign = Math.floor(lah[lordKey] / 30.0);
      let yrs;
      if (lSign === s) yrs = 12;
      else if (SAVYA.has(s)) yrs = (lSign - s + 12) % 12;
      else yrs = (s - lSign + 12) % 12;

      const mdStartIso = jdToIso(curCharaJd);
      const mdDays = yrs * YR_DAYS;
      const mdEndIso = jdToIso(curCharaJd + mdDays);
      const adDirect = SAVYA.has(s);
      const ads = [];
      for (let a = 0; a < 12; a++) {
        const adSign = adDirect ? (s + 1 + a) % 12 : (s - 1 - a + 24) % 12;
        ads.push({ sign: SIGNS_SHORT[adSign], start: jdToIso(curCharaJd + (mdDays * a) / 12.0) });
      }
      charaDasa.push({ sign: SIGNS_SHORT[s], signCn: SIGNS_CN[s], years: yrs, start: mdStartIso, end: mdEndIso, ads });
      curCharaJd += mdDays;
    }

    // Sade Sati & Small Panoti from 1900-2120 Saturn Lahiri Transits
    const moSign = Math.floor(lah.Mo / 30.0);
    const satTransits = (global.EPHEM_DATA && global.EPHEM_DATA.saturn_lahiri_1900_2120) || [];
    const sadeSati = [];
    const birthIsoSS = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const maxDate = `${year + 120}${birthIsoSS.slice(4)}`;
    const firstDate = satTransits[0]?.[1], lastDate = satTransits[satTransits.length - 1]?.[2];
    const coverage = !firstDate ? '未加载土星过境表' : `土星过境表覆盖 ${firstDate} 至 ${lastDate}`;
    const limited = !firstDate || birthIsoSS < firstDate || maxDate > lastDate;
    const noCoverage = !firstDate || birthIsoSS > lastDate || maxDate < firstDate;
    const sadeSatiNote = coverage + (noCoverage ? '，所选时段未覆盖。' :
      limited ? '，仅显示有数据的部分，首尾日期已按查询范围截取。' : '，显示出生后 120 年内的过境。');
    for (const [sIdx, from, to] of satTransits) {
      if (to < birthIsoSS || from > maxDate) continue;
      const dStart = from < birthIsoSS ? birthIsoSS : from;
      const dEnd = to > maxDate ? maxDate : to;
      const diffM = (sIdx - moSign + 12) % 12;
      if (diffM === 11 || diffM === 0 || diffM === 1) {
        const phase = diffM === 11 ? 'Rising' : (diffM === 0 ? 'Peak' : 'Setting');
        sadeSati.push({ type: 'Sade Sati', sign: E.SIGNS_EN[sIdx] + ' ' + SIGNS_CN[sIdx], start: dStart, end: dEnd, phase });
      } else if (diffM === 3 || diffM === 7) {
        sadeSati.push({ type: 'Small Panoti', sign: E.SIGNS_EN[sIdx] + ' ' + SIGNS_CN[sIdx], start: dStart, end: dEnd, phase: '—' });
      }
    }

    // Lal Kitab 35-Year Cycle Dasha (3 cycles = 105y)
    const LK_SEQ = [
      ['Sat', 6, ['Rahu','Mer','Sat']], ['Rahu', 6, ['Mars','Ketu','Rahu']], ['Ketu', 3, ['Sat','Rahu','Ketu']],
      ['Jup', 6, ['Ketu','Jup','Sun']], ['Sun', 2, ['Sun','Moon','Mars']], ['Moon', 1, ['Jup','Sun','Moon']],
      ['Ven', 3, ['Mars','Sun','Moon']], ['Mars', 6, ['Mars','Sat','Ven']], ['Mer', 2, ['Moon','Mars','Jup']]
    ];
    const addYm = (y0, m0, d0, addMonths) => {
      const totM = (y0 * 12 + (m0 - 1)) + addMonths;
      const ny = Math.floor(totM / 12), nm = (totM % 12) + 1;
      const maxDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
      return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d0, maxDay)).padStart(2, '0')}`;
    };
    const lalKitabDasha = [];
    let lkMonths = 0;
    for (let cyc = 1; cyc <= 3; cyc++) {
      for (const [mdLord, yrs, subs] of LK_SEQ) {
        const mStart = addYm(year, month, day, lkMonths);
        const stepM = (yrs * 12) / 3;
        const s1 = addYm(year, month, day, lkMonths + stepM);
        const s2 = addYm(year, month, day, lkMonths + 2 * stepM);
        const s3 = addYm(year, month, day, lkMonths + 3 * stepM);
        lalKitabDasha.push({
          cycle: `第 ${cyc} 轮`, lord: mdLord, years: `${yrs}y`,
          range: `${mStart} ~ ${s3}`,
          ad1: `${subs[0]} ${s1}`, ad2: `${subs[1]} ${s2}`, ad3: `${subs[2]} ${s3}`
        });
        lkMonths += yrs * 12;
      }
    }

    // Dasa Balance Y-M-D formatting
    const balanceTenths = Math.round(nakFracLeftJh * VIM_YEARS[startLordIdx] * 3600);
    const balY = Math.floor(balanceTenths / 3600);
    const balM = Math.floor(balanceTenths / 300) % 12;
    const balD = ((balanceTenths % 300) / 10).toFixed(1);

    // Attach extended modules (0.2 Avkahada, 1.2.C Karakas, 1.4.A/B Vimsopaka & Bhava Bala, 1.6.2-1.6.10 Dashas, 13.1 Lal Kitab)
    let _extras = {};
    if (_VedicExt) {
      const _moRow = d1Rows.find(r => r.key === 'Mo');
      const _suRow = d1Rows.find(r => r.key === 'Su');
      const _suTropLon = E.calcBody(jdUt, E.BODY.SUN, { truePos: false }).tropLon;
      const _vargaSignsByPlanet = {};
      ['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'].forEach(pk => {
        const rr = d1Rows.find(r => r.key === pk);
        _vargaSignsByPlanet[pk] = calcVargas20(rr.jhLon);
      });
      const _birthIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const _moDegInSign = _moRow.jhLon % 30;
      const _moPada = kpSubLords(_moRow.jhLon).pada;
      _extras = _VedicExt.computeExtras({
        birthIso: _birthIso,
        jdUt, tz,
        ishtGhatis: Math.max(0.0, (jdUt - vedicRiseApp.riseJd) * 60.0),
        moLon: _moRow.lahLon,
        moJhLon: _moRow.jhLon,
        moSign: Math.floor(_moRow.jhLon / 30),
        moNakIdx,
        moNakEn: NAKS[moNakIdx][0],
        moPada: _moPada,
        moDegInSign: _moDegInSign,
        asSign,
        suSidSign: Math.floor(_suRow.lahLon / 30),
        suTropSign: Math.floor(_suTropLon / 30),
        d1Rows,
        chalitRows,
        specialLagnas,
        shadbala,
        shadbalaJhora,
        friendship,
        vargaSignsByPlanet: _vargaSignsByPlanet,
        addSolFn: addSol
      });
    }

    return {
      ..._extras,
      astro: {
        utcStr: `${E.jdToLocalStr(jdUt, 0, 0)} UTC`,
        localStr: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} (UTC${tz >= 0 ? '+' : ''}${tz})`,
        jdUt: jdUt.toFixed(8),
        dT: dT.toFixed(1),
        ramc: hTrop.armc.toFixed(6),
        lst: E.fmtHms((hTrop.armc / 15.0) * 3600.0, 1),
        trueEps: `${E.fmtDmsSigned(trueEps, 1).slice(1)} (${trueEps.toFixed(6)}°)`,
        ayaLahiri: E.fmtDmsSigned(ayaLahiriMean, 1).slice(1),
        ayaLahiriApp: E.fmtDmsSigned(ayaLahiriApp, 1).slice(1),
        ayaTcTrue: E.fmtDmsSigned(ayaTcTrue, 2).slice(1),
        ayaTcMean: E.fmtDmsSigned(ayaTcMean, 2).slice(1),
        ayaKp: E.fmtDmsSigned(ayaKpMean, 1).slice(1),
        ayaKpApp: E.fmtDmsSigned(ayaKpApp, 1).slice(1),
        ltcStr: (ltcSec < 0 ? '-' : '+') + E.fmtHms(Math.abs(ltcSec), 1),
        lmtStr: E.fmtHms(lmtSec, 1),
        tstStr: E.fmtHms(tstSec, 1),
        eotSec: eotSec.toFixed(1),
        solarNote, kpSystem: hKp.system, chalitSystem: hSripati.system,
        riseApp: rsApp.rise, setApp: rsApp.set, dayDurApp: rsApp.duration,
        riseGeo: rsGeo.rise, setGeo: rsGeo.set, dayDurGeo: rsGeo.duration,
        ishtApp: fmtIsht(vedicRiseApp), ishtGeo: fmtIsht(vedicRiseGeo),
        moonNakJh: `${NAKS[moNakIdx][0]} P${kpSubLords(jh.Mo).pada}`,
        panchanga: `${ diffMoSu < 180 ? 'Shukla' : 'Krishna' } ${ tithiNum === 15 ? 'Purnima' : (tithiNum === 30 ? 'Amavasya' : TITHI_NAMES[(tithiNum - 1) % 15]) } (${tithiLeftPct}% left)｜${NAKS[moNakIdx][0]} (${(nakFracLeftJh * 100).toFixed(2)}% left)｜${WEEKDAYS[weekdayIdx]}｜${YOGA_NAMES[yogaIdx]} Yoga｜${karanaName} Karana｜${ {Su:'Sun',Mo:'Moon',Ma:'Mars',Me:'Mercury',Ju:'Jupiter',Ve:'Venus',Sa:'Saturn'}[horaKey] } Hora`,
        dasaBalance: `${VIM_LORDS_EN[startLordIdx]} ${balY}Y ${balM}M ${balD}D（True Citra 剩余 ${(nakFracLeftJh * 100).toFixed(2)}%）`
      },
      d1Rows,
      outerRows,
      chalitRows,
      specialLagnas,
      arudhaD1,
      karakamsaRows,
      vargaTable,
      spVargaTable,
      arudhaVargaTable,
      outerVargaTable,
      shadbala,
      shadbalaJhora,
      friendship,
      pav, bav, bavJh, sav, savJh, pindas,
      aspectWeights: { planetary: wPlanetary, bhavMadhya: wBhavMadhya, kpCusp: wKpCusp },
      kpCusps, kpPlanets, kpRulingPlanets, kpSignificators, kpPlanetSignification,
      vimshottari,
      tribhagi,
      yogini,
      charaDasa,
      sadeSati, sadeSatiNote,
      lalKitabDasha
    };
  }


  // =========================================================================
  // Integrated Extended Vedic Modules (0.2 / 1.2.C / 1.4.A-B / 1.6.2-10 / 13.1)
  // =========================================================================
  const _VedicExt = (function () {
    'use strict';
  const SIGNS_SHORT = SIGN_S_LIST;
  const SIGNS_EN = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const P7 = ['Su','Mo','Ma','Me','Ju','Ve','Sa'];
  const P9 = ['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'];
  const P_LABEL = {
    Su: 'Sun 太阳', Mo: 'Moon 月亮', Ma: 'Mars 火星', Me: 'Mercury 水星',
    Ju: 'Jupiter 木星', Ve: 'Venus 金星', Sa: 'Saturn 土星', Ra: 'Rahu 罗睺', Ke: 'Ketu 计都'
  };
  const P_SHORT = { Su:'Sun', Mo:'Moon', Ma:'Mars', Me:'Merc', Ju:'Jup', Ve:'Ven', Sa:'Sat', Ra:'Rah', Ke:'Ket' };

  const EXALT_SIGN = { Su:0, Mo:1, Ma:9, Me:5, Ju:3, Ve:11, Sa:6, Ra:2, Ke:8 };
  const DEBIL_SIGN = { Su:6, Mo:7, Ma:3, Me:11, Ju:9, Ve:5, Sa:0, Ra:8, Ke:2 };
  const OWN_SIGNS = {
    Su:[4], Mo:[3], Ma:[0,7], Me:[2,5], Ju:[8,11], Ve:[1,6], Sa:[9,10], Ra:[10], Ke:[7]
  };
  const MOOLA_SIGN = { Su:4, Mo:1, Ma:0, Me:5, Ju:8, Ve:6, Sa:10, Ra:10, Ke:7 };
  const MOOLATRIKONA_EXT = { Su: [4,0,20], Mo: [1,3,30], Ma: [0,0,12], Me: [5,15,20], Ju: [8,0,10], Ve: [6,0,15], Sa: [10,0,20] };

  function parseSignFmt(fmt) {
    if (!fmt) return null;
    const m = String(fmt).match(/^(\S+)\s+(\d+)°(\d+)'([\d.]+)"/);
    if (!m) return null;
    const si = SIGNS_CN.indexOf(m[1].replace('座', ''));
    if (si < 0) return null;
    return si * 30 + Number(m[2]) + Number(m[3]) / 60 + Number(m[4]) / 3600;
  }

  // =========================================================================
  // 0.2 Moon syllable and solar positions
  function calcAvkahada(ctx) {
    const { moNakIdx, moPada, suSidSign, suTropSign } = ctx;
    const SYLLABLES = [
      ['Chu','Che','Cho','La'],['Li','Lu','Le','Lo'],['A','I','U','E'],['O','Va','Vi','Vu'],
      ['Ve','Vo','Ka','Ki'],['Ku','Gha','Ng','Chha'],['Ke','Ko','Ha','Hi'],['Hu','He','Ho','Da'],
      ['Di','Du','De','Do'],['Ma','Mi','Mu','Me'],['Mo','Ta','Ti','Tu'],['Te','To','Pa','Pi'],
      ['Pu','Sha','Na','Tha'],['Pe','Po','Ra','Ri'],['Ru','Re','Ro','Ta'],['Ti','Tu','Te','To'],
      ['Na','Ni','Nu','Ne'],['No','Ya','Yi','Yu'],['Ye','Yo','Bha','Bhi'],['Bhu','Dha','Pha','Dha'],
      ['Bhe','Bho','Ja','Ji'],['Ju','Je','Jo','Gha'],['Ga','Gi','Gu','Ge'],['Go','Sa','Si','Su'],
      ['Se','So','Da','Di'],['Du','Tha','Jha','Da'],['De','Do','Cha','Chi']
    ];
    const syl = SYLLABLES[moNakIdx][Math.min(3, Math.max(0, moPada - 1))];
    return [
      { lCat: 'Avkahada', lKey: 'Name Syllable（宿足音节）', lVal: `${syl}（${ctx.moNakEn} P${moPada}）` },
      { lCat: '基础对照', lKey: 'Indian / Western Sun Sign', lVal: `${SIGNS_EN[suSidSign]}（${SIGNS_CN[suSidSign]}）/ ${SIGNS_EN[suTropSign]}（${SIGNS_CN[suTropSign]}）` }
    ];
  }

  // =========================================================================
  // 1.2.C Sthira Karaka & Chara Karaka Comparison
  // =========================================================================
  function calcKarakaTable(d1Rows) {
    const defs = [
      { code: 'AK',  label: 'Atma（AK 灵魂）',      sthira: 'Sun 太阳' },
      { code: 'AmK', label: 'Amatya（AmK 事业）',   sthira: 'Mercury 水星' },
      { code: 'BK',  label: 'Bhratru（BK 兄弟/师长）', sthira: 'Mars 火星' },
      { code: 'MK',  label: 'Matru（MK 母亲）',     sthira: 'Moon 月亮' },
      { code: 'PiK', label: 'Pitru（PiK 父亲）',    sthira: 'Sun 太阳' },
      { code: 'PK',  label: 'Putra（PK 子女）',     sthira: 'Jupiter 木星' },
      { code: 'GK',  label: 'Gnati（GK 竞争/障碍）', sthira: 'Saturn 土星' },
      { code: 'DK',  label: 'Dara（DK 配偶）',      sthira: 'Venus 金星' }
    ];
    return defs.map(d => {
      const r7 = d1Rows.find(r => r.c7 === d.code);
      const r8 = d1Rows.find(r => r.c8 === d.code);
      return {
        label: d.label,
        sthira: d.sthira,
        c7: r7 ? r7.label.replace(/（.*?）/g, '').trim() : '—',
        c8: r8 ? r8.label.replace(/（.*?）/g, '').trim() : '—'
      };
    });
  }

  // =========================================================================
  // 1.4.A Vimsopaka (JHora-aligned Ra/Ke NAT_REL) & Avasthas
  // =========================================================================
  function calcVimsopakaAvasthas(ctx) {
    const { d1Rows, shadbala, shadbalaJhora, vargaSignsByPlanet, asSign, ishtGhatis } = ctx;
    const moRow0 = d1Rows.find(r => r.key === 'Mo');
    const moonNakNo = Math.floor(moRow0.jhLon / (360 / 27)) + 1;
    const ghatiCeil = Math.ceil(ishtGhatis || 1);
    const lagnaSignNo = (asSign !== undefined ? asSign : 0) + 1;
    const SHAD_W    = { 'D-1':6, 'D-2 (US)':2, 'D-3':4, 'D-9':5, 'D-12':2, 'D-30':1 };
    const SAPTA_W   = { 'D-1':5, 'D-2 (US)':2, 'D-3':3, 'D-7':1, 'D-9':2.5, 'D-12':4.5, 'D-30':2 };
    const DASA_W    = { 'D-1':3, 'D-2 (US)':1.5, 'D-3':1.5, 'D-7':1.5, 'D-9':1.5, 'D-10':1.5, 'D-12':1.5, 'D-16':1.5, 'D-30':1.5, 'D-60':5 };
    const SHODASA_W = { 'D-1':3.5, 'D-2 (US)':1, 'D-3':1, 'D-4':0.5, 'D-7':0.5, 'D-9':3, 'D-10':0.5, 'D-12':0.5, 'D-16':2, 'D-20':0.5, 'D-24':0.5, 'D-27':0.5, 'D-30':1, 'D-40':0.5, 'D-45':0.5, 'D-60':4 };

    const DASA_RANKS = ['','—','2-Paarijaata','3-Uttama','4-Gopura','5-Simhasana','6-Paravata','7-Devaloka','8-Brahmaloka','9-Iravata','10-Sridhama'];
    const SHODASA_RANKS = ['','—','2-Bhedaka','3-Kusuma','4-Nagapurusha','5-Kanduka','6-Kerala','7-Kalpavriksha','8-Chandana','9-Poornachandra','10-Uchchaisrava','11-Dhanvantari','12-Suryakanta','13-Vidruma','14-Indrasimhasana','15-Goloka','16-Srivallabha'];

    // JHora-aligned Natural Relationships (Ra: Me=0, Ke: Sa=1)
    const NAT_REL = {
      Su:{Mo:1,Ma:1,Ju:1,Me:0,Ve:-1,Sa:-1}, Mo:{Su:1,Me:1,Ma:0,Ju:0,Ve:0,Sa:0},
      Ma:{Su:1,Mo:1,Ju:1,Ve:0,Sa:0,Me:-1}, Me:{Su:1,Ve:1,Ma:0,Ju:0,Sa:0,Mo:-1},
      Ju:{Su:1,Mo:1,Ma:1,Sa:0,Me:-1,Ve:-1}, Ve:{Me:1,Sa:1,Ma:0,Ju:0,Su:-1,Mo:-1},
      Sa:{Me:1,Ve:1,Ju:0,Su:-1,Mo:-1,Ma:-1}, Ra:{Ve:1,Sa:1,Me:0,Ju:0,Su:-1,Mo:-1,Ma:-1},
      Ke:{Ve:1,Sa:1,Me:0,Ju:0,Su:-1,Mo:-1,Ma:-1}
    };

    function vargaPoints(pk, vKey) {
      const s = vargaSignsByPlanet[pk][vKey];
      if (s === undefined) return { pts: 10, vaiseshika: false };
      const isOwn = (pk !== 'Ra' && pk !== 'Ke') && (OWN_SIGNS[pk].includes(s) || RASHI_LORDS_KEY[s] === pk);
      const isExalt = EXALT_SIGN[pk] === s;
      if (isOwn) {
        return { pts: 20, vaiseshika: true };
      }
      const lord = RASHI_LORDS_KEY[s];
      const lordSign = vargaSignsByPlanet[lord][vKey];
      const dist = (lordSign - s + 12) % 12 + 1;
      const temp = [2,3,4,10,11,12].includes(dist) ? 1 : -1;
      const nat = (NAT_REL[pk] && NAT_REL[pk][lord] !== undefined) ? NAT_REL[pk][lord] : 0;
      const sum = nat + temp;
      let pts = 5;
      if (sum === 2) pts = 18;
      else if (sum === 1) pts = 15;
      else if (sum === 0) pts = 10;
      else if (sum === -1) pts = 7;
      const isNodeVais = (pk === 'Ra' && [2, 5, 10].includes(s)) || (pk === 'Ke' && [7, 8, 11].includes(s));
      return { pts, vaiseshika: (pk === 'Ra' || pk === 'Ke') ? isNodeVais : isExalt };
    }

    function calcGroup(pk, weights) {
      let score = 0, vCnt = 0;
      for (const [vk, w] of Object.entries(weights)) {
        const { pts, vaiseshika } = vargaPoints(pk, vk);
        score += (pts / 20.0) * w;
        if (vaiseshika) vCnt++;
      }
      return { score, pct: (score / 20.0) * 100.0, vCnt };
    }

    const AGES = ['Baala','Kumara','Yuva','Vriddha','Mrita'];
    const SAYANA = ['Sayana','Upavesana','Netrapani','Prakasana','Gamana','Agamana','Sabha','Aagama','Bhojana','Nrityalipsa','Kautuka','Nidra'];
    const suLon = d1Rows.find(r => r.key === 'Su').lahLon;
    const pSignMap = {};
    P9.forEach(k => {
      const r0 = d1Rows.find(r => r.key === k);
      if (r0) pSignMap[k] = Math.floor(r0.lahLon / 30);
    });

    return P9.map((pk, idx) => {
      const row = d1Rows.find(r => r.key === pk);
      const sb = shadbala[pk];
      const s = Math.floor(row.lahLon / 30);
      const deg = row.lahLon - s * 30;
      const isOdd = (s % 2 === 0);
      const ageIdx = Math.min(4, Math.floor(deg / 6));
      const age = AGES[isOdd ? ageIdx : (4 - ageIdx)];

      const d1Pts = vargaPoints(pk, 'D-1').pts;
      const d1Lord = RASHI_LORDS_KEY[s];
      const d1NatRel = (NAT_REL[pk] && NAT_REL[pk][d1Lord] !== undefined) ? NAT_REL[pk][d1Lord] : 0;
      const alertness = (OWN_SIGNS[pk].includes(s) || EXALT_SIGN[pk] === s)
        ? 'Jaagrita'
        : (d1NatRel < 0 ? 'Sushupta' : 'Swapna');

      const moods = [];
      if (EXALT_SIGN[pk] === s) moods.push('Deepta');
      if (OWN_SIGNS[pk].includes(s)) moods.push('Swastha');
      if (d1Lord !== pk) {
        if (d1Pts === 18) moods.push('Mudita');
        else if (d1Pts === 15) moods.push('Saanta');
        else if (d1Pts === 10) moods.push('Deena');
        else if (d1Pts <= 7) moods.push('Duhkhita');
      }
      if (pk !== 'Su' && pk !== 'Mo' && pk !== 'Ra' && pk !== 'Ke') {
        const distSun = Math.abs(((row.lahLon - suLon + 540) % 360) - 180);
        if (distSun < 8) {
          const hasOtherMal = ['Ma','Sa','Ra','Ke'].some(mk => mk !== pk && pSignMap[mk] === s);
          moods.push(hasOtherMal ? 'Vikala' : 'Kopita');
        }
      }
      if ([0, 4, 7, 9, 10].includes(s)) moods.push('Khala');
      if (((s - asSign + 12) % 12) === 4 && ['Su','Ma','Sa','Ra','Ke'].some(mk => mk !== pk && pSignMap[mk] === s)) {
        moods.push('Lajjita');
      }
      // Garvita (Exalted or Moolatrikona)
      const mt = MOOLATRIKONA_EXT[pk];
      if (EXALT_SIGN[pk] === s || (mt && s === mt[0] && deg >= mt[1] && deg < mt[2])) moods.push('Garvita');
      if (!moods.length) moods.push('Saanta');

      // BPHS Ch. 45 exact Sayanadi Avastha: (C * P * A + M + G + L) mod 12
      const pLonJh = row.jhLon !== undefined ? row.jhLon : row.lahLon;
      const nakNo = Math.floor(pLonJh / (360 / 27)) + 1;
      const navInRasi = Math.floor((pLonJh % 30) / (30 / 9)) + 1;
      const sayanaVal = ((nakNo * (idx + 1) * navInRasi + moonNakNo + ghatiCeil + lagnaSignNo - 1) % 12 + 12) % 12;
      const activity = SAYANA[sayanaVal];

      const g6 = calcGroup(pk, SHAD_W);
      const g7 = calcGroup(pk, SAPTA_W);
      const g10 = calcGroup(pk, DASA_W);
      const g16 = calcGroup(pk, SHODASA_W);

      let sbStr = '—', ikStr = '—';
      if (sb) {
        const pct = (sb.rupas / sb.minRupas) * 100;
        const sbJh = shadbalaJhora ? shadbalaJhora[pk] : null;
        const jhTag = sbJh ? `（古法 ${sbJh.total.toFixed(2)} / ${sbJh.rupas.toFixed(2)} / ${((sbJh.rupas / sbJh.minRupas) * 100).toFixed(2)}%）` : '';
        sbStr = `${sb.total.toFixed(2)} / ${sb.rupas.toFixed(2)} / ${pct.toFixed(2)}%${jhTag}`;
        const u = Math.max(0, Math.min(60, sb.uchcha));
        const c = Math.max(0, Math.min(60, sb.chesta));
        const ishta = Math.sqrt(u * c);
        const kashta = Math.sqrt((60 - u) * (60 - c));
        let ikJhTag = '';
        if (sbJh) {
          const cJh = Math.max(0, Math.min(60, sbJh.chesta));
          const ishtaJh = Math.sqrt(u * cJh);
          const kashtaJh = Math.sqrt((60 - u) * (60 - cJh));
          if (Math.abs(ishta - ishtaJh) >= 0.5 || Math.abs(kashta - kashtaJh) >= 0.5) {
            ikJhTag = `（古法 ${ishtaJh.toFixed(2)} / ${kashtaJh.toFixed(2)}）`;
          }
        }
        ikStr = `${ishta.toFixed(2)} / ${kashta.toFixed(2)}${ikJhTag}`;
      }
      const d10Rank = g10.vCnt >= 2 ? (DASA_RANKS[Math.min(10, g10.vCnt)] || '—') : '—';
      const d16Rank = g16.vCnt >= 2 ? (SHODASA_RANKS[Math.min(16, g16.vCnt)] || '—') : '—';

      return {
        planet: P_LABEL[pk].split(' ')[0],
        sbStr,
        ikStr,
        shadSapta: `${g6.score.toFixed(2)} (${g6.pct.toFixed(2)}%) / ${g7.score.toFixed(2)} (${g7.pct.toFixed(2)}%)`,
        dasaVarga: `${g10.score.toFixed(2)} (${g10.pct.toFixed(2)}%) ${d10Rank}`,
        shodasaVarga: `${g16.score.toFixed(2)} (${g16.pct.toFixed(2)}%) ${d16Rank}`,
        avastha: `${age} / ${alertness} / ${activity} (${moods.join(', ')})`
      };
    });
  }

  // =========================================================================
  // 1.4.B Bhava Bala (real Sripati Chalit midpoints + BPHS Moon polarity)
  // =========================================================================
  function calcBhavaBala(ctx, useJhora = false) {
    const { d1Rows, chalitRows, shadbala, shadbalaJhora, asSign } = ctx;
    const sbUse = (useJhora && shadbalaJhora) ? shadbalaJhora : shadbala;

    const p7Rows = P7.map(k => d1Rows.find(r => r.key === k));
    const suLon = p7Rows[0].lahLon;
    const moLon = p7Rows[1].lahLon;
    const moElong = ((moLon - suLon) % 360 + 360) % 360;
    const moBenefic = (moElong >= 84 && moElong <= 264);

    const rows = Array.from({ length: 12 }, (_, i) => {
      const hNum = i + 1;
      const asRow = d1Rows.find(r => r.key === 'As');
      const parsedMid = chalitRows[i] ? parseSignFmt(chalitRows[i].midFmt) : null;
      const midLon = useJhora
        ? (asRow ? (((asRow.lahLon + i * 30) % 360 + 360) % 360) : ((asSign * 30 + i * 30 + 15) % 360))
        : (parsedMid !== null ? parsedMid : ((asSign * 30 + i * 30 + 15) % 360));
      const s = Math.floor(midLon / 30);
      const deg = midLon - s * 30;
      const lordKey = RASHI_LORDS_KEY[useJhora ? (asSign + i) % 12 : s];
      const lordBala = sbUse[lordKey].total;

      let peakIdx = 0; // Nara: Ge, Vi, Li, Aq, Sg<15
      if (s === 3 || s === 11 || (s === 9 && deg >= 15)) peakIdx = 3; // Jalachara
      else if (s === 7) peakIdx = 6; // Keeta
      else if (s === 0 || s === 1 || s === 4 || (s === 8 && deg >= 15) || (s === 9 && deg < 15)) peakIdx = 9; // Chatushpada
      const dH = Math.min((i - peakIdx + 12) % 12, (peakIdx - i + 12) % 12);
      const digBala = (6 - dH) * 10.0;

      let drig = 0;
      for (const pr of p7Rows) {
        const d = sputaDrishti(midLon - pr.lahLon, pr.key);
        if (pr.key === 'Ju' || pr.key === 'Me') drig += d;
        else if (pr.key === 'Ve' || (pr.key === 'Mo' && moBenefic)) drig += d * 0.25;
        else drig -= d * 0.25;
      }
      const total = lordBala + digBala + drig;
      return { house: hNum, total, rupas: total / 60.0, lordBala, digBala, drigBala: drig, rank: 0 };
    });

    const sorted = [...rows].sort((a, b) => b.total - a.total);
    sorted.forEach((r, idx) => { r.rank = idx + 1; });
    return rows;
  }

  // =========================================================================
  // 1.6.2 - 1.6.10 Nine Dasha Systems (JHora / BPHS / Sanjay Rath rules)
  // =========================================================================
  function calcNineDashas(ctx) {
    const { birthIso, jdUt, tz = 8, moLon, moJhLon, asSign, d1Rows, specialLagnas, shadbala, addSolFn } = ctx;
    const E = global.AstroEphem;
    const jdToIsoExt = C ? (j) => C.jdToIso(j, E.revjul, tz) : (j) => {
      const r = E.revjul(j + tz / 24.0);
      return `${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
    };
    const addSol = addSolFn || ((j, yrs) => E.addSolarYears(j, yrs));
    const pSign = {}, pDeg = {};
    d1Rows.forEach(r => {
      pSign[r.key] = Math.floor(r.lahLon / 30);
      pDeg[r.key] = (r.key === 'Ra' || r.key === 'Ke') ? (30 - (r.lahLon % 30)) : (r.lahLon % 30);
    });
    const NODE_EXALT = { ...EXALT_SIGN, Ra: 2, Ke: 8 };
    const NODE_DEBIL = { ...DEBIL_SIGN, Ra: 8, Ke: 2 };

    const ODD_FOOT = new Set([0, 1, 2, 6, 7, 8]); // Ar,Ta,Ge,Li,Sc,Sg

    function rashiAspects(s) {
      const m = s % 3;
      if (m === 0) return [1,4,7,10].filter(x => x !== (s + 1) % 12);
      if (m === 1) return [0,3,6,9].filter(x => x !== (s + 11) % 12);
      return [2,5,8,11].filter(x => x !== s);
    }
    function signStrength(s) {
      const occ = P9.filter(k => pSign[k] === s).length;
      const lord = RASHI_LORDS_KEY[s];
      const aspSet = new Set([s, ...rashiAspects(s)]);
      const jaiminiBenefics = (aspSet.has(pSign.Ju) ? 1 : 0) + (aspSet.has(pSign.Me) ? 1 : 0) + (aspSet.has(pSign[lord]) ? 1 : 0);
      const mod = [1, 2, 3][s % 3];
      const oppOdd = (s % 2 !== pSign[lord] % 2) ? 1 : 0;
      return occ * 100000 + jaiminiBenefics * 10000 + oppOdd * 1000 + (pDeg[lord] || 0) * 10 + mod;
    }

    function planetDignity(p) {
      const sp = pSign[p];
      if (NODE_EXALT[p] === sp) return 3;
      if (OWN_SIGNS[p].includes(sp)) return 2;
      if (NODE_DEBIL[p] === sp) return -2;
      return 0;
    }

    function effectiveLord(s) {
      if (s !== 7 && s !== 10) {
        const lord = RASHI_LORDS_KEY[s];
        return { lord, sign: pSign[lord] };
      }
      const [p1, p2] = s === 7 ? ['Ma', 'Ke'] : ['Sa', 'Ra'];
      const s1 = pSign[p1], s2 = pSign[p2];
      if (s1 === s && s2 !== s) return { lord: p2, sign: s2 };
      if (s2 === s && s1 !== s) return { lord: p1, sign: s1 };
      const occ1 = P9.filter(k => pSign[k] === s1).length;
      const occ2 = P9.filter(k => pSign[k] === s2).length;
      if (occ1 !== occ2) return occ1 > occ2 ? { lord: p1, sign: s1 } : { lord: p2, sign: s2 };
      const d1 = planetDignity(p1), d2 = planetDignity(p2);
      if (d1 !== d2) return d1 > d2 ? { lord: p1, sign: s1 } : { lord: p2, sign: s2 };
      const m1 = [1, 2, 3][s1 % 3], m2 = [1, 2, 3][s2 % 3];
      if (m1 !== m2) return m1 > m2 ? { lord: p1, sign: s1 } : { lord: p2, sign: s2 };
      return (pDeg[p1] || 0) >= (pDeg[p2] || 0) ? { lord: p1, sign: s1 } : { lord: p2, sign: s2 };
    }
    function effectiveLordSign(s) {
      return effectiveLord(s).sign;
    }

    const rasiYrs = Array.from({ length: 12 }, (_, s) => {
      const { lord, sign: ls } = effectiveLord(s);
      if (ls === s) return 12;
      let d = ODD_FOOT.has(s) ? ((ls - s + 12) % 12) : ((s - ls + 12) % 12);
      if (d === 0) d = 12;
      if (NODE_EXALT[lord] === ls) d = Math.min(12, d + 1);
      if (NODE_DEBIL[lord] === ls) d = Math.max(0, d - 1);
      return d;
    });

    function buildRasiDashaList(seqSigns, yearsBySign, startIso, opts = {}) {
      let curJd = jdUt;
      return seqSigns.map((sIdx, idx) => {
        const fullYrs = yearsBySign[sIdx];
        const yrs = (idx === 0 && opts.firstBalanceFrac !== undefined) ? fullYrs * opts.firstBalanceFrac : fullYrs;
        const endJd = addSol(curJd, yrs, true);
        const cur = jdToIsoExt(curJd);
        const end = jdToIsoExt(endJd);
        const opp = (sIdx + 6) % 12;
        const stronger = signStrength(opp) > signStrength(sIdx) ? opp : sIdx;
        let adStart = sIdx;
        let adStep = (sIdx % 2 === 0) ? 1 : 11;
        if (opts.adMode === 'narayana') {
          adStart = effectiveLordSign(stronger);
          let adFwd = (adStart % 2 === 0);
          const hasSa = (pSign.Sa === stronger), hasKe = (pSign.Ke === stronger);
          if (hasSa && !hasKe) adFwd = true;
          else if (hasKe && !hasSa) adFwd = !adFwd;
          adStep = adFwd ? 1 : 11;
        } else if (opts.adMode === 'shoola_fwd') {
          adStart = stronger;
          adStep = 1;
        } else if (opts.adMode === 'sudasa') {
          adStart = stronger;
          let adFwd = (sIdx % 2 === 0);
          const hasSa = (pSign.Sa === stronger), hasKe = (pSign.Ke === stronger);
          if (hasSa && !hasKe) adFwd = true;
          else if (hasKe && !hasSa) adFwd = !adFwd;
          adStep = adFwd ? 1 : 11;
        } else if (opts.adMode === 'drig') {
          adStart = stronger;
          const stepMag = [1, 5, 3][stronger % 3];
          adStep = (stronger % 2 === 0) ? stepMag : (12 - stepMag);
        }
        const ads = [];
        for (let j = 0; j < 12; j++) {
          let adSign;
          if (opts.adMode === 'drig' && stronger % 3 === 2) {
            const dir = (stronger % 2 === 0) ? 1 : -1;
            adSign = (adStart + dir * ((j % 4) * 3 + Math.floor(j / 4) * 4) + 120) % 12;
          } else {
            adSign = (adStart + j * adStep) % 12;
          }
          ads.push({ sign: SIGNS_SHORT[adSign], start: jdToIsoExt(addSol(curJd, (yrs * j) / 12.0)) });
        }
        const item = { sign: SIGNS_SHORT[sIdx], signCn: SIGNS_CN[sIdx], years: Number(yrs.toFixed(2)), start: cur, end: end, ads };
        curJd = endJd;
        return item;
      });
    }

    // 1.6.2 Ashtottari Dasa
    const ASH_LORDS = ['Sun','Moon','Mars','Merc','Sat','Jup','Rah','Ven'];
    const ASH_YRS   = [6, 15, 8, 17, 10, 19, 12, 21];
    const moForAsh = moJhLon !== undefined ? moJhLon : moLon;
    const nakFloatAsh = moForAsh / (360 / 27);
    const nakIdxAsh = Math.floor(nakFloatAsh);
    const nakFracElapsedAsh = nakFloatAsh - nakIdxAsh;
    const relNak = (nakIdxAsh - 5 + 27) % 27;
    const ashGroupStarts = [0, 4, 7, 11, 14, 17, 20, 24, 27];
    let ashIdx = 0;
    for (let i = 0; i < 8; i++) {
      if (relNak >= ashGroupStarts[i] && relNak < ashGroupStarts[i + 1]) { ashIdx = i; break; }
    }
    const gSpan = ashGroupStarts[ashIdx + 1] - ashGroupStarts[ashIdx];
    const gPos = (relNak - ashGroupStarts[ashIdx]) + nakFracElapsedAsh;
    const ashElapsedFrac = gPos / gSpan;
    let ashCurJd = addSol(jdUt, -ashElapsedFrac * ASH_YRS[ashIdx], true);
    const ashtottari = [];
    for (let i = 0; i < 8; i++) {
      const idx = (ashIdx + i) % 8;
      const mdYrs = ASH_YRS[idx];
      const mdEndJd = addSol(ashCurJd, mdYrs, true);
      const ads = [];
      let accAdYrs = 0.0;
      for (let j = 0; j < 8; j++) {
        const aIdx = (idx + j) % 8;
        ads.push({ lord: ASH_LORDS[aIdx], start: jdToIsoExt(addSol(ashCurJd, accAdYrs)) });
        accAdYrs += mdYrs * (ASH_YRS[aIdx] / 108.0);
      }
      ashtottari.push({ lord: ASH_LORDS[idx], years: mdYrs, start: jdToIsoExt(ashCurJd), end: jdToIsoExt(mdEndJd), ads });
      ashCurJd = mdEndJd;
    }

    // 1.6.3 Kalachakra Dasa (JHora default 108-pada Savya/Apasavya Navamsa-stepping & per-pada AD cycle)
    const KC_YRS = [7, 16, 9, 21, 5, 9, 16, 7, 10, 4, 4, 10];
    const KC_CYCLES = [
      [0,1,2,3,4,5,6,7,8],
      [9,10,11,7,6,5,3,4,2],
      [1,0,11,10,9,8,0,1,2],
      [3,4,5,6,7,8,9,10,11],
      [7,6,5,3,4,2,1,0,11],
      [10,9,8,0,1,2,3,4,5],
      [6,7,8,9,10,11,7,6,5],
      [3,4,2,1,0,11,10,9,8]
    ];
    const KC_APA_SIGNS = [7,6,5,3,4,2,1,0,11,10,9,8]; // Sc,Li,Vi,Cn,Le,Ge,Ta,Ar,Pi,Aq,Cp,Sg
    const padaFloat108 = moForAsh / (360.0 / 108.0);
    const startPada108 = Math.floor(padaFloat108) % 108;
    const padaFracElapsed = padaFloat108 - Math.floor(padaFloat108);
    const kcPadaInfo = (p108) => {
      const p = ((p108 % 108) + 108) % 108;
      const nak = Math.floor(p / 4);
      const sav = (Math.floor(nak / 3) % 2 === 0);
      const pos12 = p % 12;
      if (sav) {
        return { isSavya: true, mdSign: pos12, adSeq: KC_CYCLES[pos12 % 8] };
      }
      const adIdx = pos12 < 8 ? (7 - pos12) : (11 - pos12);
      return { isSavya: false, mdSign: KC_APA_SIGNS[pos12], adSeq: KC_CYCLES[adIdx].slice().reverse() };
    };
    const kcStartInfo = kcPadaInfo(startPada108);
    const isSavya = kcStartInfo.isSavya;
    const dehaSign = SIGNS_SHORT[isSavya ? kcStartInfo.adSeq[0] : kcStartInfo.adSeq[8]];
    const jivaSign = SIGNS_SHORT[isSavya ? kcStartInfo.adSeq[8] : kcStartInfo.adSeq[0]];
    const kcSteps = [];
    for (let step = 0; step < 9; step++) kcSteps.push(kcPadaInfo(startPada108 + step));
    const mdSeq = kcSteps.map(x => x.mdSign);
    const paramayush = mdSeq.reduce((a, s) => a + KC_YRS[s], 0);
    // JHora default balance: proportional elapsed portion of the first Mahadasha sign
    let kcCurJd = addSol(jdUt, -padaFracElapsed * KC_YRS[mdSeq[0]], true);
    const kalachakraRows = [];
    for (let step = 0; step < 9; step++) {
      const sIdx = kcSteps[step].mdSign;
      const mdYrs = KC_YRS[sIdx];
      const mdEndJd = addSol(kcCurJd, mdYrs, true);
      const adSeq = kcSteps[step].adSeq;
      const adTot = adSeq.reduce((a, x) => a + KC_YRS[x], 0);
      const ads = [];
      let accAdYrs = 0.0;
      for (let j = 0; j < 9; j++) {
        const as = adSeq[j];
        ads.push({ sign: SIGNS_SHORT[as], start: jdToIsoExt(addSol(kcCurJd, accAdYrs)) });
        accAdYrs += mdYrs * (KC_YRS[as] / adTot);
      }
      kalachakraRows.push({ sign: SIGNS_SHORT[sIdx], years: mdYrs, start: jdToIsoExt(kcCurJd), end: jdToIsoExt(mdEndJd), ads });
      kcCurJd = mdEndJd;
    }
    const kalachakra = {
      meta: `${isSavya ? 'Savya' : 'Apasavya'}，Paramayush ${paramayush} 年，Deha: ${dehaSign} / Jiva: ${jivaSign}`,
      isSavya,
      paramayush,
      deha: dehaSign,
      jiva: jivaSign,
      cycleSigns: mdSeq.map(s => SIGNS_SHORT[s]),
      rows: kalachakraRows
    };

    // 1.6.4 Moola Dasa (stronger of Lagna / Moon / Sun anchor + universal duration formula)
    const VIM_MAP = { Su:6, Mo:10, Ma:7, Me:17, Ju:16, Ve:20, Sa:19, Ra:18, Ke:7 };
    const anchorCandidates = [asSign, pSign.Mo, pSign.Su];
    const moolaAnchor = anchorCandidates.reduce((best, s) => (signStrength(s) > signStrength(best) ? s : best), anchorCandidates[0]);
    const relH = pk => ((pSign[pk] - moolaAnchor + 12) % 12) + 1;
    const kGroup = h => ([1,4,7,10].includes(h) ? 0 : ([2,5,8,11].includes(h) ? 1 : 2));
    const gBuckets = [[], [], []];
    P9.forEach(pk => {
      gBuckets[kGroup(relH(pk))].push(pk);
    });
    const signBestDig = s => {
      let best = -99;
      for (const p of P9) {
        if (pSign[p] === s) best = Math.max(best, planetDignity(p));
      }
      return best;
    };
    gBuckets.forEach(b => b.sort((a, c) => {
      const sa = pSign[a], sc = pSign[c];
      if (sa !== sc) {
        const coA = P9.filter(x => pSign[x] === sa).length;
        const coC = P9.filter(x => pSign[x] === sc).length;
        if (coA !== coC) return coC - coA;
        const sdA = signBestDig(sa), sdC = signBestDig(sc);
        if (sdA !== sdC) return sdC - sdA;
        const ssA = signStrength(sa), ssC = signStrength(sc);
        if (ssA !== ssC) return ssC - ssA;
        return relH(a) - relH(c);
      }
      const pdA = planetDignity(a), pdC = planetDignity(c);
      if (pdA !== pdC) return pdC - pdA;
      return (pDeg[c] || 0) - (pDeg[a] || 0);
    }));
    const moolaOddAnchor = (moolaAnchor % 2 === 0);
    const secondBucket = moolaOddAnchor ? 1 : 2;
    const thirdBucket = moolaOddAnchor ? 2 : 1;
    const moolaOrder = [...gBuckets[0], ...gBuckets[secondBucket], ...gBuckets[thirdBucket]];

    const moolaYrsMap = {};
    moolaOrder.forEach(pk => {
      const ms = MOOLA_SIGN[pk];
      const ps = pSign[pk];
      let d = (ps === ms) ? 12 : (ms - ps + 12) % 12;
      if (NODE_EXALT[pk] === ps && ps !== ms) d = Math.min(12, d + 1);
      if (NODE_DEBIL[pk] === ps) d = Math.max(0, d - 1);
      let y = VIM_MAP[pk] - d;
      if (y === 0) y = VIM_MAP[pk];
      else if (y < 0) y = Math.abs(y);
      moolaYrsMap[pk] = Math.max(1, y);
    });
    const moolaTot = moolaOrder.reduce((a, k) => a + moolaYrsMap[k], 0);
    let mCurJd = jdUt;
    const moolaDasa = moolaOrder.map((pk, i) => {
      const mdYrs = moolaYrsMap[pk];
      const mdEndJd = addSol(mCurJd, mdYrs, true);
      const ads = [];
      let accAdYrs = 0.0;
      for (let j = 0; j < 9; j++) {
        const ak = moolaOrder[(i + j) % 9];
        ads.push({ lord: P_SHORT[ak], start: jdToIsoExt(addSol(mCurJd, accAdYrs)) });
        accAdYrs += mdYrs * (moolaYrsMap[ak] / moolaTot);
      }
      const row = { lord: P_SHORT[pk], years: mdYrs, start: jdToIsoExt(mCurJd), end: jdToIsoExt(mdEndJd), ads };
      mCurJd = mdEndJd;
      return row;
    });

    // 1.6.5 Narayana Dasa of D-1
    const h7Sign = (asSign + 6) % 12;
    const narStart = signStrength(h7Sign) > signStrength(asSign) ? h7Sign : asSign;
    let narForward = ODD_FOOT.has((narStart + 8) % 12);
    if (pSign.Sa === narStart && pSign.Ke !== narStart) narForward = true;
    else if (pSign.Ke === narStart && pSign.Sa !== narStart) narForward = !narForward;
    const narSeq = [];
    const narMod = narStart % 3;
    const narSaturnRegular = (pSign.Sa === narStart && pSign.Ke !== narStart);
    if (narSaturnRegular || narMod === 0) {
      for (let i = 0; i < 12; i++) narSeq.push(narForward ? (narStart + i) % 12 : (narStart - i + 12) % 12);
    } else if (narMod === 1) {
      for (let i = 0; i < 12; i++) narSeq.push(narForward ? (narStart + i * 5) % 12 : (narStart - i * 5 + 120) % 12);
    } else {
      const tStep = narForward ? 4 : -4;
      const gStep = narForward ? -3 : 3;
      for (let g = 0; g < 4; g++) {
        const base = (narStart + g * gStep + 120) % 12;
        for (let k = 0; k < 3; k++) narSeq.push((base + k * tStep + 120) % 12);
      }
    }
    const narayanaDasa = buildRasiDashaList(narSeq, rasiYrs, birthIso, { adMode: 'narayana' });

    // 1.6.6 Sudasa (JHora default: strongest sign in Kendra {1,4,7,10}, Panapara {2,5,8,11}, Apoklima {3,6,9,12} from SL; intra-group step along suDir)
    const slObj = specialLagnas.find(x => x.code === 'SL');
    const slLon = slObj ? slObj.lon : moLon;
    const slSign = Math.floor(slLon / 30);
    const slOdd = (slSign % 2 === 0);
    const slBalFrac = 1 - ((slLon % 30) / 30.0);
    let suFwd = slOdd;
    if (pSign.Sa === slSign && pSign.Ke !== slSign) suFwd = true;
    else if (pSign.Ke === slSign && pSign.Sa !== slSign) suFwd = !suFwd;
    const suDir = suFwd ? 1 : -1;
    const suSeq = [];
    for (const gBase of [0, 1, 2]) {
      const quad = [0, 3, 6, 9].map(o => (slSign + gBase + o) % 12);
      const start = quad.reduce((best, s) => (signStrength(s) > signStrength(best) ? s : best), quad[0]);
      for (let k = 0; k < 4; k++) suSeq.push((start + k * 3 * suDir + 120) % 12);
    }
    const sudasa = buildRasiDashaList(suSeq, rasiYrs, birthIso, { firstBalanceFrac: slBalFrac, adMode: 'sudasa' });

    // 1.6.7 Lagna Kendradi Rasi Dasa of D-1
    const lkStart = narStart;
    let lkFwd = (lkStart % 2 === 0);
    if (pSign.Sa === lkStart && pSign.Ke !== lkStart) lkFwd = true;
    else if (pSign.Ke === lkStart && pSign.Sa !== lkStart) lkFwd = !lkFwd;
    const lkSeq = [];
    for (const off of [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11]) {
      lkSeq.push(lkFwd ? (lkStart + off) % 12 : (lkStart - off + 12) % 12);
    }
    const lagnaKendradiDasa = buildRasiDashaList(lkSeq, rasiYrs, birthIso, { adMode: 'narayana' });

    // 1.6.8 Drigdasa of D-1
    // When H9 is Fixed (Dual Lagna), H9 already aspects H11, so the 3rd disjoint aspect block starts at H8 (H9 - 1).
    const h9Sign = (asSign + 8) % 12;
    const drigBases = h9Sign % 3 === 1
      ? [h9Sign, (h9Sign + 1) % 12, (h9Sign + 11) % 12]
      : [h9Sign, (h9Sign + 1) % 12, (h9Sign + 2) % 12];
    const drigSeq = [];
    for (const base of drigBases) {
      drigSeq.push(base);
      const fwd = (base % 3 === 1) || (base % 3 === 2 && base % 2 === 0);
      const asps = rashiAspects(base).slice().sort((a, b) => {
        const da = fwd ? (a - base + 12) % 12 : (base - a + 12) % 12;
        const db = fwd ? (b - base + 12) % 12 : (base - b + 12) % 12;
        return da - db;
      });
      for (const asp of asps) drigSeq.push(asp);
    }
    const drigYrs = Array.from({ length: 12 }, (_, s) => [7, 8, 9][s % 3]);
    const drigdasa = buildRasiDashaList(drigSeq, drigYrs, birthIso, { adMode: 'drig' });

    // 1.6.9 Shoola Dasa (always zodiacally forward)
    const shStart = narStart;
    const shSeq = Array.from({ length: 12 }, (_, i) => (shStart + i) % 12);
    const shoolaDasa = buildRasiDashaList(shSeq, Array(12).fill(9), birthIso, { adMode: 'shoola_fwd' });

    // 1.6.10 Niryana Shoola Dasa
    const h2Sign = (asSign + 1) % 12;
    const h8Sign = (asSign + 7) % 12;
    const nsStart = signStrength(h8Sign) > signStrength(h2Sign) ? h8Sign : h2Sign;
    let nsFwd = (nsStart % 2 === 0);
    if (pSign.Sa === nsStart && pSign.Ke !== nsStart) nsFwd = true;
    else if (pSign.Ke === nsStart && pSign.Sa !== nsStart) nsFwd = !nsFwd;
    const nsSeq = Array.from({ length: 12 }, (_, i) => nsFwd ? (nsStart + i) % 12 : (nsStart - i + 12) % 12);
    const nsYrs = Array.from({ length: 12 }, (_, s) => [7, 8, 9][s % 3]);
    const niryanaShoolaDasa = buildRasiDashaList(nsSeq, nsYrs, birthIso, { adMode: 'narayana' });

    return { ashtottari, kalachakra, moolaDasa, narayanaDasa, sudasa, lagnaKendradiDasa, drigdasa, shoolaDasa, niryanaShoolaDasa };
  }

  // =========================================================================
  // 13.1 Lal Kitab Planet Status
  // =========================================================================
  function calcLalKitabStatus(d1Rows) {
    return P9.map(pk => {
      const r = d1Rows.find(x => x.key === pk), h = r.house;
      return {
        planet: `${P_LABEL[pk]}${r.retro && r.retro.includes('逆') ? ' [R]' : ''}`,
        house: `H${h}`,
        lkSign: `${SIGNS_EN[h - 1]} ${SIGNS_CN[h - 1]}`,
      };
    });
  }

  function computeExtras(ctx) {
    return {
      avkahada: calcAvkahada(ctx),
      karakaTable: calcKarakaTable(ctx.d1Rows),
      vimsopakaAvasthas: calcVimsopakaAvasthas(ctx),
      bhavaBala: calcBhavaBala(ctx, false),
      bhavaBalaJhora: calcBhavaBala(ctx, true),
      ...calcNineDashas(ctx),
      lalKitabStatus: calcLalKitabStatus(ctx.d1Rows)
    };
  }

  return { computeExtras };
  })();

  global.VedicEngine = { calculate, calcVargas20, kpSubLords };
})(typeof globalThis !== 'undefined' ? globalThis : window);
