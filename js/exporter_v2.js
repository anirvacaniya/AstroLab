/* Experimental Exporter v2: single-pass report sharing (~5-6x faster), AI-Compact MD, and Structured JSON.
 * Non-destructive: lives strictly inside experiment/ and wraps production engines/exporter without modifying them. */
(function (global) {
  'use strict';

  const SYSTEMS = ['vedic', 'western', 'bazi', 'ziwei', 'qizheng'];
  const SYS_LABELS = {
    vedic: '印度占星',
    western: '西方占星',
    bazi: '四柱八字',
    ziwei: '紫微斗数',
    qizheng: '七政四余',
  };

  // Memoize AstroReport.build & rendered export profiles per chart+options (LRU max 8 entries)
  const reportCache = new Map();
  const profileCache = new Map();
  function profileKey(kind, data, yr, west) {
    const i = data.input || {};
    return JSON.stringify([
      kind, i.name || '', i.locationName || '', i.province || '', i.city || '',
      i.year, i.month, i.day, i.hour, i.minute, i.second || 0, i.tz, i.lat, i.lon, i.gender,
      i.uncertaintyMinutes || 0, yr, west || null,
    ]);
  }
  function getCachedProfile(kind, data, yr, west, fn) {
    const k = profileKey(kind, data, yr, west);
    if (profileCache.has(k)) return profileCache.get(k);
    const val = fn();
    profileCache.set(k, val);
    if (profileCache.size > 12) profileCache.delete(profileCache.keys().next().value);
    return val;
  }
  function cacheKey(data, opts) {
    const i = data.input || {};
    return JSON.stringify([
      i.name || '', i.locationName || '', i.province || '', i.city || '',
      i.year, i.month, i.day, i.hour, i.minute, i.second || 0, i.tz, i.lat, i.lon, i.gender,
      i.uncertaintyMinutes || 0,
      opts.minutes ?? null,
      opts.year, opts.month || 0, opts.day || 0,
      opts.annual === true ? 'ALL' : (Array.isArray(opts.annual) ? [...opts.annual].sort() : []),
      opts.daily === true ? 'ALL' : (Array.isArray(opts.daily) ? [...opts.daily].sort() : null),
      opts.fullTransits === true,
      opts.yearTables !== false,
      opts.west || null,
    ]);
  }

  function normalizeOptions(options = {}) {
    const year = Number(options.year ?? new Date().getFullYear());
    if (!Number.isInteger(year) || year < 1799 || year > 2320) {
      throw new RangeError('导出专题年份无效（仅支持 1799–2320 整数）');
    }
    const month = Number(options.month || 0);
    const day = Number(options.day || 1);
    const minutes = options.minutes === undefined || options.minutes === null || options.minutes === ''
      ? undefined
      : Number(options.minutes);
    const annual = options.annual === true
      ? [...SYSTEMS]
      : (Array.isArray(options.annual) ? options.annual.filter(k => SYSTEMS.includes(k)) : []);
    const daily = options.daily == null
      ? undefined
      : (options.daily === true
          ? annual.slice()
          : (Array.isArray(options.daily) ? options.daily.filter(k => annual.includes(k)) : []));
    if (month > 0 && Array.isArray(daily) && (daily.includes('bazi') || daily.includes('ziwei'))) {
      throw new RangeError('不可同时指定单月 month 与全年日级 daily');
    }
    return {
      year,
      month,
      day,
      minutes,
      annual,
      daily,
      fullTransits: (options.fullTransits === true || (Array.isArray(daily) && daily.includes('western'))) && annual.includes('western'),
      yearTables: options.yearTables !== false,
      west: options.west || undefined,
    };
  }

  function getSharedReport(data, options = {}) {
    const opts = normalizeOptions(options);
    const key = cacheKey(data, opts);
    if (reportCache.has(key)) {
      const hit = reportCache.get(key);
      // refresh LRU order
      reportCache.delete(key);
      reportCache.set(key, hit);
      return hit;
    }
    const report = global.AstroReport.build(data, opts);
    reportCache.set(key, report);
    if (reportCache.size > 8) {
      reportCache.delete(reportCache.keys().next().value);
    }
    return report;
  }

  function mdTable(headers, rows) {
    if (!rows || !rows.length) return '（无记录）';
    const escCell = (v) => String(v == null || v === '' ? '—' : v).replace(/\|/g, '｜').replace(/\r?\n/g, ' ');
    const line = (arr) => '| ' + arr.map(escCell).join(' | ') + ' |';
    return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function stampOf(inp) {
    return `${inp.year}-${pad2(inp.month)}-${pad2(inp.day)} ${pad2(inp.hour)}:${pad2(inp.minute)}:${pad2(inp.second || 0)}`;
  }
  function safeFilePart(s) {
    return String(s || '未命名').trim().replace(/[\\/:*?"<>|\s]+/g, '_') || '未命名';
  }
  function makeFilename(inp, yr, kind, ext = 'md', opts = null) {
    const nm = safeFilePart(inp?.name);
    const dt = `${inp.year}${pad2(inp.month)}${pad2(inp.day)}_${pad2(inp.hour)}${pad2(inp.minute)}${pad2(inp.second || 0)}`;
    let scopeTag = '';
    if (opts && Array.isArray(opts.daily) && opts.daily.length) {
      scopeTag = opts.daily.length === SYSTEMS.length ? '_全日级' : '_含日级';
    }
    return `AstroLab_${nm}_${dt}_${yr}_${kind}${scopeTag}.${ext}`;
  }
  function escMdLiteral(s) {
    return String(s || '').replace(/[\r\n]+/g, ' ').replace(/[&<>\\`*_{}\[\]#|!~]/g, ch => '&#' + ch.charCodeAt(0) + ';');
  }

  function inWindow(startStr, endStr, loYr, hiYr) {
    const sy = Number(String(startStr || '').slice(0, 4));
    const ey = Number(String(endStr || '').slice(0, 4));
    if (!sy) return false;
    return (ey || sy) >= loYr && sy <= hiYr;
  }

  // -------------------------------------------------------------------------
  // Profile 1: Fast Single-Pass Full Archive (passes prebuilt report directly — zero global patching)
  // -------------------------------------------------------------------------
  function singleFile(data,sysKey,opts,report){
    const file=global.MultiSystemExporter.getSingleMdFile(data,sysKey,{...opts,_report:report});
    const kind=(SYS_LABELS[sysKey]||sysKey)+(opts.daily?.includes(sysKey)?'_日级':'');
    return {...file,filename:makeFilename(data.input,opts.year,kind)};
  }

  // Generate member names before serialization. The containing directory uses
  // the ZIP stem, and each entry is identical to its individual download.
  function packageSystems(data,opts,report){
    const files=SYSTEMS.map(k=>singleFile(data,k,opts,report));
    const filename=makeFilename(data.input,opts.year,'五系打包','zip',opts);
    const folder=filename.slice(0,-4);
    const bytes=global.MultiSystemExporter.buildZip(files.map(f=>({
      name:folder+'/'+f.filename,content:f.content
    })));
    return {files,zip:{filename,bytes,fileCount:files.length}};
  }

  function buildFastArchiveFiles(data, options = {}) {
    const opts = normalizeOptions(options);
    const report = getSharedReport(data, opts);
    const {files,zip}=packageSystems(data,opts,report);
    const merged = global.MultiSystemExporter.getAllMergedMdFile(data, {...opts,_report:report});
    merged.filename = makeFilename(data.input, opts.year, '完整档案', 'md', opts);
    return { files, merged, zip, report, reusedCount: 3 };
  }

  function buildFastZip(data, options = {}) {
    const opts = normalizeOptions(options);
    return packageSystems(data,opts,getSharedReport(data,opts)).zip;
  }

  function buildFastMergedMd(data, options = {}) {
    const opts = normalizeOptions(options);
    const key = 'archive|' + cacheKey(data, opts);
    if (profileCache.has(key)) return profileCache.get(key);
    const E = global.MultiSystemExporter;
    const report = getSharedReport(data, opts);
    const res = E.getAllMergedMdFile(data, { ...opts, _report: report });
    res.filename = makeFilename(data.input, opts.year, '完整档案', 'md', opts);
    profileCache.set(key, res);
    if (profileCache.size > 12) profileCache.delete(profileCache.keys().next().value);
    return res;
  }

  function buildFastSingleMd(data, sysKey, options = {}) {
    const opts=normalizeOptions(options);
    return singleFile(data,sysKey,opts,getSharedReport(data,opts));
  }

  function buildFastWorkspace(data, options = {}) {
    const E = global.MultiSystemExporter;
    const opts = { ...normalizeOptions(options), annual: [...SYSTEMS], daily: null, fullTransits: true, yearTables: true };
    const report = getSharedReport(data, opts);
    return E.getWorkspace(data, { ...opts, _report: report });
  }

  // -------------------------------------------------------------------------
  // Profile 2: AI / LLM-Ready Compact Markdown (~65-75% smaller, zero noise, frontmatter)
  // -------------------------------------------------------------------------
  function buildAiCompactMd(data, options = {}) {
    const opts = normalizeOptions(options);
    return getCachedProfile('ai', data, opts.year, opts.west?.period === 'birthday' ? opts.west : null, () => {
    const yr = opts.year;
    const lo = yr - 10, hi = yr + 10;
    const inp = data.input;
    const { vedic: v, western: w, bazi: b, ziwei: z, qizheng: q } = data;
    const C = global.AstroCommon;
    // Use fast pre-warmed 10-year transit scanner when available (~0ms vs 270ms full report!)
    const fastTr = opts.west?.period !== 'birthday' && global.AstroLabCharts?.scanOuterTransitsFast
      ? global.AstroLabCharts.scanOuterTransitsFast(data, yr) : null;
    const report = fastTr ? null : getSharedReport(data, { ...opts, annual: ['western'], fullTransits: false });
    const uncVal = Number(inp.uncertaintyMinutes);
    const hasUnc = Number.isFinite(uncVal) && uncVal >= 1;
    const uncInRange = hasUnc && inp.year >= 1800 && inp.year <= 2200;

    const out = [];
    // Clean YAML Frontmatter for LLM parsers & agent pipelines (JSON.stringify guarantees valid YAML 1.2 escaping)
    out.push('---');
    out.push('format: astrolab-ai-compact-v2');
    out.push(`name: ${JSON.stringify(String(inp.name || '未命名'))}`);
    out.push(`gender: ${inp.gender === 'F' ? 'F' : 'M'}`);
    out.push(`birth_local: ${JSON.stringify(stampOf(inp))}`);
    out.push(`true_solar_time: ${JSON.stringify(String(v.astro.tstStr || ''))}`);
    out.push(`utc_offset: ${JSON.stringify(C.utcOffset(inp.tz))}`);
    out.push(`coords: [${Number(inp.lat).toFixed(4)}, ${Number(inp.lon).toFixed(4)}]`);
    if (inp.locationName) out.push(`location: ${JSON.stringify(String(inp.locationName))}`);
    if (hasUnc) out.push(`birth_uncertainty_min: ${Math.round(uncVal)}`);
    out.push(`focus_year: ${yr}`);
    out.push(`timing_window: "${lo}-${hi}"`);
    out.push('systems: [vedic, western, bazi, ziwei, qizheng]');
    out.push('---');
    out.push('');
    out.push(`# AstroLab AI 精炼命盘档案 · ${escMdLiteral(inp.name || '未命名')}（基准年 ${yr}）`);
    out.push('');

    // 0. Astro & 5-System Executive Snapshot + Focus-Year Quick Overview
    const zwOutOfRange = Boolean(z.meta.lunarOutOfRange);
    out.push('## 0. 天文基准与五系总览');
    out.push(mdTable(['维度', '关键指标'], [
      ['出生时刻', `${stampOf(inp)} (${C.utcOffset(inp.tz)})${hasUnc ? ` · 误差 ±${Math.round(uncVal)} 分钟` : ''} · 真太阳时 ${v.astro.tstStr} · 均时差 ${v.astro.eotSec}s`],
      ['出生误差扫描', hasUnc ? (uncInRange ? `已扫描 ±${Math.round(uncVal)} 分钟（变化项见 0.2）` : `超出 1800–2200 范围未扫描`) : '未设置误差分钟数（未检查临界换盘）'],
      ...(inp.locationName ? [['出生地点', `${escMdLiteral(inp.locationName)}（${Number(inp.lat).toFixed(4)}, ${Number(inp.lon).toFixed(4)}）`]] : []),
      ['视日出 / 视日落 / 昼长', `${v.astro.riseApp} / ${v.astro.setApp} / ${v.astro.dayDurApp}${v.astro.solarNote ? `（${v.astro.solarNote}）` : ''}`],
      ['印占核心', `上升 ${v.d1Rows[0].lahFmt} · 月亮 ${v.d1Rows[2].lahFmt} · ${v.astro.moonNakJh}（True Citra 月宿 / D-1 按 Lahiri）· 余限 ${v.astro.dasaBalance}`],
      ['西占核心', `太阳 ${w.planetRows[0].degFmt} · 月亮 ${w.planetRows[1].degFmt} · ASC ${w.angleRows[0].degFmt} · MC ${w.angleRows[1].degFmt} · ${w.sect} · ${w.houseSystem}${w.houseNote ? `（${w.houseNote}）` : ''}`],
      ['八字核心', `${b.pillars.slice(0, 4).map(p => p.gz).join(' ')} · 日元 ${b.meta.dayMaster} · ${b.meta.daYunStart365}`],
      ['紫微核心', `命宫 ${z.meta.mingGong} · 身宫 ${z.meta.shenGong} · ${z.meta.bureauName} · ${z.meta.natalSiHua}${zwOutOfRange ? '（超出 1900–2115 农历表，公历近似排盘）' : ''}`],
      ['七政核心', `${q.meta.mingGong} · ${q.meta.shenTaiYin} · ${q.meta.sectSummary}`],
    ]));
    out.push('');

    // 0.1 Focus-Year 5-System Timing Snapshot (strict half-open year intersection + dynamic coverage status)
    const E = global.AstroEphem;
    const ctxW0 = global.AstroReport.context(data, { year: yr });
    const allProfs0 = global.AstroReport.profectionYears(ctxW0);
    const isPreBirth = yr < inp.year;
    const birthIso = `${inp.year}-${pad2(inp.month)}-${pad2(inp.day)}`;
    const yrStartIso = `${yr}-01-01`, yrEndIso = `${yr + 1}-01-01`;
    const yrStartStamp = `${yr}-01-01 00:00:00`, yrEndStamp = `${yr + 1}-01-01 00:00:00`;
    const effStartIso = yr === inp.year ? birthIso : yrStartIso;

    // Vedic Vimshottari MD-AD intersections (half-open [start, end), True Citra baseline)
    const curVims = isPreBirth ? [] : (v.vimshottari || [])
      .flatMap(md => (md.ads || []).map(ad => ({ md: md.lord, ad: ad.lord, start: ad.start, end: ad.end })))
      .filter(x => x.end > effStartIso && x.start < yrEndIso);
    const vimEndIso = curVims.length ? curVims[curVims.length - 1].end : '';
    const vimPartial = curVims.length > 0 && vimEndIso < yrEndIso;
    const vedStatus = isPreBirth ? '出生前' : (
      [
        !curVims.length ? '超出 120 年运表' : (vimPartial ? `部分覆盖（Vimshottari 截至 ${vimEndIso}，此后运表外）` : ''),
        v.astro.solarNote ? `近似：${v.astro.solarNote}` : '',
      ].filter(Boolean).join('；') || '完整'
    );

    // Western Profections intersections (computed directly for any age >= 0, matching reportWestYear.js)
    const calcProfAt = (age) => {
      const y0 = inp.year + age;
      const annJd = (y) => {
        const dd = Math.min(inp.day, new Date(Date.UTC(y, inp.month, 0)).getUTCDate());
        return ctxW0.jd(y, inp.month, dd, inp.hour + inp.minute / 60 + (inp.second || 0) / 3600);
      };
      const ascSign = Math.floor(E.norm360(ctxW0.axes[0]) / 30);
      const s = ((ascSign + age) % 12 + 12) % 12;
      const lMap = [4, 3, 2, 1, 0, 2, 3, 4, 5, 6, 6, 5];
      return {
        age, house: ((age % 12) + 12) % 12 + 1,
        sign: E.SIGNS_CN[s], lord: global.AstroReport.planets[lMap[s]],
        start: ctxW0.date(annJd(y0)), end: ctxW0.date(annJd(y0 + 1)),
      };
    };
    const curProf = isPreBirth ? [] : [yr - inp.year - 1, yr - inp.year]
      .filter(a => a >= 0)
      .map(calcProfAt)
      .filter(p => p.end > yrStartStamp && p.start < yrEndStamp);
    const hasOver119 = curProf.some(p => p.age >= 120);
    const allOver119 = curProf.length > 0 && curProf.every(p => p.age >= 120);
    const westStatus = isPreBirth ? '出生前' : (
      [
        !curProf.length ? '超出小限表' : (allOver119 ? '超出 0–119 岁附表（按规则延算）' : (hasOver119 ? '部分超出 0–119 岁附表（120+ 岁按规则延算）' : '')),
        w.houseNote || '',
      ].filter(Boolean).join('；') || '完整'
    );

    // BaZi annual row & exact civil-year segments (birth / LiChun / DaYun handover / 9th-DaYun end)
    const curBzLn = isPreBirth ? null : (b.liuNianRows || []).find(r => r.year === yr);
    const bzSegInfo = (!isPreBirth && b.getYearSegments) ? b.getYearSegments(yr) : null;
    const bzSegs = bzSegInfo?.segments || [];
    const bzLastSeg = bzSegs.length ? bzSegs[bzSegs.length - 1] : null;
    const baziStatus = isPreBirth
      ? '出生前'
      : (curBzLn
        ? (bzSegInfo?.hasDaYunBoundary ? '完整（年内含交运分段）' : '完整（按立春后岁次与年末大运）')
        : (bzLastSeg?.dyStatus === 'beyond' ? '超出九运（仅示流年）' : '超出流年表'));
    const bzEffective = isPreBirth
      ? '出生前'
      : (bzSegInfo?.hasDaYunBoundary && bzSegs.length > 1
        ? bzSegs.map(s => `${s.shortSpan} ${s.dyLabel}/${s.lnGz}`).join(' → ')
        : (curBzLn
          ? `立春后 ${curBzLn.gz} 流年 · ${curBzLn.daYunLabel}`
          : (bzLastSeg ? `${bzLastSeg.dyLabel} · 立春后 ${bzLastSeg.lnGz} 流年` : '超出流年表')));

    // ZiWei lunar-table coverage (1900–2115) & cross-CNY handover
    const curZwLn = (isPreBirth || zwOutOfRange) ? null : (z.liuNianRows || []).find(r => Number(String(r.yearStr).slice(0, 4)) === yr);
    const lJan1 = E.solarToLunar(yr, 1, 1);
    const lDec31 = E.solarToLunar(yr, 12, 31);
    const lStartOor = lJan1.outOfRange;
    const lEndOor = lDec31.outOfRange;
    const yrLunarAllOor = lStartOor && lEndOor;
    const yrLunarPartOor = !yrLunarAllOor && (lStartOor || lEndOor);
    const GZ60_ZW = '甲子 乙丑 丙寅 丁卯 戊辰 己巳 庚午 辛未 壬申 癸酉 甲戌 乙亥 丙子 丁丑 戊寅 己卯 庚辰 辛巳 壬午 癸未 甲申 乙酉 丙戌 丁亥 戊子 己丑 庚寅 辛卯 壬辰 癸巳 甲午 乙未 丙申 丁酉 戊戌 己亥 庚子 辛丑 壬寅 癸卯 甲辰 乙巳 丙午 丁未 戊申 己酉 庚戌 辛亥 壬子 癸丑 甲寅 乙卯 丙辰 丁巳 戊午 己未 庚申 辛酉 壬戌 癸亥'.split(' ');
    // Exact LiChun (315°) & Chinese New Year (正月初一) handover markers for focus year
    const lichunJd = E.findSolarTerm(ctxW0.jd(yr, 2, 5), 315);
    const lichunStr = ctxW0.date(lichunJd).slice(0, 16);
    let cnyIso = '';
    if (!yrLunarAllOor) {
      for (let dOff = 19; dOff <= 52; dOff++) {
        const dt = new Date(Date.UTC(yr, 0, 1 + dOff));
        const lDay = E.solarToLunar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
        if (!lDay.outOfRange && lDay.lunarYear === yr && lDay.lunarMonth === 1 && lDay.lunarDay === 1 && !lDay.isLeap) {
          cnyIso = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
          break;
        }
      }
    }
    let zwInRangeStart = '', zwInRangeEnd = '', zwHasPostCnyInRange = !yrLunarAllOor;
    if (yrLunarPartOor) {
      zwHasPostCnyInRange = false;
      const daysInYr = (yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? 366 : 365;
      for (let dOff = 0; dOff < daysInYr; dOff++) {
        const dt = new Date(Date.UTC(yr, 0, 1 + dOff));
        const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth() + 1, dd = dt.getUTCDate();
        const lDay = E.solarToLunar(yy, mm, dd);
        if (!lDay.outOfRange) {
          const isoD = `${yy}-${pad2(mm)}-${pad2(dd)}`;
          if (!zwInRangeStart) zwInRangeStart = isoD;
          zwInRangeEnd = isoD;
          if (lDay.lunarYear === yr) zwHasPostCnyInRange = true;
        }
      }
    }
    const birthLunarYr = !zwOutOfRange
      ? (Number.parseInt(z.liuNianRows?.[0]?.yearStr, 10) || E.solarToLunar(inp.year, inp.month, inp.day).lunarYear)
      : null;
    const preCnyLabel = (!lStartOor && lJan1.lunarYear < yr && (yr > inp.year || (birthLunarYr != null && birthLunarYr < yr)))
      ? `${lJan1.lunarYear} ${GZ60_ZW[((lJan1.lunarYear - 4) % 60 + 60) % 60]}（春节前） → `
      : '';
    const lastZwYr = (z.liuNianRows && z.liuNianRows.length) ? Number(String(z.liuNianRows.at(-1).yearStr).slice(0, 4)) : null;
    const zwStatus = isPreBirth
      ? (zwOutOfRange ? '出生前 · 出生超出 1900–2115 农历表（公历近似）' : '出生前')
      : zwOutOfRange
        ? '出生超出 1900–2115 农历表（公历近似）'
        : yrLunarAllOor
          ? (curZwLn ? '选年超出 1900–2115 农历表（流年依规则延算，农历流月/流日未推算）' : '选年超出 1900–2115 农历表（流月/流日未推算）')
          : !curZwLn
            ? `超出 103 行流年附表（截至 ${lastZwYr} 年；选年在历表内，完整版年度专题可算）`
            : yrLunarPartOor
              ? `选年部分超出 1900–2115 农历表（历表可核实 ${zwInRangeStart}~${zwInRangeEnd}）`
              : '完整';
    const zwEffective = isPreBirth
      ? '出生前'
      : zwOutOfRange
        ? '表外不作流年精确推算'
        : yrLunarAllOor
          ? (curZwLn ? `表外规则延算：${curZwLn.yearStr}（${curZwLn.dxLabel} · 流命 ${curZwLn.col3}）；农历流月/流日表外未算` : '选年超出 1900–2115 农历表（未推算）')
          : yrLunarPartOor && !zwHasPostCnyInRange
            ? `历表可核实：${zwInRangeStart}~${zwInRangeEnd}（${lJan1.lunarYear} ${GZ60_ZW[((lJan1.lunarYear - 4) % 60 + 60) % 60]}，春节前）；表外规则延算：${curZwLn ? `${curZwLn.yearStr}（${curZwLn.dxLabel} · 流命 ${curZwLn.col3}）` : '超出流年表'}`
            : yrLunarPartOor && zwHasPostCnyInRange
              ? `历表可核实：${zwInRangeStart}~${zwInRangeEnd}（${curZwLn ? `${curZwLn.yearStr} · ${curZwLn.dxLabel} · 流命 ${curZwLn.col3}` : '超出流年表'}）；${zwInRangeStart} 前超出 1900–2115 历表`
              : curZwLn
                ? `${preCnyLabel}${curZwLn.yearStr}（春节后 · ${curZwLn.dxLabel} · 流命 ${curZwLn.col3}）`
                : `超出 103 行流年附表（截至 ${lastZwYr} 年；完整版年度专题仍可算叠盘与流月/流日）`;

    // QiZheng DongWei limits via exact Julian-day intervals (same 365.2425d basis as reportQi.js)
    const bJd = ctxW0.birth, yrStartJd = ctxW0.start, yrEndJd = ctxW0.end;
    const effStartJd = Math.max(yrStartJd, bJd);
    const curQiLims = isPreBirth ? [] : (q.dongWeiLimits || []).map(lim => ({
      lim,
      a: bJd + lim.startAge * 365.2425,
      e: bJd + lim.endAge * 365.2425,
    })).filter(x => x.e > effStartJd && x.a < yrEndJd);
    const qiMaxEnd = curQiLims.length ? Math.max(...curQiLims.map(x => x.e)) : 0;
    const qiPartial = curQiLims.length > 0 && qiMaxEnd < yrEndJd - 1e-4;
    const qiStatus = isPreBirth ? '出生前' : (
      !curQiLims.length
        ? '超出洞微限表'
        : (qiPartial ? `部分覆盖（截至 ${E.jdToLocalStr(qiMaxEnd, inp.tz, 0)}，此后超出洞微限表）` : '完整')
    );

    out.push(`### 0.1 基准年（${yr}）五系运行速览与口径`);
    out.push(mdTable(
      ['体系', '换岁 / 基准口径', `${yr} 年有效区间与交接`, '数据覆盖状态'],
      [
        ['印度占星', '公历年 / D-1 Lahiri · 运限 True Citra', isPreBirth ? '出生前' : (curVims.length ? curVims.map(x => `Vimshottari ${x.md}-${x.ad}（${(yr === inp.year && x.start < birthIso) ? birthIso + '起' : x.start}~${x.end}）`).join(' → ') : '超出运表'), vedStatus],
        ['西方占星', '小限生日交接 / 热带黄道', isPreBirth ? '出生前' : (curProf.length ? curProf.map(p => `${p.age}岁 H${p.house} ${p.sign}（${p.lord}）`).join(' → ') : '超出小限表'), westStatus],
        ['四柱八字', `立春换岁（${lichunStr}） / 年末大运口径`, bzEffective, baziStatus],
        ['紫微斗数', `农历正月初一换岁${cnyIso ? `（${cnyIso}）` : ''}（1900–2115 历表）`, zwEffective, zwStatus],
        ['七政四余', `立春换太岁（${lichunStr}） / 洞微 365.2425 日`, isPreBirth ? '出生前' : (curQiLims.length ? curQiLims.map(({ lim: r }) => `洞微 ${r.house}（${r.ageStr}岁 · ${r.dateStr}）`).join(' → ') : '超出洞微限表'), qiStatus],
      ]
    ));
    out.push('');

    // 0.2 Birth-time uncertainty summary (shared exact scanSensitivity; adjacent runs, explicit checked-stable vs unassessable, truncation disclosure)
    if (inp.uncertaintyMinutes && Number(inp.uncertaintyMinutes) >= 1) {
      const mins = Math.min(60, Math.round(Number(inp.uncertaintyMinutes)));
      const scan = global.AstroReport.scanSensitivity(data, mins);
      if (scan) {
        const chRows = [];
        const stableBySys = [];
        const unavBySys = [];
        const vedMdField = scan.systems?.vedic?.fields?.find(x => x.key === '印占首运主');
        for (const sk of SYSTEMS) {
          const sObj = scan.systems?.[sk];
          if (!sObj) continue;
          const sysStable = [];
          const sysUnav = [];
          for (const f of sObj.fields || []) {
            if (f.unassessable) {
              sysUnav.push(f.key);
              continue;
            }
            const runs = f.runs || (() => {
              const r = [f.values[0]];
              for (let k = 1; k < f.values.length; k++) if (f.values[k] !== f.values[k - 1]) r.push(f.values[k]);
              return r;
            })();
            const uniqCount = new Set(f.values).size;
            if (f.key === '首运截止日') {
              if (uniqCount > 1) {
                if (vedMdField && new Set(vedMdField.values).size > 1) {
                  const segs = [];
                  for (let k = 0; k < f.values.length; k++) {
                    const lord = vedMdField.values[k], val = f.values[k];
                    const last = segs[segs.length - 1];
                    if (last && last.lord === lord) last.last = val;
                    else segs.push({ lord, first: val, last: val });
                  }
                  chRows.push([
                    SYS_LABELS[sk], f.key,
                    `中心 ${f.baseValue}（跨 ${segs.length} 运主）`,
                    segs.map(s => `${s.lord}：${s.first}~${s.last}`).join('；'),
                  ]);
                } else {
                  const sortedD = [...f.values].sort();
                  chRows.push([
                    SYS_LABELS[sk], f.key,
                    `首 ${f.values[0]} · 中心 ${f.baseValue} · 尾 ${f.values.at(-1)}`,
                    `范围 ${sortedD[0]} ~ ${sortedD.at(-1)}（共 ${uniqCount} 个不同日期）`,
                  ]);
                }
              } else {
                sysStable.push(`${f.key} ${f.baseValue}`);
              }
              continue;
            }
            if (runs.length > 1) {
              const fCuts = (sObj.cuts || []).filter(ct => ct.key === f.key);
              let seqText, cutText;
              if (runs.length <= 6) {
                seqText = runs.join(' → ');
                cutText = fCuts.map(ct => `${ct.stamp}（${ct.change}）`).join('；') || `${f.values[0]} → ${f.values.at(-1)}`;
              } else {
                seqText = `中心 ${f.baseValue} · 首 ${runs[0]} → 尾 ${runs.at(-1)} · 共 ${runs.length} 段（高频变化）`;
                const prevCut = fCuts.filter(ct => ct.offset <= 0).at(-1);
                const nextCut = fCuts.find(ct => ct.offset > 0);
                const near = [prevCut, nextCut].filter(Boolean).map(ct => `${ct.stamp}（${ct.change}）`).join('；');
                cutText = `${near ? `最近切换：${near}` : `${f.values[0]} → ${f.values.at(-1)}`}（全窗共 ${fCuts.length} 处）`;
              }
              chRows.push([SYS_LABELS[sk], f.key, seqText, cutText]);
            } else {
              sysStable.push(`${f.key.replace(/^(印占|西占|八字|紫微|七政)\s*/, '')} ${f.baseValue}`);
            }
          }
          if (sysStable.length) stableBySys.push(`${SYS_LABELS[sk]}（${sysStable.join('、')}）`);
          if (sysUnav.length) unavBySys.push(`${SYS_LABELS[sk]}（${sysUnav.join('、')}，出生超出 1900–2115 农历表）`);
        }
        const truncNote = (scan.truncatedBefore || scan.truncatedAfter)
          ? `，受 1800–2200 历表边界${scan.truncatedBefore && scan.truncatedAfter ? '双端' : scan.truncatedBefore ? '前端' : '后端'}截断，实际采样 ${scan.actualStart} 至 ${scan.actualEnd}（共 ${scan.times.length} 个整分钟样本）`
          : `，共 ${scan.times.length} 个整分钟样本`;
        out.push(`### 0.2 出生时间误差影响（±${mins} 分钟 · 仅列变化字段）`);
        out.push(`- **采样口径**：原时刻 ${scan.baseStamp}，请求当地钟表时间 ±${mins} 分钟（${scan.requestedStart} 至 ${scan.requestedEnd}）${truncNote}；相邻变化二分复算至秒，分钟内往返可能漏检。`);
        if (chRows.length) {
          out.push(mdTable(['体系', '变化字段', '采样变化顺序', '估计切换时刻 / 范围'], chRows));
        } else {
          out.push(`±${mins} 分钟采样内，已检可评估核心字段均保持一致。`);
        }
        if (stableBySys.length) out.push(`- **已检未变字段**：${stableBySys.join('；')}`);
        if (unavBySys.length) out.push(`- **不可评估字段**：${unavBySys.join('；')}`);
        out.push('');
      }
    }

    // 1. Vedic Compact (Zero blind spots: D-1 + all 21 Vargas + Shadbala breakdown + Bhava Bala + 5-fold Friendship + BAV/SAV/Pinda + Karakamsa + Core Dashas)
    out.push('## 1. 印度占星（Vedic Jyotish）');
    out.push('### 1.1 本命盘（D-1 · Lahiri 视黄经 / 平交点）星位、宿足、7K 与状态');
    const avMap = Object.fromEntries((v.vimsopakaAvasthas || []).map(x => [x.planet.slice(0, 2), x]));
    const KEY2EN = { Su: 'Su', Mo: 'Mo', Ma: 'Ma', Me: 'Me', Ju: 'Ju', Ve: 'Ve', Sa: 'Sa', Ra: 'Ra', Ke: 'Ke' };
    out.push(mdTable(
      ['星体', 'D-1 (Lahiri)', '宫/顺逆', '月宿', '7K', 'Shadbala', 'Avastha'],
      v.d1Rows.slice(0, 10).map(r => {
        const sb = v.shadbalaJhora[r.key];
        const av = avMap[KEY2EN[r.key]];
        return [
          r.label, r.lahFmt, `H${r.house} ${r.retro}`, r.nakStr, r.c7 || '—',
          sb ? `${sb.rupas.toFixed(2)}R (${(sb.ratio * 100).toFixed(0)}% #${sb.rank})` : '—',
          av ? av.avastha : '—',
        ];
      })
    ));
    out.push('');

    out.push('### 1.2 全分盘上升与九曜落座总表（D-1 至 D-60 · True Citra 口径）');
    const vCols = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'];
    out.push(mdTable(
      ['分盘', '升', '日', '月', '火', '水', '木', '金', '土', '罗', '计'],
      v.vargaTable.map(row => [row.vKey, ...vCols.map(k => row.cells?.[k] || '—')])
    ));
    out.push('');

    out.push('### 1.3 Shadbala 六力分项、Bhava Bala 十二宫宫力与五重友敌');
    const P7 = [['Su', '太阳'], ['Mo', '月亮'], ['Ma', '火星'], ['Me', '水星'], ['Ju', '木星'], ['Ve', '金星'], ['Sa', '土星']];
    out.push(mdTable(
      ['行星', '位力', '向力', '时力', '动力', '自然', '视力', '总卢帕', '达标%', '排名'],
      P7.map(([k, cn]) => {
        const s = v.shadbalaJhora[k];
        return s ? [
          cn, s.sthana.toFixed(1), s.dig.toFixed(1), s.kala.toFixed(1), s.chesta.toFixed(1),
          s.naisargika.toFixed(1), s.drik.toFixed(1), s.rupas.toFixed(2), `${(s.ratio * 100).toFixed(0)}%`, `#${s.rank}`,
        ] : [cn, '—', '—', '—', '—', '—', '—', '—', '—', '—'];
      })
    ));
    out.push('');
    if (v.bhavaBalaJhora?.length) {
      out.push(`- **十二宫宫力（Bhava Bala 古法）**: ${v.bhavaBalaJhora.map(h => `H${h.house}=${h.rupas.toFixed(2)}R(#${h.rank})`).join(' · ')}`);
    }
    if (v.friendship) {
      out.push('');
      out.push('**五重综合友敌表（行→列）**');
      out.push(mdTable(
        ['星体', '日', '月', '火', '水', '木', '金', '土'],
        P7.map(([k1, cn]) => [
          cn,
          ...P7.map(([k2]) => {
            const raw = v.friendship[k1]?.[k2] || '—';
            const parts = String(raw).split('→');
            return parts.length > 1 ? parts[1] : raw;
          }),
        ])
      ));
    }
    out.push('');

    out.push('### 1.4 八分法（BAV / SAV / Sodhya Pinda）、Arudha、特殊点与 Karakamsa');
    const SIGNS12 = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
    const bavRows = P7.map(([k, cn]) => [
      cn, ...(v.bavJh?.[k] || Array(12).fill('—')), v.pindas?.[k]?.sodhya ?? '—',
    ]);
    bavRows.push(['SAV', ...(v.savJh || Array(12).fill('—')), v.savJh ? v.savJh.reduce((a, x) => a + x, 0) : '—']);
    out.push(mdTable(['星体', ...SIGNS12, 'Pinda/总'], bavRows));
    out.push('');
    out.push(`- **Arudha D-1**: ${v.arudhaD1.map(a => `${a.code}=${a.signCn}（H${a.house}）`).join(' · ')}`);
    out.push(`- **特殊点**: ${v.specialLagnas.filter(s => ['SL', 'HL', 'GL', 'Varnada', 'Md', 'Gk'].includes(s.code)).map(s => `${s.code}=${s.fmt}（H${s.h1}）`).join(' · ')}`);
    if (v.karakamsaRows?.length) {
      const kmActive = v.karakamsaRows.filter(r => r.house === 1 || (r.d1 && r.d1 !== '—') || (r.d9 && r.d9 !== '—'));
      out.push(`- **Karakamsa / Swamsa**: ${kmActive.map(r => `H${r.house}${r.signCn.replace(/座$/, '')}（D1:${r.d1 || '空'}/D9:${r.d9 || '空'}）`).join(' · ')}`);
    }
    out.push('');

    out.push(`### 1.5 核心大运（含 ${yr - 3}–${yr + 5} 三限与 ${lo}–${hi} 土星七年半）`);
    out.push(mdTable(
      ['Vimshottari MD', '区间', '次限序列（AD）'],
      v.vimshottari.map(m => [
        `${m.lord} (${m.years}y)`, `${m.start} ~ ${m.end}`,
        m.ads.map(a => `${a.lord}:${a.start}`).join(' / '),
      ])
    ));
    const activePds = [];
    v.vimshottari.forEach(m => m.ads.forEach(a => {
      if (inWindow(a.start, a.end, yr - 3, yr + 5)) {
        activePds.push([`${m.lord}-${a.lord}`, `${a.start} ~ ${a.end}`, a.pds.map(p => `${p.lord}:${p.start}`).join(' → ')]);
      }
    }));
    if (activePds.length) {
      out.push('');
      out.push(`**${yr - 3}–${yr + 5} Vimshottari 三限（PD）**`);
      out.push(mdTable(['MD-AD', '区间', '三限（PD）'], activePds));
    }
    out.push('');
    out.push(`- **Kalachakra（${v.kalachakra.meta}）**: ${v.kalachakra.rows.map(r => `${r.sign}（${r.start}）`).join(' → ')}`);
    out.push(`- **Narayana Dasa**: ${v.narayanaDasa.map(r => `${r.sign}（${r.start},${r.years}y）`).join(' → ')}`);
    if (v.charaDasa?.length) {
      out.push(`- **Jaimini Chara Dasa**: ${v.charaDasa.map(r => `${r.signCn || r.sign}（${r.start},${r.years}y）`).join(' → ')}`);
    }
    const actSade = v.sadeSati.filter(s => inWindow(s.start, s.end, lo, hi));
    if (actSade.length) {
      out.push(`- **Sade Sati (${lo}–${hi})**: ${actSade.map(s => `${s.type} ${s.sign}（${s.start}~${s.end} ${s.phase}）`).join('；')}`);
    } else if (v.sadeSatiNote) {
      out.push(`- **Sade Sati**: ${v.sadeSatiNote}`);
    }
    out.push('');

    // 2. Western Compact (Zero blind spots: planets + Placidus/Whole house cusps & lord flyings + aspects/parallels/moiety + receptions + fixed stars + lots + ±10y transits + ZR + ±10y profections/firdaria)
    out.push('## 2. 西方占星（Western Tropical）');
    out.push('### 2.1 星体、四轴与尊贵');
    out.push(mdTable(
      ['星体/轴点', '黄经', '日速', w.houseSystem, '整宫', '尊贵与日光'],
      [...w.planetRows.slice(0, 12), ...w.angleRows].map(r => [
        r.name, r.degFmt, r.speedStr || '—', r.hp || '—', r.hw || '—',
        [r.dignity, r.solarCond && r.solarCond !== '—' ? r.solarCond : ''].filter(Boolean).join('；'),
      ])
    ));
    out.push('');

    if (w.houseRows?.length) {
      out.push(`### 2.2 十二宫宫头与宫主飞宫（${w.houseSystem} / 整宫）`);
      out.push(mdTable(
        ['宫位', w.houseSystem, '整宫', '古典宫主飞宫', '现代宫主飞宫', '备注'],
        w.houseRows.map(h => [`H${h.house}`, h.placidus, h.whole, h.clFly, h.modFly, h.note || '—'])
      ));
      out.push('');
    }

    out.push('### 2.3 本命相位（含赤纬平行）、古典光环相位、接纳与恒星');
    out.push(mdTable(['A', '相位', 'B', 'Orb', '入/出'], w.aspects.map(a => [a.a, a.type, a.b, a.orb, a.ap])));
    if (w.moietyAspects?.length) {
      out.push('');
      out.push(`- **古典光环宽容许度补充相位**: ${w.moietyAspects.map(a => `${a.a}-${a.b} ${a.type}（${a.orb}${a.ap ? ' ' + a.ap : ''}）`).join('；')}`);
    }
    if (w.receptions.length) {
      out.push(`- **接纳互容**: ${w.receptions.map(r => `${r.pair}（${r.type}·${r.basis}）`).join('；')}`);
    }
    if (w.fixedStarHits?.length) {
      out.push(`- **显著恒星合相**: ${w.fixedStarHits.map(s => `${s.star}合${s.planet}（${s.orb}·${s.nature}）`).join('；')}`);
    }
    out.push(`- **主要阿拉伯点**: ${w.arabicLots.slice(0, 6).map(l => `${l.name}=${l.degFmt}（${l.hp}）`).join(' · ')}`);
    out.push('');

    if (fastTr && fastTr.length) {
      out.push(`### 2.4 外行星行运重点窗口（${lo}–${hi}）与 ${yr} 年全十星慢星窗口`);
      out.push(`前后 10 年（${lo}–${hi}，共 21 年，${lo}-01-01 → ${hi + 1}-01-01），容许度 ±1°，收录木星至冥王星对本命太阳、月亮、上升、中天的合、刑、拱、冲（下降、天底与上升、中天精确 180° 对称；与详细版「行运重点窗口」同窗）。`);
      out.push(mdTable(
        ['外行星', '相位', '触及本命', '窗口起止', '精确正相日期'],
        fastTr.map(r => [r.planet, r.aspName, r.targetPt, `${r.start} ~ ${r.end}`, r.exactDates.length ? r.exactDates.join('、') : '仅入容许度（未精确）'])
      ));
      out.push('');
    } else if (report) {
      const westKeySection = (report.parts.western || '').split('### 行运重点窗口\n')[1]?.split('\n###')[0]?.trim();
      if (westKeySection) {
        out.push(`### 2.4 外行星行运重点窗口（${lo}–${hi}）与 ${yr} 年全十星慢星窗口`);
        out.push(westKeySection);
        out.push('');
      }
    }

    // Annual slow-planet transits against ALL 10 natal planets + ASC/MC (eliminates Venus/Mercury/Mars topic blind spots)
    {
      const R = global.AstroReport;
      const wTargets = [...ctxW0.natal, ctxW0.axes[0], ctxW0.axes[1]];
      const wLabels = [...R.planets, '上升', '中天'];
      const aspLbl = { 0: '合', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
      const isBirthYr = yr === inp.year;
      const probeCrossYearExact = (k, aim, edgeJd, dir) => {
        const a = dir > 0 ? edgeJd : edgeJd - 120;
        const b = dir > 0 ? edgeJd + 120 : edgeJd;
        const tr = R.track(R.grid(a, b, 5), (t) => ctxW0.longitude(k, t));
        const hits = tr.hits(aim);
        if (!hits.length) return null;
        const pick = dir > 0 ? hits[0] : hits[hits.length - 1];
        // Verify the planet stays within 1° orb between edgeJd and pick (continuous same window)
        const steps = 8;
        for (let s = 1; s < steps; s++) {
          const tm = edgeJd + ((pick - edgeJd) * s) / steps;
          if (Math.abs(R.diff(ctxW0.longitude(k, tm), aim)) > 1.05) return null;
        }
        return pick;
      };
      const yrSlowRows = [];
      for (let k = 5; k < 10; k++) {
        for (let j = 0; j < wTargets.length; j++) {
          for (const ang of [0, 60, 90, 120, 180]) {
            for (const wWin of R.transitWindows(ctxW0, k, wTargets[j], ang)) {
              let exStr;
              if (wWin.exact.length) {
                exStr = wWin.exact.map(t => ctxW0.date(t).slice(0, 10) + (R.diff(ctxW0.longitude(k, t + 0.001), ctxW0.longitude(k, t - 0.001)) < 0 ? '逆' : '顺')).join('、');
              } else {
                const nextHit = wWin.b === ctxW0.end ? probeCrossYearExact(k, wWin.aim, ctxW0.end, 1) : null;
                const prevHit = !nextHit && wWin.a === ctxW0.start ? probeCrossYearExact(k, wWin.aim, ctxW0.start, -1) : null;
                exStr = nextHit
                  ? `本年内未精确（次年精确 ${ctxW0.iso(nextHit)}）`
                  : (prevHit ? `本年内未精确（上年精确 ${ctxW0.iso(prevHit)}）` : '本年内未精确');
              }
              const birthTag = isBirthYr
                ? (wWin.b <= ctxW0.birth ? '（出生前）' : (wWin.a < ctxW0.birth && wWin.b > ctxW0.birth ? '（含出生时刻）' : ''))
                : '';
              yrSlowRows.push([
                wWin.a,
                R.planets[k], aspLbl[ang], wLabels[j],
                `${ctxW0.iso(wWin.a)}${wWin.a === ctxW0.start ? '（截入）' : ''} ~ ${ctxW0.iso(wWin.b)}${wWin.b === ctxW0.end ? '（截止）' : ''}${birthTag}`,
                exStr,
              ]);
            }
          }
        }
      }
      yrSlowRows.sort((a, b) => a[0] - b[0]);
      if (yrSlowRows.length) {
        out.push(`**${yr} 年慢行星对本命全十星与上升/中天窗口（±1°，覆盖金水火等全部宫主星）**`);
        if (isBirthYr) out.push('选年为出生年，以下窗口按完整公历年扫描天象，已标明「出生前」与「含出生时刻」区间，个人经历须自出生时刻起截取。');
        out.push(mdTable(['外行星', '相位', '本命点', `${yr} 年窗口`, '精确日与行向'], yrSlowRows.map(r => r.slice(1))));
        out.push('');
      }
    }

    const fmtZrRows = (zrObj) => (zrObj?.rows || []).map(r => {
      const [s, e] = String(r.range || '').split('~').map(x => x.trim());
      return [r.sign, r.years, r.range, inWindow(s, e, lo, hi) ? (r.l2 || '—') : '（窗口外略）'];
    });
    if (w.zrSpirit?.rows?.length || w.zrFortune?.rows?.length) {
      out.push(`### 2.5 古希腊黄道释放法 ZR（L1 全周期 + ${lo}–${hi} 相交段 L2）`);
      if (w.zrSpirit?.rows?.length) {
        out.push(`**精神点 Lot of Spirit（${w.zrSpirit.lotFmt}）**`);
        out.push(mdTable(['L1 星座', '年数', '区间', `${lo}–${hi} 相交段 L2`], fmtZrRows(w.zrSpirit)));
        out.push('');
      }
      if (w.zrFortune?.rows?.length) {
        out.push(`**福点 Lot of Fortune（${w.zrFortune.lotFmt}）**`);
        out.push(mdTable(['L1 星座', '年数', '区间', `${lo}–${hi} 相交段 L2`], fmtZrRows(w.zrFortune)));
        out.push('');
      }
    }

    const profs = allProfs0.filter(p => p.end > `${lo}-01-01 00:00:00` && p.start < `${hi + 1}-01-01 00:00:00`);
    out.push(`### 2.6 小限与法达（${lo}–${hi}）`);
    out.push(mdTable(
      ['周岁', '起止', '小限宫/年主', '法达主/副及交接'],
      profs.map(p => [
        p.age,
        `${p.start.slice(0, 16)} ~ ${p.end.slice(0, 16)}`,
        `H${p.house} ${p.sign}（${p.lord}）`,
        p.changes.map((f, j) => (j ? `${f.start.slice(0, 10)} 起 ` : '') + `${f.major}/${f.minor}`).join('；'),
      ])
    ));
    out.push('');

    out.push(global.AstroReport.progressionWindow(ctxW0,true).replace(/^### /,'### 2.7 '),'');

    // 3. BaZi Compact (with natalStructure + ±10y annual)
    out.push('## 3. 四柱八字（BaZi）');
    out.push(mdTable(
      ['柱位', '干支', '十神', '藏干', '长生/自坐', '纳音/旬空', '常用神煞'],
      b.pillars.map((p, idx) => [
        p.title, p.gz, p.stemGod, p.hidden, `${p.dmCs} / ${p.selfCs}`, `${p.nayin} · 空${p.xunkong}`,
        b.natalShenSha[idx]?.mainstream || '—',
      ])
    ));
    if (b.natalStructure) {
      out.push('');
      out.push(`- **原局天干合冲**: ${b.natalStructure.stems || '无'}`);
      out.push(`- **原局地支刑冲合害**: ${b.natalStructure.branches || '无'}`);
    }
    out.push('');
    out.push(`### 3.1 九步大运与 ${lo}–${hi} 流年`);
    out.push(mdTable(
      ['大运', '岁数', '起止', '十神/长生', '结构作用'],
      b.daYunRows.map(r => [`${r.step} ${r.gz}`, r.ages, r.range.slice(0, 10) + '~' + r.range.split('~')[1].trim().slice(0, 10), `${r.stemGod} / ${r.cs}`, r.inter])
    ));
    out.push('');
    const actLn = b.liuNianRows.filter(r => r.year >= lo && r.year <= hi);
    out.push(mdTable(
      ['公历', '流年', '虚岁', '大运', '十神', '刑冲合害'],
      actLn.map(r => [r.year, r.gz, r.vAge, r.daYunLabel, r.gods, r.inter])
    ));
    if (bzSegInfo?.hasDaYunBoundary && bzSegs.length > 1) {
      out.push('');
      out.push(`- **${yr} 年交接分段**：${bzSegs.map(s => `${s.rangeLabel}（${s.dyLabel} / ${s.lnGz}）`).join('；')}`);
    }
    out.push('');

    // 4. ZiWei Compact (with lunarOutOfRange guard + 6-axis self-transforms + full 12 DaXian SiHua & YunYao + ±10y annual)
    out.push('## 4. 紫微斗数（ZiWei DouShu）');
    if (zwOutOfRange) {
      out.push('> [!WARNING]');
      out.push('> 出生日期超出内置农历历表范围（1900–2115），以下命盘由公历近似排盘生成，不作精确大限与流年推演。');
      out.push('');
    }
    out.push('### 4.1 十二宫星曜与宫干四化飞星' + (zwOutOfRange ? '（历表外公历近似）' : ''));
    out.push(mdTable(
      ['宫位', '干支', '大限', '主星', '辅曜', '四化飞星'],
      z.palaces.map(p => {
        const f = z.sihuaMatrix[p.pIdx];
        return [p.title, p.gz, p.dxStr, p.majors, p.aux, `禄:${f.lu}｜权:${f.quan}｜科:${f.ke}｜忌:${f.ji}`];
      })
    ));
    out.push('');

    if (z.sixAxisSummary?.length) {
      out.push('### 4.2 六线离心 / 向心自化汇总' + (zwOutOfRange ? '（公历近似）' : ''));
      out.push(mdTable(
        ['六线', '本宫离心自化', '对宫离心自化', '向心四化', '生年坐守与同星串联'],
        z.sixAxisSummary.map(s => [s.axis, s.outA, s.outB, s.inward, s.natalSummary])
      ));
      out.push('');
    }

    if (z.daXianRows?.length) {
      out.push('### 4.3 十二大限三方四正、大限运曜与大限四化' + (zwOutOfRange ? '（公历近似）' : ''));
      out.push(mdTable(
        ['大限', '岁数 / 年份', '干支 / 本宫', '三方四正', '大限运曜', '大限四化'],
        z.daXianRows.map(r => [r.step, r.ages, `${r.gz} ${r.natPalace}`, r.threeFang, r.yunyao, r.sihua])
      ));
      out.push('');
    }

    const actZw = (z.liuNianRows || []).filter(r => {
      const y = Number(String(r.yearStr).slice(0, 4));
      return y >= lo && y <= hi;
    });
    const parseZwLnSiHua = (str) => {
      const res = { 禄: '—', 权: '—', 科: '—', 忌: '—' };
      String(str || '').split(/[;；]/).map(s => s.trim()).filter(Boolean).forEach(seg => {
        const m = seg.match(/^([禄权科忌])[:：]\s*(.+)$/);
        if (m) res[m[1]] = m[2].trim();
      });
      return res;
    };
    if (!zwOutOfRange && actZw.length) {
      const zwFirst = Number(String(actZw[0].yearStr).slice(0, 4));
      const zwLast = Number(String(actZw.at(-1).yearStr).slice(0, 4));
      const zwSpanNote = (zwFirst > lo || zwLast < hi) ? `（实际收录 ${zwFirst}–${zwLast}，103 行附表截至 ${lastZwYr}）` : `（${lo}–${hi}）`;
      out.push(`### 4.4 流年叠盘与四化${zwSpanNote}`);
      out.push(mdTable(
        ['流年', '虚岁', '大限', '流命', '流年禄', '流年权', '流年科', '流年忌'],
        actZw.map(r => {
          const sh = parseZwLnSiHua(r.sihua);
          return [r.yearStr, r.vAge, r.dxLabel, r.col3, sh.禄, sh.权, sh.科, sh.忌];
        })
      ));
      out.push('');
    }

    // 5. QiZheng Compact (with 11 bodies + BianYao + 12-palace Sha + DongWei 12 limits + ±10y DongWei events + ±10y XiaoXian/TaiSui)
    out.push('## 5. 七政四余（QiZheng SiYu）');
    out.push('### 5.1 十一曜宫度、二十八宿、运动与化曜');
    out.push(mdTable(
      ['十一曜', '宫度', '二十八宿', '宫位', '运动', '化曜'],
      q.bodies11.map(x => [x.name, x.gongFmt, x.xiuFmt, x.houseStr, x.motion, x.huaYaoStr])
    ));
    out.push('');

    if (q.bianYaoRows?.length) {
      out.push('### 5.2 十干变曜与天干支岁诸星');
      out.push(mdTable(
        ['类别', '变曜/神煞', '职掌', '星体/位置'],
        q.bianYaoRows.map(r => [r.cat, r.title, r.duty, r.planet ? `${r.planet}（${r.pos || '—'}）` : (r.pos || '—')])
      ));
      out.push('');
    }

    if (q.palace12Rows?.length) {
      out.push('### 5.3 十二宫本命地煞（岁前 / 马前十二神）');
      out.push(mdTable(
        ['宫位', '本命宫', '干支', '岁前十二神', '马前十二神', '本命地煞'],
        q.palace12Rows.map(r => [r.gong, r.house, r.gz, r.suiQian, r.maQian, r.shaStr || '—'])
      ));
      out.push('');
    }

    out.push('### 5.4 洞微百六限总表');
    out.push(mdTable(
      ['限步', '宫位', '岁数', '起止', '守冲'],
      q.dongWeiLimits.map(l => [`${l.step} ${l.house}`, l.gong, l.ageStr, l.dateStr, l.guardOpp])
    ));

    const actDwEv = (q.dongWeiEvents || []).filter(e => {
      const ey = Number(String(e.ym || '').slice(0, 4));
      return ey >= lo && ey <= hi;
    });
    if (actDwEv.length) {
      out.push('');
      out.push(`### 5.5 洞微行限交会事件（${lo}–${hi}）`);
      out.push(mdTable(
        ['年月', '岁数', '所在大限', '宫度 / 宿度', '交会星体'],
        actDwEv.map(e => [e.ym, e.age, e.limit, `${e.degStr} · ${e.xiuStr}`, e.desc])
      ));
    }

    if (q.xiaoXianTable?.length) {
      const xxByYr = new Map();
      const tsByYr = new Map();
      for (const row of q.xiaoXianTable) {
        const pal = `${row.gong} ${row.house}`;
        for (const m of String(row.xxList || '').matchAll(/(\d+)岁[（(](\d{4})([^）)]*)[）)]/g)) {
          const y = Number(m[2]);
          if (y >= lo && y <= hi) xxByYr.set(y, { vAge: Number(m[1]), pal, stars: row.stars || '—' });
        }
        for (const m of String(row.tsList || '').matchAll(/(\d{4})[（(]([^）)]*)[）)]/g)) {
          const y = Number(m[1]);
          if (y >= lo && y <= hi) tsByYr.set(y, { pal, stars: row.stars || '—' });
        }
      }
      const yrRows = [];
      for (let y = lo; y <= hi; y++) {
        const xx = xxByYr.get(y), ts = tsByYr.get(y);
        if (xx || ts) {
          yrRows.push([y, xx ? `${xx.vAge}岁` : '—', xx ? `${xx.pal}（${xx.stars}）` : '—', ts ? `${ts.pal}（${ts.stars}）` : '—']);
        }
      }
      if (yrRows.length) {
        out.push('');
        out.push(`### 5.6 小限与流年太岁（${lo}–${hi}）`);
        out.push(mdTable(['年份', '虚岁', '小限落宫与守冲', '流年太岁与守冲'], yrRows));
      }
    }

    const content = out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
    return {
      filename: makeFilename(inp, yr, 'AI精炼档案', 'md'),
      content,
    };
    });
  }

  // -------------------------------------------------------------------------
  // Profile 3: Structured Machine-Readable JSON
  // -------------------------------------------------------------------------
  function buildStructuredJson(data, options = {}) {
    const opts = normalizeOptions(options);
    return getCachedProfile('json', data, opts.year, null, () => {
    const yr = opts.year;
    const inp = data.input;
    const { vedic: v, western: w, bazi: b, ziwei: z, qizheng: q } = data;
    const payload = {
      schema: 'astrolab.chart.v2',
      generatedAt: new Date().toISOString(),
      focusYear: yr,
      input: { ...inp },
      astro: {
        tst: v.astro.tstStr,
        eotSec: v.astro.eotSec,
        sunrise: v.astro.riseApp,
        sunset: v.astro.setApp,
        dayDuration: v.astro.dayDurApp,
        panchanga: v.astro.panchanga,
      },
      vedic: {
        d1: v.d1Rows.slice(0, 10).map(r => ({
          key: r.key, label: r.label, lahLon: r.lahLon, jhLon: r.jhLon,
          sign: r.signCn, house: r.house, retro: r.retro, nakshatra: r.nakStr, c7: r.c7, c8: r.c8,
        })),
        vargas: Object.fromEntries(v.vargaTable.map(row => [row.vKey, row.cells])),
        arudhaD1: v.arudhaD1,
        shadbalaJhora: v.shadbalaJhora,
        bhavaBalaJhora: v.bhavaBalaJhora,
        savJh: v.savJh,
        pindas: v.pindas,
        dashas: {
          vimshottari: v.vimshottari.map(m => ({ lord: m.lord, years: m.years, start: m.start, end: m.end, ads: m.ads.map(a => ({ lord: a.lord, start: a.start, end: a.end })) })),
          kalachakra: { meta: v.kalachakra.meta, paramayush: v.kalachakra.paramayush, deha: v.kalachakra.deha, jiva: v.kalachakra.jiva, mds: v.kalachakra.rows.map(r => ({ sign: r.sign, years: r.years, start: r.start, end: r.end })) },
          narayana: v.narayanaDasa.map(r => ({ sign: r.sign, years: r.years, start: r.start, end: r.end })),
          sudasa: v.sudasa.map(r => ({ sign: r.sign, years: r.years, start: r.start, end: r.end })),
          drigdasa: v.drigdasa.map(r => ({ sign: r.sign, years: r.years, start: r.start, end: r.end })),
        },
      },
      western: {
        sect: w.sect,
        houseSystem: w.houseSystem,
        planets: w.planetRows.slice(0, 12),
        angles: w.angleRows,
        houses: w.houseRows,
        aspects: w.aspects,
        receptions: w.receptions,
        arabicLots: w.arabicLots.slice(0, 8),
      },
      bazi: {
        meta: b.meta,
        pillars: b.pillars,
        shenSha: b.natalShenSha,
        daYun: b.daYunRows,
        liuNianWindow: b.liuNianRows.filter(r => r.year >= yr - 5 && r.year <= yr + 5),
      },
      ziwei: {
        meta: z.meta,
        palaces: z.palaces,
        sihuaMatrix: z.sihuaMatrix,
        daXian: z.daXianRows,
        liuNianWindow: (z.liuNianRows || []).filter(r => {
          const y = Number(String(r.yearStr).slice(0, 4));
          return y >= yr - 5 && y <= yr + 5;
        }).map(r => {
          const sihuaItems = String(r.sihua || '').split(/[;；]/).map(s => s.trim()).filter(Boolean).map(seg => {
            const m = seg.match(/^([禄权科忌])[:：]\s*([^[\]［］→]+)(?:[[［]([^\]］]+)[\]］])?\s*→\s*([^(（]+)(?:[（(]([^)）]+)[)）])?/);
            if (!m) return { raw: seg };
            const tagRaw = m[3] || null;
            const tagParts = tagRaw ? tagRaw.split('·').map(x => x.trim()).filter(Boolean) : [];
            const birthTag = tagParts.find(x => x.startsWith('生年')) || null;
            const daXianTag = tagParts.find(x => x.startsWith('限')) || null;
            const targetText = m[4].trim();
            const targetBranch = (targetText.match(/[［\[]([^\]］]+)[］\]]/) || [])[1] || null;
            const clashText = m[5] || null;
            const clashBranch = clashText ? ((clashText.match(/[［\[]([^\]］]+)[］\]]/) || [])[1] || null) : null;
            return {
              type: m[1],
              star: m[2].trim(),
              natalTag: tagRaw,
              birthTag,
              daXianTag,
              target: targetText,
              targetBranch,
              clash: clashText,
              clashBranch,
            };
          });
          return { ...r, sihuaItems };
        }),
      },
      qizheng: {
        meta: q.meta,
        bodies11: q.bodies11,
        palaces12: q.palace12Rows,
        dongWeiLimits: q.dongWeiLimits,
      },
    };
    return {
      filename: makeFilename(inp, yr, '结构化数据', 'json'),
      content: JSON.stringify(payload, null, 2),
      data: payload,
    };
    });
  }

  global.AstroExporterV2 = {
    getSharedReport,
    buildFastArchiveFiles,
    buildFastZip,
    buildFastMergedMd,
    buildFastSingleMd,
    buildFastWorkspace,
    buildAiCompactMd,
    buildStructuredJson,
    peekProfile(kind, data, yr) { return profileCache.get(profileKey(kind, data, yr)) || null; },
    clearCache() { reportCache.clear(); profileCache.clear(); },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
