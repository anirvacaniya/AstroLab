/**
 * Multi-System Astrological Parameters Exporter (exporter.js)
 * Offline Markdown (mirroring reference 01-05 .md schemas) and pure-JS UTF-8 ZIP packager.
 */
;(function (global) {
  'use strict';

  const C = global.AstroCommon;
  const TAB_LABELS = {
    overview: '总览',
    vedic: '印度占星',
    western: '西方占星',
    bazi: '四柱八字',
    ziwei: '紫微斗数',
    qizheng: '七政四余'
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function cleanMetaStr(s) {
    return String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim();
  }

  function formatStamp(input) {
    const y = input.year;
    const mo = pad2(input.month);
    const d = pad2(input.day);
    const h = pad2(input.hour);
    const mi = pad2(input.minute);
    const s = pad2(input.second || 0);
    const c = C ? C.fmtCoord(input.lat, input.lon, 4) : `${Math.abs(Number(input.lat)).toFixed(4)}°${Number(input.lat) >= 0 ? 'N' : 'S'}, ${Math.abs(Number(input.lon)).toFixed(4)}°${Number(input.lon) >= 0 ? 'E' : 'W'}`;
    const cleanLoc = cleanMetaStr(input.locationName || [input.province, input.city].filter(Boolean).join(''));
    const cleanName = cleanMetaStr(input.name);
    return {
      compact: `${y}${mo}${d}_${h}${mi}`,
      display: `${y}-${mo}-${d} ${h}:${mi}`,
      displaySec: `${y}-${mo}-${d} ${h}:${mi}:${s}`,
      coord: c,
      locCoord: cleanLoc ? `${cleanLoc} · ${c}` : c,
      namePrefix: cleanName ? `${cleanName} · ` : '',
      tzStr: `UTC${input.tz >= 0 ? '+' : ''}${input.tz}`
    };
  }

  function mdCell(val) {
    if (val === null || val === undefined || val === '') return '—';
    return String(val)
      .replace(/\r?\n/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  }

  function mdTable(headers, rows) {
    const head = '| ' + headers.map(mdCell).join(' | ') + ' |';
    const sep = '| ' + headers.map(() => ':---').join(' | ') + ' |';
    const body = rows.map(r => '| ' + r.map(mdCell).join(' | ') + ' |');
    return [head, sep, ...body].join('\n');
  }

  function renderAstroSection(data) {
    const { input, vedic: v, bazi: b, ziwei: z } = data;
    const st = formatStamp(input);
    const a = v.astro;
    const name = cleanMetaStr(input.name);
    const rows = [
      ...(name ? [['**命主姓名**', name, '—']] : []),
      ['**性别**', ...(input.gender === 'F' ? ['女', '坤造'] : ['男', '乾造'])],
      ['**出生公历时间**', `\`${st.displaySec}\` (\`${st.tzStr}\`)`, `世界时 \`${a.utcStr}\``],
      ['**地理经纬度**', `\`${st.coord}\``, '—'],
      ['**儒略日 / 力学时差**', `JD(UT) = \`${a.jdUt}\`；ΔT = \`${a.dT} s\``, `真黄赤交角 ε = \`${a.trueEps}\``],
      ['**恒星时 / 赤经中天**', `LST = \`${a.lst}\`；RAMC = \`${a.ramc}°\``, `经度时差 \`${a.ltcStr}\``],
      ['**地方平 / 真太阳时**', `LMT \`${a.lmtStr}\` ／ TST \`${a.tstStr}\``, `均时差 EoT \`${C ? C.fmtSigned(a.eotSec, ' s') : ((Number(a.eotSec) >= 0 ? '+' : '') + a.eotSec + ' s')}\``],
      ['**视日出 / 视日落 / 昼长**', `${a.riseApp} / ${a.setApp}（昼长 \`${a.dayDurApp}\`）`, `Ishtkaal \`${a.ishtApp}\`（地心日出 ${a.riseGeo} / 日落 ${a.setGeo}）`],
      ...(a.solarNote ? [['**极区计算说明**', a.solarNote, '日出间隔不可用时以 — 标示']] : []),
      ...(data.western.houseNote ? [['**分宫说明**', data.western.houseNote, '昼夜按太阳地平高度判断']] : []),
      ['**恒星岁差对照**', `Lahiri 平/视 \`${a.ayaLahiri}\` / \`${a.ayaLahiriApp}\``, `True Citra \`${a.ayaTcTrue}\`；KP 平/视 \`${a.ayaKp}\` / \`${a.ayaKpApp}\``],
      ['**农历与印占五要素**', `${z.meta.lunarStr}`, `${a.panchanga}`],
      ['**节气交接（上节 / 下节）**', `${b.meta.prevJieStr}`, `下节：${b.meta.nextJieStr}（尚余 ${b.meta.remainStr}）`]
    ];
    return [
      '## 零、 基础天文与时间参数（Astronomical Parameters）',
      '',
      mdTable(['参数项', '精确计算基准值', '补充说明与对照'], rows)
    ].join('\n');
  }

  // =========================================================================
  // 00. Overview Markdown (for activeTab === 'overview')
  // =========================================================================
  function generateOverviewMd(data) {
    const st = formatStamp(data.input);
    const { vedic: v, western: w, bazi: b, ziwei: z, qizheng: q } = data;
    const summaryRows = [
      ['01 印度占星（Vedic Jyotish）', `上升 ${v.d1Rows[0].signCn} ${v.d1Rows[0].lahFmt.split(' ')[1]}；月亮 ${v.d1Rows[2].signCn}（${v.d1Rows[2].nakStr}）`, `True Citra 月宿 ${v.astro.moonNakJh} · 余限 ${v.astro.dasaBalance}`],
      ['02 西方占星（Western Tropical）', `${w.sect}；ASC ${w.angleRows[0].degFmt}；MC ${w.angleRows[1].degFmt}`, `太阳 ${w.planetRows[0].degFmt}；月亮 ${w.planetRows[1].degFmt}`],
      ['03 四柱八字（BaZi）', b.pillars.slice(0, 4).map(p => `${p.title}${p.gz}`).join(' · '), `${b.meta.genderLabel}；日元 ${b.meta.dayMaster}；交运 ${b.meta.daYunStart365}`],
      ['04 紫微斗数（Zi Wei Dou Shu）', `${z.meta.lunarStr}｜${z.meta.bureauName}｜命宫 ${z.meta.mingGong}｜身宫 ${z.meta.shenGong}`, `生年四化：${z.meta.natalSiHua}`],
      ['05 七政四余（Qi Zheng Si Yu）', `立命 ${q.meta.mingGong}`, `${q.meta.sectSummary}；太阴安身 ${q.meta.shenTaiYin}`]
    ];

    return [
      `# 多系统综合参数天文基准与总览档案（${st.namePrefix}${st.display} ${st.locCoord}）`,
      '',
      '> [!NOTE]',
      '> **档案说明**：本文件由本地离线多系统历算引擎实时生成，汇总印度占星、西方占星、四柱八字、紫微斗数与七政四余五大体系的共用高精度天文基准与核心纲领，不含主观断语。',
      '',
      renderAstroSection(data),
      '',
      '# 一、 五大体系核心纲领总览',
      '',
      mdTable(['体系名称', '核心定位参数', '运限与四化 / 昼夜纲领'], summaryRows),
      ''
    ].join('\n');
  }

  // =========================================================================
  // 01. Vedic Jyotish Markdown (mirrors 01_印度占星_Vedic_Jyotish_*.md)
  // =========================================================================
  function generateVedicMd(data) {
    const st = formatStamp(data.input);
    const v = data.vedic;
    const a = v.astro;
    const SIGNS_CN = global.AstroEphem ? global.AstroEphem.SIGNS_CN : ['白羊','金牛','双子','巨蟹','狮子','处女','天秤','天蝎','射手','摩羯','水瓶','双鱼'];
    const SIGNS_SHORT = global.AstroEphem ? global.AstroEphem.SIGNS_SHORT : ['Ar','Ta','Ge','Cn','Le','Vi','Li','Sc','Sg','Cp','Aq','Pi'];
    const P7 = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'];
    const P7_NAMES = { Su: 'Sun（太阳）', Mo: 'Moon（月亮）', Ma: 'Mars（火星）', Me: 'Mercury（水星）', Ju: 'Jupiter（木星）', Ve: 'Venus（金星）', Sa: 'Saturn（土星）', As: 'Lagna（上升）' };
    const asS1 = Math.floor(v.d1Rows[0].lahLon / 30);

    const out = [];
    out.push(`# 印度占星本命与全周期大运标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push('> **档案说明**：本文件由本地离线历算引擎按古典印度占星（Parashari / Jaimini / KP / Lal Kitab）标准实时推步生成，包含基础天文参数、D-1 本命盘与三王星、Chalit 不等宫、特殊上升点与显像点、分盘矩阵、Shadbala 六力与八分法（BAV/SAV/PAV/Pindas）、KP 四级体系及全周期大运三限表。');
    out.push('');
    out.push(renderAstroSection(data));
    out.push('');
    out.push(`### 0.1 日出日落、昼长、Ishtkaal 与大运余限（\`${st.displaySec}\`）`);
    out.push('');
    out.push(mdTable(
      ['参数项', '视盘面（Apparent）', '地心几何（Geometric）', '说明'],
      [
        ['日出时刻', `\`${a.riseApp}\``, `\`${a.riseGeo}\``, '当地标准时'],
        ['日落时刻', `\`${a.setApp}\``, `\`${a.setGeo}\``, '当地标准时'],
        ['昼长（Dinamana）', `\`${a.dayDurApp}\``, `\`${a.dayDurGeo}\``, '日出至日落间隔'],
        ['Ishtkaal（生时距日出）', `\`${a.ishtApp}\``, `\`${a.ishtGeo}\``, 'Ghati-Vighati-Para'],
        ['Vimshottari 出生余限', a.dasaBalance, a.moonNakJh, 'True Citra 月宿']
      ]
    ));

    if (v.avkahada && v.avkahada.length) {
      out.push('');
      out.push('### 0.2 Avkahada Chakra（True Citra 月宿）');
      out.push('');
      out.push(mdTable(
        ['类别', '参数项', '对应值'],
        v.avkahada.map(r => [`**${r.lCat}**`, r.lKey, r.lVal])
      ));
    }
    out.push('');
    out.push('# 一、 印度占星星盘参数（Vedic / Jyotish Data）');
    out.push('');
    out.push('## 1.1 本命盘（D-1 Rashi）星体度数、宿足、Karaka 与六十分部（Shashtiamsha）');
    out.push('');
    out.push(mdTable(
      ['星体 / 轴点', '星座', 'Lahiri', 'True Citra', '顺逆', '整宫（Rashi）', '二十七宿（Nakshatra）& 足（Pada）', '宿主（Star）', '子星（Sub）', '七曜 Karaka', '八曜 Karaka', 'D-60'],
      v.d1Rows.map(r => [r.label, r.signCn, `\`${r.lahFmt}\``, `\`${r.jhFmt}\``, r.retro, `H${r.house}`, r.nakStr, r.starLord, r.subLord, r.c7, r.c8, `\`${r.d60}\``])
    ));
    out.push('');
    out.push(`### A. 本命盘（D-1）三王星精确恒星坐标（\`${st.displaySec}\`）`);
    out.push('');
    out.push(mdTable(
      ['星体', 'Lahiri（FLG_SIDEREAL）', 'True Citra（FLG_TRUEPOS）', '顺逆', 'D-1 整宫', '二十七宿 & 足', '宿主（Star）', '子星（Sub）', '次子星（SS）'],
      v.outerRows.map(r => [r.label, `\`${r.lahFmt}\``, `\`${r.jhFmt}\``, r.retro, `H${r.house}`, r.nakStr, r.starLord, r.subLord, r.ssLord])
    ));
    out.push('');
    out.push(`### B. Chalit / Bhava Madhya 不等宫宫位表（${a.chalitSystem === 'Equal' ? 'Equal' : 'Sripati'} 分宫，\`${st.displaySec}\` Lahiri）`);
    out.push('');
    out.push(mdTable(
      ['宫位', '宫始（Bhav Begin / Sandhi）', '宫中点（Mid Bhav / Madhya）', 'Chalit 落星', '相对整宫（Rashi）变化'],
      v.chalitRows.map(r => [`第 ${r.house} 宫`, `\`${r.beginFmt}\``, `\`${r.midFmt}\``, r.occ, r.shift])
    ));
    out.push('');
    out.push('## 1.2 特殊上升点（Special Lagnas）、副星（Upagrahas）与显像点（Arudha Padas）');
    out.push('');
    out.push('### A. 特殊上升点、副星与敏感点');
    out.push('');
    out.push(mdTable(
      ['点位', '恒星位置', '二十七宿', 'D-1 整宫', 'D-9 落座', '定义'],
      v.specialLagnas.map(s => [`${s.name} (${s.code})`, `\`${s.fmt}\`${s.extra ? `（${s.extra}）` : ''}`, s.nak, `H${s.h1}（${s.s1Cn}）`, s.d9Cn, s.desc])
    ));
    out.push('');
    out.push('### B. 本命盘十二宫显像点（`Arudha Padas`：`AL` – `UL`）');
    out.push('');
    out.push(mdTable(
      ['代号', '梵文名', '星座', '宫位', '同宫星体'],
      v.arudhaD1.map(x => [`**${x.code}**`, x.sanskrit || '—', `${x.signCn}座`, `**H${x.house}**`, x.coBodies || '—'])
    ));
    out.push('');
    if (v.karakaTable && v.karakaTable.length) {
      out.push('### C. Sthira Karaka（固定象征星）与 Chara Karaka（动态象征星）对照');
      out.push('');
      out.push(mdTable(
        ['象征位（Karaka）', '固定象征星（Sthira）', '七曜动态（Chara 7）', '八曜动态（Chara 8）'],
        v.karakaTable.map(k => [`**${k.label}**`, k.sthira, `**${k.c7}**`, `**${k.c8}**`])
      ));
      out.push('');
    }
        out.push('### D. Karakamsa Chart 与 Swamsa Chart');
    out.push('');
    out.push(mdTable(
      ['宫位（自 AK D-9 起算）', '星座', 'Karakamsa（D-1）', 'Swamsa（D-9）'],
      v.karakamsaRows.map(k => [`第 ${k.house} 宫`, k.signCn.endsWith('座') ? k.signCn : `${k.signCn}座`, k.d1, k.d9])
    ));
    out.push('');
    out.push('## 1.3 分盘落座总表（含两种 D-2 · True Citra 口径）（Complete Varga Matrices：`D-1` 至 `D-60`）');
    out.push('');
    out.push('### A. 分盘上升与九曜落座表（True Citra 岁差基准）');
    out.push('');
    out.push(mdTable(
      ['分盘', 'As 升', 'Su 日', 'Mo 月', 'Ma 火', 'Me 水', 'Ju 木', 'Ve 金', 'Sa 土', 'Ra 罗（平/真）', 'Ke 计（平/真）'],
      v.vargaTable.map(r => [r.vTitle, ...['As','Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'].map(k => r.cells[k])])
    ));
    out.push('');
    out.push('### B. 分盘特殊上升点与副星落座总表（`HL, GL, SL, PP, BB, Md, Gk`）');
    out.push('');
    out.push(mdTable(
      ['分盘', 'HL 小时升', 'GL 刻升', 'SL 吉祥升', 'PP 气息升', 'BB 月罗中点', 'Md Maandi', 'Gk Gulika'],
      v.spVargaTable.map(r => [r.vKey, r.HL, r.GL, r.SL, r.PP, r.BB, r.Md, r.Gk])
    ));
    out.push('');
    out.push('### C. 分盘十二宫显像点落座总表（`AL, A2–A11, UL`）');
    out.push('');
    out.push(mdTable(
      ['分盘', '`AL`', '`A2`', '`A3`', '`A4`', '`A5`', '`A6`', '`A7`', '`A8`', '`A9`', '`A10`', '`A11`', '`UL`'],
      v.arudhaVargaTable.map(r => [r.vKey, r.AL, r.A2, r.A3, r.A4, r.A5, r.A6, r.A7, r.A8, r.A9, r.A10, r.A11, r.UL])
    ));
    out.push('');
    out.push('### D. 三王星十六分盘（`D-1` 至 `D-60`）落座与落宫表（Parashari 标准，Lahiri）');
    out.push('');
    out.push(mdTable(
      ['分盘', '上升（As）', 'Uranus 天王星', 'Neptune 海王星', 'Pluto 冥王星'],
      v.outerVargaTable.map(r => [r.vKey, r.asCn, r.Ur, r.Ne, r.Pl])
    ));
    out.push('');
    out.push('## 1.4 力量量化指标全表（Shadbala / Ashtakavarga / Friendship / Aspects）');
    out.push('');
    if (v.vimsopakaAvasthas && v.vimsopakaAvasthas.length) {
      out.push('### A. 行星综合强度（`Shadbala`）、分盘权重（`Vimsopaka`）与状态（`Avasthas`）');
      out.push('');
      out.push('> **口径说明**：本表 `Shadbala` 与下方 `1.4.B / 1.4.D` 采用**现代天文精细化为主、JHora 古法对照为辅**双轨输出——主值采用真实天文赤纬（含黄纬）`Ayana`、连续平太阳时 `Natonnata` 与不等宫（Sripati）`Dig / Bhava` 宫头；括号/对照行同步附注 JHora 古法值（BPHS 27.15 赤纬查表、昼夜二元 `Natonnata`、等宫四角）。两轨均统一保留 `D-2 (US)`、日月去重、连续三角特殊相位。');
      out.push('');
      out.push(mdTable(
        ['星体', 'Shadbala（Virupas / Rupas / %）', 'Ishta / Kashta', 'Shad（6）/ Sapta（7）', 'Dasa Varga（10）', 'Shodasa Varga（16）', 'Avastha（Age / Alert / Activity）'],
        v.vimsopakaAvasthas.map(r => [`**${r.planet}**`, r.sbStr, r.ikStr, r.shadSapta, r.dasaVarga, r.shodasaVarga, r.avastha])
      ));
      out.push('');
    }
    if (v.bhavaBala && v.bhavaBala.length) {
      out.push('### B. 十二宫位力量表（`Bhava Bala`）');
      out.push('');
      const bbCols = ['指标', ...v.bhavaBala.map(b => `${b.house}th`.replace('1th','1st').replace('2th','2nd').replace('3th','3rd').replace('11st','11th').replace('12nd','12th'))];
      const bbRows = [
        ['**Bhava Bala 现代主值（Virupas）**', ...v.bhavaBala.map(b => b.total.toFixed(2))],
        ['**In Rupas（现代主值）**', ...v.bhavaBala.map(b => b.rupas.toFixed(2))],
        ['Lord\'s Bala（现代宫主星力）', ...v.bhavaBala.map(b => b.lordBala.toFixed(2))],
        ['DigBala（宫位方位力）', ...v.bhavaBala.map(b => b.digBala.toFixed(2))],
        ['DrigBala（不等宫相位力）', ...v.bhavaBala.map(b => b.drigBala.toFixed(2))],
        ['**Relative Rank（现代排名）**', ...v.bhavaBala.map(b => `**#${b.rank}**`)]
      ];
      if (v.bhavaBalaJhora && v.bhavaBalaJhora.length) {
        bbRows.push(
          ['*JHora 古法对照（Virupas）*', ...v.bhavaBalaJhora.map(b => b.total.toFixed(2))],
          ['*JHora 古法 In Rupas*', ...v.bhavaBalaJhora.map(b => b.rupas.toFixed(2))],
          ['*JHora 古法 DrigBala（等宫）*', ...v.bhavaBalaJhora.map(b => b.drigBala.toFixed(2))],
          ['*JHora 古法排名*', ...v.bhavaBalaJhora.map(b => `#${b.rank}`)]
        );
      }
      out.push(mdTable(bbCols, bbRows));
      out.push('');
    }
        out.push('### C. 八分法点数全表（`Ashtakavarga`：`BAV`、`SAV` 及 `Pindas`）');
    out.push('');
    const avHeaders = ['星体', ...SIGNS_CN.map((s, i) => `${s}（\`H${(i - asS1 + 12) % 12 + 1}\`）`), '总计', '`Rasi / Graha / Sodhya Pinda`'];
    const avRows = ['As', ...P7].map(k => {
      const arr = v.bavJh[k];
      const sum = arr.reduce((x, y) => x + y, 0);
      const pd = v.pindas[k];
      return [k === 'As' ? 'Lagna (`As`)' : k, ...arr, sum, `${pd.rasi} / ${pd.graha} / **${pd.sodhya}**`];
    });
    avRows.push(['**SAV（JHora 标准）**', ...v.savJh, v.savJh.reduce((x, y) => x + y, 0), '七曜求和']);
    avRows.push(['**SAV（BPHS 异文）**', ...v.sav, v.sav.reduce((x, y) => x + y, 0), 'BPHS 672 格求和']);
    out.push(mdTable(avHeaders, avRows));
    out.push('');
    out.push('### D. Shadbala 六力明细拆解与强弱排名（现代天文为主 / JHora 古法对照）');
    out.push('');
    const hasJhSb = !!v.shadbalaJhora;
    const sbMetrics = [
      ['Uchcha Bala（曜升力）', k => v.shadbala[k].uchcha.toFixed(2)],
      ['Saptavargaja Bala（七分盘力·D-2 US）', k => v.shadbala[k].saptavargaja.toFixed(2)],
      ['Ojayugmarasyamsa Bala（奇偶力）', k => v.shadbala[k].ojayugma.toFixed(2)],
      ['Kendra Bala（角宫力）', k => v.shadbala[k].kendra.toFixed(2)],
      ['Drekkana Bala（三分力）', k => v.shadbala[k].drekkana.toFixed(2)],
      ['**Total Sthana Bala（位置力合计）**', k => `**${v.shadbala[k].sthana.toFixed(2)}**`],
      ['**Total Dig Bala（现代不等宫方位力）**', k => `**${v.shadbala[k].dig.toFixed(2)}**`],
      ...(hasJhSb ? [['*Dig Bala（JHora 等宫对照）*', k => v.shadbalaJhora[k].dig.toFixed(2)]] : []),
      ['Natonnata Bala（现代连续平太阳时）', k => v.shadbala[k].natonnata.toFixed(2)],
      ...(hasJhSb ? [['*Natonnata（JHora 昼夜二元对照）*', k => v.shadbalaJhora[k].natonnata.toFixed(2)]] : []),
      ['Paksha Bala（动态月相力·月双倍）', k => v.shadbala[k].paksha.toFixed(2)],
      ['Tribhaga Bala（三时力）', k => v.shadbala[k].tribhaga.toFixed(2)],
      ['Abda/Masa/Vara/Hora（年月日时主）', k => `\`${v.shadbala[k].amvh}\``],
      ['Ayana Bala（现代真赤纬·日双倍）', k => v.shadbala[k].ayana.toFixed(2)],
      ...(hasJhSb ? [['*Ayana Bala（JHora BPHS表对照）*', k => v.shadbalaJhora[k].ayana.toFixed(2)]] : []),
      ['**Total Kala Bala（现代时间力合计）**', k => `**${v.shadbala[k].kala.toFixed(2)}**`],
      ...(hasJhSb ? [['*Total Kala（JHora 古法对照）*', k => v.shadbalaJhora[k].kala.toFixed(2)]] : []),
      ['**Total Chesta Bala（现代 J2000 运动力·日月不计总）**', k => `**${v.shadbala[k].chesta.toFixed(2)}**`],
      ...(hasJhSb ? [['*Chesta Bala（JHora 古历对照）*', k => v.shadbalaJhora[k].chesta.toFixed(2)]] : []),
      ['Total Naisargika Bala（自然力）', k => v.shadbala[k].naisargika.toFixed(2)],
      ['Total Drik Bala（连续三角相位力）', k => v.shadbala[k].drik.toFixed(2)],
      ['**Total Shadbala（现代总分 Virupas）**', k => `**${v.shadbala[k].total.toFixed(2)}**`],
      ['**Shadbala in Rupas（现代鲁帕）**', k => `**${v.shadbala[k].rupas.toFixed(2)}**`],
      ['Minimum Requirement（最低达标）', k => v.shadbala[k].minRupas.toFixed(2)],
      ['**Strength Ratio（现代达标比）**', k => `**${v.shadbala[k].ratio.toFixed(2)}**`],
      ['**Relative Rank（现代强弱排名）**', k => `**#${v.shadbala[k].rank}**`],
      ...(hasJhSb ? [
        ['*Total Shadbala（JHora 古法对照 Virupas）*', k => v.shadbalaJhora[k].total.toFixed(2)],
        ['*Shadbala in Rupas（JHora 古法对照）*', k => v.shadbalaJhora[k].rupas.toFixed(2)],
        ['*Strength Ratio & Rank（JHora 古法对照）*', k => `${v.shadbalaJhora[k].ratio.toFixed(2)} (#${v.shadbalaJhora[k].rank})`]
      ] : [])
    ];
    out.push(mdTable(
      ['分项（Virupas）', 'Sun 太阳', 'Moon 月亮', 'Mars 火星', 'Mercury 水星', 'Jupiter 木星', 'Venus 金星', 'Saturn 土星'],
      sbMetrics.map(([label, fn]) => [label, ...P7.map(fn)])
    ));
    out.push('');
    out.push('### E. 行星友敌三表（Friendship Tables：先天 / 临时 / 五重综合）');
    out.push('');
    out.push(mdTable(
      ['星体', 'Sun 太阳', 'Moon 月亮', 'Mars 火星', 'Mercury 水星', 'Jupiter 木星', 'Venus 金星', 'Saturn 土星'],
      P7.map(p1 => [p1, ...P7.map(p2 => v.friendship[p1][p2])])
    ));
    out.push('');
    out.push('### F. Prastharashtakavarga（PAV 八分法逐星贡献原始矩阵）');
    out.push('');
    const pavCols = ['贡献星体', ...SIGNS_SHORT.map((s, i) => `${s}（H${(i - asS1 + 12) % 12 + 1}）`), '合计'];
    P7.forEach((pk, idx) => {
      out.push(`#### 6.${idx + 1} ${P7_NAMES[pk]} Prastharashtakavarga`);
      out.push('');
      const mat = v.pav[pk];
      const contribs = [...P7, 'As'];
      const pavRows = contribs.map(ck => {
        const arr = mat[ck];
        return [ck, ...arr, arr.reduce((x, y) => x + y, 0)];
      });
      const colSums = Array.from({ length: 12 }, (_, ci) => contribs.reduce((acc, ck) => acc + mat[ck][ci], 0));
      pavRows.push(['**总计**', ...colSums, colSums.reduce((x, y) => x + y, 0)]);
      out.push(mdTable(pavCols, pavRows));
      out.push('');
    });
    out.push('### G. 恒星西方相位权重表（Planetary / Bhav Madhya / KP Cusp）');
    out.push('');
    out.push('#### 7.1 星体间西方相位权重表（`Planetary Aspects - Western`）');
    out.push('');
    out.push(mdTable(
      ['星体 A', '星体 B', '相位', '容许度（Orb）', '入 / 出', '权重（Weight）'],
      v.aspectWeights.planetary.map(x => [x.a, x.b, x.type, `\`${x.orb}\``, x.app, `\`${x.weight}\``])
    ));
    out.push('');
    out.push('#### 7.2 星体对 Chalit 宫中点相位表（`Aspects On Bhav Madhya`）');
    out.push('');
    out.push(mdTable(
      ['星体', 'Bhav Madhya 相位'],
      v.aspectWeights.bhavMadhya.map(x => [x.planet, x.hits])
    ));
    out.push('');
    out.push('#### 7.3 星体对 KP 宫头相位表（`Aspects On KP Cusp`）');
    out.push('');
    out.push(mdTable(
      ['星体', 'KP 宫头相位'],
      v.aspectWeights.kpCusp.map(x => [x.planet, x.hits])
    ));
    out.push('');
    out.push(`## 1.5 KP 体系十二宫头表（${a.kpSystem}）`);
    out.push('');
    out.push(mdTable(
      ['KP 宫头', '度数', '星座主（Rashi）', '星宿主（Star）', '子星（Sub）', '次子星（Sub-Sub）', 'KP 宫内行星'],
      v.kpCusps.map(c => [`第 ${c.cusp} 宫`, `\`${c.fmt}\``, c.rashiLord, c.starLord, c.subLord, c.ssLord, c.occ])
    ));
    out.push('');
    out.push('### B. KP 行星四级主星与落宫表');
    out.push('');
    out.push(mdTable(
      ['星体', '黄经', '星座位置', 'KP 宫', '星座主（Rashi）', '星宿主（Star）', '子星（Sub）', '次子星（Sub-Sub）'],
      v.kpPlanets.map(p => [p.label, `\`${p.degFmt}\``, `\`${p.signFmt}\``, `H${p.house}`, p.rashiLord, p.starLord, p.subLord, p.ssDisplay])
    ));
    out.push('');
    out.push('### C. KP 主宰星（`Ruling Planets`）');
    out.push('');
    out.push(mdTable(
      ['项目', '星座主（Rashi）', '星宿主（Star）', '子星（Sub）', '日主（Day）'],
      v.kpRulingPlanets.map(r => [r.item, r.rashi, r.star, r.sub, r.day])
    ));
    out.push('');
    out.push('### D. KP 十二宫位指示星（`House Significators`）与行星指示宫位（`Planet Signification`）');
    out.push('');
    out.push(mdTable(
      ['KP 宫位', '宫头主（Lord）', 'A 级（落星之宿内星）', 'B 级（宫内落星）', 'C 级（宫主之宿内星）', 'D 级（宫头主）', '综合指示星'],
      v.kpSignificators.map(s => [`H${s.house}`, s.lord, s.A, s.B, s.C, s.D, s.all])
    ));
    out.push('');
    out.push(mdTable(
      ['行星', '综合指示宫位（Signification）', '落入 KP 宫', '守护 KP 宫'],
      v.kpPlanetSignification.map(p => [p.label, p.sig, p.house, p.own])
    ));
    out.push('');
    out.push('## 1.6 印占大运全周期数据表（Dasha Systems）');
    out.push('');
    out.push('### 1.6.1 `Vimsottari Dasa`（120 年星宿大运，9 大运 × 9 次限）');
    out.push('');
    out.push(mdTable(
      ['大运（MD）', '起止区间', ...Array.from({ length: 9 }, (_, i) => `次限 ${i + 1}`)],
      v.vimshottari.map(m => [`${m.lord} (${m.years}y)`, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `${ad.lord} \`${ad.start}\``)])
    ));
    out.push('');
    out.push('### 1.6.1.B Vimshottari 三限全表（`Pratyantar Dasha`）');
    out.push('');
    v.vimshottari.forEach(m => {
      out.push(`#### \`${m.lord}\` 大运（${m.start} ~ ${m.end}）`);
      out.push('');
      out.push(mdTable(
        ['大运-次限（MD-AD）', '次限区间', '三限 1–9（PD）'],
        m.ads.map(ad => [`${m.lord}-${ad.lord}`, `\`${ad.start} ~ ${ad.end}\``, ad.pds.map(pd => `${pd.lord} \`${pd.start}\``).join(' → ')])
      ));
      out.push('');
    });
    function pushRasiDasha(title, list) {
      if (!list || !list.length) return;
      out.push(title);
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', '次限 1 ~ 6', '次限 7 ~ 12'],
        list.map(c => [
          `**${c.sign}**`,
          `\`${c.start} ~ ${c.end}\``,
          c.ads.slice(0, 6).map(ad => `**${ad.sign}** \`${ad.start}\``).join(' → '),
          c.ads.slice(6, 12).map(ad => `**${ad.sign}** \`${ad.start}\``).join(' → ')
        ])
      ));
      out.push('');
    }
    if (v.ashtottari && v.ashtottari.length) {
      out.push('### 1.6.2 `Ashtottari Dasa`（108 年条件星宿大运，8 大运 × 8 次限）');
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', ...Array.from({ length: 8 }, (_, i) => `次限 ${i + 1}`)],
        v.ashtottari.map(m => [`**${m.lord}**`, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `**${ad.lord}** \`${ad.start}\``)])
      ));
      out.push('');
    }
    if (v.kalachakra && v.kalachakra.rows && v.kalachakra.rows.length) {
      out.push(`### 1.6.3 \`Kalachakra Dasa\`（时轮大运，${v.kalachakra.meta}）`);
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', ...Array.from({ length: 9 }, (_, i) => `次限 ${i + 1}`)],
        v.kalachakra.rows.map(m => [`**${m.sign}**`, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `**${ad.sign}** \`${ad.start}\``)])
      ));
      out.push('');
    }
    if (v.moolaDasa && v.moolaDasa.length) {
      out.push('### 1.6.4 `Moola Dasa`（根源业力大运 / Root of Events，9 大运 × 9 次限）');
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', ...Array.from({ length: 9 }, (_, i) => `次限 ${i + 1}`)],
        v.moolaDasa.map(m => [`**${m.lord}**`, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `**${ad.lord}** \`${ad.start}\``)])
      ));
      out.push('');
    }
    pushRasiDasha('### 1.6.5 `Narayana Dasa of D-1`（本命盘那罗延宫位大运，12 大运 × 12 次限）', v.narayanaDasa);
    pushRasiDasha('### 1.6.6 `Sudasa`（吉祥天女果报宫位大运 / Lakshmi\'s Blessings，12 大运 × 12 次限）', v.sudasa);
    pushRasiDasha('### 1.6.7 `Lagna Kendradi Rasi Dasa of D-1`（命宫角宫起宫位大运 / Fructification of Yogas，12 大运 × 12 次限）', v.lagnaKendradiDasa);
    pushRasiDasha('### 1.6.8 `Drigdasa of D-1`（视角宫位大运 / Religious and Spiritual Activities，12 大运 × 12 次限）', v.drigdasa);
    pushRasiDasha('### 1.6.9 `Shoola Dasa`（三叉戟宫位大运 / Troubles and Death，108 年制，12 大运 × 12 次限）', v.shoolaDasa);
    pushRasiDasha('### 1.6.10 `Niryana Shoola Dasa`（涅槃三叉戟宫位大运，12 大运 × 12 次限）', v.niryanaShoolaDasa);
        if (v.tribhagi && v.tribhagi.length) {
      out.push('### 1.6.11 `Vimsottari Dasa - Tribhagi variation`（三分压缩变体星宿运，120 年共 27 段 × 9 次限）');
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', ...Array.from({ length: 9 }, (_, i) => `次限 ${i + 1}`)],
        v.tribhagi.map(m => [m.lord, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `${ad.lord} \`${ad.start}\``)])
      ));
      out.push('');
    }
    if (v.yogini && v.yogini.length) {
      out.push('### 1.6.12 `Yogini Dasa`（36 年循环瑜伽母大运，24 段 × 8 次限）');
      out.push('');
      out.push(mdTable(
        ['大运（MD）', '起止区间', ...Array.from({ length: 8 }, (_, i) => `次限 ${i + 1}`)],
        v.yogini.map(m => [m.lord, `\`${m.start} ~ ${m.end}\``, ...m.ads.map(ad => `${ad.lord} \`${ad.start}\``)])
      ));
      out.push('');
    }
    out.push('### 1.6.13 `Jaimini Chara Dasa`（K.N. Rao 法：九曜双宫主制，12 宫大运 × 12 次限全表）');
    out.push('');
    out.push(mdTable(
      ['大运（MD）', '年数', '起止区间', '次限 1 ~ 6', '次限 7 ~ 12'],
      v.charaDasa.map(c => [
        `${c.sign}（${c.signCn}）`,
        `${c.years}y`,
        `\`${c.start} ~ ${c.end}\``,
        c.ads.slice(0, 6).map(ad => `${ad.sign} \`${ad.start}\``).join(' → '),
        c.ads.slice(6, 12).map(ad => `${ad.sign} \`${ad.start}\``).join(' → ')
      ])
    ));
    out.push('');
    out.push('### 1.6.14 `Sade Sati`（土星七年半）与 `Small Panoti`（小土煞）过境表');
    out.push('', v.sadeSatiNote);
    out.push('');
    out.push(mdTable(
      ['序号', '类型', '土星星座', '开始', '结束', '阶段（Phase）'],
      v.sadeSati.map((s, idx) => [idx + 1, s.type, s.sign, `\`${s.start}\``, `\`${s.end}\``, s.phase])
    ));
    out.push('');
    out.push('### 1.6.15 `Lal Kitab`（红书占星）行星状态与大运全周期表');
    out.push('');
    if (v.lalKitabStatus && v.lalKitabStatus.length) {
      out.push('#### 13.1 红书星盘落宫与行星状态表');
      out.push('');
      out.push(mdTable(
        ['星体', '红书固定宫', '对应星座'],
        v.lalKitabStatus.map(s => [`**${s.planet}**`, s.house, s.lkSign])
      ));
      out.push('');
    }
    out.push('#### 13.2 Lal Kitab Dasha 全周期表（35 年循环 × 3 轮）');
    out.push('');
    out.push(mdTable(
      ['轮次', '大运（MD）', '年数', '起止区间', '次限 1', '次限 2', '次限 3'],
      v.lalKitabDasha.map(r => [r.cycle, r.lord, r.years, `\`${r.range}\``, `\`${r.ad1}\``, `\`${r.ad2}\``, `\`${r.ad3}\``])
    ));
    out.push('');
    return out.join('\n');
  }

  // =========================================================================
  // 02. Western Tropical Markdown (mirrors 02_西方占星_Western_Tropical_*.md)
  // =========================================================================
  function generateWesternMd(data) {
    const st = formatStamp(data.input);
    const w = data.western;
    const allPos = [...w.planetRows, ...w.angleRows];

    const out = [];
    out.push(`# 西方占星（古典与古希腊体系）本命与运限标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push(`> **档案说明**：本文件由本地离线历算引擎按古典与古希腊西方占星体系实时生成（${w.sect}），包含回归黄道星体与四轴虚点坐标、先天尊贵与日光状态、古典接纳互容与恒星合相、三大分宫制、阿拉伯/希腊点、本命相位与 Moiety 光环相位，以及古希腊黄道释放法（Zodiacal Releasing）。`);
    out.push('');
    out.push(renderAstroSection(data));
    out.push('');
    out.push('# 一、 西方占星星盘参数（Western Tropical Data）');
    out.push('');
    out.push('## 1.1 回归黄道星体、虚点、赤道坐标与先天尊贵表（Tropical Positions & Dignities）');
    out.push('');
    out.push(`### 1.1.1 主星、四轴与核心虚点（${w.sect}）`);
    out.push('');
    out.push(mdTable(
      ['星体 / 虚点', '星座', '黄经', '日速（°/d）', '黄纬（Lat）', '赤经（RA）', '赤纬（Dec）', `${w.houseSystem} 宫`, '整宫', '尊贵 / 计分 / 日光'],
      allPos.map(r => {
        const extra = [r.dignity, r.scoreStr && r.scoreStr !== '—' ? `计分 ${r.scoreStr}` : '', r.solarCond && r.solarCond !== '—' ? r.solarCond : ''].filter(Boolean).join('；');
        return [r.name, r.sign, `\`${r.degFmt}\``, `\`${r.speedStr}\``, `\`${r.latStr}\``, `\`${r.raStr}\``, `\`${r.decStr}\``, r.hp, r.hw, extra || '—'];
      })
    ));
    out.push('');
    if (w.asteroidRows && w.asteroidRows.length) {
      out.push('### 1.1.2 现代小行星参考位（Asteroids）');
      out.push('');
      out.push(mdTable(
        ['小行星', '星座', '黄经', '顺逆', `${w.houseSystem} 宫`, '整宫', '备注'],
        w.asteroidRows.map(a => [`**${a.name}**`, a.sign, `\`${a.degMin}\``, a.retro, `**${a.hp}**`, a.hw, a.note])
      ));
      out.push('');
    }
    out.push('## 1.2 古典先天计分、后天日光状态、接纳互容与恒星合相（Classical Conditions & Fixed Stars）');
    out.push('');
    if (w.classical7Rows && w.classical7Rows.length) {
      out.push(`### 1.2.1 古典七星先天计分与后天附属状态（${w.sect} / ${w.houseSystem} 基准）`);
      out.push('');
      out.push(mdTable(
        ['星体', '黄经', '先天分', '日光与东/西出', `${w.houseSystem} 守护宫`, `${w.houseSystem} 耀升宫`],
        w.classical7Rows.map(c => [`**${c.name}**`, `\`${c.degFmt}\``, `**${c.scoreStr}**`, c.solarCond, c.domHouses, c.exaltHouses])
      ));
    }
    out.push('');
    out.push('### 1.2.2 古典接纳与互容表（Receptions & Mutual Receptions）');
    out.push('');
    out.push(mdTable(
      ['类型', '星体组合', '尊贵依据', '本命相位'],
      w.receptions.map(r => [r.type, r.pair, r.basis, r.aspect])
    ));
    out.push('');
    out.push('### 1.2.3 显著恒星黄经合相（Fixed Stars，岁差校正）');
    out.push('');
    if (w.fixedStarHits && w.fixedStarHits.length) {
      out.push(mdTable(
        ['恒星', '拜耳编号 / 星等', '黄经', '合相星体', '容许度（Orb）', '星性'],
        w.fixedStarHits.map(s => [s.star, s.bayer, `\`${s.starLon}\``, s.planet, `\`${s.orb}\``, s.nature])
      ));
    } else {
      out.push('当前星盘无显著紧密恒星合相。');
    }
    out.push('');
    out.push('## 1.3 三大分宫制十二宫头与宫主星飞宫对照表（House Cusps & Rulerships）');
    out.push('');
    out.push(mdTable(
      ['宫位', `**${w.houseSystem}**`, `**${w.regioSystem}**`, '**整宫**', `${w.houseSystem} 古典宫主`, `${w.houseSystem} 现代宫主`, '备注'],
      w.houseRows.map(h => [`H${h.house}`, `\`${h.placidus}\``, `\`${h.regio}\``, `\`${h.whole}\``, h.clFly, h.modFly, h.note])
    ));
    out.push('');
    out.push('## 1.4 阿拉伯点全表（Arabic Parts / Hellenistic Lots）');
    out.push('');
    out.push(mdTable(
      ['阿拉伯点', '公式', '黄经', `${w.houseSystem} 宫`, '整宫', '备注'],
      w.arabicLots.map(l => [l.name, `\`${l.formula}\``, `\`${l.degFmt}\``, l.hp, l.hw, l.note])
    ));
    out.push('');
    out.push('## 1.5 本命相位与赤纬平行总表（Natal Aspects & Declination Parallels）');
    out.push('');
    out.push('### 1.5.1 标准容许度核心相位与赤纬平行');
    out.push('');
    out.push(mdTable(
      ['星体 A', '星体 B', '相位', '容许度（Orb）', '入 / 出（A/S）'],
      w.aspects.map(a => [a.a, a.b, a.type, `\`${a.orb}\``, a.ap])
    ));
    out.push('');
    out.push('### 1.5.2 古典光环宽容许度（Moiety）及平交点补充相位');
    out.push('');
    out.push(mdTable(
      ['星体 A', '星体 B', '相位', '夹角', '容许度（Orb）', '入 / 出（A/S）', '依据'],
      w.moietyAspects.map(m => [m.a, m.b, m.type, `\`${m.exact}\``, `\`${m.orb}\``, m.ap, m.note])
    ));
    out.push('');
    out.push('## 1.6 古希腊黄道释放法全周期表（Hellenistic Zodiacal Releasing，`360d/yr`）');
    out.push('');
    out.push(`### 1.6.1 自精神点 \`Lot of Spirit\`（\`${w.zrSpirit.lotFmt}\`）`);
    out.push('');
    out.push(mdTable(
      ['L1 星座', '年数', '起止区间', 'L2 次限（`[LB]` = 解绑 Loosing of the Bond）'],
      w.zrSpirit.rows.map(r => [r.sign, r.years, `\`${r.range}\``, r.l2])
    ));
    out.push('');
    out.push(`### 1.6.2 自福点 \`Lot of Fortune\`（\`${w.zrFortune.lotFmt}\`）`);
    out.push('');
    out.push(mdTable(
      ['L1 星座', '年数', '起止区间', 'L2 次限（`[LB]` = 解绑 Loosing of the Bond）'],
      w.zrFortune.rows.map(r => [r.sign, r.years, `\`${r.range}\``, r.l2])
    ));
    out.push('');
    return out.join('\n');
  }

  // =========================================================================
  // 03. BaZi Markdown (mirrors 03_四柱八字_BaZi_*.md)
  // =========================================================================
  function generateBaZiMd(data, yearTables, focusYear) {
    const st = formatStamp(data.input);
    const b = data.bazi;

    const out = [];
    out.push(yearTables ? `# 四柱八字本命、神煞与逐年流运标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）` : `# 四柱八字本命、神煞与大运标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push(yearTables ? '> **档案说明**：本文件由本地离线历算引擎依据真太阳时与精确节气时刻推步生成，包含本命四柱与三垣（胎元·命宫·身宫）、主流与古籍双轨原局神煞、九步大运与逐年流年干支十神刑冲合害及动态神煞全表。' : '> **档案说明**：本文件由本地离线历算引擎依据真太阳时与精确节气时刻推步生成，包含本命四柱与三垣（胎元·命宫·身宫）、主流与古籍双轨原局神煞、九步大运。');
    out.push('');
    out.push(renderAstroSection(data));
    out.push('');
    out.push(yearTables ? '# 一、 四柱八字本命、神煞与逐年流运推演全表' : '# 一、 四柱八字本命、神煞与大运推演全表');
    out.push('');
    out.push('## 1.1 本命四柱与三垣（胎元·命宫·身宫）全息参数表');
    out.push('');
    out.push(mdTable(
      ['排盘纲领项', '实时核验值'],
      [
        ['造式与大运顺逆', `${b.meta.genderLabel} ｜ 日元 ${b.meta.dayMaster}`],
        ['地方平太阳时 / 真太阳时', `\`${b.meta.lmtStr}\` ／ \`${b.meta.tstStr}\``],
        ['上一节令（已过）', `${b.meta.prevJieStr}（已过 ${b.meta.elapsedStr}）`],
        ['下一节令（未至）', `${b.meta.nextJieStr}（尚余 ${b.meta.remainStr}）`],
        ['精确交脱大运时刻', `出生后 ${b.meta.daYunDays365} 日 → 回归年法 \`${b.meta.daYunStart365}\` ｜ 传统360日法 \`${b.meta.daYunStart360}\``],
        ['上运前童限小运', `${b.meta.xiaoYunGz}（神煞：${b.meta.xiaoYunShenSha || '—'}）`]
      ]
    ));
    out.push('');
    out.push(mdTable(
      ['柱别', '干支', '十神', '地支藏干', '日干长生', '自坐长生', '纳音', '旬空', '备注'],
      b.pillars.map(p => [p.title, `**${p.gz}**`, p.stemGod, p.hidden, p.dmCs, p.selfCs, p.nayin, p.xunkong, p.note])
    ));
    if (b.natalStructure) {
      out.push('');
      out.push(`* **原局干支刑冲合害结构**：天干（${b.natalStructure.stems}）；地支（${b.natalStructure.branches}）。`);
    }
    out.push('');
    out.push('## 1.2 原局四柱及三垣实带神煞核定表');
    out.push('');
    out.push(mdTable(
      ['柱位', '干支', '主流神煞（问真）', '《三命通会》自坐 / 三垣', '起例依据'],
      b.natalShenSha.map(s => [s.pillar, `**${s.gz}**`, s.mainstream, s.classical, s.basis || '—'])
    ));
    out.push('');
    out.push(yearTables ? '## 1.3 大运、小运与流年神煞' : '## 1.3 九步大运与当运神煞');
    out.push('');
    out.push('### A. 九步大运干支、十神、结构作用与当运神煞总表');
    out.push('');
    out.push(mdTable(
      ['运序', '大运', '十神', '藏干', '长生', '纳音', '旬空', '交运区间', '实岁 / 虚岁', '大运作用', '当运神煞'],
      b.daYunRows.map(r => [r.step, `**${r.gz}**`, r.stemGod, r.hidden, r.cs, r.nayin, r.xunkong, `\`${r.range}\``, r.ages, r.inter, r.shensha])
    ));
    out.push('');
    const years = yearTables ? b.liuNianRows : b.liuNianRows.filter(r => Number(r.year) === focusYear);
    if (yearTables || years.length) {
      out.push(yearTables ? `### B. ${years.length} 年流年干支、十神、刑冲合害与神煞` : `### B. ${focusYear} 年流年十神与神煞`);
      out.push('', b.meta.yearRule);
      out.push('');
      out.push(mdTable(
        ['大运 / 小运', '公历', '流年', '虚岁', '十神（干 / 支）', '长生', '纳音', '刑冲合害与伏吟', '流年神煞'],
        years.map(r => [r.daYunLabel, `\`${r.year}\``, `**${r.gz}**`, r.vAge, r.gods, r.cs, r.nayin, r.inter, r.shensha])
      ));
      out.push('');
    }
    return out.join('\n');
  }

  // =========================================================================
  // 04. Zi Wei Dou Shu Markdown (mirrors 04_紫微斗数_ZiWeiDouShu_*.md)
  // =========================================================================
  function generateZiWeiMd(data, yearTables, focusYear) {
    const st = formatStamp(data.input);
    const z = data.ziwei;

    const out = [];
    out.push(yearTables ? `# 紫微斗数全盘星曜、宫干四化、自化与大限流年标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）` : `# 紫微斗数全盘星曜、宫干四化、自化与大限标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push(yearTables ? '> **档案说明**：本文件由本地离线历算引擎实时排盘生成，涵盖本命十二宫全息星曜（甲级正曜、辅佐煞曜与乙丙级杂曜）、十二宫宫干四化（48 道飞化）、六组对宫线离心/向心自化、十二大限及一百零三年逐年流年四化流曜全表。' : '> **档案说明**：本文件由本地离线历算引擎实时排盘生成，涵盖本命十二宫全息星曜（甲级正曜、辅佐煞曜与乙丙级杂曜）、十二宫宫干四化（48 道飞化）、六组对宫线离心/向心自化、十二大限。');
    out.push('');
    out.push(renderAstroSection(data));
    out.push('');
    out.push(yearTables ? '# 一、 紫微斗数全盘星曜、宫干四化、自化与大限流年推演全表' : '# 一、 紫微斗数全盘星曜、宫干四化、自化与大限推演全表');
    out.push('');
    out.push('## 1.1 本命盘核心纲领与十二宫全息星曜排盘表');
    out.push('');
    out.push(mdTable(
      ['核心纲领项', '排盘核验值'],
      [
        ['农历与五行局', `${z.meta.lunarStr} ｜ **${z.meta.bureauName}**`],
        ['命宫 / 身宫 / 来因宫', `命宫 ${z.meta.mingGong} ｜ 身宫 ${z.meta.shenGong} ｜ 来因宫 ${z.meta.laiYin}`],
        ['命主 / 身主', `命主 ${z.meta.mingZhu} ｜ 身主 ${z.meta.shenZhu}`],
        ['子年斗君 / 生年斗君', `子斗 ${z.meta.ziDou} ｜ 生斗 ${z.meta.birthDou}`],
        ['生年四化', z.meta.natalSiHua]
      ]
    ));
    out.push('');
    out.push(mdTable(
      ['宫位', '干支', '大限', '主星', '辅煞禄马', '杂曜', '长生 / 博士 / 岁前 / 将前'],
      z.palaces.map(p => [p.title, `\`${p.gz}\``, `\`${p.dxStr}\``, p.majors, p.aux, p.minors, p.rings])
    ));
    out.push('');
    out.push('## 1.2 十二宫宫干四化飞伏全矩阵与自化（离心 / 向心）专项详表');
    out.push('');
    out.push('### A. 十二宫宫干四化（48 道飞化）落宫总表');
    out.push('');
    out.push(mdTable(
      ['宫位', '干支', '化禄', '化权', '化科', '化忌', '自化 / 异文'],
      z.sihuaMatrix.map(r => [r.title, `\`${r.gz}\``, r.lu, r.quan, r.ke, r.ji, r.note])
    ));
    out.push('');
    out.push('### B. 离心自化（本宫宫干化本宫星曜）与向心四化（射入对宫）六线全息汇总表');
    out.push('');
    out.push(mdTable(
      ['六线', '本宫离心', '对宫离心', '向心四化', '生年坐守与同星串联'],
      z.sixAxisSummary.map(a => [a.axis, a.outA, a.outB, a.inward, a.natalSummary])
    ));
    out.push('');
    const zwApprox = z.meta.lunarOutOfRange ? '（公历近似）' : '';
    out.push((yearTables ? '## 1.3 十二大限与一百零三年流年逐年四化流曜推演全表' : '## 1.3 十二大限与大限四化') + zwApprox);
    out.push('');
    out.push('### A. 十二大限十大运曜与大限四化飞伏总表' + zwApprox);
    out.push('');
    out.push(mdTable(
      ['大限', '虚岁 / 年份', '宫干支', '大限命宫', '三方四正', '十大运曜', '大限四化'],
      z.daXianRows.map(d => [d.step, `\`${d.ages}\``, `\`${d.gz}\``, d.natPalace, d.threeFang, d.yunyao, d.sihua])
    ));
    out.push('');
    const years = yearTables ? z.liuNianRows : z.liuNianRows.filter(r => parseInt(r.yearStr, 10) === focusYear);
    if (yearTables || years.length) {
      out.push((yearTables ? '### B. 一百零三年逐年流年、小限、子斗、流曜与流年四化全表' : `### B. ${focusYear} 年小限、流曜与流年四化`) + zwApprox);
      out.push('');
      out.push(mdTable(
        ['大限 / 童限', '流年', '虚岁', '流年命宫', '小限 / 斗君', '十大流曜', '流年四化'],
        years.map(r => [r.dxLabel, `\`${r.yearStr}\``, r.vAge, r.col3, r.xxDj, r.liuyao, r.sihua])
      ));
      out.push('');
    }
    return out.join('\n');
  }

  // =========================================================================
  // 05. Qi Zheng Si Yu Markdown (mirrors 05_七政四余_QiZhengSiYu_*.md)
  // =========================================================================
  function generateQiZhengMd(data, yearTables, focusYear) {
    const st = formatStamp(data.input);
    const q = data.qizheng;

    const out = [];
    out.push(`# 七政四余（果老星宗）星度、十干化曜、神煞与洞微百六限标准参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push(yearTables ? '> **档案说明**：本文件由本地离线历算引擎依据《张果星宗》盘制实时推步生成，包含立命立身与昼夜向背、十一曜天文黄经与清制二十八宿入宿度、十干变曜与十二宫神煞、洞微百六限（106 年）十二宫行限与逐度过宿交会详表，以及果老小限与流年太岁速查表。' : '> **档案说明**：本文件由本地离线历算引擎依据《张果星宗》盘制实时推步生成，包含立命立身与昼夜向背、十一曜天文黄经与清制二十八宿入宿度、十干变曜与十二宫神煞、洞微百六限（106 年）十二宫行限与逐度过宿交会详表。');
    out.push('');
    out.push(renderAstroSection(data));
    out.push('');
    out.push('# 一、 七政四余（果老星宗）完整星度、十干化曜、神煞与洞微百六限详表');
    out.push('');
    out.push('## 1.1 盘制基准、立命立身、四正点与昼夜向背总表');
    out.push('');
    out.push(mdTable(
      ['纲领项目', '实测盘面参数'],
      [
        ['立命宫度与命度主', q.meta.mingGong],
        ['果老太阴安身宫度', q.meta.shenTaiYin],
        ['《三辰通载》遇酉安身', q.meta.shenYuYou],
        ['官禄中天度（MC）', q.meta.mcStr],
        ['昼夜生盘与向明得体', q.meta.sectSummary]
      ]
    ));
    out.push('');
    out.push('## 1.2 十一曜（七政 + 四余）天文黄经、二十八宿入宿度、迟留伏逆全表');
    out.push('');
    out.push(mdTable(
      ['曜名', '宫度（回归十二宫）', '后天宫位（宫主）', '清制二十八宿（度主）', '黄纬', '行度状态', '掌管与化曜'],
      q.bodies11.map(b => [b.name, `\`${b.gongFmt}\``, b.houseStr, `\`${b.xiuFmt}\``, `\`${b.latStr}\``, b.motion, b.huaYaoStr || '—'])
    ));
    out.push('');
    out.push('## 1.3 《张果星宗》十干化曜、三元经纬与十二宫神煞全表');
    out.push('');
    out.push('### A. 十干变曜（十曜管库）与天干支岁诸星全表');
    out.push('');
    out.push(mdTable(
      ['体系', '名称', '职司', '星曜', '落宫与躔度', '《张果星宗》依据'],
      q.bianYaoRows.map(r => [r.cat, r.title, r.duty, r.planet, `\`${r.pos}\``, r.basis])
    ));
    out.push('');
    out.push('### B. 七政十二宫本命地煞（禄马贵人·驾前十二神·马前十二神）全表');
    out.push('');
    out.push(mdTable(
      ['地支（黄道宫）', '后天宫位（宫主）', '五虎遁干支', '驾前十二神', '马前十二神', '本命诸煞'],
      q.palace12Rows.map(r => [r.gong, r.house, `\`${r.gz}\``, r.suiQian, r.maQian, r.shaStr || '—'])
    ));
    out.push('');
    out.push('## 1.4 洞微百六限完整十二限总表与行度交会（过宿·顶度·对度·三方·四正）详表');
    out.push('');
    out.push('### A. 洞微百六限（1–106 岁）全周期十二宫行限总表');
    out.push('');
    out.push(mdTable(
      ['限序', '限管宫位', '限宫（限主）', '年数', '实岁', '公历起止', '统限（整宫制 · 行度/年速）', '量天尺（等距制 · 行度）', '原守与对照'],
      q.dongWeiLimits.map(l => [l.step, l.house, l.gong, `${l.yrs}y`, l.ageStr, `\`${l.dateStr}\``, l.spanStr, l.liangTianChi || '—', l.guardOpp || '—'])
    ));
    out.push('');
    out.push('### B. 洞微百六限逐度过宿与本命十一曜交会（守·冲·三方·四正）全周期历表');
    out.push('');
    out.push(mdTable(
      ['大限', '年月', '实岁', '洞微限度', '所躔星宿（度主）', '交会与触发'],
      q.dongWeiEvents.map(e => [e.limit, `\`${e.ym}\``, `\`${e.age}\``, `\`${e.degStr}\``, `\`${e.xiuStr}\``, e.desc])
    ));
    out.push('');
    const years = yearTables ? q.xiaoXianTable : focusYear ? q.xiaoXianTable.map(x => ({
      ...x,
      xxList: x.xxList.split(', ').find(t => t.includes('（' + focusYear) || t.includes('(' + focusYear)) || '',
      tsList: x.tsList.split(', ').find(t => t.startsWith(focusYear + '（') || t.startsWith(focusYear + '(')) || '',
    })).filter(x => x.xxList || x.tsList) : [];
    if (yearTables || years.length) {
      out.push(yearTables ? '### C. 《果老星宗》小限与流年太岁十二宫轮值全周期速查表（1–96 虚岁）' : `### C. ${focusYear} 年小限与太岁落宫`);
      out.push('');
      out.push('> **果老月限起法**：以当年小限所落之宫起生月，逆数十二月轮值十二宫。');
      out.push('');
      out.push(mdTable(
        ['小限宫（黄道宫）', '后天宫位（小限主）', '原守与冲照', yearTables ? '小限虚岁（1–96 岁）' : '小限虚岁', '太岁年份'],
        years.map(x => [x.gong, x.house, x.stars, x.xxList ? `\`${x.xxList}\`` : '—', x.tsList ? `\`${x.tsList}\`` : '—'])
      ));
      out.push('');
    }
    return out.join('\n');
  }

  // =========================================================================
  // Pure-JS Offline ZIP Packager (Store mode, UTF-8 flag 0x0800, CRC32)
  // =========================================================================
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    return new TextEncoder().encode(str);
  }

  function buildZip(entries) {
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encodeUtf8(entry.name);
      const dataBytes = entry.content instanceof Uint8Array ? entry.content : encodeUtf8(String(entry.content));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);      // version needed
      lv.setUint16(6, 0x0800, true);  // UTF-8 filename flag
      lv.setUint16(8, 0, true);       // compression: store
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, dataBytes);

      // Central Directory Header (46 bytes + name)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);      // version made by
      cv.setUint16(6, 20, true);      // version needed
      cv.setUint16(8, 0x0800, true);  // UTF-8 filename flag
      cv.setUint16(10, 0, true);      // compression: store
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + dataBytes.length;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of centralParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return out;
  }

  // =========================================================================
  // Public File Builders & Browser Download Triggers
  // =========================================================================
  function baseFile(data, tabKey, report) {
    const yearTables = !report || report.options.yearTables;
    const focusYear = report?.options.annual.includes(tabKey) ? report.options.year : null;
    const st = formatStamp(data.input);
    const key = tabKey || 'overview';
    if (key === 'vedic') return { filename: `01_印度占星_Vedic_Jyotish_${st.compact}.md`, content: generateVedicMd(data) };
    if (key === 'western') return { filename: `02_西方占星_Western_Tropical_${st.compact}.md`, content: generateWesternMd(data) };
    if (key === 'bazi') return { filename: `03_四柱八字_BaZi_${st.compact}.md`, content: generateBaZiMd(data, yearTables, focusYear) };
    if (key === 'ziwei') return { filename: `04_紫微斗数_ZiWeiDouShu_${st.compact}.md`, content: generateZiWeiMd(data, yearTables, focusYear) };
    if (key === 'qizheng') return { filename: `05_七政四余_QiZhengSiYu_${st.compact}.md`, content: generateQiZhengMd(data, yearTables, focusYear) };
    return { filename: `00_天文基准与多系统总览_${st.compact}.md`, content: generateOverviewMd(data) };
  }

  const systems = ['vedic', 'western', 'bazi', 'ziwei', 'qizheng'];
  // Match topics to the existing numbered sections. Unknown future topics stay with their own system.
  const placement = {
    vedic: [
      /宫主与照射|星座照射|Argala/,
      /距日与受照/,
      /分盘稳定性|岁差与交点/,
      null,
      null,
      /木土与交点|运限交集|Varshaphala/,
    ],
    western: [null, /定位星与闭环/, /宫头、四轴/, null, /相位图形/, /返照|法达|次限|食相|释放|行运|西占年度|太阳弧|月相|逆行|年主星/],
    bazi: [/通根|分日司令|原局干支关系/, null, /节令流月|流日|换日与起运/],
    ziwei: [/夹宫|出生口径/, /飞化来源/, /叠盘|斗君流月|流日与流时/],
    qizheng: [/宫度主链/, /宿界距离|十一曜 55 对|留逆|首次过宫/, /聚会|连珠|黄经覆盖弧/, /洞微路径|流曜|限度触及/],
  };
  function organize(md, key, report) {
    const groups = md.split(/(?=^## 1\.\d+ )/m);
    const bySection = groups.map(() => []);
    if (report.scans[key]) bySection[1].push(report.scans[key]);
    for (const block of report.parts[key].split(/(?=^### )/m)) {
      if (!block.trim()) continue;
      const title = block.split('\n', 1)[0];
      const j = placement[key].findIndex((pattern) => pattern?.test(title));
      const target = j >= 0 && bySection[j + 1] ? j + 1 : groups.length - 1;
      bySection[target].push(block.trim());
    }
    return groups
      .map((group, j) =>
        bySection[j].length ? group.trimEnd() + '\n\n' + bySection[j].join('\n\n') + '\n\n' : group
      )
      .join('');
  }
  // Public files share the same chapter structure and labels. The originalOnly
  // path preserves the reference tables with interpretive columns removed.
  function exportReport(data, options = {}) {
    if (options._report) return options._report;
    return global.AstroReport.build(data, {
      ...options, annual: options.annual ?? [],
      daily: options.daily,
      fullTransits: options.fullTransits === true &&
        (options.annual === true || (Array.isArray(options.annual) && options.annual.includes('western'))),
      yearTables: options.yearTables !== false,
    });
  }

  function reportSuffix(data, report, key) {
    const { year, month, day, minutes } = report.options;
    const keys = report.options.annual.filter(k => !key || k === key);
    const daily = month && (keys.includes('bazi') || keys.includes('ziwei'));
    const focus = keys.length || !key || key === 'western' ? '_' + year +
      (daily ? '-' + pad2(month) + (keys.includes('ziwei') ? '-' + pad2(day) : '') : '') : '';
    return formatStamp(data.input).compact + pad2(data.input.second || 0) + focus + (minutes ? '_pm'+minutes+'m' : '');
  }

  function markdownData(data) {
    // Literal metadata must not introduce Markdown links, HTML, new columns or headings.
    const input = {...data.input};
    for (const k of ['name','locationName','province','city']) {
      if (input[k]) input[k] = String(input[k]).replace(/[\r\n]+/g,' ').replace(/[&<>\\`*_{}\[\]#|!~]/g,
        ch => '&#' + ch.charCodeAt(0) + ';');
    }
    return {...data, input};
  }

  function natalSummary(d, key) {
    const {vedic:v, western:w, bazi:b, ziwei:z, qizheng:q} = d;
    switch (key) {
      case 'vedic': return [
        ['上升 · Lahiri',v.d1Rows[0].lahFmt], ['月亮 · Lahiri',v.d1Rows[2].lahFmt],
        ['月宿 · True Citra',v.astro.moonNakJh], ['出生余限',v.astro.dasaBalance],
      ];
      case 'western': return [
        ['太阳',w.planetRows[0].degFmt], ['月亮',w.planetRows[1].degFmt],
        ['上升 / 中天',w.angleRows.slice(0,2).map(x=>x.degFmt).join(' / ')], ['昼夜与分宫',w.sect+' · '+w.houseSystem],
      ];
      case 'bazi': return [
        ['年 / 月 / 日 / 时',b.pillars.slice(0,4).map(p=>p.gz).join(' / ')],
        ['日元',b.meta.dayMaster], ['真太阳时',b.meta.tstStr], ['交运 · 回归年法',b.meta.daYunStart365],
      ];
      case 'ziwei': return z.meta.lunarOutOfRange ? [['农历范围',z.meta.lunarStr]] : [
        ['命宫 / 身宫',z.meta.mingGong+' / '+z.meta.shenGong], ['五行局',z.meta.bureauName],
        ['命主 / 身主',z.meta.mingZhu+' / '+z.meta.shenZhu], ['生年四化',z.meta.natalSiHua],
      ];
      case 'qizheng': return [
        ['立命',q.meta.mingGong], ['太阴安身',q.meta.shenTaiYin],
        ['中天',q.meta.mcStr], ['昼夜',q.meta.sectSummary],
      ];
    }
  }

  function reportDocument(source, data, report, key) {
    const st = formatStamp(data.input);
    const {year,month,day} = report.options;
    const includes = sys => (!key || key === sys) && report.options.annual.includes(sys);
    const hasIndex = (!key || key === 'overview') && report.index;
    const hasAnnual = report.options.annual.some(includes);
    const west = !key || key === 'western';
    let header = report.header;
    if (!hasAnnual) {
      const focus = west ? ' · ' + year + ' 年西占重点窗口' : '';
      header = header.replace('专题年份 ' + year, '本命与完整运程' + focus);
      if (!west) header = header.replace('年度窗口含起点、不含终点，跨年时按年界截取。', '');
    }
    const scope = [];
    const pushMonthlyScope = () => {
      if (!month || !(includes('bazi') || includes('ziwei'))) return;
      const ym = `${year}-${pad2(month)}`;
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      if (includes('bazi') && !includes('ziwei')) {
        scope.push('流日 ' + ym);
        return;
      }
      if (includes('bazi')) scope.push('八字流日 ' + ym);
      if (includes('ziwei')) {
        const zm = report.meta?.ziwei;
        if (zm) {
          if (zm.daysCount === 0) scope.push(`紫微流日 ${ym}（表外，0 天）`);
          else if (zm.daysCount < daysInMonth) scope.push(`紫微流日 ${ym}（已展开 ${zm.daysCount} 天，${zm.firstIso}~${zm.lastIso}，其余表外）`);
          else scope.push(`紫微流日 ${ym}（${zm.daysCount} 天）`);
        } else {
          scope.push('紫微流日 ' + ym);
        }
        const requested = `${ym}-${pad2(day)}`;
        scope.push('紫微流时 ' + requested + (report.parts.ziwei.includes(requested + ' 时柱') ? '' : '（超出历表，未计算）'));
      }
    };
    if (Array.isArray(report.options.daily)) {
      const activeDaily = report.options.daily.filter(includes);
      if (hasAnnual && !report.options.month) {
        if (!activeDaily.length) {
          scope.push(year + ' 年年度轻量（未展开全年日级）');
        } else {
          const fullDaily = [], partialDaily = [], unexpandedDaily = [];
          for (const k of activeDaily) {
            const base = TAB_LABELS[k] || k;
            if (k === 'ziwei' && report.meta?.ziwei) {
              const zm = report.meta.ziwei;
              if (zm.daysCount === 0) {
                unexpandedDaily.push(`${base}（表外，0 天）`);
                continue;
              }
              if (zm.daysCount < zm.fullYearDays) {
                partialDaily.push(`${base}（已展开 ${zm.daysCount} 天，${zm.firstIso}~${zm.lastIso}，其余表外）`);
                continue;
              }
            }
            fullDaily.push(base);
          }
          const parts = [];
          if (fullDaily.length) parts.push(`${year} 年展开全年日级：${fullDaily.join('、')}`);
          if (partialDaily.length) parts.push(`${parts.length ? '' : `${year} 年`}部分展开日级：${partialDaily.join('、')}`);
          if (unexpandedDaily.length) parts.push(`${parts.length ? '' : `${year} 年`}日级未展开：${unexpandedDaily.join('、')}`);
          scope.push(parts.join('；'));
        }
      }
      pushMonthlyScope();
      if (includes('western') && report.options.west?.period === 'birthday') {
        scope.push('西占按生日年计算，五系年度索引仍按公历年');
      }
    } else {
      if (includes('western')) {
        scope.push(year+' 年西占行运'+(report.options.fullTransits?'全表与重点窗口':'重点窗口'));
        if(report.options.west?.period==='birthday')scope.push('西占按生日年计算，五系年度索引仍按公历年');
      }
      if (includes('bazi') || includes('ziwei')) {
        if (month) pushMonthlyScope();
        else scope.push('未展开流日');
      }
    }
    const anchor = id => `<a id="astro-${id}"></a>`;
    const links = ['[天文基准](#astro-base)'];
    if (hasIndex) links.push('[年度索引](#astro-year)');
    const numbered = source.trim().split(/(?=^# [一二三四五]、)/m);
    const [intro, ...systemsText] = numbered;
    const base = intro.slice(intro.indexOf('## 零、')).trim()
      .replace('(`'+st.tzStr+'`)', '(`'+C.utcOffset(data.input.tz)+'`)');
    const note = intro.slice(intro.indexOf('> [!NOTE]'),intro.indexOf('## 零、')).trim();
    const ANNUAL_ANCHOR_PAT = {
      vedic: /^木土与交点/,
      western: /^西占年度/,
      bazi: /^节令流月/,
      ziwei: /· 十二宫叠盘$/,
      qizheng: /^洞微路径/,
    };
    const chapters = systemsText.map((text,i) => {
      const sys = key || systems[i];
      links.push(`[${TAB_LABELS[sys]}](#astro-${sys})`);
      const [heading, ...lines] = text.trim().split('\n');
      const rows = natalSummary(data,sys);
      const sublinks = [];
      let annualLinked = false;
      const body = lines.join('\n').trim().replace(/^(#{2,4}) (.*)$/gm, (_, hashes, title) => {
        if (hashes.length === 2) {
          const id = sys+'-'+(sublinks.length+1);
          const short = title.replace(/（.*$/,'').replace(/`/g,'').trim();
          sublinks.push(`[${short}](#astro-${id})`);
          return anchor(id)+'\n\n### '+title;
        }
        if (hashes.length === 3 && !annualLinked && includes(sys) && ANNUAL_ANCHOR_PAT[sys]?.test(title)) {
          annualLinked = true;
          const aid = sys + '-annual';
          sublinks.push(`[${year} 年专题](#astro-${aid})`);
          return anchor(aid) + '\n\n#### ' + title;
        }
        return '#'+hashes+' '+title;
      });
      return [
        anchor(sys), '#'+heading,
        rows ? mdTable(['本命要点','结果'],rows) : '',
        sublinks.join('　·　'), body,
      ].filter(Boolean).join('\n\n');
    });
    const title = source.split('\n',1)[0].replace(st.display+' ',st.displaySec+' ');
    return [
      title, links.join('　·　'), header,
      scope.length ? '**明细范围**　'+scope.join('　·　') : '',
      note, anchor('base'), base,
      hasIndex ? anchor('year')+'\n\n'+report.index : '',
      ...chapters,
    ].filter(Boolean).join('\n\n').replace(/\n{3,}/g,'\n\n')+'\n';
  }

  function getSingleMdFile(data, tabKey, options = {}) {
    if (options.originalOnly) {
      return baseFile(markdownData(data), tabKey);
    }
    const report = exportReport(data, options);
    const file = baseFile(markdownData(data), tabKey, report);
    const text = systems.includes(tabKey) ? organize(file.content, tabKey, report) : file.content;
    file.content = reportDocument(text, data, report, tabKey || 'overview');
    file.filename = file.filename.replace(formatStamp(data.input).compact,reportSuffix(data,report,tabKey));
    return file;
  }

  function getAllMdFiles(data, options = {}) {
    return ['vedic', 'western', 'bazi', 'ziwei', 'qizheng'].map(k => getSingleMdFile(data, k, options));
  }

  function getAllMdZip(data, options) {
    const st = formatStamp(data.input);
    const suffix = options?.originalOnly ? st.compact : reportSuffix(data, exportReport(data, options));
    const folder = `多系统综合参数_Markdown_${suffix}`;
    const srcFiles = Array.isArray(options?._files) ? options._files : getAllMdFiles(data, options);
    const files = srcFiles.map(f => ({
      name: `${folder}/${f.filename}`,
      content: f.content
    }));
    return {
      filename: `${folder}.zip`,
      bytes: buildZip(files),
      fileCount: files.length
    };
  }

  function triggerDownload(filename, contentOrBytes, mime) {
    const blob = new Blob([contentOrBytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getAllMergedMdFile(data, options = {}) {
    const shown = markdownData(data);
    const st = formatStamp(shown.input);
    const report = options.originalOnly ? null : exportReport(data, options);
    const all = systems.map(key => baseFile(shown, key, report));
    const nums = ['一', '二', '三', '四', '五'];
    const out = [];
    out.push(`# 多系统综合命理与天文历算完整参数档案（${st.namePrefix}${st.display} ${st.locCoord}）`);
    out.push('');
    out.push('> [!NOTE]');
    out.push('> **档案说明**：本文件由本地离线历算引擎将五大命理体系（01 印度占星、02 西方占星、03 四柱八字、04 紫微斗数、05 七政四余）完整参数合并为单一 Markdown 档案导出。');
    out.push('');
    out.push(renderAstroSection(shown));
    all.forEach((f, idx) => {
      let body = report ? organize(f.content, systems[idx], report) : f.content;
      if (idx === 0) {
        const m01 = '\n### 0.1 ';
        const p01 = body.indexOf(m01);
        if (p01 >= 0) body = body.slice(p01 + 1);
      } else {
        const m1 = '\n# 一、';
        const p1 = body.indexOf(m1);
        if (p1 >= 0) body = body.slice(p1 + 1);
      }
      body = body.replace(/(^|\n)# 一、/, `$1# ${nums[idx]}、`);
      if (idx > 0) {
        body = body.replace(/(^|\n)(#{2,3}) 1\./g, `$1$2 ${idx + 1}.`);
      }
      out.push('');
      out.push(body);
    });
    return {
      filename: `多系统综合参数_全部合并_${report ? reportSuffix(data,report) : st.compact}.md`,
      content: report ? reportDocument(out.join('\n'), data, report) : out.join('\n')
    };
  }

  function exportSingleMd(data, tabKey, options) {
    const f = getSingleMdFile(data, tabKey, options);
    triggerDownload(f.filename, f.content, 'text/markdown;charset=utf-8');
    return f.filename;
  }

  function exportAllMergedMd(data, options) {
    const f = getAllMergedMdFile(data, options);
    triggerDownload(f.filename, f.content, 'text/markdown;charset=utf-8');
    return f.filename;
  }

  function exportAllMdZip(data, options) {
    const z = getAllMdZip(data, options);
    triggerDownload(z.filename, z.bytes, 'application/zip');
    return z.filename;
  }

  global.MultiSystemExporter = {
    TAB_LABELS,
    buildZip, triggerDownload,
    getSelectedMdFile(data, options) {
      return getSingleMdFile(data, options.system, options);
    },
    getWorkspace(data, options) {
      // Reading the live chart always retains every calculation.
      options = {...options, annual: true, daily: null, fullTransits: true, yearTables: true};
      const report = exportReport(data, options);
      const files = getAllMdFiles(data, options);
      return {
        files: Object.fromEntries(systems.map((key, i) => [key, files[i]])),
        topics: report.parts,
        westCharts: report.westCharts,
        scans: report.scans,
        analysis: report.analysis,
        events: report.events,
        calendar: report.index,
      };
    },
    getSingleMdFile,
    getAllMergedMdFile,
    getAllMdFiles,
    getAllMdZip,
    exportSingleMd,
    exportAllMergedMd,
    exportAllMdZip
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
