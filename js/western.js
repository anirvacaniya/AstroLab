/**
 * 02. Western Tropical & Hellenistic Astrology Module (western.js)
 * Implements all revised classical & Hellenistic algorithms:
 * - Tropical positions, speed, lat, RA, Dec, East Point (revised ecliptic Dec = +23°26'), Vertex, Prenatal Syzygy
 * - Medieval Essential Dignities (Domicile, Exaltation, Dorothean Sect Triplicity, Egyptian Terms, Chaldean Decans, Scores)
 * - Classical Receptions & Mutual Receptions, Precessed Fixed Stars
 * - Placidus, Regiomontanus, Whole Sign House Cusps & Rulerships & Interceptions
 * - Revised Hellenistic/Arabic Lots: Paulus Eros + Valens Eros (ASC+Fortune-Spirit = Aqu 06°58'18.5"), Classical Lot of Death (Saturn+H8-Moon = Tau 18°15'59.9") + modern ASC variant
 * - Natal Aspects & Declination Parallels + Hellenistic Zodiacal Releasing (360d/yr) from Spirit & Fortune with [LB]
 */
;(function (global) {
  'use strict';

  const E = global.AstroEphem;
  const C = global.AstroCommon;
  const { BODY, SIGNS_EN, SIGNS_CN, norm360, diff180, fmtDeg, fmtDmsSigned } = E;

  const EGYPTIAN_TERMS = {
    0: [[6,'木星'],[12,'金星'],[20,'水星'],[25,'火星'],[30,'土星']],
    1: [[8,'金星'],[14,'水星'],[22,'木星'],[27,'土星'],[30,'火星']],
    2: [[6,'水星'],[12,'木星'],[17,'金星'],[24,'火星'],[30,'土星']],
    3: [[7,'火星'],[13,'金星'],[19,'水星'],[26,'木星'],[30,'土星']],
    4: [[6,'木星'],[11,'金星'],[18,'土星'],[24,'水星'],[30,'火星']],
    5: [[7,'水星'],[17,'金星'],[21,'木星'],[28,'火星'],[30,'土星']],
    6: [[6,'土星'],[14,'水星'],[21,'木星'],[28,'金星'],[30,'火星']],
    7: [[7,'火星'],[11,'金星'],[19,'水星'],[24,'木星'],[30,'土星']],
    8: [[12,'木星'],[17,'金星'],[21,'水星'],[26,'土星'],[30,'火星']],
    9: [[7,'水星'],[14,'木星'],[22,'金星'],[26,'土星'],[30,'火星']],
    10:[[7,'水星'],[13,'金星'],[20,'木星'],[25,'火星'],[30,'土星']],
    11:[[12,'金星'],[16,'木星'],[19,'水星'],[28,'火星'],[30,'土星']]
  };

  const CHALDEAN_CN = ['火星','太阳','金星','水星','月亮','土星','木星'];
  const DOMICILE_CN = ['火星','金星','水星','月亮','太阳','水星','金星','火星','木星','土星','土星','木星'];
  const MODERN_DOM_CN = ['火星','金星','水星','月亮','太阳','水星','金星','冥王','木星','土星','天王','海王'];
  const DETRIMENT_CN = ['金星','火星','木星','土星','土星','木星','火星','金星','水星','月亮','太阳','水星'];
  const EXALT_CN = { 0:'太阳', 1:'月亮', 3:'木星', 5:'水星', 6:'土星', 9:'火星', 11:'金星' };
  const FALL_CN = { 0:'土星', 3:'火星', 5:'金星', 6:'太阳', 7:'月亮', 9:'木星', 11:'水星' };

  // Dorothean Triplicity [Day, Night, Participating]
  const TRIP_CN = {
    0: ['太阳','木星','土星'], // Fire
    1: ['金星','月亮','火星'], // Earth
    2: ['土星','水星','木星'], // Air
    3: ['金星','火星','月亮']  // Water
  };

  const FIXED_STARS_J2000 = [
    { name: '东次将 Vindemiatrix', bayer: 'ε Vir (2.83m)', ra: 195.54416, dec: 10.95915, nature: '土星 + 水星' },
    { name: '东上相 Porrima', bayer: 'γ Vir (2.74m)', ra: 190.41517, dec: -1.44936, nature: '水星 + 金星' },
    { name: '角宿一 Spica', bayer: 'α Vir (0.97m)', ra: 201.29825, dec: -11.16133, nature: '金星 + 火星' },
    { name: '轩辕十四 Regulus', bayer: 'α Leo (1.36m)', ra: 152.09296, dec: 11.96721, nature: '火星 + 木星' },
    { name: '心宿二 Antares', bayer: 'α Sco (1.06m)', ra: 247.35192, dec: -26.43200, nature: '火星 + 木星' },
    { name: '毕宿五 Aldebaran', bayer: 'α Tau (0.87m)', ra: 68.98016, dec: 16.50930, nature: '火星' }
  ];

  const whichHouse = C ? C.whichHouse : function (lon, cusps) {
    lon = norm360(lon);
    for (let i = 0; i < 12; i++) {
      const b = cusps[i], e = cusps[(i + 1) % 12];
      if (b < e ? (lon >= b && lon < e) : (lon >= b || lon < e)) return i + 1;
    }
    return 1;
  };

  const addDaysIso = C ? C.addDaysIso : function (isoStr, days) {
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  };

  function buildZodiacalReleasing(startSignIdx, birthIso) {
    const ZR_YEARS = [15, 8, 20, 25, 19, 20, 8, 15, 12, 27, 30, 12];
    let curStart = birthIso;
    const rows = [];
    for (let step = 0; step < 6; step++) {
      const sL1 = (startSignIdx + step) % 12;
      const yL1 = ZR_YEARS[sL1];
      const l1Days = yL1 * 360;
      const l1End = addDaysIso(curStart, l1Days);
      let rem = l1Days;
      let curD = curStart;
      let sL2 = sL1;
      let started = false;
      const l2Items = [];
      while (rem > 0) {
        let lb = '';
        if (started && sL2 === sL1) {
          sL2 = (sL1 + 6) % 12;
          lb = '[LB]';
        }
        started = true;
        const dur = ZR_YEARS[sL2] * 30;
        l2Items.push(`${SIGNS_CN[sL2]}${lb} ${curD}`);
        const take = Math.min(rem, dur);
        curD = addDaysIso(curD, take);
        rem -= take;
        sL2 = (sL2 + 1) % 12;
      }
      rows.push({ sign: SIGNS_CN[sL1], years: `${yL1}y`, range: `${curStart} ~ ${l1End}`, l2: l2Items.join(' → ') });
      curStart = l1End;
    }
    return rows;
  }

  function calculate(input) {
    if (C && C.assertSupportedDate) C.assertSupportedDate(input);
    const { year, month, day, hour, minute, second = 0, tz = 8.0, lat, lon } = input;
    const utHours = hour + minute / 60.0 + second / 3600.0 - tz;
    const jdUt = E.julday(year, month, day, utHours);

    const hP = E.houses(jdUt, lat, lon, 'P');
    const hR = E.houses(jdUt, lat, lon, 'R');
    const hW = E.houses(jdUt, lat, lon, 'W');
    const ascSign = Math.floor(hP.asc / 30.0);

    const B_LIST = [
      { key: 'Su', en: 'Sun', cn: '太阳', id: BODY.SUN },
      { key: 'Mo', en: 'Moon', cn: '月亮', id: BODY.MOON },
      { key: 'Me', en: 'Mercury', cn: '水星', id: BODY.MERCURY },
      { key: 'Ve', en: 'Venus', cn: '金星', id: BODY.VENUS },
      { key: 'Ma', en: 'Mars', cn: '火星', id: BODY.MARS },
      { key: 'Ju', en: 'Jupiter', cn: '木星', id: BODY.JUPITER },
      { key: 'Sa', en: 'Saturn', cn: '土星', id: BODY.SATURN },
      { key: 'Ur', en: 'Uranus', cn: '天王星', id: BODY.URANUS },
      { key: 'Ne', en: 'Neptune', cn: '海王星', id: BODY.NEPTUNE },
      { key: 'Pl', en: 'Pluto', cn: '冥王星', id: BODY.PLUTO },
      { key: 'TN', en: 'True Node', cn: '真北交', id: BODY.TRUE_NODE },
      { key: 'MN', en: 'Mean Node', cn: '平北交', id: BODY.MEAN_NODE },
      { key: 'ML', en: 'Mean Lilith', cn: '平黑月', id: BODY.MEAN_APOG },
      { key: 'TL', en: 'True Lilith', cn: '真黑月', id: BODY.OSCU_APOG }
    ];

    const pos = {};
    for (const b of B_LIST) pos[b.key] = E.calcBody(jdUt, b.id);

    const isDay = E.solarAltitude(jdUt, lat, lon) >= 0;
    const houseSystem = hP.system;
    const regioSystem = hR.system;

    function dignityInfo(cnName, lon, speed) {
      const s = Math.floor(lon / 30.0);
      const d = lon % 30.0;
      const termEntry = EGYPTIAN_TERMS[s].find(([lim]) => d < lim) || EGYPTIAN_TERMS[s][EGYPTIAN_TERMS[s].length - 1];
      const term = termEntry[1];
      const decan = CHALDEAN_CN[(s * 3 + Math.floor(d / 10.0)) % 7];
      const tripArr = TRIP_CN[s % 4];
      const primaryTrip = isDay ? tripArr[0] : tripArr[1];

      let score = 0;
      const tags = [];
      let hasPositive = false;
      if (DOMICILE_CN[s] === cnName) { score += 5; tags.push('入庙'); hasPositive = true; }
      if (EXALT_CN[s] === cnName) { score += 4; tags.push('耀升'); hasPositive = true; }
      if (primaryTrip === cnName) { score += 3; tags.push(isDay ? '日间主三分' : '夜间主三分'); hasPositive = true; }
      else if (tripArr.includes(cnName)) { tags.push('三分协主'); hasPositive = true; }
      if (term === cnName) { score += 2; tags.push('自界'); hasPositive = true; }
      if (decan === cnName) { score += 1; tags.push('自面'); hasPositive = true; }
      if (DETRIMENT_CN[s] === cnName) { score -= 5; tags.push('失势'); }
      if (FALL_CN[s] === cnName) { score -= 4; tags.push('落陷'); }
      if (!hasPositive && score === 0) tags.push('游走（Peregrine）');

      const elong = diff180(lon, pos.Su.lon);
      let solarCond = '—';
      if (cnName !== '太阳') {
        const orient = elong < 0 ? '东出' : '西出';
        let beam = '';
        if (Math.abs(elong) < 0.283) beam = '、日核（Cazimi）';
        else if (Math.abs(elong) < 8.5) beam = '、日光焦伤（Combust）';
        else if (Math.abs(elong) < 17.0) beam = '、日光下（Under Beams）';
        solarCond = `${orient}（距日 ${elong >= 0 ? '+' : ''}${Math.round(elong)}°）${beam}`;
      }
      return {
        term, decan,
        scoreStr: (!hasPositive && score === 0) ? '0P' : (score > 0 ? `+${score}` : String(score)),
        summary: term === cnName ? `${tags.join(' + ')}｜${decan}面` : `${tags.join(' + ')}｜${term}界｜${decan}面`,
        solarCond
      };
    }

    const planetRows = [];
    for (const b of B_LIST) {
      if (b.key === 'MN') continue; // shown in True Node remark
      const p = pos[b.key];
      const s = Math.floor(p.lon / 30.0);
      const hp = whichHouse(p.lon, hP.cusps);
      const hw = (s - ascSign + 12) % 12 + 1;
      const isClassical = ['Su','Mo','Me','Ve','Ma','Ju','Sa'].includes(b.key);
      const dig = isClassical ? dignityInfo(b.cn, p.lon, p.speed) : null;
      planetRows.push({
        key: b.key,
        name: `${b.en} ${b.cn}`,
        sign: `${SIGNS_CN[s]}座（${SIGNS_EN[s]}）`,
        degFmt: fmtDeg(p.lon, false, 1),
        speedStr: `${p.speed < 0 ? '逆' : '顺'} ${p.speed >= 0 ? '+' : ''}${p.speed.toFixed(4)}`,
        latStr: fmtDmsSigned(p.lat, 1),
        raStr: `${p.ra.toFixed(3)}°`,
        decStr: fmtDmsSigned(p.dec, 1),
        hp: `H${hp}`,
        hw: `H${hw}`,
        dignity: dig ? dig.summary : (b.key === 'TN' ? `平北交: ${fmtDeg(pos.MN.lon, true, 1)}` : '—'),
        scoreStr: dig ? dig.scoreStr : '—',
        solarCond: dig ? dig.solarCond : '—'
      });
      if (b.key === 'TN') {
        const slon = norm360(p.lon + 180.0);
        const ss = Math.floor(slon / 30.0);
        planetRows.push({
          key: 'TSN', name: 'True S.Node 真南交',
          sign: `${SIGNS_CN[ss]}座（${SIGNS_EN[ss]}）`,
          degFmt: fmtDeg(slon, false, 1),
          speedStr: `${p.speed < 0 ? '逆' : '顺'} ${p.speed >= 0 ? '+' : ''}${p.speed.toFixed(4)}`,
          latStr: '+00°00\'00.0"',
          raStr: `${norm360(p.ra + 180.0).toFixed(3)}°`,
          decStr: fmtDmsSigned(-p.dec, 1),
          hp: `H${whichHouse(slon, hP.cusps)}`,
          hw: `H${(ss - ascSign + 12) % 12 + 1}`,
          dignity: `平南交: ${fmtDeg(norm360(pos.MN.lon + 180.0), true, 1)}`
        });
      }
    }

    // Angles & Prenatal Syzygy (with revised East Point Ecliptic Dec = +23°26'!)
    const nm = E.findPrenatalNewMoon(jdUt);
    const fmtShortDec = (d) => {
      const sg = d < 0 ? '-' : '+';
      const ad = Math.abs(d);
      let deg = Math.floor(ad);
      let min = Math.round((ad - deg) * 60.0);
      if (min === 60) { deg += 1; min = 0; }
      return `${sg}${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}'`;
    };
    const epRa = norm360(hP.armc + 90.0);
    const angleRows = [
      { name: 'Ascendant 上升', lon: hP.asc, raStr: '—', decStr: fmtShortDec(hP.ascDec), hp: 'H1 宫头', hw: 'H1', note: `下降 DSC: ${fmtDeg(norm360(hP.asc + 180), true, 1)}` },
      { name: 'Midheaven 中天', lon: hP.mc, raStr: `${hP.armc.toFixed(3)}°`, decStr: fmtShortDec(hP.mcDec), hp: houseSystem === 'Equal' ? `H${whichHouse(hP.mc, hP.cusps)}` : 'H10 宫头', hw: `H${(Math.floor(hP.mc / 30) - ascSign + 12) % 12 + 1}`, note: `天底 IC: ${fmtDeg(norm360(hP.mc + 180), true, 1)}` },
      { name: 'East Point 东方点', lon: hP.eastPoint, raStr: `${epRa.toFixed(3)}°`, decStr: fmtShortDec(hP.epDec), hp: `H${whichHouse(hP.eastPoint, hP.cusps)}`, hw: `H${(Math.floor(hP.eastPoint / 30) - ascSign + 12) % 12 + 1}`, note: '黄道赤道上升点（黄纬 0°，地平赤道交点本身赤纬 0°）' },
      { name: 'Vertex 宿命点', lon: hP.vertex, raStr: '—', decStr: '—', hp: `H${whichHouse(hP.vertex, hP.cusps)}`, hw: `H${(Math.floor(hP.vertex / 30) - ascSign + 12) % 12 + 1}`, note: `反宿命点: ${fmtDeg(norm360(hP.vertex + 180), true, 1)}` },
      { name: 'Prenatal Syzygy 产前新月', lon: nm.lon, raStr: '—', decStr: '—', hp: `H${whichHouse(nm.lon, hP.cusps)}`, hw: `H${(Math.floor(nm.lon / 30) - ascSign + 12) % 12 + 1}`, note: `朔时刻: ${E.jdToLocalStr(nm.jd, 0, 0).slice(0, 16)} UTC` }
    ].map(a => {
      const s = Math.floor(a.lon / 30.0);
      return { ...a, sign: `${SIGNS_CN[s]}座（${SIGNS_EN[s]}）`, degFmt: fmtDeg(a.lon, false, 1), speedStr: '—', latStr: a.name.includes('East Point') ? '+00°00\'00.0"' : '—', dignity: a.note };
    });

    // 3 House Systems Table
    const pFly = {
      '太阳': whichHouse(pos.Su.lon, hP.cusps), '月亮': whichHouse(pos.Mo.lon, hP.cusps),
      '水星': whichHouse(pos.Me.lon, hP.cusps), '金星': whichHouse(pos.Ve.lon, hP.cusps),
      '火星': whichHouse(pos.Ma.lon, hP.cusps), '木星': whichHouse(pos.Ju.lon, hP.cusps),
      '土星': whichHouse(pos.Sa.lon, hP.cusps), '天王': whichHouse(pos.Ur.lon, hP.cusps),
      '海王': whichHouse(pos.Ne.lon, hP.cusps), '冥王': whichHouse(pos.Pl.lon, hP.cusps)
    };
    const houseRows = Array.from({ length: 12 }, (_, i) => {
      const sP = Math.floor(hP.cusps[i] / 30.0);
      const sPrev = Math.floor(hP.cusps[(i + 11) % 12] / 30.0);
      const sNext = Math.floor(hP.cusps[(i + 1) % 12] / 30.0);
      const clLord = DOMICILE_CN[sP], modLord = MODERN_DOM_CN[sP];
      const span = norm360(hP.cusps[(i + 1) % 12] - hP.cusps[i]);
      const crossed = Math.floor(((hP.cusps[i] % 30.0) + span) / 30.0);
      const notes = [];
      if (crossed >= 2) {
        const interList = [];
        for (let k = 1; k < crossed; k++) {
          const interS = (sP + k) % 12;
          interList.push(`${SIGNS_CN[interS]}劫夺（劫夺主${DOMICILE_CN[interS]}飞 H${pFly[DOMICILE_CN[interS]]}）`);
        }
        notes.push(interList.join('；'));
      }
      if (sPrev === sP) {
        notes.push(`${houseSystem} ${SIGNS_CN[sP]}座重复宫头`);
      }
      const note = notes.length ? notes.join('；') : '—';
      return {
        house: i + 1,
        placidus: fmtDeg(hP.cusps[i], true, 1),
        regio: fmtDeg(hR.cusps[i], true, 1),
        whole: `${SIGNS_CN[Math.floor(hW.cusps[i] / 30.0)]}座 00°00'`,
        clFly: `${clLord} → 飞 H${pFly[clLord]}`,
        modFly: `${modLord} → 飞 H${pFly[modLord]}`,
        note
      };
    });

    // Fixed Stars (precessed from J2000 to birth epoch)
    const eps2000 = 23.4392911 * E.DEG;
    const epochYear = 2000.0 + (jdUt - 2451545.0) / 365.25;
    const fixedStarHits = [];
    for (const st of FIXED_STARS_J2000) {
      const rRa = st.ra * E.DEG, rDec = st.dec * E.DEG;
      const x = Math.cos(rDec) * Math.cos(rRa);
      const y = Math.cos(rDec) * Math.sin(rRa) * Math.cos(eps2000) + Math.sin(rDec) * Math.sin(eps2000);
      const lonDate = norm360(Math.atan2(y, x) * E.RAD + (epochYear - 2000.0) * (50.288 / 3600.0));
      for (const b of B_LIST.slice(0, 7)) {
        const orb = Math.abs(diff180(pos[b.key].lon, lonDate));
        if (orb <= 1.6) {
          const om = Math.round(orb * 60);
          fixedStarHits.push({ star: st.name, bayer: st.bayer, starLon: fmtDeg(lonDate, true, 0).slice(0, -3), planet: `${b.cn}（${fmtDeg(pos[b.key].lon, false, 0).slice(0, -3)}）`, orb: `${Math.floor(om / 60)}°${String(om % 60).padStart(2, '0')}'`, nature: st.nature });
        }
      }
    }

    // Revised Arabic Parts / Hellenistic Lots (1.4)
    const asc = hP.asc, dsc = norm360(asc + 180.0);
    const fortune = isDay ? norm360(asc + pos.Mo.lon - pos.Su.lon) : norm360(asc + pos.Su.lon - pos.Mo.lon);
    const spirit  = isDay ? norm360(asc + pos.Su.lon - pos.Mo.lon) : norm360(asc + pos.Mo.lon - pos.Su.lon);
    const erosPaulus = isDay ? norm360(asc + pos.Ve.lon - spirit) : norm360(asc + spirit - pos.Ve.lon);
    const erosValens = isDay ? norm360(asc + spirit - fortune) : norm360(asc + fortune - spirit);
    const h2LordKey = { '火星':'Ma','金星':'Ve','水星':'Me','月亮':'Mo','太阳':'Su','木星':'Ju','土星':'Sa' }[DOMICILE_CN[Math.floor(hP.cusps[1] / 30)]];
    const h2LordKeyW = { '火星':'Ma','金星':'Ve','水星':'Me','月亮':'Mo','太阳':'Su','木星':'Ju','土星':'Sa' }[DOMICILE_CN[Math.floor(hW.cusps[1] / 30)]];
    const substP = norm360(asc + hP.cusps[1] - pos[h2LordKey].lon);
    const substW = norm360(asc + hW.cusps[1] - pos[h2LordKeyW].lon);
    const marriage = norm360(asc + dsc - pos.Ve.lon);
    // Classical Lot of Death: Saturn + H8 - Moon (plus modern ASC + H8 - Moon variant!)
    const deathClassicalP = norm360(pos.Sa.lon + hP.cusps[7] - pos.Mo.lon);
    const deathClassicalW = norm360(pos.Sa.lon + hW.cusps[7] - pos.Mo.lon);
    const deathModernP = norm360(asc + hP.cusps[7] - pos.Mo.lon);
    const sons = norm360(asc + pos.Ju.lon - pos.Mo.lon);
    const daughters = norm360(asc + pos.Ve.lon - pos.Mo.lon);

    const mkLot = (name, formula, lonVal, note) => ({
      name, formula,
      degFmt: fmtDeg(lonVal, true, 1),
      hp: `H${whichHouse(lonVal, hP.cusps)}`,
      hw: `H${(Math.floor(lonVal / 30.0) - ascSign + 12) % 12 + 1}`,
      note
    });

    const arabicLots = [
      mkLot('Lot of Fortune 福点', isDay ? 'ASC + Moon - Sun' : 'ASC + Sun - Moon', fortune, '不受分宫制宫头影响'),
      mkLot('Lot of Spirit 精神点', isDay ? 'ASC + Sun - Moon' : 'ASC + Moon - Sun', spirit, '不受分宫制宫头影响'),
      mkLot('Lot of Eros 爱神点', isDay ? 'ASC + Venus - Spirit (Paulus)' : 'ASC + Spirit - Venus (Paulus)', erosPaulus, `${isDay ? 'Valens 日间法（ASC+Spirit-Fortune）' : 'Valens 夜间法（ASC+Fortune-Spirit）'}: ${fmtDeg(erosValens, true, 1)}（H${whichHouse(erosValens, hP.cusps)}）`),
      mkLot('Lot of Substance 财富点', 'ASC + H2宫头 - H2宫主', substP, `整宫制: ${fmtDeg(substW, true, 1)}（H${(Math.floor(substW / 30.0) - ascSign + 12) % 12 + 1}）`),
      mkLot('Lot of Marriage 婚姻点', 'ASC + DSC - Venus', marriage, '不受分宫制宫头影响'),
      mkLot('Lot of Death 死亡点', 'Saturn + H8宫头 - Moon（古典标准）', deathClassicalP, `整宫制: ${fmtDeg(deathClassicalW, true, 1)}（H${(Math.floor(deathClassicalW / 30.0) - ascSign + 12) % 12 + 1}）；现代 ASC+H8-Moon 变体: ${fmtDeg(deathModernP, true, 1)}（H${whichHouse(deathModernP, hP.cusps)}）`),
      mkLot('Lot of Sons 儿子点', 'ASC + Jupiter - Moon', sons, '不受分宫制宫头影响'),
      mkLot('Lot of Daughters 女儿点', 'ASC + Venus - Moon', daughters, '不受分宫制宫头影响')
    ];

    // Natal Aspects & Declination Parallels (1.5)
    const ASP_PTS = [
      ['Sun', pos.Su.lon, pos.Su.speed, pos.Su.dec],
      ['Moon', pos.Mo.lon, pos.Mo.speed, pos.Mo.dec],
      ['Mercury', pos.Me.lon, pos.Me.speed, pos.Me.dec],
      ['Venus', pos.Ve.lon, pos.Ve.speed, pos.Ve.dec],
      ['Mars', pos.Ma.lon, pos.Ma.speed, pos.Ma.dec],
      ['Jupiter', pos.Ju.lon, pos.Ju.speed, pos.Ju.dec],
      ['Saturn', pos.Sa.lon, pos.Sa.speed, pos.Sa.dec],
      ['Uranus', pos.Ur.lon, pos.Ur.speed, pos.Ur.dec],
      ['Neptune', pos.Ne.lon, pos.Ne.speed, pos.Ne.dec],
      ['Pluto', pos.Pl.lon, pos.Pl.speed, pos.Pl.dec],
      ['True Node', pos.TN.lon, pos.TN.speed, pos.TN.dec],
      ['ASC', hP.asc, 0.0, hP.ascDec],
      ['MC', hP.mc, 0.0, hP.mcDec]
    ];
    const ASP_TYPES = [
      ['合（0°）', 0, 8.0], ['冲（180°）', 180, 8.0], ['拱（120°）', 120, 7.5],
      ['刑（90°）', 90, 7.5], ['六合（60°）', 60, 6.0], ['梅花（150°）', 150, 2.5],
      ['半刑（45°）', 45, 1.0], ['补八分（135°）', 135, 1.0], ['五分（72°）', 72, 0.5]
    ];
    const aspects = [];
    const seenAspPairs = new Set();
    for (let i = 0; i < ASP_PTS.length; i++) {
      for (let j = i + 1; j < ASP_PTS.length; j++) {
        const [n1, l1, sp1, d1] = ASP_PTS[i];
        const [n2, l2, sp2, d2] = ASP_PTS[j];
        if (n1 === 'ASC' && n2 === 'MC') continue;
        const dist = Math.abs(diff180(l2, l1));
        for (const [aname, ang, maxO] of ASP_TYPES) {
          if ((n1 === 'True Node' || n2 === 'True Node' || n2 === 'ASC' || n2 === 'MC') && ![0,60,90,120,135,150,180].includes(ang)) continue;
          const orb = Math.abs(dist - ang);
          if (orb <= maxO) {
            let ap = '—';
            if (n2 !== 'ASC' && n2 !== 'MC') {
              const distNext = Math.abs(diff180(l2 + sp2 * 0.0002, l1 + sp1 * 0.0002));
              ap = Math.abs(distNext - ang) < orb ? 'A' : 'S';
            }
            const om = Math.round(orb * 60);
            let pNote = '';
            if (n2 !== 'ASC' && n2 !== 'MC') {
              const pDiff = Math.abs(d1 - d2), cpDiff = Math.abs(d1 + d2);
              if (pDiff <= 1.0 && cpDiff <= 1.0) {
                pNote = pDiff <= cpDiff ? ` / 同纬（${pDiff.toFixed(2)}°）` : ` / 反纬（${cpDiff.toFixed(2)}°）`;
              } else if (pDiff <= 1.0) pNote = ` / 同纬（${pDiff.toFixed(2)}°）`;
              else if (cpDiff <= 1.0) pNote = ` / 反纬（${cpDiff.toFixed(2)}°）`;
            }
            seenAspPairs.add(`${n1}|${n2}`);
            aspects.push({ a: n1, b: n2, type: aname + (pNote ? (pNote.includes('同纬') ? ' / 同纬（P）' : ' / 反纬（CP）') : ''), orb: `${Math.floor(om / 60)}°${String(om % 60).padStart(2, '0')}'${pNote ? ' / ' + pNote.match(/[（(](.*)[）)]/)[1] : ''}`, ap });
          }
        }
      }
    }
    // Add standalone Declination Parallel / Contra-Parallel for all planet pairs not already in zodiacal aspect
    for (let i = 0; i < ASP_PTS.length; i++) {
      for (let j = i + 1; j < ASP_PTS.length; j++) {
        const [n1, , , d1] = ASP_PTS[i];
        const [n2, , , d2] = ASP_PTS[j];
        if (n1 === 'ASC' || n1 === 'MC' || n2 === 'ASC' || n2 === 'MC') continue;
        if (seenAspPairs.has(`${n1}|${n2}`)) continue;
        const pDiff = Math.abs(d1 - d2), cpDiff = Math.abs(d1 + d2);
        if (pDiff <= 1.0 && cpDiff <= 1.0) {
          aspects.push(pDiff <= cpDiff
            ? { a: n1, b: n2, type: '同纬（Parallel）', orb: `${pDiff.toFixed(2)}°`, ap: '—' }
            : { a: n1, b: n2, type: '反纬（Contra-Parallel）', orb: `${cpDiff.toFixed(2)}°`, ap: '—' });
        } else if (pDiff <= 1.0) {
          aspects.push({ a: n1, b: n2, type: '同纬（Parallel）', orb: `${pDiff.toFixed(2)}°`, ap: '—' });
        } else if (cpDiff <= 1.0) {
          aspects.push({ a: n1, b: n2, type: '反纬（Contra-Parallel）', orb: `${cpDiff.toFixed(2)}°`, ap: '—' });
        }
      }
    }

    // 1.5.2 Classical Moiety Wide-Orb & Mean Node Supplementary Aspects
    const MOIETIES = { Sun: 15.0, Moon: 12.0, Saturn: 9.0, Jupiter: 9.0, Mars: 7.5, Venus: 7.0, Mercury: 7.0 };
    const moietyAspects = [];
    const CL7 = ASP_PTS.slice(0, 7);
    for (let i = 0; i < CL7.length; i++) {
      for (let j = i + 1; j < CL7.length; j++) {
        const [n1, l1, sp1] = CL7[i], [n2, l2, sp2] = CL7[j];
        const dist = Math.abs(diff180(l2, l1));
        const maxM = (MOIETIES[n1] + MOIETIES[n2]) / 2.0;
        for (const [aname, ang, stdO] of [['合（0°）',0,8.0],['冲（180°）',180,8.0],['拱（120°）',120,7.5],['刑（90°）',90,7.5],['六合（60°）',60,6.0]]) {
          const orb = Math.abs(dist - ang);
          if (orb > stdO && orb <= maxM) {
            const distNext = Math.abs(diff180(l2 + sp2 * 0.0002, l1 + sp1 * 0.0002));
            const ap = Math.abs(distNext - ang) < orb ? 'A' : 'S';
            const om = Math.round(orb * 60);
            moietyAspects.push({
              a: n1, b: n2, type: aname,
              exact: E.fmtDmsSigned(dist, 1).slice(1),
              orb: `${Math.floor(om / 60)}°${String(om % 60).padStart(2, '0')}'`,
              ap, note: `古典光环均分容许度 ${maxM.toFixed(1)}°`
            });
          }
        }
      }
    }
    const mnAscDist = Math.abs(diff180(pos.MN.lon, hP.asc));
    for (const [aname, ang] of [['合（0°）',0],['冲（180°）',180],['拱（120°）',120],['刑（90°）',90],['六合（60°）',60]]) {
      const orb = Math.abs(mnAscDist - ang);
      if (orb <= 6.0) {
        const om = Math.round(orb * 60);
        moietyAspects.push({
          a: 'Mean Node', b: 'ASC', type: aname,
          exact: E.fmtDmsSigned(mnAscDist, 1).slice(1),
          orb: `${Math.floor(om / 60)}°${String(om % 60).padStart(2, '0')}'`,
          ap: '—', note: `平北交（${fmtDeg(pos.MN.lon, false, 0)}）口径对照`
        });
      }
    }

    // 1.2.2 Classical Receptions & Mutual Receptions across 7 Classical Planets
    const CL7_DEFS = B_LIST.slice(0, 7);
    function dignitiesAt(lon) {
      const s = Math.floor(lon / 30.0), d = lon % 30.0;
      const tripArr = TRIP_CN[s % 4];
      return {
        signCn: SIGNS_CN[s],
        dom: DOMICILE_CN[s],
        exalt: EXALT_CN[s] || null,
        trip: isDay ? tripArr[0] : tripArr[1],
        term: (EGYPTIAN_TERMS[s].find(([lim]) => d < lim) || EGYPTIAN_TERMS[s][EGYPTIAN_TERMS[s].length - 1])[1],
        decan: CHALDEAN_CN[(s * 3 + Math.floor(d / 10.0)) % 7]
      };
    }
    function receptionWays(hostCn, guestLon) {
      const dg = dignitiesAt(guestLon);
      const ways = [];
      if (dg.dom === hostCn) ways.push('入庙');
      if (dg.exalt === hostCn) ways.push('耀升');
      if (dg.trip === hostCn) ways.push(isDay ? '日间主三分' : '夜间主三分');
      if (dg.term === hostCn) ways.push('埃及界');
      if (dg.decan === hostCn) ways.push('面');
      return { signCn: dg.signCn, ways };
    }
    const receptions = [];
    for (let i = 0; i < CL7_DEFS.length; i++) {
      for (let j = i + 1; j < CL7_DEFS.length; j++) {
        const p1 = CL7_DEFS[i], p2 = CL7_DEFS[j];
        const r12 = receptionWays(p1.cn, pos[p2.key].lon); // p1 receives p2
        const r21 = receptionWays(p2.cn, pos[p1.key].lon); // p2 receives p1
        const isPtolemaic = (x) => /^(合|冲|拱|刑|六合)(?:[（( ]|$)/.test(x.type);
        const asp = aspects.find(x => isPtolemaic(x) && ((x.a === p1.en && x.b === p2.en) || (x.a === p2.en && x.b === p1.en)));
        const aspStr = asp ? `${asp.ap === 'A' ? '入' : (asp.ap === 'S' ? '出' : '')}${asp.type.split(/[（( ]/)[0]}（${asp.orb.split(' ')[0]}）` : '无托勒密主相位';
        if ((r12.ways.includes('入庙') || r12.ways.includes('耀升')) && (r21.ways.includes('入庙') || r21.ways.includes('耀升'))) {
          const w1 = r21.ways.join('+'), w2 = r12.ways.join('+');
          receptions.push({
            type: w1 === w2 ? `互容（${w1}）` : `互容（${w1} ↔ ${w2}）`,
            pair: `${p1.cn} ↔ ${p2.cn}`,
            basis: `${p1.cn}落${r21.signCn}（${p2.cn}${r21.ways.join('+')}）；${p2.cn}落${r12.signCn}（${p1.cn}${r12.ways.join('+')}）`,
            aspect: aspStr
          });
        } else {
          if (r12.ways.includes('入庙') || r12.ways.includes('耀升') || r12.ways.length >= 2) {
            receptions.push({
              type: `单向接纳（${r12.ways.length >= 3 ? '三重' : r12.ways.join('+')}）`,
              pair: `${p1.cn}接纳${p2.cn}`,
              basis: `${p2.cn}落${r12.signCn}（${p1.cn}${r12.ways.join(' + ')}）`,
              aspect: aspStr
            });
          }
          if (r21.ways.includes('入庙') || r21.ways.includes('耀升') || r21.ways.length >= 2) {
            receptions.push({
              type: `单向接纳（${r21.ways.length >= 3 ? '三重' : r21.ways.join('+')}）`,
              pair: `${p2.cn}接纳${p1.cn}`,
              basis: `${p1.cn}落${r21.signCn}（${p2.cn}${r21.ways.join(' + ')}）`,
              aspect: aspStr
            });
          }
        }
      }
    }

    // Zodiacal Releasing (1.6)
    const birthIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const zrSpirit = buildZodiacalReleasing(Math.floor(spirit / 30.0), birthIso);
    const zrFortune = buildZodiacalReleasing(Math.floor(fortune / 30.0), birthIso);


    // 1.1.2 Modern Asteroids (Keplerian J2000 osculating elements)
    const AST_ELEMENTS = [
      { name: 'Chiron 凯龙星', epoch: 2451545.0, a: 13.648, e: 0.3792, i: 6.935, Om: 209.38, w: 339.60, M0: 27.7252,  n: 0.019550 },
      { name: 'Ceres 谷神星',  epoch: 2451545.0, a: 2.7664, e: 0.0789, i: 10.583, Om: 80.494, w: 73.921, M0: 6.0249,   n: 0.214132 },
      { name: 'Pallas 智神星', epoch: 2451545.0, a: 2.7722, e: 0.2305, i: 34.846, Om: 173.198, w: 310.264, M0: 353.1777, n: 0.213461 },
      { name: 'Juno 婚神星',   epoch: 2451545.0, a: 2.6683, e: 0.2579, i: 12.972, Om: 170.130, w: 248.060, M0: 240.3094, n: 0.226056 },
      { name: 'Vesta 灶神星',  epoch: 2451545.0, a: 2.3615, e: 0.0890, i: 7.134, Om: 103.952, w: 149.840, M0: 340.8547, n: 0.271589 }
    ];
    function calcAsteroidLon(jdU, el) {
      const jdEt = jdU + E.deltaTSec(jdU) / 86400.0;
      const T = (jdEt - 2451545.0) / 36525.0;
      const M = E.norm360(el.M0 + el.n * (jdEt - el.epoch)) * E.DEG;
      let Ean = M + el.e * Math.sin(M);
      for (let k = 0; k < 8; k++) Ean -= (Ean - el.e * Math.sin(Ean) - M) / (1 - el.e * Math.cos(Ean));
      const xv = el.a * (Math.cos(Ean) - el.e);
      const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(Ean);
      const v = Math.atan2(yv, xv), r = Math.hypot(xv, yv);
      const Om = el.Om * E.DEG, w = el.w * E.DEG, inc = el.i * E.DEG;
      const u = v + w;
      const xh = r * (Math.cos(Om) * Math.cos(u) - Math.sin(Om) * Math.sin(u) * Math.cos(inc));
      const yh = r * (Math.sin(Om) * Math.cos(u) + Math.cos(Om) * Math.sin(u) * Math.cos(inc));
      const sunT = E.calcBody(jdU, E.BODY.SUN, { truePos: true });
      const R = 1.00014 - 0.01671 * Math.cos((357.52911 + 35999.05029 * T) * E.DEG);
      const lSun = (sunT.tropLon - 1.396971 * T) * E.DEG;
      const xe = -R * Math.cos(lSun), ye = -R * Math.sin(lSun);
      const lonJ2000 = E.norm360(Math.atan2(yh - ye, xh - xe) * E.RAD);
      const prec = 1.396971278 * T + 0.000308889 * T * T;
      const { nutLon } = E.eclNut(jdU);
      return E.norm360(lonJ2000 + prec + nutLon);
    }
    const asteroidRows = AST_ELEMENTS.map(el => {
      const lon = calcAsteroidLon(jdUt, el);
      const spd = E.diff180(calcAsteroidLon(jdUt + 0.5, el), calcAsteroidLon(jdUt - 0.5, el));
      const s = Math.floor(lon / 30.0);
      const dIn = lon - s * 30.0;
      let sRoll = s;
      let dd = Math.floor(dIn);
      let mm = Math.round((dIn - dd) * 60.0);
      if (mm === 60) { dd += 1; mm = 0; }
      if (dd >= 30) { dd -= 30; sRoll = (sRoll + 1) % 12; }
      const degMin = `${String(dd).padStart(2, '0')}°${String(mm).padStart(2, '0')}'`;
      return {
        name: el.name,
        sign: `${SIGNS_CN[sRoll]}座（${SIGNS_EN[sRoll]}）`,
        degMin,
        retro: spd < 0 ? '逆' : '顺',
        hp: `H${whichHouse(lon, hP.cusps)}`,
        hw: `H${(sRoll - ascSign + 12) % 12 + 1}`,
        note: `日速 ${spd >= 0 ? '+' : ''}${spd.toFixed(3)}°/d`
      };
    });

    // 1.2.1 Classical 7 Planets Essential Score & Placidus House Rulerships/Exaltations
    const cuspSigns = hP.cusps.map(c => Math.floor(c / 30.0));
    const EXALT_SIGN_OF = { '太阳': 0, '月亮': 1, '木星': 3, '水星': 5, '土星': 6, '火星': 9, '金星': 11 };
    const classical7Rows = planetRows.slice(0, 7).map(p => {
      const cn = p.name.split(' ')[1] || p.name;
      const domH = [];
      for (let i = 0; i < 12; i++) {
        if (DOMICILE_CN[cuspSigns[i]] === cn) domH.push(`H${i + 1}`);
      }
      const exSign = EXALT_SIGN_OF[cn];
      const exH = [];
      for (let i = 0; i < 12; i++) {
        if (cuspSigns[i] === exSign) exH.push(`H${i + 1}`);
      }
      return {
        name: p.name,
        degFmt: p.degFmt,
        scoreStr: p.scoreStr,
        solarCond: p.solarCond,
        domHouses: domH.length ? domH.join(', ') : `—（${SIGNS_CN[DOMICILE_CN.indexOf(cn)]}劫夺）`,
        exaltHouses: exH.length ? exH.join(', ') : `—（${SIGNS_CN[exSign]}劫夺）`
      };
    });

    return {
      houseSystem, regioSystem,
      houseNote: [
        houseSystem !== 'Placidus' ? `主分宫已回退至 ${houseSystem}` : '',
        regioSystem !== 'Regiomontanus' ? `对照分宫已回退至 ${regioSystem}` : '',
        hP.reversed ? '高纬地平交点已按黄经方向调整' : ''
      ].filter(Boolean).join(' · '),
      sect: isDay ? '日间盘（Day Chart）' : '夜间盘（Night Chart）',
      planetRows,
      angleRows,
      asteroidRows,
      classical7Rows,
      receptions,
      houseRows,
      fixedStarHits,
      arabicLots,
      aspects,
      moietyAspects,
      zrSpirit: { lotFmt: fmtDeg(spirit, true, 1), rows: zrSpirit },
      zrFortune: { lotFmt: fmtDeg(fortune, true, 1), rows: zrFortune }
    };
  }

  global.WesternEngine = { calculate };
})(typeof globalThis !== 'undefined' ? globalThis : window);
