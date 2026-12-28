/**
 * 04. Zi Wei Dou Shu Complete Calculation Module (ziwei.js)
 * Implements all revised《紫微斗数全书》& Flying-Star SiHua algorithms:
 * - Ming/Shen/LaiYin palaces, Bureau, distinguished 子年斗君 (卯) vs 生年斗君 (辰)
 * - 14 Major Stars + Brightness, Auxiliaries, 37 Minor Stars with revised 封诰 (寅上起子顺数 -> 福德丑宫) & revised 截空 (阴年阴正 -> 卯正寅傍)
 * - 4x12 ShenSha Rings (ChangSheng, BoShi, SuiQian, JiangQian)
 * - 48 Palace-Stem Flying SiHua Matrix + 6-Axis Outward/Inward SiHua Summary
 * - 12 DaXian + 103 LiuNian (overlays, XiaoXian, DouJun, 10 LiuYao, 4 LiuNian SiHua & clashes)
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

  const PALACE_NAMES = ['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','交友','官禄','田宅','福德','父母'];

  const SIHUA = {
    '甲': ['廉贞','破军','武曲','太阳'],
    '乙': ['天机','天梁','紫微','太阴'],
    '丙': ['天同','天机','文昌','廉贞'],
    '丁': ['太阴','天同','天机','巨门'],
    '戊': ['贪狼','太阴','右弼','天机'],
    '己': ['武曲','贪狼','天梁','文曲'],
    '庚': ['太阳','武曲','太阴','天同'],
    '辛': ['巨门','太阳','文曲','文昌'],
    '壬': ['天梁','紫微','左辅','武曲'],
    '癸': ['破军','巨门','太阴','贪狼']
  };

  // Brightness tables [子,丑,寅,卯,辰,巳,午,未,申,酉,戌,亥]
  const BRIGHT = {
    '紫微': ['平','庙','旺','旺','得','旺','庙','庙','旺','旺','得','旺'],
    '天机': ['庙','陷','得','旺','利','平','庙','陷','得','旺','利','平'],
    '太阳': ['陷','不','旺','庙','旺','旺','庙','得','得','平','不','陷'],
    '武曲': ['旺','庙','得','利','庙','平','旺','庙','得','利','庙','平'],
    '天同': ['旺','不','利','平','平','庙','陷','不','旺','平','平','庙'],
    '廉贞': ['平','利','庙','平','利','陷','平','利','庙','平','利','陷'],
    '天府': ['庙','庙','庙','得','庙','得','旺','庙','得','旺','庙','得'],
    '太阴': ['庙','庙','旺','陷','陷','陷','不','不','利','不','旺','庙'],
    '贪狼': ['旺','庙','平','利','庙','陷','旺','庙','平','利','庙','陷'],
    '巨门': ['旺','不','庙','庙','陷','旺','旺','不','庙','庙','陷','旺'],
    '天相': ['庙','庙','庙','陷','得','得','庙','得','庙','陷','得','得'],
    '天梁': ['庙','旺','庙','庙','旺','陷','庙','旺','陷','得','旺','陷'],
    '七杀': ['旺','庙','庙','旺','庙','平','旺','庙','庙','旺','庙','平'],
    '破军': ['庙','旺','得','陷','旺','平','庙','旺','得','陷','旺','平'],
    '文昌': ['得','庙','陷','利','得','庙','陷','利','得','庙','陷','利'],
    '文曲': ['得','庙','平','旺','得','庙','陷','旺','得','庙','陷','旺'],
    '火星': ['陷','得','庙','利','陷','得','庙','利','陷','得','庙','利'],
    '铃星': ['陷','得','庙','利','陷','得','庙','利','陷','得/陷','庙','利'],
    '擎羊': ['陷','庙','—','陷','庙','—','陷','庙','—','陷','庙','—'],
    '陀罗': ['—','陷','庙','—','陷','陷','—','陷','庙','—','陷','陷']
  };

  const LUCUN = { '甲':'寅','乙':'卯','丙':'巳','丁':'午','戊':'巳','己':'午','庚':'申','辛':'酉','壬':'亥','癸':'子' };
  const KUI_YUE = { '甲':['丑','未'],'戊':['丑','未'],'庚':['丑','未'],'乙':['子','申'],'己':['子','申'],'丙':['亥','酉'],'丁':['亥','酉'],'壬':['卯','巳'],'癸':['卯','巳'],'辛':['午','寅'] };
  const LIU_CHANG_QU = { '甲':['巳','酉'],'乙':['午','申'],'丙':['申','午'],'丁':['酉','巳'],'戊':['申','午'],'己':['酉','巳'],'庚':['亥','卯'],'辛':['子','寅'],'壬':['寅','子'],'癸':['卯','亥'] };
  const TIANMA = { '寅':'申','午':'申','戌':'申','申':'寅','子':'寅','辰':'寅','巳':'亥','酉':'亥','丑':'亥','亥':'巳','卯':'巳','未':'巳' };

  function tenYunYao(stem, branch) {
    const lc = LUCUN[stem];
    const lci = BRANCHES.indexOf(lc);
    const qy = BRANCHES[(lci + 1) % 12];
    const tl = BRANCHES[(lci + 11) % 12];
    const [kui, yue] = KUI_YUE[stem];
    const [chang, qu] = LIU_CHANG_QU[stem];
    const ma = TIANMA[branch];
    const bi = BRANCHES.indexOf(branch);
    const hl = BRANCHES[(3 - bi + 12) % 12];
    const tx = BRANCHES[(3 - bi + 18) % 12];
    return `禄\`${lc}\` 羊\`${qy}\` 陀\`${tl}\` 魁\`${kui}\` 钺\`${yue}\` 昌\`${chang}\` 曲\`${qu}\` 马\`${ma}\` 鸾\`${hl}\` 喜\`${tx}\``;
  }

  function calculate(input, rules = {}) {
    if (C && C.assertSupportedDate) C.assertSupportedDate(input);
    const { year, month, day, hour, minute = 0, second = 0, tz = 8.0, lon = tz * 15.0, gender = 'M' } = input;
    const utHours = hour + minute / 60.0 + second / 3600.0 - tz;
    const jdUt = E.julday(year, month, day, utHours);
    const eotSec = E.equationOfTimeSec(jdUt);
    const ltcSec = E.longTimeCorrectionSec(lon, tz);
    const tstSec = rules.clock ? hour * 3600 + minute * 60 + second : hour * 3600.0 + minute * 60.0 + second + ltcSec + eotSec;
    const tstDayShift = Math.floor(tstSec / 86400.0);
    const tstHour = Math.floor((((tstSec % 86400.0) + 86400.0) % 86400.0) / 3600.0);
    const ziShift = !rules.midnight && tstHour >= 23 ? 1 : 0;
    const adjDate = E.revjul(Math.floor(E.julday(year, month, day, 12.0) + 0.5) + tstDayShift + ziShift);
    const lunar = E.solarToLunar(adjDate.year, adjDate.month, adjDate.day);
    const ly = lunar.lunarYear;
    const ld = Math.max(1, Math.min(30, lunar.lunarDay || 1));
    // Standard leap-month convention: first half (1..15) counts as current month, second half (16..30) advances to next month
    const lm = (lunar.isLeap && !rules.sameLeap && ld > 15) ? ((lunar.lunarMonth % 12) + 1) : lunar.lunarMonth;
    const hBi = Math.floor(((tstHour + 1) % 24) / 2);

    const yGzIdx = (ly - 4 + 6000) % 60;
    const yGz = GZ60[yGzIdx];
    const ySi = yGzIdx % 10, yBi = yGzIdx % 12;
    const yStem = STEMS[ySi], yBranch = BRANCHES[yBi];

    const isYangYear = (ySi % 2 === 0);
    const isMale = (gender === 'M');
    const clockWise = (isYangYear && isMale) || (!isYangYear && !isMale);

    // MingGong & ShenGong
    const mingBi = ((2 + (lm - 1) - hBi) % 12 + 24) % 12;
    const shenBi = ((2 + (lm - 1) + hBi) % 12 + 24) % 12;

    // Palace Stems (WuHuDun from ySi)
    const wuHuDun = C ? C.wuHuDun : (si, bi) => STEMS[(((si % 5) * 2 + 2) + (bi - 2 + 12) % 12) % 10] + BRANCHES[bi];
    const palaceGz = BRANCHES.map((_, bi) => wuHuDun(ySi, bi));

    // Bureau (五行局) from MingGong NaYin
    const mingGz = palaceGz[mingBi];
    const mingNayin = NAYIN[Math.floor(GZ60.indexOf(mingGz) / 2)];
    const elem = mingNayin.slice(-1);
    const BUREAU_MAP = { '水': [2, '水二局', 8], '木': [3, '木三局', 11], '金': [4, '金四局', 5], '土': [5, '土五局', 8], '火': [6, '火六局', 2] };
    const [bureauNum, bureauName, csStartBi] = BUREAU_MAP[elem];

    // Place ZiWei & TianFu
    const rem = ld % bureauNum;
    const X = rem === 0 ? 0 : (bureauNum - rem);
    const Q = (ld + X) / bureauNum;
    const zwBi = ((2 + (Q - 1) + (X % 2 === 1 ? -X : X)) % 12 + 24) % 12;
    const tfBi = (4 - zwBi + 12) % 12; // symmetric across 寅(2)-申(8)

    const majors = Array.from({ length: 12 }, () => []);
    const starBranch = {};
    const putMajor = (name, bi) => { majors[bi].push(name); starBranch[name] = BRANCHES[bi]; };

    // ZiWei ring
    putMajor('紫微', zwBi);
    putMajor('天机', (zwBi + 11) % 12);
    putMajor('太阳', (zwBi + 9) % 12);
    putMajor('武曲', (zwBi + 8) % 12);
    putMajor('天同', (zwBi + 7) % 12);
    putMajor('廉贞', (zwBi + 4) % 12);
    // TianFu ring
    putMajor('天府', tfBi);
    putMajor('太阴', (tfBi + 1) % 12);
    putMajor('贪狼', (tfBi + 2) % 12);
    putMajor('巨门', (tfBi + 3) % 12);
    putMajor('天相', (tfBi + 4) % 12);
    putMajor('天梁', (tfBi + 5) % 12);
    putMajor('七杀', (tfBi + 6) % 12);
    putMajor('破军', (tfBi + 10) % 12);

    // Auxiliary & Malefic Stars
    const aux = Array.from({ length: 12 }, () => []);
    const zuoBi = (4 + lm - 1) % 12;
    const youBi = (10 - (lm - 1) + 12) % 12;
    const changBi = (10 - hBi + 12) % 12;
    const quBi = (4 + hBi) % 12;
    const kongBi = (11 - hBi + 12) % 12;
    const jieBi = (11 + hBi) % 12;

    starBranch['左辅'] = BRANCHES[zuoBi];
    starBranch['右弼'] = BRANCHES[youBi];
    starBranch['文昌'] = BRANCHES[changBi];
    starBranch['文曲'] = BRANCHES[quBi];

    const huoStart = '寅午戌'.includes(yBranch) ? 1 : ('申子辰'.includes(yBranch) ? 2 : ('巳酉丑'.includes(yBranch) ? 3 : 9));
    const lingStart = '寅午戌'.includes(yBranch) ? 3 : 10;
    const huoBi = (huoStart + hBi) % 12;
    const lingBi = (lingStart + hBi) % 12;

    const lcBi = BRANCHES.indexOf(LUCUN[yStem]);
    const qyBi = (lcBi + 1) % 12, tlBi = (lcBi + 11) % 12;
    const [kuiB, yueB] = KUI_YUE[yStem];
    const maBi = BRANCHES.indexOf(TIANMA[yBranch]);

    aux[zuoBi].push({ name: '左辅', b: '' });
    aux[youBi].push({ name: '右弼', b: '' });
    aux[changBi].push({ name: '文昌', b: `（${BRIGHT['文昌'][changBi]}）` });
    aux[quBi].push({ name: '文曲', b: `（${BRIGHT['文曲'][quBi]}）` });
    aux[BRANCHES.indexOf(kuiB)].push({ name: '天魁', b: '' });
    aux[BRANCHES.indexOf(yueB)].push({ name: '天钺', b: '' });
    aux[lcBi].push({ name: '禄存', b: '' });
    aux[maBi].push({ name: '天马', b: '' });
    aux[qyBi].push({ name: '擎羊', b: `（${BRIGHT['擎羊'][qyBi]}）` });
    aux[tlBi].push({ name: '陀罗', b: `（${BRIGHT['陀罗'][tlBi]}）` });
    aux[huoBi].push({ name: '火星', b: `（${BRIGHT['火星'][huoBi]}）` });
    aux[lingBi].push({ name: '铃星', b: `（${BRIGHT['铃星'][lingBi]}）` });
    aux[kongBi].push({ name: '地空', b: '' });
    aux[jieBi].push({ name: '地劫', b: '' });

    // Minor Stars (with REVISED 封诰 寅上起子顺数 & REVISED 截空 正傍!)
    const minors = Array.from({ length: 12 }, () => []);
    minors[(6 + hBi) % 12].push('台辅');
    minors[(2 + hBi) % 12].push('封诰'); // REVISED: 寅(2)起子顺数至生时 -> 亥时落丑(1)福德宫！
    minors[(zuoBi + ld - 1) % 12].push('三台');
    minors[(youBi - (ld - 1) + 60) % 12].push('八座');
    minors[(changBi + ld - 2 + 60) % 12].push('恩光');
    minors[(quBi + ld - 2 + 60) % 12].push('天贵');
    minors[(4 + yBi) % 12].push('龙池');
    minors[(10 - yBi + 12) % 12].push('凤阁');
    minors[(mingBi + yBi) % 12].push('天才');
    minors[(shenBi + yBi) % 12].push('天寿');
    minors[(3 - yBi + 12) % 12].push('红鸾');
    minors[(3 - yBi + 18) % 12].push('天喜');
    minors[(9 + lm - 1) % 12].push('天刑');
    minors[(1 + lm - 1) % 12].push('天姚');
    minors[(10 - yBi + 12) % 12].push('年解');
    minors[[8,8,10,10,0,0,2,2,4,4,6,6][lm - 1]].push('月解');
    minors[[5,8,2,11,5,8,2,11,5,8,2,11][lm - 1]].push('天巫');
    minors[[10,5,4,2,7,3,11,7,2,6,10,2][lm - 1]].push('天月');
    minors[[2,0,10,8,6,4,2,0,10,8,6,4][lm - 1]].push('阴煞');
    minors[{ '甲':7,'乙':4,'丙':5,'丁':2,'戊':3,'己':9,'庚':11,'辛':9,'壬':10,'癸':6 }[yStem]].push('天官');
    minors[{ '甲':9,'乙':8,'丙':0,'丁':11,'戊':3,'己':2,'庚':6,'辛':5,'壬':6,'癸':5 }[yStem]].push('天福');
    minors[{ '甲':5,'乙':6,'丙':0,'丁':5,'戊':6,'己':8,'庚':2,'辛':6,'壬':9,'癸':11 }[yStem]].push('天厨');
    minors[(6 - yBi + 12) % 12].push('天哭');
    minors[(6 + yBi) % 12].push('天虚');
    minors['亥子丑'.includes(yBranch) ? 2 : ('寅卯辰'.includes(yBranch) ? 5 : ('巳午未'.includes(yBranch) ? 8 : 11))].push('孤辰');
    minors['亥子丑'.includes(yBranch) ? 10 : ('寅卯辰'.includes(yBranch) ? 1 : ('巳午未'.includes(yBranch) ? 4 : 7))].push('寡宿');
    minors[[8,9,10,5,6,7,2,3,4,11,0,1][yBi]].push('蜚廉');
    minors[[5,1,9,5,1,9,5,1,9,5,1,9][yBi]].push('破碎');
    minors[(yBi + 1) % 12].push('天空');
    // REVISED 截空: 阳年阳支为正、阴支为傍；阴年阴支为正、阳支为傍！
    const JIEKONG_PAIR = { '甲':[8,9],'己':[8,9], '乙':[6,7],'庚':[6,7], '丙':[4,5],'辛':[4,5], '丁':[2,3],'壬':[2,3], '戊':[0,1],'癸':[0,1] }[yStem];
    minors[isYangYear ? JIEKONG_PAIR[0] : JIEKONG_PAIR[1]].push('截空（正）');
    minors[isYangYear ? JIEKONG_PAIR[1] : JIEKONG_PAIR[0]].push('截空（傍）');
    // 咸池、华盖、天伤、天使
    minors['申子辰'.includes(yBranch) ? 9 : ('寅午戌'.includes(yBranch) ? 3 : ('巳酉丑'.includes(yBranch) ? 6 : 0))].push('咸池');
    minors['申子辰'.includes(yBranch) ? 4 : ('寅午戌'.includes(yBranch) ? 10 : ('巳酉丑'.includes(yBranch) ? 1 : 7))].push('华盖');
    minors[(mingBi + 5) % 12].push('天伤'); // 交友宫
    minors[(mingBi + 7) % 12].push('天使'); // 疾厄宫

    // Natal SiHua & Outward Self-SiHua
    const natalSh = SIHUA[yStem]; // [禄,权,科,忌]
    const SH_NAMES = ['禄','权','科','忌'];

    const palaceNameAt = (mingRefBi, targetBi) => PALACE_NAMES[(mingRefBi - targetBi + 12) % 12];

    // 12 Palaces ordered from MingGong (0..11)
    const CS_RING = ['长生','沐浴','冠带','临官','帝旺','衰','病','死','墓','绝','胎','养'];
    const BS_RING = ['博士','力士','青龙','小耗','将军','奏书','飞廉','喜神','病符','大耗','伏兵','官府'];
    const SQ_RING = ['岁建','晦气','丧门','贯索','官符','小耗','岁破','龙德','白虎','天德','吊客','病符'];
    const JQ_RING = ['将星','攀鞍','岁驿','息神','华盖','劫煞','灾煞','天煞','指背','咸池','月煞','亡神'];
    const jiangStart = '申子辰'.includes(yBranch) ? 0 : ('寅午戌'.includes(yBranch) ? 6 : ('巳酉丑'.includes(yBranch) ? 9 : 3));

    const palaces = Array.from({ length: 12 }, (_, pIdx) => {
      const bi = (mingBi - pIdx + 12) % 12;
      const gz = palaceGz[bi];
      const pStem = gz[0], pBr = gz[1];
      const selfSh = SIHUA[pStem];
      let pTitle = PALACE_NAMES[pIdx];
      if (bi === shenBi) pTitle += '（身）';
      if (pStem === yStem && bi !== 0 && bi !== 1) pTitle += '（来因）';

      // Let's compute exact DaXian range for THIS palace bi:
      const dxOrder = clockWise ? (bi - mingBi + 12) % 12 : (mingBi - bi + 12) % 12;
      const startAge = bureauNum + dxOrder * 10;
      const endAge = startAge + 9;
      const startYr = ly + startAge - 1;
      const endYr = ly + endAge - 1;

      const majStr = majors[bi].map(mn => {
        const tags = [];
        const nIdx = natalSh.indexOf(mn);
        if (nIdx >= 0) tags.push(`生年${SH_NAMES[nIdx]}`);
        const sIdx = selfSh.indexOf(mn);
        if (sIdx >= 0) tags.push(`离心${SH_NAMES[sIdx]}`);
        return `${mn}（${BRIGHT[mn][bi]}）${tags.length ? '［' + tags.join('·') + '］' : ''}`;
      }).join('、') || '—';

      const auxStr = aux[bi].map(a => {
        const tags = [];
        const nIdx = natalSh.indexOf(a.name);
        if (nIdx >= 0) tags.push(`生年${SH_NAMES[nIdx]}`);
        const sIdx = selfSh.indexOf(a.name);
        if (sIdx >= 0) tags.push(`离心${SH_NAMES[sIdx]}`);
        return `${a.name}${a.b}${tags.length ? '［' + tags.join('·') + '］' : ''}`;
      }).join('、') || '—';

      const cs = CS_RING[clockWise ? (bi - csStartBi + 12) % 12 : (csStartBi - bi + 12) % 12];
      const bs = BS_RING[clockWise ? (bi - lcBi + 12) % 12 : (lcBi - bi + 12) % 12];
      const sq = SQ_RING[(bi - yBi + 12) % 12];
      const jq = JQ_RING[(bi - jiangStart + 12) % 12];

      return {
        pIdx, bi, title: pTitle, baseName: PALACE_NAMES[pIdx], gz,
        dxStr: `${String(startAge).padStart(2, '0')}–${String(endAge).padStart(2, '0')} (${startYr}–${endYr})`,
        majors: majStr, aux: auxStr, minors: minors[bi].join('、') || '—',
        rings: `${cs} / ${bs} / ${sq} / ${jq}`
      };
    });

    // 48 Palace-Stem Flying SiHua Matrix (1.2.A)
    const sihuaMatrix = palaces.map(p => {
      const st = p.gz[0];
      const oppBr = BRANCHES[(p.bi + 6) % 12];
      const notes = [];
      const cols = SIHUA[st].map((star, k) => {
        const tb = starBranch[star];
        const tp = palaceNameAt(mingBi, BRANCHES.indexOf(tb));
        let tag = '';
        if (tb === p.gz[1]) { tag = ' ［离心自化］'; notes.push(`${star}离心自化${SH_NAMES[k]}`); }
        else if (tb === oppBr) { tag = ' ［向心入对宫］'; notes.push(`${star}向心${SH_NAMES[k]}→${tp}`); }
        return `${star} → ${tp}［${tb}］${tag}`;
      });
      return { title: p.title, gz: p.gz, lu: cols[0], quan: cols[1], ke: cols[2], ji: cols[3], note: notes.join('；') || '—' };
    });

    // 12 DaXian (1.3.A)
    const majStr = (bIdx) => majors[bIdx].length ? majors[bIdx].join('·') : '无主星';
    const daXianRows = Array.from({ length: 12 }, (_, step) => {
      const bi = clockWise ? (mingBi + step) % 12 : (mingBi - step + 12) % 12;
      const gz = palaceGz[bi];
      const st = gz[0], br = gz[1];
      const startAge = bureauNum + step * 10, endAge = startAge + 9;
      const startYr = ly + startAge - 1, endYr = ly + endAge - 1;
      const qianBi = (bi + 6) % 12, caiBi = (bi + 8) % 12, guanBi = (bi + 4) % 12;
      const threeFang = `命［${br}］${majStr(bi)}｜迁［${BRANCHES[qianBi]}］${majStr(qianBi)}｜财［${BRANCHES[caiBi]}］${majStr(caiBi)}｜官［${BRANCHES[guanBi]}］${majStr(guanBi)}`;
      const shParts = SIHUA[st].map((star, k) => {
        const tb = starBranch[star];
        const tBi = BRANCHES.indexOf(tb);
        const dp = palaceNameAt(bi, tBi);
        const np = palaceNameAt(mingBi, tBi);
        const nIdx = natalSh.indexOf(star);
        const nTag = nIdx >= 0 ? `［生年${SH_NAMES[nIdx]}］` : '';
        let clash = '';
        if (k === 3) {
          const cBi = (tBi + 6) % 12;
          const cb = BRANCHES[cBi];
          clash = `（冲限${palaceNameAt(bi, cBi)} / 本${palaceNameAt(mingBi, cBi)}［${cb}］）`;
        }
        return `${SH_NAMES[k]}:${star}${nTag}→限${dp} / 本${np}［${tb}］${clash}`;
      });
      return {
        step: `第 ${step + 1} 限`,
        ages: `${String(startAge).padStart(2, '0')}–${String(endAge).padStart(2, '0')} (${startYr}–${endYr})`,
        gz, natPalace: `本${palaceNameAt(mingBi, bi)}`,
        threeFang,
        yunyao: tenYunYao(st, br),
        sihua: shParts.join('；'),
        bi, shStars: SIHUA[st]
      };
    });

    // 103 LiuNian (1.3.B)
    const xiaoXianStartBi = '寅午戌'.includes(yBranch) ? 4 : ('申子辰'.includes(yBranch) ? 10 : ('巳酉丑'.includes(yBranch) ? 7 : 1));
    const ziDouBi = ((0 - (lm - 1) + hBi) % 12 + 24) % 12; // 子年斗君 (卯宫!)
    const birthDouBi = (ziDouBi + yBi) % 12; // 生年斗君 (辰宫!)
    const MING_ZHU = { '子':'贪狼','丑':'巨门','寅':'禄存','卯':'文曲','辰':'廉贞','巳':'武曲','午':'破军','未':'武曲','申':'廉贞','酉':'文曲','戌':'禄存','亥':'巨门' };
    const SHEN_ZHU = { '子':'火星','丑':'天相','寅':'天梁','卯':'天同','辰':'文昌','巳':'天机','午':'火星','未':'天相','申':'天梁','酉':'天同','戌':'文昌','亥':'天机' };

    const TONGXIAN = ['童限一命','童限二财','童限三疾','童限四夫','童限五福','童限六官'];
    const liuNianRows = Array.from({ length: 103 }, (_, idx) => {
      const vAge = idx + 1;
      const yr = ly + idx;
      const lnIdx = (yr - 4 + 6000) % 60;
      const lnGz = GZ60[lnIdx];
      const st = lnGz[0], br = lnGz[1];
      const lnBi = lnIdx % 12;
      const natP = palaceNameAt(mingBi, lnBi);

      let dxRef = null, dxLabel = TONGXIAN[idx] || '童限';
      let col3 = `［${palaceGz[lnBi]}］ ${majStr(lnBi)}（本${natP}）`;
      if (vAge >= bureauNum) {
        const dxIdx = Math.floor((vAge - bureauNum) / 10);
        dxRef = (dxIdx >= 0 && dxIdx < daXianRows.length) ? daXianRows[dxIdx] : null;
        dxLabel = dxRef ? `${dxRef.gz}限` : '超限';
        if (dxRef) {
          const dxP = palaceNameAt(dxRef.bi, lnBi);
          const sameTag = dxRef.bi === lnBi ? ' ［岁限同宫］' : '';
          col3 = `［${palaceGz[lnBi]}］ ${majStr(lnBi)}（限${dxP} / 本${natP}）${sameTag}`;
        }
      }

      const xxBi = isMale ? (xiaoXianStartBi + idx) % 12 : (xiaoXianStartBi - idx + 120) % 12;
      const xxLn = palaceNameAt(lnBi, xxBi);
      const xxDx = dxRef ? palaceNameAt(dxRef.bi, xxBi) : null;
      const xxNat = palaceNameAt(mingBi, xxBi);
      const xxPal = xxDx ? `流${xxLn} / 限${xxDx} / 本${xxNat}` : `流${xxLn} / 本${xxNat}`;
      const djBi = (ziDouBi + lnBi) % 12;

      const shParts = SIHUA[st].map((star, k) => {
        const tb = starBranch[star];
        const tBi = BRANCHES.indexOf(tb);
        const lp = palaceNameAt(lnBi, tBi);
        const dp = dxRef ? palaceNameAt(dxRef.bi, tBi) : null;
        const np = palaceNameAt(mingBi, tBi);
        const tags = [];
        const nIdx = natalSh.indexOf(star);
        if (nIdx >= 0) tags.push(`生年${SH_NAMES[nIdx]}`);
        if (dxRef) {
          const dIdx = dxRef.shStars.indexOf(star);
          if (dIdx >= 0) tags.push(`限${SH_NAMES[dIdx]}`);
        }
        const tagStr = tags.length ? `［${tags.join('·')}］` : '';
        const targetPal = dp ? `流${lp} / 限${dp} / 本${np}` : `流${lp} / 本${np}`;
        let clash = '';
        if (k === 3) {
          const cBi = (tBi + 6) % 12;
          const cPal = dxRef
            ? `流${palaceNameAt(lnBi, cBi)} / 限${palaceNameAt(dxRef.bi, cBi)} / 本${palaceNameAt(mingBi, cBi)}`
            : `流${palaceNameAt(lnBi, cBi)} / 本${palaceNameAt(mingBi, cBi)}`;
          clash = `（冲${cPal}［${BRANCHES[cBi]}］）`;
        }
        return `${SH_NAMES[k]}:${star}${tagStr}→${targetPal}［${tb}］${clash}`;
      });

      return {
        dxLabel, yearStr: `${yr} ${lnGz}`, vAge, col3,
        xxDj: `小限\`${BRANCHES[xxBi]}\`（${xxPal}） / 斗\`${BRANCHES[djBi]}\``,
        liuyao: tenYunYao(st, br),
        sihua: shParts.join('；')
      };
    });

    const laiYinP = palaces.find(p => p.gz[0] === yStem && p.bi !== 0 && p.bi !== 1) || palaces.find(p => p.gz[0] === yStem);

    // 1.2.B Six-Axis Outward Self-SiHua & Inward Cross-Axis SiHua Summary
    const AXIS_DEFS = [
      ['1. 命迁线', 0, 6], ['2. 兄友线', 1, 7], ['3. 夫官线', 2, 8],
      ['4. 子田线', 3, 9], ['5. 财福线', 4, 10], ['6. 父疾线', 5, 11]
    ];
    const sixAxisSummary = AXIS_DEFS.map(([axName, iA, iB]) => {
      const pA = palaces[iA], pB = palaces[iB];
      const brA = pA.gz[1], brB = pB.gz[1];
      const outA = SIHUA[pA.gz[0]].map((s, k) => starBranch[s] === brA ? `${s}离心自化${SH_NAMES[k]}` : null).filter(Boolean);
      const outB = SIHUA[pB.gz[0]].map((s, k) => starBranch[s] === brB ? `${s}离心自化${SH_NAMES[k]}` : null).filter(Boolean);
      const inAB = SIHUA[pA.gz[0]].map((s, k) => starBranch[s] === brB ? `${pA.baseName}［${pA.gz}］→${pB.baseName}: ${s}向心${SH_NAMES[k]}` : null).filter(Boolean);
      const inBA = SIHUA[pB.gz[0]].map((s, k) => starBranch[s] === brA ? `${pB.baseName}［${pB.gz}］→${pA.baseName}: ${s}向心${SH_NAMES[k]}` : null).filter(Boolean);
      const natOnAxis = natalSh.map((s, k) => {
        if (starBranch[s] === brA) return `${pA.baseName}坐${s}生年${SH_NAMES[k]}`;
        if (starBranch[s] === brB) return `${pB.baseName}坐${s}生年${SH_NAMES[k]}`;
        return null;
      }).filter(Boolean);
      const outStarList = [
        ...SIHUA[pA.gz[0]].filter(s => starBranch[s] === brA),
        ...SIHUA[pB.gz[0]].filter(s => starBranch[s] === brB),
      ];
      const inStarList = [
        ...SIHUA[pA.gz[0]].filter(s => starBranch[s] === brB),
        ...SIHUA[pB.gz[0]].filter(s => starBranch[s] === brA),
      ];
      const sharedStars = [...new Set(outStarList.filter(s => inStarList.includes(s)))];
      return {
        axis: `${axName}（${pA.title}［${pA.gz}］ ⇄ ${pB.title}［${pB.gz}］）`,
        outA: outA.length ? `${pA.baseName}［${pA.gz}］: ${outA.join('、')}` : `${pA.baseName}［${pA.gz}］: 无`,
        outB: outB.length ? `${pB.baseName}［${pB.gz}］: ${outB.join('、')}` : `${pB.baseName}［${pB.gz}］: 无`,
        inward: [...inAB, ...inBA].join('；') || '无本线直射向心',
        sharedStars,
        natalSummary: (() => {
          const parts = [];
          if (natOnAxis.length) parts.push(natOnAxis.join('；'));
          else parts.push('本线无生年四化坐守');
          if (sharedStars.length) parts.push(`同星离心/向心串联：${sharedStars.join('、')}`);
          return parts.join('；');
        })()
      };
    });

    const CN_MONTHS = ['','正','二','三','四','五','六','七','八','九','十','冬','腊'];
    const CN_DAYS = ['','初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
      '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
      '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];


    // Enrich 1.2.A sihuaMatrix with classical school variants & add ziwei.commentary
    const SIHUA_VARIANT = {
      '戊': '【流派异文】戊干化科各派有右弼/太阳/天机之分，本表采主流右弼化科',
      '庚': '【流派异文】庚干本表采主流「太阴化科·天同化忌」（飞星派另见天府化科·天相化忌）',
      '壬': '【流派异文】壬干本表采主流「左辅化科」（中州派另见天府化科）',
      '癸': '【流派异文】癸干本表采主流「太阴化科」（古派偶见右弼化科）'
    };
    sihuaMatrix.forEach(r => {
      const stem = r.gz[0];
      if (SIHUA_VARIANT[stem]) {
        r.note = r.note && r.note !== '—' ? `${r.note}；${SIHUA_VARIANT[stem]}` : SIHUA_VARIANT[stem];
      }
    });

    return {
      ...(rules.facts ? {facts:{ly,lm,hBi,mingBi,bureauNum,yStem,ziDouBi,majors,aux,starBranch}} : {}),
      meta: {
        lunarOutOfRange: !!lunar.outOfRange,
        lunarStr: `${yGz}年 ${lunar.isLeap ? '闰' : ''}${CN_MONTHS[lunar.lunarMonth]}月 ${CN_DAYS[ld]}日 ${BRANCHES[hBi]}时${lunar.outOfRange ? '（农历表仅覆盖1900–2115，当前以公历近似）' : ''}`,
        bureauName,
        mingGong: `［${mingGz}］`,
        shenGong: `［${palaceGz[shenBi]}］（寄${palaceNameAt(mingBi, shenBi)}）`,
        laiYin: `［${laiYinP.gz}］ ${laiYinP.baseName}`,
        mingZhu: MING_ZHU[BRANCHES[mingBi]],
        shenZhu: SHEN_ZHU[yBranch],
        ziDou: `${BRANCHES[ziDouBi]}宫`,
        birthDou: `${BRANCHES[birthDouBi]}宫（${yGz}年）`,
        natalSiHua: natalSh.map((s, i) => `${s}化${SH_NAMES[i]}（入${palaceNameAt(mingBi, BRANCHES.indexOf(starBranch[s]))}［${starBranch[s]}］）`).join('｜')
      },
      palaces,
      sihuaMatrix,
      sixAxisSummary,
      daXianRows,
      liuNianRows
    };
  }

  global.ZiWeiEngine = { calculate, SIHUA, PALACE_NAMES };
})(typeof globalThis !== 'undefined' ? globalThis : window);
