/**
 * 05. Qi Zheng Si Yu / Guo Lao Xing Zong Module (qizheng.js)
 * Implements all《果老星宗》《钦定历象考成》& Moira algorithms:
 * - Ming Palace & Degree, Dual Shen Palace (太阴安身 + 遇酉安身), Four Angles, Day/Night 向明/背曜
 * - 11 Bodies (Sun..Saturn + Ascending/Descending Nodes Old/New + Mean/True YueBei + ZiQi)
 * - Dynamic Precessed Qing《钦定历象考成》/ Moira 28 Lunar Mansions from J2000 Determinative Stars
 * -《张果星宗》Ten-Stem Transformed Stars (十干变曜), GanZhi Stars, SanYuan JingWei (incl. 地元禄 note), 12 Palaces ShenSha
 * - DongWei BaiLiuXian 12 Limits (106y) + Full 106-Year Mansion-Crossing & Natal Aspect Integrator + XiaoXian Table
 */
;(function (global) {
  'use strict';

  const E = global.AstroEphem;
  const C = global.AstroCommon;
  const { BODY, norm360, diff180 } = E;

  // Tropical Zodiac index 0..11 (Ari..Pis) -> Chinese Ecliptic Palace (戌..亥,逆地支)
  const GONGS = ['戌（白羊）','酉（金牛）','申（双子）','未（巨蟹）','午（狮子）','巳（处女）','辰（天秤）','卯（天蝎）','寅（射手）','丑（摩羯）','子（水瓶）','亥（双鱼）'];
  const GONG_SHORT = ['戌','酉','申','未','午','巳','辰','卯','寅','丑','子','亥'];
  const GONG_LORDS = ['火','金','水','月','日','水','金','火','木','土','土','木'];
  const HOUSE_NAMES = ['命宫','财帛','兄弟','田宅','男女','奴仆','妻妾','疾厄','迁移','官禄','福德','相貌'];

  const STEMS = C ? C.STEMS : ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const BRANCHES = C ? C.BRANCHES : ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const GZ60 = C ? C.GZ60 : Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);

  // Qing《钦定历象考成》/ Moira 28 Lunar Mansion Determinative Stars (J2000 RA h,m,s, Dec sign,d,m,s, Element)
  const QING_STARS_J2000 = [
    ['角木','木',13,25,11.58,-1,11,9,40.8],
    ['亢金','金',14,12,53.74,-1,10,16,25.3],
    ['氐土','土',14,50,52.71,-1,16,2,30.4],
    ['房日','日',15,58,51.11,-1,26,6,50.8],
    ['心月','月',16,21,11.32,-1,25,35,34.1],
    ['尾火','火',16,51,52.23,-1,38,2,50.6],
    ['箕水','水',18,5,48.50,-1,30,25,26.7],
    ['斗木','木',18,45,39.35,-1,26,59,26.8],
    ['牛金','金',20,21,0.67,-1,14,46,53.0],
    ['女土','土',20,47,40.55,-1,9,29,44.8],
    ['虚日','日',21,31,33.53,-1,5,34,16.2],
    ['危月','月',22,5,47.04,-1,0,19,11.5],
    ['室火','火',23,4,45.65,1,15,12,19.0],
    ['壁水','水',0,13,14.15,1,15,11,0.9],
    ['奎木','木',0,47,20.33,1,24,16,2.3],
    ['娄金','金',1,54,38.41,1,20,48,28.9],
    ['胃土','土',2,43,27.11,1,27,42,25.7],
    ['昴日','日',3,44,52.54,1,24,6,48.0],
    ['毕月','月',4,28,37.00,1,19,10,49.5],
    ['觜火','火',5,35,8.28,1,9,56,3.0],
    ['参水','水',5,40,45.53,-1,1,56,33.3],
    ['井木','木',6,22,57.63,1,22,30,48.9],
    ['鬼金','金',8,31,35.73,1,18,5,39.9],
    ['柳土','土',8,37,39.37,1,5,42,13.6],
    ['星日','日',9,27,35.24,-1,8,39,31.0],
    ['张月','月',9,51,28.69,-1,14,50,47.8],
    ['翼火','火',10,59,46.46,-1,18,17,55.6],
    ['轸水','水',12,15,48.37,-1,17,32,30.9]
  ];

  function buildMansions(jdUt) {
    const eps2000 = 23.4392911 * E.DEG;
    const epochYr = 2000.0 + (jdUt - 2451545.0) / 365.25;
    const prec = (epochYr - 2000.0) * (50.288 / 3600.0);
    const stars = QING_STARS_J2000.map(([name, lord, rh, rm, rs, ds, dd, dm, dsec]) => {
      const ra = (rh + rm / 60 + rs / 3600) * 15.0 * E.DEG;
      const dec = ds * (dd + dm / 60 + dsec / 3600) * E.DEG;
      const x = Math.cos(dec) * Math.cos(ra);
      const y = Math.cos(dec) * Math.sin(ra) * Math.cos(eps2000) + Math.sin(dec) * Math.sin(eps2000);
      return { name, lord, startLon: norm360(Math.atan2(y, x) * E.RAD + prec) };
    });
    for (let i = 0; i < 28; i++) {
      stars[i].endLon = stars[(i + 1) % 28].startLon;
      stars[i].width = norm360(stars[i].endLon - stars[i].startLon);
    }
    return stars;
  }

  function locateMansion(lon, mansions) {
    lon = norm360(lon);
    for (let i = 0; i < 28; i++) {
      const m = mansions[i];
      const inSpan = m.startLon < m.endLon ? (lon >= m.startLon && lon < m.endLon) : (lon >= m.startLon || lon < m.endLon);
      if (inSpan) {
        const deg = norm360(lon - m.startLon);
        let d = Math.floor(deg), min = Math.round((deg - d) * 60);
        if (min === 60) { d += 1; min = 0; }
        return { ...m, idx: i, deg, fmt: `${m.name} ${String(d).padStart(2, '0')}°${String(min).padStart(2, '0')}'（${m.lord}）`, shortFmt: `${m.name} ${String(d).padStart(2, '0')}°${String(min).padStart(2, '0')}'` };
      }
    }
    return { name: '?', lord: '?', deg: 0, fmt: '—', shortFmt: '—' };
  }

  function fmtGong(lon, decimals = 1) {
    lon = norm360(lon);
    let g = Math.floor(lon / 30.0);
    let rem = lon - g * 30.0;
    let d = Math.floor(rem);
    let mf = (rem - d) * 60.0;
    if (decimals === 0) {
      let m = Math.round(mf);
      if (m === 60) { m = 0; d += 1; }
      if (d === 30) { d = 0; g = (g + 1) % 12; }
      return `${GONG_SHORT[g]}宫 ${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'`;
    }
    let m = Math.floor(mf);
    let s = Math.round((mf - m) * 60.0 * 10) / 10.0;
    if (s >= 60) { s -= 60; m += 1; }
    if (m >= 60) { m -= 60; d += 1; }
    if (d >= 30) { d -= 30; g = (g + 1) % 12; }
    return `${GONGS[g]} ${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"`;
  }

  //《张果星宗》Ten-Stem BianYao table: [禄,暗,福,耗,荫,贵,刑,印,囚,权]
  const TEN_BIANYAO = {
    '甲': ['火','孛','木','金','土','月','水','气','计','罗'],
    '乙': ['孛','木','金','土','月','水','气','计','罗','火'],
    '丙': ['木','金','土','月','水','气','计','罗','火','孛'],
    '丁': ['金','土','月','水','气','计','罗','火','孛','木'],
    '戊': ['土','月','水','气','计','罗','火','孛','木','金'],
    '己': ['月','水','气','计','罗','火','孛','木','金','土'],
    '庚': ['水','气','计','罗','火','孛','木','金','土','月'],
    '辛': ['气','计','罗','火','孛','木','金','土','月','水'],
    '壬': ['计','罗','火','孛','木','金','土','月','水','气'],
    '癸': ['罗','火','孛','木','金','土','月','水','气','计']
  };
  const BIANYAO_TITLES = [
    ['天禄（禄主）','管官禄宫'], ['天暗','管相貌宫'], ['天福','管财帛·福德·迁移'],
    ['天耗','管兄弟宫'], ['天荫','管妻妾宫'], ['天贵','管男女宫'],
    ['天刑','管奴仆宫'], ['天印','管田宅宫'], ['天囚','管疾厄宫'], ['天权','管命宫']
  ];
  const FULL_PLANET_NAME = { '日':'太阳','月':'太阴','水':'水星','金':'金星','火':'火星','木':'木星','土':'土星','气':'紫气','孛':'月孛','计':'计都','罗':'罗睺' };

  function calculate(input) {
    if (C && C.assertSupportedDate) C.assertSupportedDate(input);
    const { year, month, day, hour, minute = 0, second = 0, tz = 8.0, lat = 35.0, lon = tz * 15.0 } = input;
    const utHours = hour + minute / 60.0 + second / 3600.0 - tz;
    const jdUt = E.julday(year, month, day, utHours);

    // Solar year by Lichun for Year Stem-Branch
    let qzYear = year;
    if (month <= 2) {
      const lichunJd = E.findSolarTerm(E.julday(year, 2, 4, 0), 315.0);
      if (jdUt < lichunJd) qzYear = year - 1;
    }
    const yGzIdx = (qzYear - 4 + 6000) % 60;
    const yGz = GZ60[yGzIdx];
    const yStem = yGz[0], yBranch = yGz[1];
    const ySi = yGzIdx % 10, yBi = yGzIdx % 12;

    const eotSec = E.equationOfTimeSec(jdUt);
    const ltcSec = E.longTimeCorrectionSec(lon, tz);
    const tstSec = hour * 3600.0 + minute * 60.0 + second + ltcSec + eotSec;
    const tstDayShift = Math.floor(tstSec / 86400.0);
    const tstHr = (((tstSec % 86400.0) + 86400.0) % 86400.0) / 3600.0;
    const ziShift = tstHr >= 23 ? 1 : 0;
    const hBi = Math.floor(((Math.floor(tstHr) + 1) % 24) / 2);
    const adjDate = E.revjul(Math.floor(E.julday(year, month, day, 12.0) + 0.5) + tstDayShift + ziShift);
    const _lun = E.solarToLunar(adjDate.year, adjDate.month, adjDate.day);

    const hP = E.houses(jdUt, lat, lon, 'P');
    const mansions = buildMansions(jdUt);

    const mingGongIdx = Math.floor(hP.asc / 30.0); // 0=戌..3=未..11=亥
    const mingXiu = locateMansion(hP.asc, mansions);
    const mcXiu = locateMansion(hP.mc, mansions);

    // 11 Bodies
    const ziQiLon = norm360(230.5 + 0.0352003219 * (jdUt - 2442485.166667));
    const su = E.calcBody(jdUt, BODY.SUN);
    const mo = E.calcBody(jdUt, BODY.MOON);
    const me = E.calcBody(jdUt, BODY.MERCURY);
    const ve = E.calcBody(jdUt, BODY.VENUS);
    const ma = E.calcBody(jdUt, BODY.MARS);
    const ju = E.calcBody(jdUt, BODY.JUPITER);
    const sa = E.calcBody(jdUt, BODY.SATURN);
    const tn = E.calcBody(jdUt, BODY.TRUE_NODE);
    const mn = E.calcBody(jdUt, BODY.MEAN_NODE);
    const ml = E.calcBody(jdUt, BODY.MEAN_APOG);
    const tl = E.calcBody(jdUt, BODY.OSCU_APOG);

    const moonGongIdx = Math.floor(mo.lon / 30.0);
    // 遇酉安身法：太阴所在支起生时(hBi)，顺数至酉(9)！
    const moonBrIdx = (10 - moonGongIdx + 12) % 12; // gongIdx 0=戌(10), 1=酉(9), ..., 9=丑(1)
    const yuYouBrIdx = (moonBrIdx + (9 - hBi + 12) % 12) % 12;
    const yuYouGongIdx = (10 - yuYouBrIdx + 12) % 12;

    const isDay = E.solarAltitude(jdUt, lat, lon) >= 0;

    const houseOfGong = (gIdx) => {
      const hOffset = (gIdx - mingGongIdx + 12) % 12;
      return `${HOUSE_NAMES[hOffset]}（${GONG_LORDS[gIdx]}）`;
    };

    const motionTag = (spd, sunLon, bodyLon, fastThresh) => {
      const comb = Math.abs(diff180(bodyLon, sunLon)) < 6.5 ? '合伏·' : '';
      if (Math.abs(spd) < 0.01) return comb + (spd >= 0 ? '顺留' : '逆留');
      if (spd < 0) return comb + '逆行';
      return comb + (fastThresh && spd > fastThresh ? '顺疾' : '顺行');
    };
    const RAW_11 = [
      { short: '日', name: '太阳 日', lon: su.lon, lat: su.lat, speed: su.speed, motion: `常行（${su.speed >= 0 ? '+' : ''}${su.speed.toFixed(4)}°/d）` },
      { short: '月', name: '太阴 月', lon: mo.lon, lat: mo.lat, speed: mo.speed, motion: `常行（${mo.speed >= 0 ? '+' : ''}${mo.speed.toFixed(4)}°/d）` },
      { short: '水', name: '水星 辰星', lon: me.lon, lat: me.lat, speed: me.speed, motion: `${Math.abs(diff180(me.lon, su.lon)) < 8.5 ? '合伏·' : ''}${me.speed < 0 ? '逆行' : (me.speed > 1.3 ? '顺疾' : '顺行')}（${me.speed >= 0 ? '+' : ''}${me.speed.toFixed(4)}°/d）` },
      { short: '金', name: '金星 太白', lon: ve.lon, lat: ve.lat, speed: ve.speed, motion: `${motionTag(ve.speed, su.lon, ve.lon, 1.1)}（${ve.speed >= 0 ? '+' : ''}${ve.speed.toFixed(4)}°/d）` },
      { short: '火', name: '火星 荧惑', lon: ma.lon, lat: ma.lat, speed: ma.speed, motion: `${motionTag(ma.speed, su.lon, ma.lon, 0.7)}（${ma.speed >= 0 ? '+' : ''}${ma.speed.toFixed(4)}°/d）` },
      { short: '木', name: '木星 岁星', lon: ju.lon, lat: ju.lat, speed: ju.speed, motion: `${motionTag(ju.speed, su.lon, ju.lon, 0)}（${ju.speed >= 0 ? '+' : ''}${ju.speed.toFixed(4)}°/d）` },
      { short: '土', name: '土星 镇星', lon: sa.lon, lat: sa.lat, speed: sa.speed, motion: `${motionTag(sa.speed, su.lon, sa.lon, 0)}（${sa.speed >= 0 ? '+' : ''}${sa.speed.toFixed(4)}°/d）` },
      { short: '计', name: '升交点 北交', lon: tn.lon, lat: 0, speed: tn.speed, motion: `${tn.speed >= 0 ? '顺行' : '逆行'}（平交点 ${fmtGong(mn.lon, 0)}）` },
      { short: '罗', name: '降交点 南交', lon: norm360(tn.lon + 180), lat: 0, speed: tn.speed, motion: `${tn.speed >= 0 ? '顺行' : '逆行'}（平交点 ${fmtGong(norm360(mn.lon + 180), 0)}）` },
      { short: '孛', name: '月孛 水余', lon: ml.lon, lat: null, speed: ml.speed, motion: `顺行（真孛 ${fmtGong(tl.lon, 0)} ${locateMansion(tl.lon, mansions).shortFmt}）` },
      { short: '气', name: '紫气 木余', lon: ziQiLon, lat: null, speed: 0.0352, motion: '顺行（恒速 +0.0352°/d，28年周天）' }
    ];

    const byKey = {};
    const bodies11 = RAW_11.map(b => {
      const gIdx = Math.floor(b.lon / 30.0);
      const xiu = locateMansion(b.lon, mansions);
      const xiangMing = isDay ? ['日','木','土','水','气','计'].includes(b.short) : ['月','火','金','罗'].includes(b.short);
      const row = {
        ...b,
        gongIdx: gIdx,
        gongFmt: fmtGong(b.lon, 1),
        shortGongFmt: fmtGong(b.lon, 0),
        houseStr: houseOfGong(gIdx),
        xiuFmt: xiu.fmt,
        shortXiu: xiu.shortFmt,
        latStr: b.lat === null ? '—' : `${b.lat >= 0 ? '+' : ''}${b.lat.toFixed(2)}°`,
        sectStr: xiangMing ? (isDay ? '昼生向明' : '夜生向明') : (isDay ? '昼生背曜' : '夜生背曜')
      };
      byKey[b.short] = row;
      return row;
    });

    // Ten-Stem BianYao + GanZhi + SanYuan JingWei Table (1.3.A, incl. revised 地元禄 lineage note!)
    const bianArr = TEN_BIANYAO[yStem];
    const fmtPosOf = (pShort) => {
      const pObj = byKey[pShort];
      if (pShort === '计' && byKey['罗']) {
        const opp = byKey['罗'];
        return `旧法北交 ${pObj.shortGongFmt}（${pObj.houseStr.split('（')[0]}） / 新法南交 ${opp.shortGongFmt}（${opp.houseStr.split('（')[0]}）`;
      }
      if (pShort === '罗' && byKey['计']) {
        const opp = byKey['计'];
        return `旧法南交 ${pObj.shortGongFmt}（${pObj.houseStr.split('（')[0]}） / 新法北交 ${opp.shortGongFmt}（${opp.houseStr.split('（')[0]}）`;
      }
      if (pShort === '孛' && pObj.motion && pObj.motion.includes('真孛')) {
        const m = pObj.motion.match(/真孛\s*([^）]+)/);
        if (m) return `平孛 ${pObj.houseStr.split('（')[0]} ${pObj.shortGongFmt} / 真孛 ${m[1].trim()}`;
      }
      return `${pObj.houseStr.split('（')[0]} ${pObj.shortGongFmt} · ${pObj.shortXiu}`;
    };
    const bianYaoRows = bianArr.map((pShort, idx) => ({
      cat: '十干变曜',
      title: BIANYAO_TITLES[idx][0],
      duty: BIANYAO_TITLES[idx][1],
      planet: FULL_PLANET_NAME[pShort],
      assignments: [{ planet: pShort, role: BIANYAO_TITLES[idx][0].replace(/（.*?）/g, '') }],
      pos: fmtPosOf(pShort),
      basis: `《张果星宗》${yStem}干第${idx + 1}变曜`
    }));

    // GanZhi & SanYuan JingWei stars
    const wuHuDun = C ? C.wuHuDun : (si, br) => STEMS[(((si % 5) * 2 + 2) + (br - 2 + 12) % 12) % 10] + BRANCHES[br];
    const mingBrIdx = (10 - mingGongIdx + 12) % 12;
    const mingGz = wuHuDun(ySi, mingBrIdx);
    const guanGongIdx = (mingGongIdx + 9) % 12;
    const guanBrIdx = (10 - guanGongIdx + 12) % 12;
    const guanGz = wuHuDun(ySi, guanBrIdx);
    const oppMingLord = GONG_LORDS[(mingGongIdx + 6) % 12];
    const KE_MING = { '甲':'木','乙':'月','丙':'火','丁':'火','戊':'土','己':'月','庚':'金','辛':'水','壬':'水','癸':'木' }[yStem];
    const WEN_XING = { '甲':'罗','乙':'计','丙':'金','丁':'火','戊':'金','己':'气','庚':'木','辛':'孛','壬':'气','癸':'金' }[yStem];
    const KUI_XING = { '甲':'月','乙':'水','丙':'罗','丁':'计','戊':'火','己':'金','庚':'土','辛':'日','壬':'木','癸':'孛' }[yStem];
    const GUAN_XING = { '甲':'月','乙':'水','丙':'罗','丁':'计','戊':'孛','己':'金','庚':'土','辛':'日','壬':'木','癸':'火' }[yStem];
    const YIN_XING = { '甲':'木','乙':'日','丙':'火','丁':'月','戊':'土','己':'罗','庚':'金','辛':'计','壬':'水','癸':'孛' }[yStem];
    const CUI_GUAN = { '甲':'日','乙':'金','丙':'水','丁':'罗','戊':'木','己':'土','庚':'火','辛':'计','壬':'月','癸':'孛' }[yStem];
    const LU_SHEN  = { '甲':'木','乙':'火','丙':'计','丁':'罗','戊':'土','己':'金','庚':'水','辛':'月','壬':'日','癸':'气' }[yStem];
    const XI_SHEN  = { '甲':'金','乙':'土','丙':'火','丁':'水','戊':'月','己':'日','庚':'木','辛':'罗','壬':'计','癸':'孛' }[yStem];
    const JUE_XING = { '子':'火','丑':'水','寅':'木','卯':'金','辰':'土','巳':'日','午':'水','未':'月','申':'金','酉':'火','戌':'土','亥':'木' }[yBranch];
    const _mLun = _lun.lunarMonth;
    const _mBrEarly = (_mLun + 1) % 12;
    const _hBr = hBi;
    // Canonical 《果老星宗》斗杓: 月建起子顺至生时
    const _douShaoBr = (_mBrEarly + _hBr) % 12;
    const _zhuShouBr = [10,9,8,7,6,5,4,3,2,1,0,11][(_mLun - 1) % 12];
    const _zhiNanStr = ['土·计','土·计','火·罗','火·罗','金','金','水·孛','水·孛','木·气','木·气','日·月','日·月'][(_mLun - 1) % 12];
    const _tianMaP = ({ '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水' }[guanGz[0]]) || '金';
    const _zhuJiaMa = '巳酉丑'.includes(yBranch) ? '计水' : ('申子辰'.includes(yBranch) ? '火木' : ('寅午戌'.includes(yBranch) ? '金土' : '日月'));
    const tianYuanP = TEN_BIANYAO[mingGz[0]][0];
    // 卦气逆推地元禄：纳甲八宫支起生年干逆数至命支
    const BA_GONG_BR = { '甲':0,'壬':0,'乙':7,'癸':7,'丙':4,'戊':4,'丁':9,'己':6,'庚':2,'辛':5 }[yStem];
    const diYuanStem = STEMS[(ySi + (BA_GONG_BR - mingBrIdx + 12) % 12) % 10];
    const STEM_ELEM_P = { '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水' };
    const diYuanP = STEM_ELEM_P[diYuanStem];
    const diYuanAlt = TEN_BIANYAO[diYuanStem][0];
    const KE_STEM_P = { '甲':'金','乙':'金','丙':'水','丁':'水','戊':'木','己':'木','庚':'火','辛':'火','壬':'土','癸':'土' };
    const renYuanP = KE_STEM_P[guanGz[0]];
    const zhiYuanStem = STEMS[(ySi + (mingBrIdx - BA_GONG_BR + 12) % 12) % 10];
    const HE_STEM = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
    const juZhuP = TEN_BIANYAO[HE_STEM[zhiYuanStem]][0];
    const fmtPairPos = (p1, p2) => p1 === p2 ? fmtPosOf(p1) : `${p1}：${fmtPosOf(p1)} / ${p2}：${fmtPosOf(p2)}`;

    bianYaoRows.push(
      { cat: '干支诸星', title: '科名 / 文星', duty: '功名声望 / 文章', planet: KE_MING === WEN_XING ? FULL_PLANET_NAME[KE_MING] : `${FULL_PLANET_NAME[KE_MING]} / ${FULL_PLANET_NAME[WEN_XING]}`, assignments: [{ planet: KE_MING, role: '科名' }, { planet: WEN_XING, role: '文星' }], pos: fmtPairPos(KE_MING, WEN_XING), basis: `${yStem}年科名·文星诀` },
      { cat: '干支诸星', title: '科甲', duty: '登科甲第（对命宫主）', planet: FULL_PLANET_NAME[oppMingLord], assignments: [{ planet: oppMingLord, role: '科甲' }], pos: fmtPosOf(oppMingLord), basis: '科甲之星对命宫' },
      { cat: '干支诸星', title: '魁星 / 官星', duty: '科魁 / 辅君政事', planet: KUI_XING === GUAN_XING ? FULL_PLANET_NAME[KUI_XING] : `${FULL_PLANET_NAME[KUI_XING]} / ${FULL_PLANET_NAME[GUAN_XING]}`, assignments: [{ planet: KUI_XING, role: '魁星' }, { planet: GUAN_XING, role: '官星' }], pos: fmtPairPos(KUI_XING, GUAN_XING), basis: `${yStem}年魁星·官星诀` },
      { cat: '干支诸星', title: '印星', duty: '执掌信玺', planet: FULL_PLANET_NAME[YIN_XING], assignments: [{ planet: YIN_XING, role: '印星' }], pos: fmtPosOf(YIN_XING), basis: `${yStem}年印星诀` },
      { cat: '干支诸星', title: '催官 / 禄神', duty: '迁擢荐举 / 正俸禄', planet: CUI_GUAN === LU_SHEN ? FULL_PLANET_NAME[CUI_GUAN] : `${FULL_PLANET_NAME[CUI_GUAN]} / ${FULL_PLANET_NAME[LU_SHEN]}`, assignments: [{ planet: CUI_GUAN, role: '催官' }, { planet: LU_SHEN, role: '禄神' }], pos: fmtPairPos(CUI_GUAN, LU_SHEN), basis: `${yStem}年催官·禄神诀` },
      { cat: '干支诸星', title: '喜神 / 爵星', duty: '财喜婚姻 / 进爵', planet: XI_SHEN === JUE_XING ? FULL_PLANET_NAME[XI_SHEN] : `${FULL_PLANET_NAME[XI_SHEN]} / ${FULL_PLANET_NAME[JUE_XING]}`, assignments: [{ planet: XI_SHEN, role: '喜神' }, { planet: JUE_XING, role: '爵星' }], pos: fmtPairPos(XI_SHEN, JUE_XING), basis: `${yStem}年喜神·${yBranch}年爵星诀` },
      { cat: '三元经纬', title: '天元禄 / 职元', duty: '命位遁禄 / 职分', planet: FULL_PLANET_NAME[tianYuanP], assignments: [{ planet: tianYuanP, role: '天元禄 / 职元' }], pos: fmtPosOf(tianYuanP), basis: `五虎遁命宫得 ${mingGz}，${mingGz[0]}化${FULL_PLANET_NAME[tianYuanP]}` },
      { cat: '三元经纬', title: '地元禄 / 地纬', duty: '卦气逆命 / 命支神', planet: FULL_PLANET_NAME[diYuanP], assignments: [{ planet: diYuanP, role: '地元禄 / 地纬' }], pos: fmtPosOf(diYuanP), basis: `卦气起${yStem}逆至${BRANCHES[mingBrIdx]}得 ${diYuanStem}（本气取${FULL_PLANET_NAME[diYuanP]}${diYuanAlt !== diYuanP ? `；《星宗》十干化禄异法“${diYuanStem}人${FULL_PLANET_NAME[diYuanAlt]}”亦兼参${ diYuanAlt }` : ''}）` },
      { cat: '三元经纬', title: '人元禄 / 天经', duty: '官禄受克 / 命干神', planet: FULL_PLANET_NAME[renYuanP], assignments: [{ planet: renYuanP, role: '人元禄 / 天经' }], pos: fmtPosOf(renYuanP), basis: `五虎遁官禄得 ${guanGz}，克${guanGz[0]}者为${FULL_PLANET_NAME[renYuanP]}` },
      { cat: '三元经纬', title: '局主', duty: '职元六合干化禄', planet: FULL_PLANET_NAME[juZhuP], assignments: [{ planet: juZhuP, role: '局主' }], pos: fmtPosOf(juZhuP), basis: `职元干 ${zhiYuanStem} 与 ${HE_STEM[zhiYuanStem]} 合，化${FULL_PLANET_NAME[juZhuP]}` },
      { cat: '三元经纬', title: '果老天马 / 地驿', duty: '升迁驰驿', planet: `${FULL_PLANET_NAME[_tianMaP]}（诸家法：${_zhuJiaMa}）`, assignments: [{ planet: _tianMaP, role: '果老天马 / 地驿' }], pos: fmtPosOf(_tianMaP), basis: `果老法：官禄 ${guanGz} 禄马所临五行；诸家法：${yBranch}年${_zhuJiaMa}` },
      { cat: '时令宫神', title: '斗杓 / 注受 / 值难', duty: '北斗柄 / 阴注阳受 / 月难', planet: `斗杓 ${BRANCHES[_douShaoBr]}｜注受 ${BRANCHES[_zhuShouBr]}｜值难 ${_zhiNanStr}`, assignments: [], pos: `${HOUSE_NAMES[(10 - _douShaoBr - mingGongIdx + 24) % 12]} ${BRANCHES[_douShaoBr]} / ${HOUSE_NAMES[(10 - _zhuShouBr - mingGongIdx + 24) % 12]} ${BRANCHES[_zhuShouBr]}`, basis: `农历${_mLun}月建${BRANCHES[_mBrEarly]}起时得斗杓 ${BRANCHES[_douShaoBr]}；注受 ${BRANCHES[_zhuShouBr]}；月难 ${_zhiNanStr}` }
    );

    // 12 Palaces ShenSha Table (1.3.B)
    const SUI_QIAN = ['岁驾（太岁）','天空（晦气）','地雌（丧门）','贯索（勾神）','官符（五鬼）','小耗','大耗（岁破）','暴败（龙德）','天雄（白虎）','天德（福星）','吊客（天狗）','病符（陌越）'];
    const MA_QIAN = ['将星','攀鞍','驿马','六害','华盖','劫煞','灾煞','天煞','指背','咸池（桃花）','月煞','亡神'];
    const jiangStart = '申子辰'.includes(yBranch) ? 0 : ('寅午戌'.includes(yBranch) ? 6 : ('巳酉丑'.includes(yBranch) ? 9 : 3));

    const palace12Rows = Array.from({ length: 12 }, (_, hOff) => {
      const gIdx = (mingGongIdx + hOff) % 12;
      const brIdx = (10 - gIdx + 12) % 12;
      const gz = wuHuDun(ySi, brIdx);
      return {
        gong: GONGS[gIdx],
        house: `${HOUSE_NAMES[hOff]}（${GONG_LORDS[gIdx]}）`,
        gz,
        suiQian: SUI_QIAN[(brIdx - yBi + 12) % 12],
        maQian: MA_QIAN[(brIdx - jiangStart + 12) % 12]
      };
    });

    // DongWei BaiLiuXian (1.4.A & 1.4.B: 106-year full integrator!)
    const mingDegInGong = hP.asc % 30.0;
    // First limit years by mingDegInGong: <=10 -> 11y, 10..20 -> 15y, >20 -> 19.5y (total H1 + H12 = 25.5y!)
    const h1Yrs = mingDegInGong <= 10.0 ? 11.0 : (mingDegInGong <= 20.0 ? 15.0 : 19.5);
    const h12Yrs = 25.5 - h1Yrs;
    const FIXED_YRS = [h1Yrs, 10, 11, 15, 8, 7, 11, 4.5, 4.5, 4.5, 5, h12Yrs];

    const fmtDegInGong = (lonVal) => {
      const totalMin = Math.min(1799, Math.floor((norm360(lonVal) % 30) * 60 + 1e-9));
      const dd = Math.floor(totalMin / 60), mm = totalMin % 60;
      return `${String(dd).padStart(2, '0')}°${String(mm).padStart(2, '0')}'`;
    };
    const fmtShortStar = (b) => {
      const stTag = (!['计','罗','孛','气','日','月'].includes(b.short)) ? (b.speed < -0.005 ? '（逆）' : (Math.abs(b.speed) < 0.01 ? '（留）' : '')) : '';
      return `${b.short} ${fmtDegInGong(b.lon)}${stTag}`;
    };
    const tlGongIdx = Math.floor(tl.lon / 30.0);
    const tlShortStr = `真孛 ${fmtDegInGong(tl.lon)}`;
    const mingDegShort = fmtDegInGong(hP.asc);
    const listStarsInGong = (idxG) => {
      const arr = bodies11.filter(b => b.gongIdx === idxG).map(fmtShortStar);
      if (idxG === tlGongIdx) arr.push(tlShortStr);
      if (idxG === mingGongIdx) arr.unshift(`命度 ${mingDegShort}`);
      return arr;
    };
    const formatGuardOpp = (gIdx) => `守：${listStarsInGong(gIdx).join('、') || '无'}｜冲：${listStarsInGong((gIdx + 6) % 12).join('、') || '无'}`;

    let accAge = 0.0;
    const dongWeiLimits = FIXED_YRS.map((yrs, idx) => {
      const gIdx = (mingGongIdx - idx + 12) % 12; // clockwise in earthly branches = decreasing tropical sign index!
      const startAge = accAge;
      const endAge = accAge + yrs;
      accAge = endAge;
      const startDeg = idx === 0 ? mingDegInGong : 30.0;
      const endDeg = idx === 11 ? mingDegInGong : 0.0;
      const spanDeg = startDeg - endDeg;
      const speed = spanDeg / yrs;
      const sIso = E.jdToLocalStr(jdUt + startAge * 365.2425, tz, 0).slice(0, 10);
      const eIso = E.jdToLocalStr(jdUt + endAge * 365.2425, tz, 0).slice(0, 10);
      const nextGIdx = (gIdx - 1 + 12) % 12;
      const mDmStr = fmtDegInGong(hP.asc);
      return {
        step: `第${['一','二','三','四','五','六','七','八','九','十','十一','十二'][idx]}限`,
        house: `${HOUSE_NAMES[(12 - idx) % 12]}限`,
        gong: `${GONGS[gIdx]}（${GONG_LORDS[gIdx]}）`,
        gIdx,
        yrs,
        startAge, endAge,
        ageStr: `${startAge} ~ ${endAge}`,
        dateStr: `${sIso} ~ ${eIso}`,
        spanStr: `${GONG_SHORT[gIdx]} ${startDeg.toFixed(2)}° → ${endDeg.toFixed(2)}° (${speed.toFixed(3)}°/y)`,
        liangTianChi: `${GONG_SHORT[gIdx]} ${mDmStr} → ${GONG_SHORT[nextGIdx]} ${mDmStr}`,
        guardOpp: formatGuardOpp(gIdx),
        startLon: gIdx * 30.0 + startDeg,
        endLon: gIdx * 30.0 + endDeg
      };
    });

    // Integrate all Mansion Crossings & Natal Aspects (0°, 180°, 120°, 90°) across all 12 DongWei Limits!
    const NATAL_TARGETS = [
      { name: '太阳', lon: su.lon },
      { name: '太阴（身）', lon: mo.lon },
      { name: '水星', lon: me.lon },
      { name: '金星', lon: ve.lon },
      { name: '火星', lon: ma.lon },
      { name: '木星', lon: ju.lon },
      { name: '土星', lon: sa.lon },
      { name: '罗计交点', lon: tn.lon, isNode: true },
      { name: '平月孛', lon: ml.lon },
      { name: '真月孛', lon: tl.lon },
      { name: '紫气', lon: ziQiLon }
    ];

    const dongWeiEvents = [];
    for (const lim of dongWeiLimits) {
      const segHigh = lim.startLon;
      const segLow = lim.endLon;
      const localEvs = [];

      // 1) Mansion boundary crossings inside (segLow, segHigh)
      for (let i = 0; i < 28; i++) {
        const bLon = mansions[i].startLon;
        if (bLon > segLow + 1e-4 && bLon < segHigh - 1e-4) {
          const prevM = mansions[(i + 27) % 28];
          let wD = Math.floor(prevM.width), wM = Math.round((prevM.width - wD) * 60);
          if (wM === 60) { wD += 1; wM = 0; }
          localEvs.push({
            lon: bLon,
            xiuStr: `${prevM.name} ${String(wD).padStart(2, '0')}°${String(wM).padStart(2, '0')}'（${prevM.lord}）`,
            desc: `【过宿交界】退离 ${mansions[i].name} 初度，逆入 ${prevM.name} 末度（度主转 ${prevM.lord}）`
          });
        }
      }

      const segSpan = segHigh - segLow;
      if (segSpan < 1e-6) continue;
      // 2) Exact degree aspects to Natal 11 bodies inside [segLow, segHigh)
      for (const nt of NATAL_TARGETS) {
        const tDegInSign = nt.lon % 30.0;
        const candLon = lim.gIdx * 30.0 + tDegInSign;
        if (candLon >= segLow - 1e-4 && candLon <= segHigh + 1e-4) {
          // Avoid self-start at birth age 0
          const frac = (segHigh - candLon) / segSpan;
          const age = lim.startAge + frac * lim.yrs;
          if (age < 0.2) continue;
          const diffSigns = Math.round(Math.abs(diff180(candLon, nt.lon)) / 30.0);
          if (nt.isNode) {
            if (diffSigns === 0) localEvs.push({ lon: candLon, desc: '【顶度 0° / 对度 180°】正守升交点兼冲降交点' });
            else if (diffSigns === 6) localEvs.push({ lon: candLon, desc: '【顶度 0° / 对度 180°】正守降交点兼冲升交点' });
            else if (diffSigns === 3) localEvs.push({ lon: candLon, desc: '【四正 90°】四正刑照罗计交点轴线' });
            else if (diffSigns === 4 || diffSigns === 2) {
              const dAsc = Math.round(Math.abs(diff180(candLon, nt.lon)) / 30.0);
              if (dAsc === 4) localEvs.push({ lon: candLon, desc: '【三方 120°】三合拱会升交点（六合降交点）' });
              else localEvs.push({ lon: candLon, desc: '【三方 120°】三合拱会降交点（六合升交点）' });
            }
          } else {
            const gTarget = GONGS[Math.floor(nt.lon / 30.0)].slice(0, 1) + '宫';
            if (diffSigns === 0) localEvs.push({ lon: candLon, desc: `【当宫顶度 0°】正躔本命 ${nt.name} 原守度（${gTarget}）` });
            else if (diffSigns === 6) localEvs.push({ lon: candLon, desc: `【对宫冲度 180°】正冲对宫本命 ${nt.name}（${gTarget}）` });
            else if (diffSigns === 4) localEvs.push({ lon: candLon, desc: `【三合拱度 120°】三方拱会本命 ${nt.name}（${gTarget}）` });
            else if (diffSigns === 3) localEvs.push({ lon: candLon, desc: `【四正刑度 90°】四正刑照本命 ${nt.name}（${gTarget}）` });
          }
        }
      }

      // Sort descending by longitude (since limit moves retrograde 30° -> 0°!)
      localEvs.sort((a, b) => b.lon - a.lon);
      for (const ev of localEvs) {
        const frac = (segHigh - ev.lon) / segSpan;
        const age = lim.startAge + frac * lim.yrs;
        const evJd = jdUt + age * 365.2425;
        const ym = E.jdToLocalStr(evJd, tz, 0).slice(0, 7);
        const evDegStr = fmtDegInGong(ev.lon);
        const xiuStr = ev.xiuStr || locateMansion(ev.lon, mansions).fmt;
        dongWeiEvents.push({
          limit: `${lim.step}·${lim.house.slice(0, 2)}[${GONG_SHORT[lim.gIdx]}]`,
          ym,
          age: age.toFixed(1),
          degStr: `${GONG_SHORT[lim.gIdx]}宫 ${evDegStr}`,
          xiuStr,
          desc: ev.desc
        });
      }
    }

    // 1.4.C GuoLao XiaoXian & TaiSui 12-Palace Cycle Table (1-96虚岁)
    const xiaoXianTable = Array.from({ length: 12 }, (_, step) => {
      const gIdx = (mingGongIdx + step) % 12; // 逆数地支 = 顺黄道宫次
      const brIdx = (10 - gIdx + 12) % 12;
      const xxAges = [];
      for (let k = 0; k < 8; k++) {
        const va = step + 1 + k * 12;
        const yr = qzYear + va - 1;
        xxAges.push(`${va}岁（${yr}${BRANCHES[(yBi + va - 1) % 12]}）`);
      }
      const tsYrs = [];
      const firstTsOff = (brIdx - yBi + 12) % 12;
      for (let k = 0; k < 8; k++) {
        const yr = qzYear + firstTsOff + k * 12;
        tsYrs.push(`${yr}（${BRANCHES[brIdx]}）`);
      }
      return {
        gong: GONGS[gIdx],
        house: `${HOUSE_NAMES[step]}（${GONG_LORDS[gIdx]}）`,
        stars: formatGuardOpp(gIdx),
        xxList: xxAges.join(', '),
        tsList: tsYrs.join(', ')
      };
    });


    // House rulers and co-located bodies.
    const shortMap = { '太阳 日':'日', '太阴 月':'月', '水星 辰星':'水', '金星 太白':'金', '火星 荧惑':'火', '木星 岁星':'木', '土星 镇星':'土', '升交点 北交':'计', '降交点 南交':'罗', '月孛 水余':'孛', '紫气 木余':'气' };
    const bianByShort = {};
    bianYaoRows.forEach(r => {
      for (const a of (r.assignments || [])) {
        if (!bianByShort[a.planet]) bianByShort[a.planet] = [];
        bianByShort[a.planet].push(a.role);
      }
    });
    // Map each planet to the Acquired Houses it rules in this chart
    const ruledHousesByShort = {};
    palace12Rows.forEach(r => {
      const m = r.house.match(/^(.+?)（(.)）$/);
      if (m) {
        const hName = m[1], lord = m[2], br = r.gong[0];
        if (!ruledHousesByShort[lord]) ruledHousesByShort[lord] = [];
        ruledHousesByShort[lord].push(`${hName}（${br}${lord}）`);
      }
    });

    bodies11.forEach(b => {
      const sk = shortMap[b.name] || b.short;
      const roles = [];
      if (sk === mingXiu.lord) roles.push(`命度主（${mingXiu.name}）`);
      if (sk === '月') roles.push('身星');
      if (sk === '日') roles.push('父星');
      if (ruledHousesByShort[sk] && ruledHousesByShort[sk].length) roles.push(`掌${ruledHousesByShort[sk].join('·')}`);
      const coStars = bodies11.filter(o => o !== b && o.gongIdx === b.gongIdx).map(o => o.short);
      if (coStars.length) roles.push(`与${coStars.join('、')}同宫`);
      const byList = bianByShort[sk] || [];
      if (byList.length) roles.push(`${yStem}年化${byList.join('、')}`);
      b.huaYaoStr = roles.join('；') || '—';
    });

    // Enrich 1.3.B palace12Rows with 《张果星宗》禄刃贵人卦气空孤诸煞 (shaStr)
    const LU_BR = { '甲':2,'乙':3,'丙':5,'丁':6,'戊':5,'己':6,'庚':8,'辛':9,'壬':11,'癸':0 }[yStem];
    const REN_BR = { '甲':3,'乙':4,'丙':6,'丁':7,'戊':6,'己':7,'庚':9,'辛':10,'壬':0,'癸':1 }[yStem];
    const FEIREN_BR = (REN_BR + 6) % 12;
    const TIANCHU_BR = { '甲':5,'乙':6,'丙':5,'丁':6,'戊':8,'己':9,'庚':11,'辛':0,'壬':2,'癸':3 }[yStem];
    const GUOYIN_BR = { '甲':10,'乙':11,'丙':1,'丁':2,'戊':1,'己':2,'庚':4,'辛':5,'壬':7,'癸':8 }[yStem];
    const WENCHANG_BR = { '甲':5,'乙':6,'丙':8,'丁':9,'戊':8,'己':9,'庚':11,'辛':0,'壬':2,'癸':3 }[yStem];
    const ZHOU_GUI = { '甲':1,'戊':1,'庚':1,'乙':0,'己':0,'丙':11,'丁':11,'壬':3,'癸':3,'辛':6 }[yStem];
    const YE_GUI = { '甲':7,'戊':7,'庚':7,'乙':8,'己':8,'丙':9,'丁':9,'壬':5,'癸':5,'辛':2 }[yStem];
    const GUCHEN_BR = [2,2,5,5,5,8,8,8,11,11,11,2][yBi];
    const GUASU_BR = [10,10,1,1,1,4,4,4,7,7,7,10][yBi];
    const xunStart = (yBi - ySi + 12) % 12;
    const kong1 = (xunStart + 10) % 12, kong2 = (xunStart + 11) % 12;
    const xunWangBr = (ySi % 2 === 1) ? kong2 : kong1; // 阴年亡后支(酉), 阳年亡前支
    const suiDianBr = (yBi + ySi) % 12; // 太岁起甲顺至年干
    const mBr = (_lun.lunarMonth + 1) % 12;
    const yueLianBr = (8 + (_lun.lunarMonth - 1)) % 12;
    const douShaoBr = _douShaoBr;
    const mingBr = (10 - mingGongIdx + 12) % 12;
    const shenBr = (10 - moonGongIdx + 12) % 12;
    const yuyouBr = (10 - yuYouGongIdx + 12) % 12;

    palace12Rows.forEach(r => {
      const brIdx = BRANCHES.indexOf(r.gong[0]);
      const tags = [];
      if (brIdx === mingBr) tags.push('立命宫');
      if (brIdx === shenBr) tags.push('太阴身宫');
      if (brIdx === yuyouBr) tags.push('《三辰通载》身宫');
      if (brIdx === LU_BR) tags.push(`禄勋（${yStem}岁禄）`);
      if (brIdx === REN_BR) tags.push(`${ySi % 2 === 1 ? '阴刃' : '羊刃'}（${yStem}刃）`);
      if (brIdx === FEIREN_BR) tags.push('飞刃');
      if (brIdx === TIANCHU_BR) tags.push('天厨');
      if (brIdx === ZHOU_GUI) tags.push('天乙贵人（昼贵）');
      if (brIdx === YE_GUI) tags.push('玉堂贵人（夜贵）');
      if (brIdx === WENCHANG_BR) tags.push('文昌宫');
      if (brIdx === GUOYIN_BR) tags.push('国印');
      if (brIdx === BA_GONG_BR) tags.push(`八宫卦气（${yStem}）`);
      if (brIdx === suiDianBr) tags.push('岁殿');
      const _mJieBr = '寅午戌'.includes(BRANCHES[mBr]) ? 5 : ('申子辰'.includes(BRANCHES[mBr]) ? 11 : ('巳酉丑'.includes(BRANCHES[mBr]) ? 2 : 8));
      const _diHaoBr = (mBr + 3) % 12;
      const _yueShaBr = (mBr + 2) % 12;
      const _yueFuBr = (mBr + 4) % 12;
      const _deShaBr = [5, 1, 9][yBi % 3];
      const _tianHaoBr = (mBr + 6) % 12;
      if (brIdx === mBr) tags.push('月建宫');
      if (brIdx === yueLianBr) tags.push('月廉');
      if (brIdx === _tianHaoBr) tags.push('天耗');
      if (brIdx === _mJieBr) tags.push('月劫煞');
      if (brIdx === _zhuShouBr) tags.push('注受');
      if (brIdx === _yueFuBr) tags.push('月符');
      if (brIdx === _deShaBr) tags.push('的杀（破碎）');
      if (brIdx === _diHaoBr) tags.push(`地耗（${_lun.lunarMonth}月${BRANCHES[_diHaoBr]}）`);
      if (brIdx === _yueShaBr) tags.push(`月煞（${_lun.lunarMonth}月${BRANCHES[_yueShaBr]}）`);
      if (brIdx === douShaoBr) tags.push('斗杓');
      const _guXuGuBr = (kong1 + 6) % 12;
      const _guXuXuBr = (kong2 + 6) % 12;
      const _tlGuaStemIdx = isDay ? ((ySi + (mingBr - BA_GONG_BR + 12) % 12) % 10) : ((ySi - (BA_GONG_BR - mingBr + 12) % 12 + 20) % 10);
      const _tlGuaStem = STEMS[_tlGuaStemIdx];
      const _tlGuaLuBr = { '甲':2,'乙':3,'丙':5,'丁':6,'戊':5,'己':6,'庚':8,'辛':9,'壬':11,'癸':0 }[_tlGuaStem];
      if (brIdx === _tlGuaLuBr) tags.push(`天禄卦气宫（${isDay ? '昼日顺' : '夜月逆'}得${_tlGuaStem}禄${BRANCHES[_tlGuaLuBr]}）`);
      if (brIdx === GUCHEN_BR) tags.push('孤辰');
      if (brIdx === _guXuGuBr) tags.push('孤虚（孤）');
      if (brIdx === _guXuXuBr) tags.push('孤虚（虚）');
      if (brIdx === GUASU_BR) tags.push('寡宿');
      if (brIdx === kong1 || brIdx === kong2) tags.push(`旬空（${BRANCHES[kong1]}${BRANCHES[kong2]}空）`);
      if (brIdx === xunWangBr) tags.push('旬亡');
      r.shaStr = tags.join('、') || '—';
    });


    return {
      meta: {
        lunarOutOfRange: !!_lun.outOfRange,
        lunarNote: _lun.outOfRange ? '农历表仅覆盖1900–2115，当前月建神煞以公历月份近似' : '',
        mingGong: `${fmtGong(hP.asc, 1)} · ${mingXiu.shortFmt}（命宫主:${GONG_LORDS[mingGongIdx]} / 命度主:${mingXiu.lord}）`,
        shenTaiYin: `${fmtGong(mo.lon, 1)} · ${locateMansion(mo.lon, mansions).shortFmt}（寄${houseOfGong(moonGongIdx).split('（')[0]}）`,
        shenYuYou: `${GONGS[yuYouGongIdx]}（寄${houseOfGong(yuYouGongIdx)}）`,
        mcStr: `${fmtGong(hP.mc, 1)} · ${mcXiu.shortFmt}`,
        sectSummary: isDay ? '昼生盘（日、木、土、水、气、计向明）' : '夜生盘（太阴、火星、金星、罗睺向明得体）'
      },
      mansions,
      bodies11,
      bianYaoRows,
      palace12Rows,
      dongWeiLimits,
      dongWeiEvents,
      xiaoXianTable
    };
  }

  global.QiZhengEngine = { calculate, locateMansion, buildMansions };
})(typeof globalThis !== 'undefined' ? globalThis : window);
