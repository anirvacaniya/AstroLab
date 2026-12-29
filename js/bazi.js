/**
 * 03. BaZi / Four Pillars of Destiny Module (bazi.js)
 * Implements all revised classical & WenZhen algorithms:
 * - Exact 24 Solar Term boundaries & unified True Solar Time
 * - Four Pillars + TaiYuan, MingGong, ShenGong, Hidden Stems, Ten Gods, 12 Growth Stages, 60 NaYin, XunKong
 * - Dual-track Natal ShenSha + Dynamic ShenSha across 9 DaYun & 91 LiuNian
 */
;(function (global) {
  'use strict';

  const E = global.AstroEphem;
  const C = global.AstroCommon;
  const STEMS = C ? C.STEMS : ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const BRANCHES = C ? C.BRANCHES : ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const GZ60 = C ? C.GZ60 : Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);
  const NAYIN = C ? C.NAYIN : [
    '海中金','炉中火','大林木','路旁土','剑锋金','山头火','涧下水','城头土','白蜡金','杨柳木',
    '泉中水','屋上土','霹雳火','松柏木','长流水','砂中金','山下火','平地木','壁上土','金箔金',
    '覆灯火','天河水','大驿土','钗钏金','桑柘木','大溪水','沙中土','天上火','石榴木','大海水'
  ];

  const HIDDEN_STEMS = {
    '子': ['癸'], '丑': ['己','癸','辛'], '寅': ['甲','丙','戊'], '卯': ['乙'],
    '辰': ['戊','乙','癸'], '巳': ['丙','庚','戊'], '午': ['丁','己'], '未': ['己','丁','乙'],
    '申': ['庚','壬','戊'], '酉': ['辛'], '戌': ['戊','辛','丁'], '亥': ['壬','甲']
  };

  const SHORT_GOD = {
    '比肩':'比','劫财':'劫','食神':'食','伤官':'伤','偏财':'才',
    '正财':'财','七杀':'杀','正官':'官','偏印':'枭','正印':'印'
  };

  const CS_NAMES = ['长生','沐浴','冠带','临官','帝旺','衰','病','死','墓','绝','胎','养'];
  const STEM_CS_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 甲亥,乙午,丙寅,丁酉,戊寅,己酉,庚巳,辛子,壬申,癸卯

  // 12 Jie (节) starting from Lichun (315°): 寅(1)..丑(12)
  const JIE_DEFS = [
    [315, '立春', 2, 1], [345, '惊蛰', 3, 2], [15, '清明', 4, 3], [45, '立夏', 5, 4],
    [75, '芒种', 6, 5], [105, '小暑', 7, 6], [135, '立秋', 8, 7], [165, '白露', 9, 8],
    [195, '寒露', 10, 9], [225, '立冬', 11, 10], [255, '大雪', 12, 11], [285, '小寒', 1, 12]
  ];

  function tenGod(dmIdx, targetStemIdx) {
    const dmElem = Math.floor(dmIdx / 2);
    const tgElem = Math.floor(targetStemIdx / 2);
    const samePol = (dmIdx % 2) === (targetStemIdx % 2);
    const diff = (tgElem - dmElem + 5) % 5;
    if (diff === 0) return samePol ? '比肩' : '劫财';
    if (diff === 1) return samePol ? '食神' : '伤官';
    if (diff === 2) return samePol ? '偏财' : '正财';
    if (diff === 3) return samePol ? '七杀' : '正官';
    return samePol ? '偏印' : '正印';
  }

  function changSheng(stemIdx, branchIdx) {
    const start = STEM_CS_START[stemIdx];
    const steps = (stemIdx % 2 === 0) ? (branchIdx - start + 12) % 12 : (start - branchIdx + 12) % 12;
    return CS_NAMES[steps];
  }

  function xunKong(gz) {
    const si = STEMS.indexOf(gz[0]), bi = BRANCHES.indexOf(gz[1]);
    const xkStart = (bi - si + 12) % 12;
    return BRANCHES[(xkStart + 10) % 12] + BRANCHES[(xkStart + 11) % 12];
  }

  const wuHuDun = C ? C.wuHuDun : function (yearStemIdx, branchIdx) {
    // 寅(2) starts at (yearStemIdx % 5) * 2 + 2
    const yinStem = ((yearStemIdx % 5) * 2 + 2) % 10;
    const offset = (branchIdx - 2 + 12) % 12;
    return STEMS[(yinStem + offset) % 10] + BRANCHES[branchIdx];
  };

  const TIANYI = { '甲':['丑','未'],'戊':['丑','未'],'庚':['丑','未'],'乙':['子','申'],'己':['子','申'],'丙':['亥','酉'],'丁':['亥','酉'],'壬':['巳','卯'],'癸':['巳','卯'],'辛':['午','寅'] };
  const TAIJI = { '甲':['子','午'],'乙':['子','午'],'丙':['卯','酉'],'丁':['卯','酉'],'戊':['辰','戌','丑','未'],'己':['辰','戌','丑','未'],'庚':['寅','亥'],'辛':['寅','亥'],'壬':['巳','申'],'癸':['巳','申'] };
  const FUXING = { '甲':['寅','子'],'丙':['寅','子'],'戊':['申'],'己':['未'],'丁':['亥'],'乙':['丑','卯'],'癸':['丑','卯'],'庚':['午'],'辛':['巳'],'壬':['辰'] };
  const WENCHANG = { '甲':'巳','乙':'午','丙':'申','丁':'酉','戊':'申','己':'酉','庚':'亥','辛':'子','壬':'寅','癸':'卯' };
  const TIANCHU = { '甲':'巳','乙':'午','丙':'巳','丁':'午','戊':'申','己':'酉','庚':'亥','辛':'子','壬':'寅','癸':'卯' };
  const GUOYIN = { '甲':'戌','乙':'亥','丙':'丑','丁':'寅','戊':'丑','己':'寅','庚':'辰','辛':'巳','壬':'未','癸':'申' };
  const LU = { '甲':'寅','乙':'卯','丙':'巳','丁':'午','戊':'巳','己':'午','庚':'申','辛':'酉','壬':'亥','癸':'子' };
  const HONGYAN = { '甲':'午','乙':'申','丙':'寅','丁':'未','戊':'辰','己':'辰','庚':'戌','辛':'酉','壬':'子','癸':'申' };
  const LIUXIA = { '甲':'酉','乙':'戌','丙':'未','丁':'申','戊':'巳','己':'午','庚':'辰','辛':'卯','壬':'亥','癸':'寅' };
  const YANGREN = { '甲':'卯','乙':'辰','丙':'午','丁':'未','戊':'午','己':'未','庚':'酉','辛':'戌','壬':'子','癸':'亥' };
  const TIANDE = { '寅':'丁','卯':'申','辰':'壬','巳':'辛','午':'亥','未':'甲','申':'癸','酉':'寅','戌':'丙','亥':'乙','子':'巳','丑':'庚' };
  const TIANDE_HE = { '丁':'壬','壬':'丁','辛':'丙','甲':'己','癸':'戊','丙':'辛','乙':'庚','庚':'乙' };
  const YUEDE = { '寅':'丙','午':'丙','戌':'丙', '申':'壬','子':'壬','辰':'壬', '亥':'甲','卯':'甲','未':'甲', '巳':'庚','酉':'庚','丑':'庚' };
  const HE_MAP = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
  const DEXIU = {
    '寅':['丙','丁','戊','癸'],'午':['丙','丁','戊','癸'],'戌':['丙','丁','戊','癸'],
    '申':['壬','癸','戊','己','丙','辛'],'子':['壬','癸','戊','己','丙','辛'],'辰':['壬','癸','戊','己','丙','辛'],
    '巳':['庚','辛','乙'],'酉':['庚','辛','乙'],'丑':['庚','辛','乙'],
    '亥':['甲','乙','丁','壬'],'卯':['甲','乙','丁','壬'],'未':['甲','乙','丁','壬']
  };
  const XUEREN = { '寅':'丑','卯':'未','辰':'寅','巳':'未','午':'卯','未':'丑','申':'戌','酉':'巳','戌':'巳','亥':'辰','子':'戌','丑':'辰' };
  const XUETANG_CS = { '金':'巳','木':'亥','水':'申','火':'寅','土':'申' };
  const CIGUAN_LG = { '金':'申','木':'寅','水':'亥','火':'巳','土':'亥' };

  function sanheGroup(b) {
    if ('申子辰'.includes(b)) return { ma:'寅', jiang:'子', hua:'辰', jie:'巳', zai:'午', wang:'亥', tao:'酉' };
    if ('寅午戌'.includes(b)) return { ma:'申', jiang:'午', hua:'戌', jie:'亥', zai:'子', wang:'巳', tao:'卯' };
    if ('巳酉丑'.includes(b)) return { ma:'亥', jiang:'酉', hua:'丑', jie:'寅', zai:'卯', wang:'申', tao:'午' };
    return { ma:'巳', jiang:'卯', hua:'未', jie:'申', zai:'酉', wang:'寅', tao:'子' };
  }

  // General-purpose WenZhen dynamic ShenSha calculator for any natal chart + target GZ!
  function makeShenShaCalc(yearGz, monthGz, dayGz, daYunForward = true) {
    const ys = yearGz[0], yb = yearGz[1], mb = monthGz[1], ds = dayGz[0], db = dayGz[1];
    const ybi = BRANCHES.indexOf(yb), mbi = BRANCHES.indexOf(mb);
    const yNayinElem = NAYIN[Math.floor(GZ60.indexOf(yearGz) / 2)].slice(-1);
    const yXk = xunKong(yearGz), dXk = xunKong(dayGz);

    const gY = sanheGroup(yb), gD = sanheGroup(db);
    const jinYuY = BRANCHES[(BRANCHES.indexOf(LU[ys]) + 2) % 12];
    const jinYuD = BRANCHES[(BRANCHES.indexOf(LU[ds]) + 2) % 12];
    const hongLuan = BRANCHES[(3 - ybi + 12) % 12];
    const tianXi = BRANCHES[(3 - ybi + 18) % 12];
    const guChen = '亥子丑'.includes(yb) ? '寅' : ('寅卯辰'.includes(yb) ? '巳' : ('巳午未'.includes(yb) ? '申' : '亥'));
    const guaSu = '亥子丑'.includes(yb) ? '戌' : ('寅卯辰'.includes(yb) ? '丑' : ('巳午未'.includes(yb) ? '辰' : '未'));
    const yuanChenBr = BRANCHES[(ybi + (daYunForward ? 7 : 5)) % 12];

    return function getShenSha(gz, isDaYun = false) {
      const s = gz[0], b = gz[1];
      const nayinElem = NAYIN[Math.floor(GZ60.indexOf(gz) / 2)].slice(-1);
      const list = [];
      if (s === TIANDE[mb] || b === TIANDE[mb]) list.push('天德贵人');
      if (TIANDE_HE[TIANDE[mb]] === s) list.push('天德合');
      if (s === YUEDE[mb]) list.push('月德贵人');
      if (HE_MAP[YUEDE[mb]] === s) list.push('月德合');
      if (TIANYI[ys].includes(b) || TIANYI[ds].includes(b)) list.push('天乙贵人');
      if (TAIJI[ys].includes(b) || TAIJI[ds].includes(b)) list.push('太极贵人');
      if (FUXING[ys].includes(b) || FUXING[ds].includes(b)) list.push('福星贵人');
      if (DEXIU[mb].includes(s)) list.push('德秀贵人');
      if (b === WENCHANG[ys] || b === WENCHANG[ds]) list.push('文昌贵人');
      if (b === TIANCHU[ys] || b === TIANCHU[ds]) list.push('天厨贵人');
      if (b === XUETANG_CS[yNayinElem]) list.push((!isDaYun && nayinElem === yNayinElem) ? '正学堂' : '学堂');
      if (b === CIGUAN_LG[yNayinElem]) list.push((!isDaYun && nayinElem === yNayinElem) ? '正词馆' : '词馆');
      if (b === GUOYIN[ys] || b === GUOYIN[ds]) list.push('国印贵人');
      if (b === jinYuY || b === jinYuD) list.push('金舆');
      if (b === LU[ds]) list.push('禄神');
      if (b === LU[ys]) list.push('年禄');
      if (b === BRANCHES[(mbi + 11) % 12]) list.push('天医');
      if (b === hongLuan) list.push('红鸾');
      if (b === tianXi) list.push('天喜');
      if (b === HONGYAN[ds]) list.push('红艳煞');
      if (b === LIUXIA[ds]) list.push('流霞');
      if (b === gY.ma || b === gD.ma) list.push('驿马');
      if (b === YANGREN[ds]) list.push('羊刃');
      if (b === BRANCHES[(BRANCHES.indexOf(YANGREN[ds]) + 6) % 12]) list.push('飞刃');
      if (b === XUEREN[mb]) list.push('血刃');
      if (b === gY.jiang || b === gD.jiang) list.push('将星');
      if (b === gY.hua || b === gD.hua) list.push('华盖');
      if (b === gY.jie || b === gD.jie) list.push('劫煞');
      if (b === gY.zai || b === gD.zai) list.push('灾煞');
      if (b === gY.wang || b === gD.wang) list.push('亡神');
      if (b === gY.tao || b === gD.tao) list.push('桃花');
      if (b === guChen) list.push('孤辰');
      if (b === guaSu) list.push('寡宿');
      if (b === BRANCHES[(ybi + 2) % 12]) list.push('丧门');
      if (b === BRANCHES[(ybi + 10) % 12]) list.push('吊客');
      if (b === BRANCHES[(ybi + 9) % 12]) list.push('披麻');
      if (b === BRANCHES[(ybi + 3) % 12]) list.push('勾绞煞');
      if (b === yuanChenBr) list.push('元辰');
      if (yNayinElem === '火' && (b === '戌' || b === '亥')) list.push('天罗');
      if ((yNayinElem === '水' || yNayinElem === '土') && (b === '辰' || b === '巳')) list.push('地网');
      if (yXk.includes(b) || dXk.includes(b)) list.push('空亡');
      return list;
    };
  }

  function calculate(input, rules = {}) {
    if (C && C.assertSupportedDate) C.assertSupportedDate(input);
    const { year, month, day, hour, minute = 0, second = 0, tz = 8.0, lon = tz * 15.0, gender = 'M' } = input;
    const utHours = hour + minute / 60.0 + second / 3600.0 - tz;
    const jdUt = E.julday(year, month, day, utHours);

    const ltcSec = E.longTimeCorrectionSec(lon, tz);
    const eotSec = E.equationOfTimeSec(jdUt);
    const clockSec = hour * 3600.0 + minute * 60.0 + second;
    const lmtSec = clockSec + ltcSec;
    const tstSec = rules.clock ? clockSec : lmtSec + eotSec;

    // Determine Solar Year & Month by exact enclosing Jie!
    let baziYear = year;
    if (month <= 2) {
      const lichunJd = E.findSolarTerm(E.julday(year, 2, 4, 0), 315.0);
      if (jdUt < lichunJd) baziYear = year - 1;
    }
    const yearGzIdx = (baziYear - 4 + 6000) % 60;
    const yearGz = GZ60[yearGzIdx];
    const yearStemIdx = yearGzIdx % 10;

    const sunNow = E.calcBody(jdUt, E.BODY.SUN).lon;
    const kPrev = Math.floor(E.norm360(sunNow - 315.0) / 30.0);
    const solveJie = (k, baseJd) => {
      const idx = ((k % 12) + 12) % 12;
      const [deg, name, , mOrder] = JIE_DEFS[idx];
      const approx = baseJd + E.diff180(deg, E.calcBody(baseJd, E.BODY.SUN).lon) / 0.9856;
      const jd = E.findSolarTerm(approx, deg);
      return { jd, deg, name, mOrder, branchIdx: (mOrder + 1) % 12 };
    };
    let prevJie = solveJie(kPrev, jdUt);
    if (prevJie.jd > jdUt) prevJie = solveJie(kPrev - 1, jdUt - 25.0);
    const prevJieIdx = JIE_DEFS.findIndex(d => d[0] === prevJie.deg);
    let nextJie = solveJie(prevJieIdx + 1, prevJie.jd + 29.5);
    if (nextJie.jd <= jdUt) {
      prevJie = nextJie;
      nextJie = solveJie(prevJieIdx + 2, prevJie.jd + 29.5);
    }

    const monthBranchIdx = prevJie.branchIdx;
    const monthOrder = prevJie.mOrder; // 1=寅..12=丑
    const monthGz = wuHuDun(yearStemIdx, monthBranchIdx);

    // Day & Hour Pillar strictly from True Solar Time (TST) + Early/Late Zi (23:00 advances day)
    const tstDayShift = Math.floor(tstSec / 86400.0);
    const tstModSec = ((tstSec % 86400.0) + 86400.0) % 86400.0;
    const tstHour = Math.floor(tstModSec / 3600.0);
    const ziShift = !rules.midnight && tstHour >= 23 ? 1 : 0;
    const jdNoon = Math.floor(E.julday(year, month, day, 12.0) + 0.5) + tstDayShift + ziShift;
    const dayGzIdx = ((54 + (jdNoon - 2451545)) % 60 + 60) % 60;
    const dayGz = GZ60[dayGzIdx];
    const dmIdx = dayGzIdx % 10;

    const hourBranchIdx = Math.floor(((tstHour + 1) % 24) / 2);
    const ziStemIdx = (dmIdx % 5) * 2;
    const hourGz = STEMS[(ziStemIdx + hourBranchIdx) % 10] + BRANCHES[hourBranchIdx];

    // TaiYuan, MingGong, ShenGong
    const mStemIdx = STEMS.indexOf(monthGz[0]);
    const taiYuan = STEMS[(mStemIdx + 1) % 10] + BRANCHES[(monthBranchIdx + 3) % 12];

    const mingBaseBranch = ((1 - monthOrder + 3 - hourBranchIdx) % 12 + 24) % 12;
    const mingGong = wuHuDun(yearStemIdx, mingBaseBranch);
    const shenBaseBranch = ((monthOrder - 1 + hourBranchIdx - 9) % 12 + 24) % 12;
    const shenGong = wuHuDun(yearStemIdx, shenBaseBranch);

    const mkPillarRow = (title, gz, note, isDm = false) => {
      const si = STEMS.indexOf(gz[0]), bi = BRANCHES.indexOf(gz[1]);
      const hStems = HIDDEN_STEMS[gz[1]].map(hs => `${hs}（${tenGod(dmIdx, STEMS.indexOf(hs))}）`).join(' · ');
      return {
        title, gz,
        stemGod: isDm ? '日主' : tenGod(dmIdx, si),
        hidden: hStems,
        dmCs: changSheng(dmIdx, bi),
        selfCs: changSheng(si, bi),
        nayin: NAYIN[Math.floor(GZ60.indexOf(gz) / 2)],
        xunkong: xunKong(gz),
        note
      };
    };

    const elapsedFromJieSec = (jdUt - prevJie.jd) * 86400.0;
    const toNextJieSec = (nextJie.jd - jdUt) * 86400.0;
    const fmtSpan = (sec) => {
      const totalTenths = Math.max(0, Math.round(sec * 10));
      const d = Math.floor(totalTenths / 864000);
      const remD = totalTenths % 864000;
      const h = Math.floor(remD / 36000);
      const remH = remD % 36000;
      const m = Math.floor(remH / 600);
      const s = ((remH % 600) / 10).toFixed(1);
      return `${d > 0 ? d + '日' : ''}${h}小时${m}分${s}秒`;
    };

    const pillars = [
      mkPillarRow('年柱', yearGz, '太岁本命年柱'),
      mkPillarRow('月柱', monthGz, `${prevJie.name}后入${monthGz}月令`),
      mkPillarRow('日柱', dayGz, `${dayGz}日，坐${changSheng(dmIdx, BRANCHES.indexOf(dayGz[1]))}`, true),
      mkPillarRow('时柱', hourGz, `五鼠遁起时`),
      mkPillarRow('胎元', taiYuan, `月干进一、月支进三`),
      mkPillarRow('命宫', mingGong, `子起正月逆至生月，加生时顺至卯`),
      mkPillarRow('身宫', shenGong, `子起正月顺至生月，加生时逆至酉`)
    ];

    // DaYun direction: Yang-Male / Yin-Female forward; Yin-Male / Yang-Female backward!
    const isYangYear = (yearStemIdx % 2 === 0);
    const isMale = (gender === 'M');
    const daYunForward = (isYangYear && isMale) || (!isYangYear && !isMale);
    const refDiffDays = daYunForward ? (nextJie.jd - jdUt) : (jdUt - prevJie.jd);

    const startDays365 = (refDiffDays / 3.0) * 365.2422;
    const startDays360 = refDiffDays * 120.0;
    const startJd365 = jdUt + startDays365;
    const startJd360 = jdUt + startDays360;

    const shenShaFn = makeShenShaCalc(yearGz, monthGz, dayGz, daYunForward);

    // 1.2 Dual-Track Natal ShenSha Table (WenZhen standard excluding self-branch vs SanMingTongHui classical)
    const SHILING_DAYS = new Set(['甲辰','乙亥','丙辰','丁酉','戊午','庚戌','庚寅','辛亥','壬寅','癸未']);
    const KUIGANG_GZ = new Set(['壬辰','庚戌','庚辰','戊戌']);
    const LU_NEXT = { '甲':'卯','乙':'辰','丙':'午','丁':'未','戊':'午','己':'未','庚':'酉','辛':'戌','壬':'子','癸':'丑' };
    const CHONG_B = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
    const JIE_SHA_M = { '申':'巳','子':'巳','辰':'巳','寅':'亥','午':'亥','戌':'亥','巳':'寅','酉':'寅','丑':'寅','亥':'申','卯':'申','未':'申' };
    const yearStem = yearGz[0], yearBranch = yearGz[1], monthBranch = monthGz[1], dayStem = dayGz[0];

    const natalPillarSpecs = [
      ['年柱', yearGz, 'year'],
      ['月柱', monthGz, 'month'],
      ['日柱', dayGz, 'day'],
      ['时柱', hourGz, 'hour'],
      ['胎元 / 命宫 / 身宫', `${taiYuan} / ${mingGong} / ${shenGong}`, 'extra']
    ];
    const natalShenSha = natalPillarSpecs.map(([pTitle, gzStr, role]) => {
      if (role === 'extra') {
        const sTai = shenShaFn(taiYuan, false);
        const sMing = shenShaFn(mingGong, false);
        const sShen = shenShaFn(shenGong, false);
        return {
          pillar: pTitle, gz: gzStr,
          mainstream: '—（三垣附加柱）',
          classical: `胎元（${taiYuan}）：${sTai.join('、') || '—'}；命宫（${mingGong}）：${sMing.join('、') || '—'}；身宫（${shenGong}）：${sShen.join('、') || '—'}`
        };
      }
      const raw = shenShaFn(gzStr, false);
      // WenZhen "exclude own branch" rule for Year-branch (year) and Day-branch (day)
      const pBr = gzStr[1];
      const gY = sanheGroup(yearBranch), gD = sanheGroup(dayGz[1]);
      const yXk = xunKong(yearGz), dXk = xunKong(dayGz);
      const yrOnlySelf = new Set(['华盖','将星','驿马','劫煞','灾煞','亡神','桃花','孤辰','寡宿','丧门','吊客','披麻','勾绞煞','元辰','红鸾','天喜']);
      const fromDayOnly = (item) => {
        if (item === '华盖') return pBr === gD.hua && pBr !== gY.hua;
        if (item === '将星') return pBr === gD.jiang && pBr !== gY.jiang;
        if (item === '驿马') return pBr === gD.ma && pBr !== gY.ma;
        if (item === '劫煞') return pBr === gD.jie && pBr !== gY.jie;
        if (item === '灾煞') return pBr === gD.zai && pBr !== gY.zai;
        if (item === '亡神') return pBr === gD.wang && pBr !== gY.wang;
        if (item === '桃花') return pBr === gD.tao && pBr !== gY.tao;
        return false;
      };
      const fromYearOnly = (item) => {
        if (item === '华盖') return pBr === gY.hua && pBr !== gD.hua;
        if (item === '空亡') return yXk.includes(pBr) && !dXk.includes(pBr);
        return false;
      };
      const mainList = [];
      const selfAlt = [];
      for (const item of raw) {
        if (role === 'year' && yrOnlySelf.has(item) && !fromDayOnly(item)) {
          selfAlt.push(`自坐${item}`);
        } else if (role === 'day' && (item === '华盖' || item === '空亡') && !fromYearOnly(item)) {
          selfAlt.push(`自坐${item}`);
        } else {
          mainList.push(item);
        }
      }
      if (role === 'day' && SHILING_DAYS.has(gzStr)) mainList.push('十灵日');
      if (KUIGANG_GZ.has(gzStr)) selfAlt.push(role === 'day' ? '魁罡日' : '魁罡柱');
      if (role !== 'day' && pBr === LU_NEXT[dayStem] && '乙丁己辛癸'.includes(dayStem)) selfAlt.push('阴刃（禄前法）');
      if (role === 'day' && pBr === LU_NEXT[yearStem] && '乙丁己辛癸'.includes(yearStem)) selfAlt.push('年干阴刃（禄前法）');
      if (role === 'year' && (pBr === CHONG_B[LU_NEXT[dayStem]] || pBr === CHONG_B[dayGz[1]])) selfAlt.push('飞刃');
      if (role === 'year' && xunKong(hourGz).includes(pBr)) selfAlt.push('时上空亡');
      if (role === 'month' && !daYunForward && BRANCHES[(BRANCHES.indexOf(yearBranch) + 9) % 12] === pBr) selfAlt.push(`古法${isMale ? '阴男' : '阳女'}勾神（命后三辰）`);
      if (role === 'hour' && JIE_SHA_M[monthBranch] === pBr) selfAlt.push('月支劫煞');
      return {
        pillar: pTitle, gz: gzStr,
        mainstream: mainList.join('、') || '—',
        classical: selfAlt.join('、') || '同主流口径'
      };
    });

    // XiaoYun before first DaYun
    const hGzIdx = GZ60.indexOf(hourGz);
    const xiaoYunGz = GZ60[(hGzIdx + (daYunForward ? 1 : -1) + 60) % 60];

    // 9 DaYun plus the variable childhood period
    const mGzIdx = GZ60.indexOf(monthGz);
    const daYunRows = [];
    const liuNianRows = [];

    const CHONG = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
    const LIUHE = { '子':'丑','丑':'子','寅':'亥','亥':'寅','卯':'戌','戌':'卯','辰':'酉','酉':'辰','巳':'申','申':'巳','午':'未','未':'午' };
    const HAI = { '子':'未','未':'子','丑':'午','午':'丑','寅':'巳','巳':'寅','卯':'辰','辰':'卯','申':'亥','亥':'申','酉':'戌','戌':'酉' };
    const PO = { '子':'酉','酉':'子','丑':'辰','辰':'丑','寅':'亥','亥':'寅','卯':'午','午':'卯','巳':'申','申':'巳','未':'戌','戌':'未' };
    const KE = { '甲':'戊','乙':'己','丙':'庚','丁':'辛','戊':'壬','己':'癸','庚':'甲','辛':'乙','壬':'丙','癸':'丁' };
    const HE_S = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
    const SANHE = [['亥','卯','未','木'],['寅','午','戌','火'],['巳','酉','丑','金'],['申','子','辰','水']];
    const SANXING = [['寅','巳','申','无恩之刑'],['丑','戌','未','恃势之刑']];
    const ZIXING = new Set(['辰','午','酉','亥']);
    const natalStems = new Set([yearGz[0], monthGz[0], dayGz[0], hourGz[0]]);
    const natalBr = new Set([yearGz[1], monthGz[1], dayGz[1], hourGz[1]]);

    const mkInteraction = (gz, dyGz = null) => {
      const notes = [];
      const s = gz[0], b = gz[1];
      if (gz === yearGz) notes.push('伏吟年柱');
      if (gz === monthGz) notes.push('伏吟月柱');
      if (gz === dayGz) notes.push('伏吟日柱');
      if (gz === hourGz) notes.push('伏吟时柱');
      if (dyGz && gz === dyGz) notes.push('岁运并临');
      const isTkdc = (g1, g2) => CHONG[g1[1]] === g2[1] && (KE[g1[0]] === g2[0] || KE[g2[0]] === g1[0]);
      if (dyGz && isTkdc(gz, dyGz)) notes.push(`岁运天克地冲（${gz}冲${dyGz}）`);
      else if (dyGz && CHONG[b] === dyGz[1]) notes.push(`冲大运支（${b}冲${dyGz[1]}）`);
      if (isTkdc(gz, yearGz)) notes.push(`天克地冲年柱${yearGz}`);
      if (isTkdc(gz, monthGz)) notes.push(`天克地冲月柱${monthGz}`);
      if (isTkdc(gz, dayGz)) notes.push(`天克地冲日柱${dayGz}`);
      if (isTkdc(gz, hourGz)) notes.push(`天克地冲时柱${hourGz}`);
      if (natalStems.has(HE_S[s])) {
        const pair = STEMS.indexOf(s) < STEMS.indexOf(HE_S[s]) ? `${s}${HE_S[s]}` : `${HE_S[s]}${s}`;
        notes.push(`${pair}合`);
      }

      const bNotes = [];
      const combBr = dyGz ? new Set([...natalBr, dyGz[1]]) : natalBr;
      if (natalBr.has(CHONG[b])) bNotes.push(`${b}${CHONG[b]}冲`);
      if (natalBr.has(LIUHE[b])) bNotes.push(`${b}${LIUHE[b]}合`);
      if (natalBr.has(HAI[b])) bNotes.push(`${b}${HAI[b]}穿`);
      if (natalBr.has(PO[b])) bNotes.push(`${b}${PO[b]}破`);
      if (ZIXING.has(b) && natalBr.has(b)) bNotes.push(`${b}${b}自刑`);
      if (b === '子' && natalBr.has('卯')) bNotes.push('子卯刑');
      if (b === '卯' && natalBr.has('子')) bNotes.push('卯子刑');
      for (const [x, y, z, label] of SANXING) {
        if (b === x || b === y || b === z) {
          const present = [x, y, z].filter(t => t === b || combBr.has(t));
          if (present.length >= 2) bNotes.push(`${present.join('')}${present.length === 3 ? '三刑全' : '相刑'}（${label}）`);
        }
      }
      for (const [x, y, z, el] of SANHE) {
        if (b === x || b === y || b === z) {
          const others = [x, y, z].filter(t => t !== b && combBr.has(t));
          if (others.length === 2) bNotes.push(`${x}${y}${z}三合${el}`);
          else if (others.length === 1) {
            if (others[0] === y || b === y) bNotes.push(`${b}${others[0]}半合${el}`);
            else bNotes.push(`${b}${others[0]}拱${y}${el}`);
          }
        }
      }
      if (bNotes.length) notes.push([...new Set(bNotes)].join('·'));
      return notes.join('；') || '平顺作用';
    };

    // One row per civil year. Use the incoming luck cycle on Dec 31;
    // show the precise transition date on its first row.
    const boundary = i => E.jdToLocalStr(startJd365 + i * 10 * 365.2422, tz, 0);
    const firstDyYear = Number(boundary(0).slice(0,4));

    // Childhood XiaoYun rows for every year from baziYear until firstDyYear - 1
    for (let yr = baziYear; yr < firstDyYear; yr++) {
      const step = yr - baziYear + 1;
      const xyGz = GZ60[(hGzIdx + (daYunForward ? step : -step) + 600) % 60];
      const lnIdx = (yr - 4 + 6000) % 60;
      const lnGz = GZ60[lnIdx];
      const lSi = lnIdx % 10, lBi = lnIdx % 12;
      liuNianRows.push({
        daYunLabel: `童限 ${xyGz} 小运`,
        year: yr,
        gz: lnGz,
        vAge: yr - baziYear + 1,
        gods: `${tenGod(dmIdx, lSi)} / ${tenGod(dmIdx, STEMS.indexOf(HIDDEN_STEMS[lnGz[1]][0]))}`,
        cs: changSheng(dmIdx, lBi),
        nayin: NAYIN[Math.floor(lnIdx / 2)],
        inter: mkInteraction(lnGz, null),
        shensha: shenShaFn(lnGz, false).join('、')
      });
    }

    for (let k = 1; k <= 9; k++) {
      const dyIdx = ((mGzIdx + (daYunForward ? k : -k)) % 60 + 60) % 60;
      const dyGz = GZ60[dyIdx];
      const dSi = dyIdx % 10, dBi = dyIdx % 12;
      const start = boundary(k - 1), end = boundary(k);
      const startYear = Number(start.slice(0,4)), endYear = Number(end.slice(0,4));
      const age0 = (startDays365 / 365.2422) + (k - 1) * 10;
      const hShort = HIDDEN_STEMS[dyGz[1]].map(hs => `${hs}（${SHORT_GOD[tenGod(dmIdx, STEMS.indexOf(hs))]}）`).join('·');
      daYunRows.push({
        step: `第 ${k} 运`,
        gz: dyGz,
        stemGod: tenGod(dmIdx, dSi),
        hidden: hShort,
        cs: changSheng(dmIdx, dBi),
        nayin: NAYIN[Math.floor(dyIdx / 2)],
        xunkong: xunKong(dyGz),
        startYear, endYear,
        range: `${start.slice(0,16)} ~ ${end.slice(0,16)}`,
        ages: `${age0.toFixed(2)}~${(age0 + 10).toFixed(2)}（${startYear - baziYear + 1}~${endYear - baziYear}虚）`,
        inter: mkInteraction(dyGz, null),
        shensha: shenShaFn(dyGz, true).join('、')
      });

      for (let yr = startYear; yr < endYear; yr++) {
        const lnIdx = (yr - 4 + 6000) % 60;
        const lnGz = GZ60[lnIdx];
        const lSi = lnIdx % 10, lBi = lnIdx % 12;
        liuNianRows.push({
          daYunLabel: yr === startYear ? `${dyGz}运（${start.slice(0,10)} 交运）` : dyGz,
          year: yr,
          gz: lnGz,
          vAge: yr - baziYear + 1,
          gods: `${tenGod(dmIdx, lSi)} / ${tenGod(dmIdx, STEMS.indexOf(HIDDEN_STEMS[lnGz[1]][0]))}`,
          cs: changSheng(dmIdx, lBi),
          nayin: NAYIN[Math.floor(lnIdx / 2)],
          inter: mkInteraction(lnGz, dyGz),
          shensha: shenShaFn(lnGz, false).join('、')
        });
      }
    }


    // Enrich 1.2 natalShenSha with 古籍起例依据与流派口径核验 (basis) & structured commentary
    const SS_RULES = {
      '天乙贵人': '年干/日干查四支（《三命通会》贵人歌诀）',
      '太极贵人': '年干/日干查四支（甲乙子午、丙丁卯酉等）',
      '文昌贵人': '年干/日干查食神临官之支',
      '福星贵人': '年干/日干查（甲丙相邀入虎乡等）',
      '德秀贵人': '月支三合局查天干德秀',
      '国印贵人': '年干/日干查库墓前一支',
      '华盖': '年支/日支三合局墓库（主流问真排除本支自查，古法兼计自坐）',
      '将星': '年支/日支三合局中神',
      '驿马': '年支/日支三合局冲位',
      '桃花': '年支/日支三合局沐浴位',
      '孤辰': '年支三会局前一支',
      '寡宿': '年支三会局后一支',
      '披麻': '年支三合查（主流排盘口径）',
      '魁罡': '庚辰/庚戌/壬辰/戊戌四柱（《三命通会》以日柱为正格，他柱作参考）',
      '阴差阳错': '特定十二日柱（以日柱论正格）',
      '十灵日': '甲辰/乙亥/丙辰/丁酉/戊午/庚戌/庚寅/辛亥/壬寅/癸未十日',
      '羊刃': '日干旺地（阳干帝旺、阴干依古法或问真口径）',
      '禄神': '日干临官之支'
    };
    natalShenSha.forEach(s => {
      const combined = `${s.mainstream}、${s.classical}`;
      const matched = Object.keys(SS_RULES).filter(k => combined.includes(k)).slice(0, 3);
      const notes = matched.map(k => `${k}：${SS_RULES[k]}`);
      if (s.pillar.includes('胎元') || s.pillar.includes('命宫') || s.pillar.includes('身宫')) {
        notes.push('三垣属《三命通会》古法辅助神煞，主流软件多不计入原局四柱');
      }
      s.basis = notes.join('；') || '依年日干支查核主流与古籍双轨口径';
    });

    return {
      meta: {
        yearRule: '流年按公历年末所属大运列示，交运前仍属上一运或童限。',
        lmtStr: E.fmtHms(lmtSec, 1),
        tstStr: E.fmtHms(tstSec, 1),
        prevJieStr: `${prevJie.name} ${E.jdToLocalStr(prevJie.jd, tz, 1)}`,
        elapsedStr: fmtSpan(elapsedFromJieSec),
        nextJieStr: `${nextJie.name} ${E.jdToLocalStr(nextJie.jd, tz, 1)}`,
        remainStr: fmtSpan(toNextJieSec),
        daYunDays365: startDays365.toFixed(2),
        daYunStart365: E.jdToLocalStr(startJd365, tz, 0).slice(0, 16),
        daYunStart360: E.jdToLocalStr(startJd360, tz, 0).slice(0, 16),
        xiaoYunGz,
        xiaoYunShenSha: shenShaFn(xiaoYunGz, false).join('、'),
        genderLabel: `${isYangYear ? '阳' : '阴'}${isMale ? '男' : '女'}（大运${daYunForward ? '顺' : '逆'}排）`,
        dayMaster: `${STEMS[dmIdx]}（${dayGz}）`
      },
      pillars,
      natalShenSha,
      natalStructure: (() => {
        const stems = [yearGz[0], monthGz[0], dayGz[0], hourGz[0]];
        const brs = [yearGz[1], monthGz[1], dayGz[1], hourGz[1]];
        const brSet = new Set(brs);
        const sNotes = [], bNotes = [];
        const S_HE = [['甲','己'],['乙','庚'],['丙','辛'],['丁','壬'],['戊','癸']];
        const S_CHONG = [['甲','庚'],['乙','辛'],['丙','壬'],['丁','癸']];
        S_HE.forEach(([a,b]) => { if (stems.includes(a) && stems.includes(b)) sNotes.push(`${a}${b}相合`); });
        S_CHONG.forEach(([a,b]) => { if (stems.includes(a) && stems.includes(b)) sNotes.push(`${a}${b}相冲`); });
        if (brSet.has('丑') && brSet.has('戌') && brSet.has('未')) bNotes.push('丑戌未恃势三刑全');
        else {
          const tx1 = ['丑', '戌', '未'].filter(x => brSet.has(x));
          if (tx1.length === 2) bNotes.push(`${tx1.join('')}恃势相刑`);
        }
        if (brSet.has('寅') && brSet.has('巳') && brSet.has('申')) bNotes.push('寅巳申无恩三刑全');
        else {
          const tx2 = ['寅', '巳', '申'].filter(x => brSet.has(x));
          if (tx2.length === 2) bNotes.push(`${tx2.join('')}无恩相刑`);
        }
        if (brSet.has('子') && brSet.has('卯')) bNotes.push('子卯无礼之刑');
        ['辰', '午', '酉', '亥'].forEach(z => {
          if (brs.filter(x => x === z).length >= 2) bNotes.push(`${z}${z}自刑`);
        });
        [['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']].forEach(([a,b]) => {
          if (brSet.has(a) && brSet.has(b)) bNotes.push(`${a}${b}六合`);
        });
        [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']].forEach(([a,b]) => {
          if (brSet.has(a) && brSet.has(b)) bNotes.push(`${a}${b}正冲`);
        });
        [['子','未'],['丑','午'],['寅','巳'],['卯','辰'],['申','亥'],['酉','戌']].forEach(([a,b]) => {
          if (brSet.has(a) && brSet.has(b)) bNotes.push(`${a}${b}相害（穿）`);
        });
        [['子','酉'],['丑','辰'],['寅','亥'],['卯','午'],['巳','申'],['未','戌']].forEach(([a,b]) => {
          if (brSet.has(a) && brSet.has(b)) bNotes.push(`${a}${b}相破`);
        });
        [['亥','卯','未','木'],['寅','午','戌','火'],['巳','酉','丑','金'],['申','子','辰','水']].forEach(([a,b,c,el]) => {
          const cnt = [a,b,c].filter(x => brSet.has(x)).length;
          if (cnt === 3) bNotes.push(`${a}${b}${c}三合${el}局`);
          else if (cnt === 2) {
            if (brSet.has(a) && brSet.has(c)) bNotes.push(`${a}${c}拱合${b}${el}`);
            else bNotes.push(`${[a,b,c].filter(x=>brSet.has(x)).join('')}半合${el}`);
          }
        });
        return {
          stems: sNotes.join('；') || '天干无显著合冲',
          branches: bNotes.join('；') || '地支无显著刑冲合破'
        };
      })(),
      daYunRows,
      liuNianRows,
      calcInteraction: mkInteraction,
      getYearSegments: (targetYr) => {
        const y = Number(targetYr);
        const yrStart = E.julday(y, 1, 1, 0 - tz);
        const yrEnd = E.julday(y + 1, 1, 1, 0 - tz);
        if (yrEnd <= jdUt + 1e-7) {
          return { year: y, isPreBirth: true, hasDaYunBoundary: false, segments: [] };
        }
        const effStart = Math.max(yrStart, jdUt);
        const lichunJd = E.findSolarTerm(E.julday(y, 2, 5, 0 - tz), 315);
        const luckEdges = Array.from({ length: 10 }, (_, k) => startJd365 + k * 10 * 365.2422);
        const hasDaYunBoundary = luckEdges.some(t => t > effStart + 1e-7 && t < yrEnd - 1e-7);
        const rawCuts = [lichunJd, ...luckEdges].filter(t => t > effStart + 1e-7 && t < yrEnd - 1e-7).sort((a, b) => a - b);
        const pts = [effStart];
        for (const c of rawCuts) if (c - pts[pts.length - 1] > 1e-7) pts.push(c);
        pts.push(yrEnd);

        const segs = [];
        for (let idx = 0; idx < pts.length - 1; idx++) {
          const a = pts[idx], e = pts[idx + 1], mid = (a + e) / 2;
          const lnYear = mid < lichunJd ? y - 1 : y;
          const lnIdx = (lnYear - 4 + 6000) % 60;
          const lnGz = GZ60[lnIdx];
          let dyStatus, dyGz, dyLabel, dyIdx;
          if (mid < luckEdges[0]) {
            dyStatus = 'child'; dyGz = null; dyLabel = '童限'; dyIdx = -1;
          } else {
            const passed = luckEdges.filter(x => mid >= x).length - 1;
            if (passed >= daYunRows.length) {
              dyStatus = 'beyond'; dyGz = null; dyLabel = '超出九运'; dyIdx = -1;
            } else {
              dyStatus = 'active'; dyGz = daYunRows[passed].gz; dyLabel = daYunRows[passed].gz; dyIdx = passed;
            }
          }
          const prev = segs[segs.length - 1];
          if (prev && prev.dyStatus === dyStatus && prev.dyGz === dyGz && prev.lnGz === lnGz) {
            prev.endJd = e;
            continue;
          }
          const lSi = lnIdx % 10, lBi = lnIdx % 12;
          const sGod = tenGod(dmIdx, lSi);
          segs.push({
            startJd: a,
            endJd: e,
            lnYear,
            lnGz,
            vAge: lnYear - baziYear + 1,
            dyStatus,
            dyGz,
            dyLabel,
            dyIdx,
            stemGod: sGod,
            gods: `${sGod} / ${tenGod(dmIdx, STEMS.indexOf(HIDDEN_STEMS[lnGz[1]][0]))}`,
            cs: changSheng(dmIdx, lBi),
            nayin: NAYIN[Math.floor(lnIdx / 2)],
            inter: mkInteraction(lnGz, dyGz),
            shensha: shenShaFn(lnGz, false).join('、'),
          });
        }
        const total = segs.length;
        segs.forEach((seg, i) => {
          seg.startStr = E.jdToLocalStr(seg.startJd, tz, 0);
          seg.endStr = E.jdToLocalStr(seg.endJd, tz, 0);
          const sMd = seg.startStr.slice(5, 10), eMd = seg.endStr.slice(5, 10);
          const startsMid = seg.startJd > yrStart + 1e-7;
          seg.shortSpan = total === 1
            ? (startsMid ? `${sMd}起` : '全年')
            : (i === total - 1 ? `${sMd}起` : `${sMd}~${eMd}`);
          seg.rangeLabel = total === 1
            ? (startsMid ? `${seg.startStr.slice(5, 16)} 起` : '全年')
            : (i === 0
              ? `${startsMid ? seg.startStr.slice(5, 16) : '年初'}至 ${seg.endStr.slice(5, 16)} 前`
              : (i === total - 1
                ? `${seg.startStr.slice(5, 16)} 起`
                : `${seg.startStr.slice(5, 16)} 至 ${seg.endStr.slice(5, 16)} 前`));
        });
        return { year: y, isPreBirth: false, hasDaYunBoundary, lichunJd, segments: segs };
      },
    };
  }

  global.BaZiEngine = { calculate, tenGod, HIDDEN_STEMS, JIE_DEFS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
