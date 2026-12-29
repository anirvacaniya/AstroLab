/**
 * Shared constants and pure utilities across AstroLab engines and UI (common.js).
 */
;(function (global) {
  'use strict';

  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const GZ60 = Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);
  const NAYIN = [
    '海中金', '炉中火', '大林木', '路旁土', '剑锋金',
    '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
    '泉中水', '屋上土', '霹雳火', '松柏木', '长流水',
    '砂中金', '山下火', '平地木', '壁上土', '金箔金',
    '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木',
    '大溪水', '沙中土', '天上火', '石榴木', '大海水'
  ];

  const WX_MAP = {
    '甲': '木', '乙': '木', '寅': '木', '卯': '木',
    '丙': '火', '丁': '火', '巳': '火', '午': '火',
    '戊': '土', '己': '土', '辰': '土', '戌': '土', '丑': '土', '未': '土',
    '庚': '金', '辛': '金', '申': '金', '酉': '金',
    '壬': '水', '癸': '水', '亥': '水', '子': '水'
  };

  const WX_CLASS = {
    '甲': 'wx-wood', '乙': 'wx-wood', '寅': 'wx-wood', '卯': 'wx-wood',
    '丙': 'wx-fire', '丁': 'wx-fire', '巳': 'wx-fire', '午': 'wx-fire',
    '戊': 'wx-earth', '己': 'wx-earth', '辰': 'wx-earth', '戌': 'wx-earth', '丑': 'wx-earth', '未': 'wx-earth',
    '庚': 'wx-metal', '辛': 'wx-metal', '申': 'wx-metal', '酉': 'wx-metal',
    '壬': 'wx-water', '癸': 'wx-water', '亥': 'wx-water', '子': 'wx-water'
  };

  const SIGNS_EN = ['Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis'];
  const SIGNS_SHORT = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];
  const SIGNS_CN = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];

  function norm360(x) {
    let r = x % 360.0;
    if (r < 0) r += 360.0;
    return r >= 360.0 ? 0.0 : r;
  }

  function whichHouse(lon, cusps) {
    const x = norm360(lon);
    for (let i = 0; i < 12; i++) {
      const b = cusps[i], e = cusps[(i + 1) % 12];
      if (b < e ? (x >= b && x < e) : (x >= b || x < e)) return i + 1;
    }
    return 1;
  }

  function wuHuDun(yearStemIdx, targetBranchIdx) {
    const yinStem = ((yearStemIdx % 5) * 2 + 2) % 10;
    const step = (targetBranchIdx - 2 + 12) % 12;
    return STEMS[(yinStem + step) % 10] + BRANCHES[targetBranchIdx];
  }

  function addDaysIso(isoStr, daysFloat) {
    const [y, m, d] = String(isoStr).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + Math.round(daysFloat)));
    return dt.toISOString().slice(0, 10);
  }

  function jdToIso(jdUt, revjulFn, tzHours = 0) {
    const r = revjulFn(jdUt + tzHours / 24.0);
    return `${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
  }

  function fmtCoord(lat, lon, decimals = 4) {
    const latN = Number(lat), lonN = Number(lon);
    const latStr = `${Math.abs(latN).toFixed(decimals)}°${latN >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(lonN).toFixed(decimals)}°${lonN >= 0 ? 'E' : 'W'}`;
    return `${latStr}, ${lonStr}`;
  }

  function utcOffset(hours) {
    const minutes = Math.round(Math.abs(hours)*60);
    return 'UTC'+(hours<0?'-':'+')+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  }

  function fmtSigned(val, suffix = '') {
    if (val == null) return `—${suffix}`;
    const raw = String(val).trim();
    if (!raw) return `—${suffix}`;
    const n = Number(raw);
    if (!Number.isFinite(n)) return `${raw}${suffix}`;
    const s = n > 0 || (n === 0 && !raw.startsWith('-')) ? `+${raw}` : raw;
    return `${s}${suffix}`;
  }

  function assertSupportedDate(input, minYear = 1799, maxYear = 2320) {
    const year = input && input.year, month = input && input.month, day = input && input.day;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
        year < minYear || year > maxYear || date.getUTCFullYear() !== year ||
        date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
      throw new RangeError(`请填写 ${minYear}–${maxYear} 年内的有效公历日期`);
    }
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  global.AstroCommon = {
    STEMS, BRANCHES, GZ60, NAYIN, WX_MAP, WX_CLASS,
    SIGNS_EN, SIGNS_SHORT, SIGNS_CN,
    norm360, whichHouse, wuHuDun, addDaysIso, jdToIso, assertSupportedDate,
    fmtCoord, fmtSigned, escHtml, utcOffset
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
