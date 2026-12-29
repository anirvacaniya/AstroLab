/* AstroLab Experimental Workbench Controller */
(function (global) {
  'use strict';

  const F = () => global.AstroLabFeatures;

  const state = {
    activeId: '',
    tempChart: null,
    cmpIdxA: 0,
    cmpIdxB: -1,
    cmpIdA: '',
    cmpIdB: '',
    tab: 'overview',
    prevTab: 'overview',
    focusYear: new Date().getFullYear(),
    data: null,
    sens: { minutes: 0, offset: 0 },
    west: {
      overlay: 'natal', targetDate: `${new Date().getFullYear()}-01-01`, targetTime: '00:00', targetExplicit: false,
      srCustomLoc: null, srLocOpen: false, srQuery: '', selectedBody: null, maxOrb: 8, filterOpen: false,
      lrDate:null, swimYear: null, swimPlanet: '', enabledAspects: { '合': true, '拱': true, '六合': true, '刑': true, '冲': true },
    },
    vedic: { rightVarga: -1, deckIdx: 0, chartStyle: 'south', selPlanet: null, overlays: { arudha: true, sl: false, sav: true }, sbMode: 'jhora', dashaSys: 'vimshottari', expMd: -1, expAd: -1 },
    ziwei: { selBi: null, chain: [], showTimeLayer: true, showLines:false },
    bazi: { dyGz: null, segIdx: -1, lnYr: null, selWx: null },
    qizheng: { age: null, selBody: null },
    annual: {
      vedic: { open: false, secIdx: 0 },
      western: { open: false, secIdx: 0 },
      bazi: { open: false, secIdx: 0 },
      ziwei: { open: false, secIdx: 0 },
      qizheng: { open: false, secIdx: 0 },
    },
    exportOpts: { archive:{ annual:true, daily:false }, single:{ annual:true, daily:false } },
  };

  function computeAll(inp) {
    const { year, month, day } = inp;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (year < 1800 || year > 2200 || date.getUTCFullYear() !== year ||
        date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
      throw new RangeError('请填写 1800–2200 年内的有效公历日期');
    }
    return {
      input: { ...inp },
      vedic: global.VedicEngine.calculate(inp),
      western: global.WesternEngine.calculate(inp),
      bazi: global.BaZiEngine.calculate(inp),
      ziwei: global.ZiWeiEngine.calculate(inp),
      qizheng: global.QiZhengEngine.calculate(inp),
    };
  }
  // Expose computeAll so AstroReport.build & Node verification suites work seamlessly!
  global.MultiSystemApp = { computeAll };
  if (typeof document === 'undefined') return;

  const $ = (id) => document.getElementById(id);
  function toast(msg) {
    const t = $('lab-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function utf8Kb(text) {
    const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(text || '')).length : String(text || '').length;
    return (bytes / 1024).toFixed(1);
  }

  function copyTextSafe(text, filename) {
    const kb = utf8Kb(text);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast(`已复制 ${filename}（${kb} KB）`),
        () => F()?.showCopyFallback($('lab-copy-dialog'), filename, text)
      );
    } else {
      F()?.showCopyFallback($('lab-copy-dialog'), filename, text);
    }
  }

  function getAllCases() {
    return F()?.lib?.list() || [];
  }

  const TEMP_POOL_ID = '__temp_chart__';
  function getComparePool() {
    const cases = getAllCases();
    return state.tempChart ? [{ ...state.tempChart, id: TEMP_POOL_ID }, ...cases] : cases;
  }

  function getCurrentCompareIdx(pool) {
    if (!pool.length) return 0;
    if (state.tempChart) return 0;
    const idx = pool.findIndex(p => p.id === state.activeId);
    return idx >= 0 ? idx : 0;
  }

  function syncPresetSelect(resetToActive = false) {
    const pool = getComparePool();
    if (resetToActive) {
      state.cmpIdxA = getCurrentCompareIdx(pool);
      state.cmpIdA = pool[state.cmpIdxA]?.id || '';
      if (state.cmpIdB && state.cmpIdB !== state.cmpIdA) {
        const ib = pool.findIndex(p => p.id === state.cmpIdB);
        state.cmpIdxB = ib;
        if (ib < 0) state.cmpIdB = '';
      } else {
        state.cmpIdxB = -1;
        state.cmpIdB = '';
      }
      return;
    }
    const ia = state.cmpIdA ? pool.findIndex(p => p.id === state.cmpIdA) : -1;
    if (ia >= 0) state.cmpIdxA = ia;
    else {
      state.cmpIdxA = getCurrentCompareIdx(pool);
      state.cmpIdA = pool[state.cmpIdxA]?.id || '';
    }
    const ib = state.cmpIdB ? pool.findIndex(p => p.id === state.cmpIdB) : -1;
    if (ib >= 0 && ib !== state.cmpIdxA) state.cmpIdxB = ib;
    else {
      state.cmpIdxB = -1;
      state.cmpIdB = '';
    }
  }

  function syncToday(year) {
    const today = document.querySelector('.ctx-today-btn');
    today.hidden = year === new Date().getFullYear();
  }

  function syncContextBar(d) {
    const ctx = $('lab-ctx-bar');
    ctx.hidden = !d || state.tab === 'compare';
    const name = d ? d.input.name || '未命名' : '';
    ctx.querySelector('strong').textContent = name;
    ctx.querySelector('.ctx-temp-tag').hidden = !state.tempChart;
    const edit = ctx.querySelector('[data-ctx-edit]');
    edit.title = '编辑出生资料 · ' + name + (state.tempChart ? '（临时）' : '');
    edit.setAttribute('aria-label', edit.title);
    const year = $('lab-year');
    if (year.value !== String(state.focusYear)) year.value = String(state.focusYear);
    syncToday(state.focusYear);
  }

  function clearChart() {
    state.data = null;
    state.activeId = '';
    state.tempChart = null;
    state.tab = 'overview';
    state.prevTab = 'overview';
    render();
  }

  function loadChart(inp, opts = {}) {
    if (opts.id) { state.activeId = opts.id; state.tempChart = null; }
    else if (opts.tempRec) { state.activeId = ''; state.tempChart = opts.tempRec; }
    _lastRenderTab = null;
    state.data = computeAll(inp);
    Object.assign(state.west,{srCustomLoc:null,srLocOpen:false,srQuery:'',lrDate:null,
      swimYear:null,targetExplicit:false,targetTime:'00:00',targetDate:state.focusYear+'-01-01'});
    const d9Idx = state.data.vedic.vargaTable.findIndex(x => x.vKey === 'D-9');
    if (d9Idx >= 0 && state.vedic.rightVarga < 0) state.vedic.rightVarga = d9Idx;
    state.ziwei.selBi = state.data.ziwei.palaces[0].bi;
    state.ziwei.chain = [state.ziwei.selBi];
    state.bazi.dyGz = null;
    state.bazi.segIdx = -1;
    state.bazi.lnYr = state.focusYear;
    state.bazi.selWx = null;
    state.qizheng.age = Math.max(0, Math.min(106, state.focusYear - inp.year));
    state.qizheng.selBody = null;
    state.vedic.expMd = -1;
    state.vedic.expAd = -1;
    state.sens = { minutes: Math.max(0, Math.min(60, Math.round(Number(inp.uncertaintyMinutes || 0)))), offset: 0 };
    syncPresetSelect(true);
    render();
    // Pre-warm Western 10-year outer-planet transit cache silently after first paint so switching to Western is instant!
    setTimeout(() => {
      if (state.data && global.AstroLabCharts?.scanOuterTransitsFast) {
        global.AstroLabCharts.scanOuterTransitsFast(state.data, state.focusYear);
      }
    }, 120);
  }

  const stripArcSec = (s) => String(s || '').replace(/(\d+°\d+['′])[\d.]+["″]?/g, '$1').trim();
  const stripTimeSec = (s) => String(s || '').replace(/(\d{1,2}:\d{2}):\d{2}(?:\.\d+)?/g, '$1').trim();
  const cleanCnMeta = (s) => String(s || '')
    .replace(/[（(][A-Za-z0-9\s/.-]+[）)]/g, '')
    .replace(/\bPlacidus\b/g, '普拉西德分宫')
    .replace(/\bWhole Sign\b/g, '整宫制')
    .replace(/\bH(\d+)\b/g, '第$1宫')
    .trim();

  const fmtZwSiHuaShort = (s) => String(s || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/化([禄权科忌])/g, '$1')
    .replace(/\s*[|｜]\s*/g, ' · ')
    .trim();
  const cleanBrk = (s) => String(s || '').replace(/[[［\]］]/g, '').trim();

  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTagListCell = (str, sepRe = /[;；、|｜]/, clsFn) => {
    const raw = String(str || '').trim();
    if (!raw || raw === '—' || raw === '无') return { raw: '—', html: '<span class="muted-dash">—</span>' };
    const parts = raw.split(sepRe).map(x => x.trim().replace(/\(([^)]+)\)/g, '（$1）')).filter(Boolean);
    return {
      raw,
      html: `<div class="st-tags">${parts.map(t => {
        const cls = clsFn ? clsFn(t) : '';
        return `<span class="d-tag${cls ? ' ' + cls : ''}">${escH(t)}</span>`;
      }).join('')}</div>`,
    };
  };
  const fmtZwBrk = (s) => String(s || '').replace(/[[［]([^\]］]+)[\]］]/g, '（$1）').replace(/\s*\/\s*/g, ' / ').trim();
  const fmtZwLnSiHuaCell = (str) => {
    const raw = String(str || '').trim();
    if (!raw || raw === '—') return { raw: '—', html: '<span class="muted-dash">—</span>' };
    const SH_COL = { 禄: '#229972', 权: '#7c5ce6', 科: '#2b7de9', 忌: '#dc3848' };
    const items = raw.split(/[;；]/).map(s => s.trim()).filter(Boolean).map(seg => {
      const m = seg.match(/^([禄权科忌])[:：]\s*([^[\]［］→]+)(?:[[［]([^\]］]+)[\]］])?\s*→\s*([^(（]+)(?:[（(]([^)）]+)[)）])?/);
      if (!m) return `<div class="st-sh-row"><span>${escH(fmtZwBrk(seg))}</span></div>`;
      const [, kind, star, nTag, target, clash] = m;
      const col = SH_COL[kind] || 'var(--primary)';
      return `<div class="st-sh-row" style="--fc:${col}">
        <b class="st-sh-k">${kind}</b>
        <strong class="st-sh-s">${escH(star.trim())}</strong>
        ${nTag ? `<em class="st-sh-nt">${escH(nTag)}</em>` : ''}
        <span class="st-sh-t">→ ${escH(fmtZwBrk(target))}</span>
        ${clash ? `<em class="st-sh-cl">${escH(fmtZwBrk(clash))}</em>` : ''}
      </div>`;
    });
    return { raw, html: `<div class="st-sh-list">${items.join('')}</div>` };
  };

  function renderOverviewTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const { vedic: v, western: w, bazi: b, ziwei: z } = d;
    return L.renderBentoStrip([
      ['出生时刻', `${d.input.year}-${String(d.input.month).padStart(2, '0')}-${String(d.input.day).padStart(2, '0')} ${String(d.input.hour).padStart(2, '0')}:${String(d.input.minute).padStart(2, '0')}`, [d.input.locationName, `真太阳时 ${stripTimeSec(v.astro.tstStr)}`].filter(Boolean).join(' · '), { icon: 'clock', color: '#5b4cc4' }],
      ['印占主轴', `上升 ${v.d1Rows[0].signCn} · 月亮 ${v.d1Rows[2].signCn}`, C.vdNakCn(v.astro.moonNakJh), { icon: 'vedic', color: '#7c5ce6' }],
      ['西占主轴', `太阳 ${w.planetRows[0].sign.split(' ')[0]} · 上升 ${w.angleRows[0].sign.split(' ')[0]}`, `${cleanCnMeta(w.sect)} · ${cleanCnMeta(w.houseSystem)}`, { icon: 'west', color: '#2b7de9' }],
      ['八字四柱', b.pillars.slice(0, 4).map(p => p.gz).join(' '), `日元 ${b.meta.dayMaster}`, { icon: 'bazi', color: '#d4872c' }],
      ['紫微命盘', `${cleanBrk(z.meta.mingGong)}命 · ${z.meta.bureauName}`, fmtZwSiHuaShort(z.meta.natalSiHua), { icon: 'ziwei', color: '#d14b6a' }],
    ]) + C.renderMultiSystemTimeline(d, state.focusYear)
       + (F()?.renderSensitivityCard ? F().renderSensitivityCard(d, state.focusYear, state.sens) : '');
  }

  function safeDateParts(dateStr, fallbackYear = state.focusYear) {
    const m = String(dateStr || '').match(/^(\d{4})-(\d\d)-(\d\d)$/);
    const y = m ? Math.max(1800, Math.min(2200, Number(m[1]))) : fallbackYear;
    const mo = m ? Math.max(1, Math.min(12, Number(m[2]))) : 1;
    const maxD = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const dy = m ? Math.max(1, Math.min(Number(m[3]), maxD)) : 1;
    return [y, mo, dy];
  }

  function replaceTargetYear(dateStr, y) {
    const [, mo, dy] = safeDateParts(dateStr, y);
    const maxDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return `${y}-${String(mo).padStart(2, '0')}-${String(Math.min(dy, maxDay)).padStart(2, '0')}`;
  }

  function shiftCalendarMonths(dateStr, deltaMo) {
    const [y0, m0, d0] = safeDateParts(dateStr);
    const total = y0 * 12 + (m0 - 1) + deltaMo;
    const minTotal = 1800 * 12;
    const maxTotal = 2200 * 12 + 11;
    if (total < minTotal) return '1800-01-01';
    if (total > maxTotal) return '2200-12-31';
    const y = Math.floor(total / 12);
    const mo = (total % 12) + 1;
    const maxD = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return `${y}-${String(mo).padStart(2, '0')}-${String(Math.min(d0, maxD)).padStart(2, '0')}`;
  }

  function shiftTargetDays(dateStr, deltaDays) {
    const [y, mo, dy] = safeDateParts(dateStr);
    const dt = new Date(Date.UTC(y, mo - 1, dy + deltaDays, 12));
    const ny = dt.getUTCFullYear();
    if (ny < 1800) return '1800-01-01';
    if (ny > 2200) return '2200-12-31';
    return `${ny}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  function formatWestTargetLabel() {
    const t = buildWestReportOpts().target;
    return t ? t.replace('T', ' ').slice(0, 16) : '';
  }

  function buildWestReportOpts() {
    const out = { period: 'civil' };
    if (state.west.srCustomLoc) out.location = state.west.srCustomLoc;
    const td = String(state.west.targetDate || '');
    if (state.west.targetExplicit && td.startsWith(`${state.focusYear}-`)) {
      const m = td.match(/^(\d{4})-(\d\d)-(\d\d)$/);
      if (m) {
        const [, yy, mm, dd] = m.map(Number);
        const maxD = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
        const safeDay = String(Math.min(dd, maxD)).padStart(2, '0');
        out.target = `${yy}-${String(mm).padStart(2, '0')}-${safeDay}T${state.west.targetTime || '00:00'}:00`;
      }
    }
    return out;
  }

  function getReturnSearchDate(d) {
    if (state.west.overlay === 'lr') return state.west.lrDate || state.west.targetDate || '';
    const y = Number(String(state.west.targetDate || state.focusYear).slice(0, 4)) || state.focusYear;
    const m = d.input.month || 1;
    const maxD = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Math.min(d.input.day || 1, maxD);
    return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function renderWesternTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const w = d.western;
    const srLoc = state.west.srCustomLoc || { name: d.input.locationName || '出生地', lat: d.input.lat, lon: d.input.lon, tz: d.input.tz };

    const needsDate=!state.west.targetExplicit && ['transit','solararc','progressed'].includes(state.west.overlay);
    const bi = C.renderWesternBiWheelSvg(d, { ...state.west, focusYear: state.focusYear, srLoc:state.west.srCustomLoc });
    const srYear = Number(String(state.west.targetDate || state.focusYear).slice(0, 4)) || state.focusYear;
    const lrYm = (state.west.lrDate||state.west.targetDate).slice(0,7);
    const isReturnMode = state.west.overlay === 'sr' || state.west.overlay === 'lr';
    const srMatches = (isReturnMode && state.west.srLocOpen && F()?.searchPlaces) ? F().searchPlaces(state.west.srQuery, { date: getReturnSearchDate(d) }) : [];
    const aspKeys = ['合', '拱', '六合', '刑', '冲'];
    const overlays = [['natal', '本命'], ['transit', '行运'], ['sr', '太阳返照'], ['lr', '月亮返照'], ['progressed', '次限'], ['solararc', '太阳弧']];
    const westBodies = [
      ['Sun', '太阳'], ['Moon', '月亮'], ['Mercury', '水星'], ['Venus', '金星'], ['Mars', '火星'],
      ['Jupiter', '木星'], ['Saturn', '土星'], ['Uranus', '天王'], ['Neptune', '海王'], ['Pluto', '冥王'],
    ];
    const enabledAsps = aspKeys.filter(k => state.west.enabledAspects[k]);
    const activeAspStr = enabledAsps.length === aspKeys.length ? '全部主相位' : (enabledAsps.join('、') || '无');
    const selWestRow = state.west.selectedBody ? w.planetRows.find(r => r.name.startsWith(state.west.selectedBody)) : null;
    const selWestAsps = state.west.selectedBody
      ? bi.computedAspects.filter(a => state.west.enabledAspects[a.type] && (a.a === state.west.selectedBody || a.b === state.west.selectedBody))
      : [];
    const wCnMap = Object.fromEntries(westBodies);
    const retInfo = bi.srInfo || bi.lrInfo;

    return L.renderBentoStrip([
      ['太阳', stripArcSec(w.planetRows[0].degFmt), `${cleanCnMeta(w.planetRows[0].hp)} · ${cleanCnMeta(w.planetRows[0].dignity.split('｜')[0])}`, { icon: 'sun', color: '#d4872c' }],
      ['月亮', stripArcSec(w.planetRows[1].degFmt), `${cleanCnMeta(w.planetRows[1].hp)} · ${w.planetRows[1].speedStr}`, { icon: 'moon', color: '#2b7de9' }],
      ['上升', stripArcSec(w.angleRows[0].degFmt), cleanCnMeta(w.houseSystem), { icon: 'asc', color: '#7c5ce6' }],
      ['中天', stripArcSec(w.angleRows[1].degFmt), cleanCnMeta(w.sect), { icon: 'mc', color: '#229972' }],
    ]) + `
      <div class="lab-card">
        <div class="lab-card-head system-head">
          <div>
            <h3>西占星盘 · ${isReturnMode ? (state.west.overlay==='sr' ? '太阳返照' : '月亮返照') : needsDate ? overlays.find(([k])=>k===state.west.overlay)[1] : escH(bi.outerLabel)} ${L.helpBtn('western_wheel', '西占星盘说明')}</h3>
          </div>
          <div class="h-rail well-rail w-mode-rail" aria-label="西占推运模式">
            ${overlays.map(([k, lbl]) => `<button type="button" class="pill-btn${state.west.overlay === k ? ' active' : ''}" data-woverlay="${k}">${lbl}</button>`).join('')}
          </div>
        </div>
        ${isReturnMode ? `
          <div class="w-date-bar w-sr-bar">
            <button type="button" class="pill-btn${state.west.srLocOpen ? ' active' : ''}" data-wsrloc-toggle>${state.west.srCustomLoc ? '返照地 · '+escH(srLoc.name) : '选择返照地'}</button>
            ${!state.west.srCustomLoc ? '<button type="button" class="pill-btn" data-wsrloc-birth>采用出生地</button>' : ''}
            <div class="w-ret-step">
              ${state.west.overlay === 'sr' ? `
                <button type="button" class="step-btn" data-wsryr="-1" aria-label="前一年"><svg class="icon" viewBox="0 0 16 16"><path d="M10 3.5 5.5 8 10 12.5"/></svg></button>
                <span class="w-ret-val">${srYear} 年日返</span>
                <button type="button" class="step-btn" data-wsryr="1" aria-label="后一年"><svg class="icon" viewBox="0 0 16 16"><path d="M6 3.5 10.5 8 6 12.5"/></svg></button>
              ` : `
                <button type="button" class="step-btn" data-wlrmon="-1" aria-label="前一月"><svg class="icon" viewBox="0 0 16 16"><path d="M10 3.5 5.5 8 10 12.5"/></svg></button>
                <span class="w-ret-val">${lrYm} 附近月返</span>
                <button type="button" class="step-btn" data-wlrmon="1" aria-label="后一月"><svg class="icon" viewBox="0 0 16 16"><path d="M6 3.5 10.5 8 6 12.5"/></svg></button>
              `}
            </div>
          </div>
          ${state.west.srLocOpen ? `
            <div class="sr-loc-panel">
              <input type="search" id="w-sr-search" class="st-search sr-search-inp" value="${escH(state.west.srQuery)}" placeholder="搜索全国区县或全球城市（如 大理、东京、纽约）…">
              <div class="sr-matches" id="w-sr-matches">${srMatches.length ? srMatches.map(m => `<button type="button" class="sr-match-btn" data-wsrpick="${escH(JSON.stringify(m))}">${escH(m.label)} <small>UTC${m.tz >= 0 ? '+' : ''}${m.tz}</small></button>`).join('') : (state.west.srQuery ? '<span class="sr-empty-hint">未找到匹配城市，可直接填写下方经纬度</span>' : '')}</div>
              <div class="sr-coord-grid">
                <label class="sr-field"><span>纬度（北正）</span><input type="number" id="w-sr-lat" required step="any" min="-90" max="90" value="${Number(srLoc.lat).toFixed(4)}"></label>
                <label class="sr-field"><span>经度（东正）</span><input type="number" id="w-sr-lon" required step="any" min="-180" max="180" value="${Number(srLoc.lon).toFixed(4)}"></label>
                <label class="sr-field"><span>时区 UTC</span><input type="number" id="w-sr-tz" required step="any" min="-14" max="14" value="${Number(srLoc.tz)}"></label>
              </div>
              <div class="sr-coord-acts">
                ${state.west.srCustomLoc ? `<button type="button" class="pill-btn sm" data-wsrloc-reset>清除返照地</button>` : '<span></span>'}
                <button type="button" class="pill-btn sm primary" data-wsr-apply-coord>应用坐标</button>
              </div>
            </div>
          ` : ''}
          ${!state.west.srCustomLoc ? '<div class="lab-sub">尚未指定返照地，当前只显示本命盘。选择地点后可查看和导出返照盘。</div>' : ''}
          ${retInfo ? `
            <div class="detail-kv cols-3" style="margin-top:-2px">
              <div><small>${state.west.overlay === 'lr' ? '月返时刻' : '日返时刻'}（${escH(retInfo.locName)}）</small><strong>${retInfo.timeStr}</strong></div>
              <div><small>${state.west.overlay === 'lr' ? '月返上升' : '返照上升'}</small><strong>${retInfo.ascStr}</strong></div>
              <div><small>${state.west.overlay === 'lr' ? '月返中天' : '返照中天'}</small><strong>${retInfo.mcStr}</strong></div>
            </div>
          ` : ''}
        ` : (state.west.overlay !== 'natal' ? `
          <div class="w-date-bar">
            <input type="date" id="w-target-date" min="1800-01-01" max="2200-12-31" value="${needsDate?'':state.west.targetDate}" aria-label="目标日期">
            <input type="time" id="w-target-time" value="${state.west.targetTime}" aria-label="目标时刻" ${needsDate?'disabled':''}>
            ${needsDate?'':'<button type="button" class="pill-btn" data-wclear>清除日期</button>'}
            <button type="button" class="pill-btn" data-wshift-mo="-1">−1月</button>
            <button type="button" class="pill-btn" data-wshift="-7">−7天</button>
            <button type="button" class="pill-btn" data-wshift="7">+7天</button>
            <button type="button" class="pill-btn" data-wshift-mo="1">+1月</button>
          </div>
          ${needsDate?'<div class="lab-sub">当前显示本命盘。选择日期后显示推运盘，并随西占年度专题导出。</div>':''}
        ` : '')}
        <div class="w-split">
          <div class="w-wheel-pane">
            <div class="w-svg-host">${bi.svg}</div>
            <div class="h-rail well-rail m-body-rail" style="margin-top:10px" aria-label="星体相位锁定">
              <button type="button" class="pill-btn${!state.west.selectedBody ? ' active' : ''}" data-wbody="">全部</button>
              ${westBodies.map(([k, cn]) => `<button type="button" class="pill-btn${state.west.selectedBody === k ? ' active' : ''}" data-wbody="${k}">${cn}</button>`).join('')}
            </div>
            ${selWestRow ? (() => {
              const nameParts = String(selWestRow.name || '').trim().split(/\s+/);
              const cnTitle = nameParts[1] || wCnMap[state.west.selectedBody] || selWestRow.name;
              const digTags = String(selWestRow.dignity || '').split(/[|｜]/).map(s => cleanCnMeta(s)).filter(Boolean);
              return `<div class="qz-box" style="margin-top:8px">
                <div class="detail-head">
                  <div class="detail-title">
                    <strong>${cnTitle}</strong>
                    <span class="badge">${stripArcSec(selWestRow.degFmt)}</span>
                  </div>
                  <button type="button" class="pill-btn sm ghost" data-wbody="">清除</button>
                </div>
                <div class="detail-kv cols-2">
                  <div><small>分宫位置</small><strong>${selWestRow.hp.replace(/^H/, '第')}宫 · 整宫 ${selWestRow.hw.replace(/^H/, '')}宫</strong></div>
                  <div><small>运行速度</small><strong>${selWestRow.speedStr}</strong></div>
                </div>
                ${digTags.length ? `<div class="detail-sec"><small>古典尊贵与界 / 面</small><div class="detail-tags">${digTags.map(t => `<span class="d-tag">${t}</span>`).join('')}</div></div>` : ''}
                <div class="detail-sec">
                  <small>相关主相位</small>
                  ${selWestAsps.length ? `<div class="hit-list">${selWestAsps.map(a => {
                    const other = a.a === state.west.selectedBody ? a.b : a.a;
                    const cls = (a.type === '刑' || a.type === '冲') ? 'warn' : (a.type === '拱' ? 'good' : (a.type === '六合' ? 'blue' : 'gold'));
                    return `<div class="hit-row">
                      <span class="badge ${cls}">${a.type}</span>
                      <strong>${wCnMap[other] || other}</strong>
                      <span class="hit-orb">${a.orb.toFixed(1)}°</span>
                    </div>`;
                  }).join('')}</div>` : '<p class="detail-note">当前容许度内无主相位</p>'}
                </div>
              </div>`;
            })() : ''}
            <details class="ctrl-fold"${state.west.filterOpen ? ' open' : ''}>
              <summary>
                <span>相位筛选 · ${activeAspStr} · ≤${state.west.maxOrb}°</span>
                <svg class="chev-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>
              </summary>
              <div class="ctrl-fold-body">
                <div class="h-rail w-asp-toggles" aria-label="主相位开关">
                  ${aspKeys.map(k => `<button type="button" class="pill-btn${state.west.enabledAspects[k] ? ' active' : ''}" data-wasp="${k}">${k}</button>`).join('')}
                </div>
                <label class="orb-ctrl"><span class="orb-lbl">容许度</span>
                  <input type="range" id="w-orb" min="1" max="10" step="0.5" value="${state.west.maxOrb}">
                  <span class="badge orb-val">≤ ${state.west.maxOrb}°</span>
                </label>
              </div>
            </details>
          </div>
          <div class="w-matrix-pane">
            <div class="w-matrix-host">${C.renderWesternAspectMatrix(bi.computedAspects, state.west.enabledAspects, state.west.selectedBody)}</div>
          </div>
        </div>
      </div>
      ${C.renderWesternSwimlane(d, state.focusYear, { ...state.west, deferIfCold: true })}
      ${F()?.renderWesternClassicalCards ? F().renderWesternClassicalCards(d, state.focusYear) : ''}
      ${L.renderSmartTable('w-pos', '星体与四轴坐标', ['星体 / 轴点', '黄经', '日速', '分宫', '整宫', '尊贵与日光'], [...w.planetRows, ...w.angleRows].map(r => {
        const nm = String(r.name || '').replace(/^[A-Za-z]+\s+/, '').replace(/^ASC$/, '上升').replace(/^MC$/, '中天').replace(/^DSC$/, '下降').replace(/^IC$/, '天底');
        const spdRaw = String(r.speedStr || '—');
        const spdCell = spdRaw.includes('逆')
          ? { raw: spdRaw, html: `<span class="d-tag t-warn">${escH(spdRaw)}</span>` }
          : spdRaw;
        return [
          nm,
          stripArcSec(r.degFmt),
          spdCell,
          cleanCnMeta(r.hp) || '—',
          cleanCnMeta(r.hw) || '—',
          fmtTagListCell(cleanCnMeta(r.dignity), /[|｜]/, t => /入庙|耀升|得时/.test(t) ? 't-good' : (/落陷|失势|焦伤|日光下/.test(t) ? 't-warn' : (/三分|界|面/.test(t) ? 't-gold' : ''))),
        ];
      }), {
        open: true,
        facets: [{ label: '逆行', pattern: '逆' }, { label: '入庙 / 耀升', pattern: '入庙|耀升' }, { label: '四轴', pattern: '上升|中天|下降|天底' }],
      })}
      ${F()?.renderAnnualReaderCard ? F().renderAnnualReaderCard('western', d, state.focusYear, { ...state.annual.western, west: buildWestReportOpts() }) : ''}
    `;
  }

  function renderVedicTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const v = d.vedic;
    const vs = state.vedic;
    const dashaOpts = [
      ['vimshottari', '百二大运（120年）'], ['kalachakra', '时轮大运'], ['narayanaDasa', '那罗延大运'],
      ['sudasa', '吉祥天女大运'], ['drigdasa', '视角大运'], ['ashtottari', '百八大运（108年）'],
      ['yogini', '瑜珈尼大运（36年）'], ['moolaDasa', '根源大运'], ['charaDasa', '变动大运'],
    ];
    const rightVargaRow = v.vargaTable[vs.rightVarga] || v.vargaTable[0];
    const vpCn = { Su: '太阳', Mo: '月亮', Ma: '火星', Me: '水星', Ju: '木星', Ve: '金星', Sa: '土星', Ra: '罗睺', Ke: '计都', As: '上升' };
    const cleanVTitle = (r) => {
      const s = String(r.vTitle || '');
      const m = s.match(/[（(]([^）)]*[\u4e00-\u9fa5][^）)]*)[）)]/);
      return m ? m[1].trim() : s.replace(/^D-\d+\s*/, '').trim();
    };
    const savArr = v.savJh || [];
    const asSignIdx = Math.floor((v.d1Rows[0]?.lahLon || 0) / 30);
    const SIGNS_CN_B = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
    const maxSav = Math.max(...savArr), minSav = Math.min(...savArr);
    const maxIdx = savArr.indexOf(maxSav), minIdx = savArr.indexOf(minSav);
    const fmtSavLoc = (i) => i >= 0 ? `${((i - asSignIdx + 12) % 12) + 1}宫${SIGNS_CN_B[i]}` : '';
    return L.renderBentoStrip([
      ['恒星上升', stripArcSec(v.d1Rows[0].lahFmt), `九分盘 ${v.vargaTable.find(x => x.vKey === 'D-9')?.cells.As || ''}`, { icon: 'asc', color: '#7c5ce6' }],
      ['月亮与月宿', stripArcSec(v.d1Rows[2].lahFmt), C.vdNakCn(v.astro.moonNakJh), { icon: 'moon', color: '#2b7de9' }],
      ['时轮周期', `${v.kalachakra.paramayush}年 · ${v.kalachakra.isSavya ? '顺行' : '逆行'}`, `体宫 ${C.vdName(v.kalachakra.deha)} / 命宫 ${C.vdName(v.kalachakra.jiva)}`, { icon: 'cycle', color: '#d4872c' }],
      ['八分法强弱极值', `最高 ${maxSav} · ${fmtSavLoc(maxIdx)}`, `最低 ${minSav} · ${fmtSavLoc(minIdx)}（总恒 337）`, { icon: 'bar', color: '#229972' }],
    ]) + `
      <div class="lab-card">
        <div class="lab-card-head system-head v-varga-head">
          <div>
            <h3>双分盘联动 ${L.helpBtn('vedic_varga', '印占双分盘说明')}</h3>
          </div>
          <div class="v-head-acts">
            ${vs.selPlanet ? `<button type="button" class="pill-btn active sm" data-vplanet="">聚焦 ${vpCn[vs.selPlanet] || vs.selPlanet} ×</button>` : ''}
            <select id="v-right-varga" class="v-varga-sel-d" aria-label="右侧分盘">
              ${v.vargaTable.map((r, i) => `<option value="${i}" ${i === vs.rightVarga ? 'selected' : ''}>${r.vKey} ${cleanVTitle(r)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="v-deck-bar">
          <div class="seg-group v-deck-switch" aria-label="分盘切换">
            <button type="button" class="pill-btn${vs.deckIdx === 0 ? ' active' : ''}" data-vdeck-idx="0">D-1 本命</button>
            <button type="button" class="pill-btn${vs.deckIdx === 1 ? ' active' : ''}" data-vdeck-idx="1">${rightVargaRow.vKey} 分盘</button>
          </div>
          <select id="v-right-varga-m" class="v-varga-sel-m" aria-label="选择对比分盘">
            ${v.vargaTable.map((r, i) => `<option value="${i}" ${i === vs.rightVarga ? 'selected' : ''}>${r.vKey} ${cleanVTitle(r).slice(0, 10)}</option>`).join('')}
          </select>
        </div>
        <div class="v-duo">
          ${C.renderVedicSquareChart(v, 0, { ...vs, slot: 'left' })}
          ${C.renderVedicSquareChart(v, vs.rightVarga >= 0 ? vs.rightVarga : 0, { ...vs, slot: 'right' })}
        </div>
        <div class="v-tools">
          <div class="seg-group v-style-seg" aria-label="印占盘式">
            <button type="button" class="pill-btn${vs.chartStyle === 'south' ? ' active' : ''}" data-vstyle="south">南印</button>
            <button type="button" class="pill-btn${vs.chartStyle === 'north' ? ' active' : ''}" data-vstyle="north">北印</button>
          </div>
          <div class="v-ov-group" aria-label="印占叠加层">
            <button type="button" class="pill-btn${vs.overlays.arudha ? ' active' : ''}" data-vov="arudha">幻宫</button>
            <button type="button" class="pill-btn${vs.overlays.sl ? ' active' : ''}" data-vov="sl">特殊点</button>
            <button type="button" class="pill-btn${vs.overlays.sav ? ' active' : ''}" data-vov="sav">合盘热力</button>
          </div>
        </div>
      </div>
      <div class="two-col">
        <div class="lab-card">
          <div class="lab-card-head">
            <div><h3>六力强度 ${L.helpBtn('vedic_shadbala', '六力强度说明')}</h3></div>
            <div class="seg-group" aria-label="六力算法">
              <button type="button" class="pill-btn${vs.sbMode === 'jhora' ? ' active' : ''}" data-vsb="jhora">古法</button>
              <button type="button" class="pill-btn${vs.sbMode === 'modern' ? ' active' : ''}" data-vsb="modern">现代</button>
            </div>
          </div>
          ${C.renderVedicShadbalaStack(v, vs.sbMode)}
        </div>
        <div class="lab-card">
          <div class="lab-card-head"><div><h3>八分法点数 ${L.helpBtn('vedic_av', '八分法说明')}</h3></div></div>
          ${C.renderVedicAvHeatmap(v)}
        </div>
      </div>
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>大运下钻 ${L.helpBtn('vedic_dasha', '大运体系说明')}</h3>
          </div>
          <select id="v-dasha-sys" aria-label="选择大运体系">
            ${dashaOpts.map(([k, lbl]) => `<option value="${k}" ${k === vs.dashaSys ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
        </div>
        ${C.renderVedicDashaTree(v, { ...vs, focusYear: state.focusYear })}
      </div>
      ${F()?.renderVedicExtraCards ? F().renderVedicExtraCards(d, state.focusYear, vs.sbMode) : ''}
      ${L.renderSmartTable('v-d1', '本命九曜详表', ['星体', '恒星位置', '宫位与顺逆', '月宿与足', '七征象星', '行星状态'], v.d1Rows.slice(0, 10).map((r, i) => {
        const isRet = String(r.retro || '').includes('逆');
        const houseCell = isRet
          ? { raw: `${r.house}宫 逆`, html: `<span>${r.house}宫</span> <span class="d-tag t-warn">逆</span>` }
          : `${r.house}宫`;
        const c7Raw = String(r.c7 || '').trim();
        const c7Cell = (c7Raw && c7Raw !== '—')
          ? { raw: c7Raw, html: `<span class="d-tag${c7Raw === 'AK' ? ' t-gold' : ''}">${escH(c7Raw)}</span>` }
          : { raw: '—', html: '<span class="muted-dash">—</span>' };
        return [
          String(r.label).replace(/^[A-Za-z]+\s+/, ''),
          stripArcSec(r.lahFmt),
          houseCell,
          C.vdNakCn(r.nakStr),
          c7Cell,
          fmtTagListCell(v.vimsopakaAvasthas[i - 1]?.avastha, /[/,，]/),
        ];
      }), { open: false })}
      ${F()?.renderAnnualReaderCard ? F().renderAnnualReaderCard('vedic', d, state.focusYear, state.annual.vedic) : ''}
    `;
  }

  function renderBaZiTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const b = d.bazi;
    const dmStem = b.pillars[2]?.gz?.[0] || '日';
    const dmColMap = { 甲:'#2a9d6f',乙:'#2a9d6f',丙:'#e05a47',丁:'#e05a47',戊:'#c48a2c',己:'#c48a2c',庚:'#7c859e',辛:'#7c859e',壬:'#3b82d6',癸:'#3b82d6' };
    const dmInfoMap = { 甲:'阳木',乙:'阴木',丙:'阳火',丁:'阴火',戊:'阳土',己:'阴土',庚:'阳金',辛:'阴金',壬:'阳水',癸:'阴水' };
    const monthBr = b.pillars[1]?.gz?.[1] || '';
    const dayBr = b.pillars[2]?.gz?.[1] || '';
    const segInfo = b.getYearSegments ? b.getYearSegments(state.focusYear) : null;
    const segs = segInfo?.segments || [];
    const activeSegIdx = segs.length
      ? (state.bazi.segIdx >= 0 && state.bazi.segIdx < segs.length ? state.bazi.segIdx : segs.length - 1)
      : -1;
    const activeSeg = activeSegIdx >= 0 ? segs[activeSegIdx] : null;
    const fmtBzInter = (s) => fmtTagListCell(s, /[;；·、]/, t => /冲/.test(t) ? 't-warn' : (/刑|穿|害|破/.test(t) ? 't-gold' : (/合|拱|会/.test(t) ? 't-good' : (/伏吟/.test(t) ? 't-accent' : ''))));
    const fmtBzSha = (s) => fmtTagListCell(s, /[、,，;；]/, t => /贵人|天德|月德|文昌|禄神|将星|学堂/.test(t) ? 't-good' : (/羊刃|空亡|劫煞|灾煞|白虎|孤辰|寡宿|亡神/.test(t) ? 't-warn' : (/驿马|桃花|红鸾|天喜|华盖|咸池/.test(t) ? 't-gold' : '')));
    const lnTableRows = [];
    for (const r of b.liuNianRows) {
      const rInfo = b.getYearSegments ? b.getYearSegments(r.year) : null;
      if (rInfo?.hasDaYunBoundary && rInfo.segments.length > 1) {
        rInfo.segments.forEach(seg => {
          lnTableRows.push({
            // The year locator covers every segment, independently of the board selector.
            focus: r.year === state.focusYear,
            cells: [
              r.year, seg.lnGz, seg.vAge,
              `${seg.dyLabel}（${seg.shortSpan}）`,
              seg.gods, seg.cs, fmtBzInter(seg.inter), fmtBzSha(seg.shensha),
            ],
          });
        });
      } else {
        lnTableRows.push({
          focus: r.year === state.focusYear,
          cells: [
            r.year, r.gz, r.vAge, r.daYunLabel,
            r.gods, r.cs, fmtBzInter(r.inter), fmtBzSha(r.shensha),
          ],
        });
      }
    }
    const bzHeadCtrl = (segInfo?.hasDaYunBoundary && segs.length > 1)
      ? `<div class="bz-trans-ctrl">
          <div class="seg-group" aria-label="交运与立春分段切换">
            ${segs.map((seg, idx) => `<button type="button" class="pill-btn${idx === activeSegIdx && state.bazi.dyGz == null ? ' active' : ''}" data-bzseg="${idx}" title="${escH(seg.rangeLabel)} · ${escH(seg.dyLabel)} / ${escH(seg.lnGz)}" aria-label="${escH(seg.rangeLabel)} · ${escH(seg.dyLabel)} / ${escH(seg.lnGz)}">${seg.startStr.slice(5,10).replace('-','/')}${segs.some(other=>other!==seg&&other.startStr.slice(0,10)===seg.startStr.slice(0,10)) ? `<small>${seg.startStr.slice(11,16)}</small>` : ''}</button>`).join('')}
          </div>
        </div>`
      : (state.bazi.dyGz == null && (segInfo?.isPreBirth || (activeSeg && activeSeg.dyStatus !== 'active')))
        ? `<div class="bz-trans-ctrl"><span class="badge${segInfo?.isPreBirth || activeSeg?.dyStatus === 'beyond' ? ' warn' : ''}">${segInfo?.isPreBirth ? '出生前' : (activeSeg.dyStatus === 'beyond' ? '超出九运' : '童限')}</span></div>`
        : '';
    return L.renderBentoStrip([
      ['四柱', b.pillars.slice(0, 4).map(p => p.gz).join(' '), b.meta.genderLabel, { icon: 'bazi', color: '#d4872c' }],
      ['日元', `${dmStem}${dmInfoMap[dmStem]?.[1] || ''} · ${dmInfoMap[dmStem] || ''}`, `生于${monthBr}月 · 坐${dayBr}${b.pillars[2].dmCs}`, { seal: dmStem, color: dmColMap[dmStem] || '#5b4cc4' }],
      ['起运口径', b.meta.daYunStart365, `真太阳时 ${stripTimeSec(b.meta.tstStr)}`, { icon: 'cycle', color: '#229972' }],
      ['空亡', b.pillars[2].xunkong, `胎元 ${b.pillars[4]?.gz || '—'}`, { icon: 'void', color: '#7c5ce6' }],
    ]) + `
      <div class="lab-card">
        <div class="lab-card-head system-head bz-card-head">
          <div>
            <h3><span class="bz-full-title">动态六柱与冲合关系</span><span class="bz-mini-title">六柱冲合</span> ${L.helpBtn('bazi', '八字六柱说明')}</h3>
          </div>
          ${bzHeadCtrl}
        </div>
        ${C.renderBaZiInteractive(b, { ...state.bazi, focusYear: state.focusYear, activeSeg })}
      </div>
      ${L.renderSmartTable('bz-ln', '流年推演', ['公历', '流年', '虚岁', '大运', '十神', '长生', '刑冲合害', '神煞'], lnTableRows, {
        open: true,
        facets: [{ label: '冲', pattern: '冲' }, { label: '合', pattern: '合' }, { label: '刑 / 穿', pattern: '刑|穿|害' }, { label: '伏吟', pattern: '伏吟' }],
      })}
      ${F()?.renderAnnualReaderCard ? F().renderAnnualReaderCard('bazi', d, state.focusYear, state.annual.bazi) : ''}
    `;
  }

  function renderZiWeiTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const z = d.ziwei;
    const sihuaShort = fmtZwSiHuaShort(z.meta.natalSiHua);
    const sihuaLocs = z.meta.natalSiHua.split(/[|｜]/).map(t => {
      const m = t.match(/化([禄权科忌])[（(]入?([^）)\[［]+)/);
      return m ? `${m[1]}入${m[2]}` : '';
    }).filter(Boolean).join(' · ');
    const laiYinClean = cleanBrk(z.meta.laiYin || '');
    return L.renderBentoStrip([
      ['命宫 / 身宫', `${cleanBrk(z.meta.mingGong)} · ${cleanBrk(z.meta.shenGong)}`, `${z.meta.bureauName}${laiYinClean ? ` · 来因 ${laiYinClean}` : ''}`, { icon: 'ziwei', color: '#d14b6a' }],
      ['命主 / 身主', `${z.meta.mingZhu} · ${z.meta.shenZhu}`, z.meta.lunarStr, { icon: 'sun', color: '#d4872c' }],
      ['生年四化', sihuaShort, sihuaLocs, { icon: 'cycle', color: '#7c5ce6' }],
    ]) + `
      <div class="lab-card">
        <div class="lab-card-head system-head">
          <div>
            <h3>紫微飞星盘 ${L.helpBtn('ziwei', '紫微飞星说明')}</h3>
          </div>
          <button type="button" class="pill-btn${state.ziwei.showTimeLayer ? ' active' : ''}" data-zwlayer>${state.focusYear} 叠盘</button>
        </div>
        ${C.renderZiWeiInteractive(z, { ...state.ziwei, focusYear: state.focusYear })}
      </div>
      ${L.renderSmartTable('zw-ln', '流年叠盘与四化', ['流年', '虚岁', '大限', '流命', '小限 / 斗君', '流年四化'], (z.liuNianRows || []).map(r => ({
        focus: Number(String(r.yearStr).slice(0, 4)) === state.focusYear,
        cells: [
          r.yearStr, r.vAge, r.dxLabel,
          String(r.col3 || '').replace(/[[［\]］]/g, '').replace(/\s*[（(]([^）)]+)[）)]/, ' · $1').trim(),
          String(r.xxDj || '').replace(/`/g, '').replace(/\(([^)]+)\)/g, '（$1）').replace(/\s*\/\s*斗/, ' · 斗'),
          fmtZwLnSiHuaCell(r.sihua),
        ],
      })), { open: false, facets: [{ label: '生年禄', pattern: '生年禄' }, { label: '生年忌', pattern: '生年忌' }] })}
      ${F()?.renderAnnualReaderCard ? F().renderAnnualReaderCard('ziwei', d, state.focusYear, state.annual.ziwei) : ''}
    `;
  }

  function renderQiZhengTab(d) {
    const C = global.AstroLabCharts;
    const L = global.AstroLabLayout;
    const q = d.qizheng;
    return L.renderBentoStrip([
      ['立命与安身', stripArcSec(q.meta.mingGong.split('（')[0]), stripArcSec(q.meta.shenTaiYin.split('（')[0]), { icon: 'qizheng', color: '#229972' }],
      ['中天与昼夜', stripArcSec(q.meta.mcStr), q.meta.sectSummary, { icon: 'mc', color: '#d4872c' }],
      ['洞微流年', `${state.focusYear} 年`, `约 ${Math.max(0, state.focusYear - d.input.year)} 岁`, { icon: 'cycle', color: '#7c5ce6' }],
    ]) + `
      <div class="lab-card">
        <div class="lab-card-head system-head">
          <div>
            <h3>二十八宿星盘与洞微行限 ${L.helpBtn('qizheng', '七政四余说明')}</h3>
          </div>
        </div>
        ${C.renderQiZhengInteractive(q, { ...state.qizheng, birthYear: d.input.year, focusYear: state.focusYear })}
      </div>
      ${L.renderSmartTable('qz-bodies', '十一曜宿度与化曜', ['星体', '宫度', '二十八宿', '本命宫', '运动', '化曜'], q.bodies11.map(b => {
        const nm = { 罗: '罗睺', 计: '计都', 孛: '月孛', 气: '紫气', 日: '太阳', 月: '太阴', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星' }[b.short] || b.name;
        const cleanHua = String(b.huaYaoStr || '').replace(/[甲乙丙丁戊己庚辛壬癸]年化/g, '');
        const motRaw = String(b.motion || '—');
        const motCell = /逆|留/.test(motRaw)
          ? { raw: motRaw, html: `<span class="d-tag t-warn">${escH(motRaw)}</span>` }
          : (/疾/.test(motRaw) ? { raw: motRaw, html: `<span class="d-tag t-good">${escH(motRaw)}</span>` } : motRaw);
        return [
          nm, stripArcSec(b.gongFmt), b.xiuFmt, b.houseStr, motCell,
          fmtTagListCell(cleanHua, /[;；、]/, t => /科名|官星|禄神|印星|财星|魁星/.test(t) ? 't-good' : (/难星|刑星|囚星|暗星|耗星/.test(t) ? 't-warn' : (/恩星|用星|主星|身星|命主/.test(t) ? 't-gold' : ''))),
        ];
      }), {
        open: false,
        facets: [{ label: '逆行 / 留', pattern: '逆|留' }, { label: '科名 / 官星', pattern: '科名|官星|禄神' }],
      })}
      ${F()?.renderAnnualReaderCard ? F().renderAnnualReaderCard('qizheng', d, state.focusYear, state.annual.qizheng) : ''}
    `;
  }

  let _lastRenderTab = null;

  function render() {
    if (bindTimelinePlayhead._cleanup) {
      bindTimelinePlayhead._cleanup();
      bindTimelinePlayhead._cleanup = null;
    }
    const root = $('lab-main');
    if (!root) return;
    const hasChart = Boolean(state.data);
    document.body.classList.toggle('is-empty', !hasChart);
    syncContextBar(state.data);
    const nav = document.querySelector('.lab-tabs');
    const navPrev = global.AstroLabLayout.readRail(nav);
    document.querySelectorAll('[data-tab]').forEach(b => {
      const isAct = hasChart && b.dataset.tab === state.tab && !b.classList.contains('ctx-export-btn');
      b.classList.toggle('active', isAct);
    });

    if (nav?.querySelector('button.active') !== nav?.querySelector('button[aria-current="page"]')) {
      nav?.querySelector('[aria-current]')?.removeAttribute('aria-current');
      nav?.querySelector('button.active')?.setAttribute('aria-current','page');
      global.AstroLabLayout.syncRail(nav,navPrev);
    }
    if (!hasChart) {
      _lastRenderTab = null;
      root.innerHTML = F()?.renderStartScreen ? F().renderStartScreen() : '';
      F()?.bindStartScreen?.(root, {
        onRunOnly(r) { loadChart(r.input, { tempRec: r }); toast(`已排盘：${r.name}`); },
        onSaveAndRun(saved) { loadChart(saved.input, { id: saved.id }); toast(`已保存并排盘：${saved.name}`); },
        onImported(res) {
          const all = getAllCases();
          if (all.length) loadChart(all[0].input, { id: all[0].id });
          toast(`导入完成：新增 ${res.added}，更新 ${res.updated}${res.missingLat ? `（其中 ${res.missingLat} 条缺纬度已暂填 35°N，请核对坐标）` : ''}`);
        },
      });
      return;
    }

    // Snapshot active pill geometry + scrollLeft of segmented rails & swipe decks before same-tab re-render!
    const sameTab = _lastRenderTab === state.tab;
    if (state.vedic.expYear !== state.focusYear) {
      state.vedic.expMd = state.vedic.expAd = -1;
      state.vedic.expYear = state.focusYear;
    }
    const tableState = sameTab && global.AstroLabLayout.captureTables(root);
    if(state.west.lrDate)state.west.lrDate=replaceTargetYear(state.west.lrDate,state.focusYear);
    const prevRails = sameTab && global.AstroLabLayout.captureRails(root);
    const prevDecks = [];
    if (sameTab) {
      root.querySelectorAll('[data-swipe-deck]').forEach((deck, idx) => {
        prevDecks[idx] = deck.scrollLeft;
      });
    }
    _lastRenderTab = state.tab;

    const d = state.data;
    let html = '';
    if (state.tab === 'overview') html += renderOverviewTab(d);
    else if (state.tab === 'vedic') html += renderVedicTab(d);
    else if (state.tab === 'western') html += renderWesternTab(d);
    else if (state.tab === 'bazi') html += renderBaZiTab(d);
    else if (state.tab === 'ziwei') html += renderZiWeiTab(d);
    else if (state.tab === 'qizheng') html += renderQiZhengTab(d);
    else if (state.tab === 'compare') {
      const pool = getComparePool();
      if (pool.length < 2) {
        html += `
          <div class="lab-card empty-cmp">
            <h3>合盘</h3>
            <p class="lab-sub">至少需要 2 份命例即可并排对比五系核心结构与西占紧密跨盘相位。</p>
            <div class="empty-cmp-acts">
              <button type="button" class="pill-btn primary" data-ctx-new>+ 新建命例</button>
              <button type="button" class="pill-btn" data-open-lib>打开命例库 / 导入备份</button>
            </div>
          </div>
        `;
      } else {
        const curIdx = getCurrentCompareIdx(pool);
        const iA = (state.cmpIdxA >= 0 && state.cmpIdxA < pool.length) ? state.cmpIdxA : curIdx;
        const iB = (state.cmpIdxB >= 0 && state.cmpIdxB < pool.length) ? state.cmpIdxB : -1;
        state.cmpIdxA = iA; state.cmpIdxB = iB;
        const dataA = iA === curIdx ? d : computeAll(pool[iA].input);
        const dataB = iB >= 0 ? (iB === curIdx ? d : computeAll(pool[iB].input)) : null;
        html += global.AstroLabLayout.renderDualCompare(dataA, dataB, pool, iA, iB);
      }
    } else if (state.tab === 'export') {
      html += global.AstroLabLayout.renderExportLab({
        ...state.exportOpts,
        srLocLabel: state.west.srCustomLoc ? state.west.srCustomLoc.name : '',
        westTargetLabel: formatWestTargetLabel(),
      });
    }

    let bodyEl = $('lab-tab-body');
    if (!bodyEl) {
      root.innerHTML = '<div id="lab-tab-body" class="lab-tab-body"></div>';
      bodyEl = $('lab-tab-body');
    }
    bodyEl.innerHTML = html;

    // Restore swipe deck horizontal scroll positions synchronously so toggling checkboxes NEVER jumps deck/dots!
    if (sameTab && prevDecks.length) {
      root.querySelectorAll('[data-swipe-deck]').forEach((deck, idx) => {
        if (prevDecks[idx] != null) deck.scrollLeft = prevDecks[idx];
      });
    }

    global.AstroLabLayout.bindSmartTables(root,tableState);
    if (prevRails) global.AstroLabLayout.restoreRails(root,prevRails);
    global.AstroLabLayout.bindSwipeDecks(root,state.vedic);
    const ctrlFold = state.tab === 'western' && root.querySelector('.ctrl-fold');
    if (ctrlFold) {
      ctrlFold.addEventListener('toggle', () => { state.west.filterOpen = ctrlFold.open; });
    }
    // Non-blocking hydration of Western 10-year outer-planet transits on cache miss -> instant tab switch!
    if (state.tab === 'western') {
      const pendingCard = root.querySelector('.tr-card[data-tr-pending]');
      if (pendingCard) {
        const snapData = state.data;
        const snapYr = state.focusYear;
        requestAnimationFrame(() => setTimeout(() => {
          if (state.tab !== 'western' || state.data !== snapData || state.focusYear !== snapYr) return;
          const liveCard = $('lab-main')?.querySelector('.tr-card[data-tr-pending]');
          if (!liveCard) return;
          const tmp = document.createElement('div');
          tmp.innerHTML = global.AstroLabCharts.renderWesternSwimlane(snapData, snapYr, state.west);
          const ready=tmp.firstElementChild;
          if(ready){
            liveCard.replaceWith(ready);
            global.AstroLabLayout.centerInitialRails(ready);
          }
        }, 0));
      }
    }
    bindTimelinePlayhead(root);
  }

  // Center-playhead horizontal scroll ruler for 5-system timeline (like iOS camera dial / video editor)
  function bindTimelinePlayhead(root) {
    if (bindTimelinePlayhead._cleanup) {
      bindTimelinePlayhead._cleanup();
      bindTimelinePlayhead._cleanup = null;
    }
    const stage = root.querySelector('.tl-scroll-stage');
    const canvas = stage?.querySelector('.tl-canvas');
    if (!stage || !canvas) return;
    const minYr = Number(stage.dataset.tlMin);
    const span = Number(stage.dataset.tlSpan) || 90;
    const initYr = Number(stage.dataset.tlFocus) || state.focusYear;

    const canvasW = () => canvas.offsetWidth || (window.innerWidth <= 780 ? 1440 : 1620);
    const yearToScroll = (yr) => {
      const frac = Math.max(0, Math.min(1, ((yr + 0.5) - minYr) / span));
      return Math.round(frac * canvasW());
    };

    // Bulletproof initial positioning for iOS Safari / WKWebView QuickLook (avoid first-paint reset to 0)
    let ready = false;
    let userInteracted = false;
    const markUser = () => { userInteracted = true; ready = true; };
    stage.addEventListener('touchstart', markUser, { passive: true });
    stage.addEventListener('pointerdown', markUser, { passive: true });
    stage.addEventListener('wheel', markUser, { passive: true });

    const alignInit = () => {
      if (userInteracted) return;
      const target = yearToScroll(initYr);
      if (Math.abs(stage.scrollLeft - target) > 1) stage.scrollLeft = target;
    };
    alignInit();
    requestAnimationFrame(() => {
      alignInit();
      requestAnimationFrame(() => { alignInit(); ready = true; });
    });
    const initTimer = setTimeout(() => { alignInit(); ready = true; }, 140);

    let lastYr = initYr;
    let rafId = 0;
    const syncFromScroll = () => {
      rafId = 0;
      if (!ready || !stage.isConnected || !state.data) return;
      const frac = Math.max(0, Math.min(1, stage.scrollLeft / canvasW()));
      const y = Math.max(minYr, Math.min(2200, minYr + span, Math.floor(minYr + frac * span)));
      if (y === lastYr) return;
      lastYr = y;
      state.focusYear = y;
      state.bazi.lnYr = y;
      state.bazi.dyGz = null;
      state.bazi.segIdx = -1;
      state.west.targetDate = replaceTargetYear(state.west.targetDate, y);
      state.qizheng.age = Math.max(0, Math.min(106, y - state.data.input.year));
      const yrInp = $('lab-year');
      if (yrInp) yrInp.value = y;

      const roStrong = root.querySelector('.tl-readout strong');
      const roSpan = root.querySelector('.tl-yr-pair span');
      if (roStrong) roStrong.textContent = String(y);
      if (roSpan) roSpan.textContent = `（${Math.max(0, y - minYr)} 岁）`;
      syncToday(y);

      // Highlight active blocks under center playhead in-place (zero scroll disruption!)
      stage.querySelectorAll('.tl-seg').forEach(seg => {
        const a = Number(seg.dataset.tlA), b = Number(seg.dataset.tlB);
        seg.classList.toggle('active', y >= Math.floor(a) && y < Math.ceil(b));
      });

      // Update 5-system snapshot list below in-place
      const tmp = document.createElement('div');
      tmp.innerHTML = global.AstroLabCharts.renderMultiSystemTimeline(state.data, y);
      const curSnap = root.querySelector('.tl-snap-list');
      const newSnap = tmp.querySelector('.tl-snap-list');
      if (curSnap && newSnap) curSnap.innerHTML = newSnap.innerHTML;
    };

    stage.addEventListener('scroll', () => {
      if (!rafId) rafId = requestAnimationFrame(syncFromScroll);
    }, { passive: true });

    // Also allow desktop mouse drag-to-scrub horizontally (suppress phantom post-drag click on .tl-seg!)
    if (bindTimelinePlayhead._cleanup) bindTimelinePlayhead._cleanup();
    let dragging = false, moved = false, justDragged = false, startX = 0, startSL = 0;
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      stage.scrollLeft = startSL - dx;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('is-dragging');
      if (moved) {
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 120);
      }
    };
    stage.addEventListener('click', (e) => {
      if (justDragged) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX; startSL = stage.scrollLeft;
      stage.classList.add('is-dragging');
    });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    bindTimelinePlayhead._cleanup = () => {
      clearTimeout(initTimer);
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }

  function openChartEditor(rec, isNew = false) {
    const dlg = $('lab-chart-dialog');
    if (!dlg || !F()) return;
    dlg.innerHTML = F().renderChartDialog(rec, { isNew });
    F().bindChartDialog(dlg, {
      onRunOnly(r) {
        loadChart(r.input, { tempRec: r });
        toast(`已临时排盘：${r.name}`);
      },
      onSaveAndRun(saved) {
        loadChart(saved.input, { id: saved.id });
        toast(`已保存并排盘：${saved.name}`);
      },
    });
    dlg.showModal();
    dlg.focus({ preventScroll: true });
  }

  const _libUiState = { query: '', group: '' };
  function openLibraryDialog() {
    const dlg = $('lab-library-dialog');
    if (!dlg || !F()) return;
    _libUiState.activeId = state.tempChart ? '' : state.activeId;
    dlg.innerHTML = F().renderLibraryDialog(_libUiState);
    F().bindLibraryDialog(dlg, _libUiState, {
      onNew() { openChartEditor(null, true); },
      onLoad(id) {
        const rec = F().lib.get(id);
        if (rec) { loadChart(rec.input, { id: rec.id }); toast(`已加载：${rec.name}`); }
      },
      onEdit(id) {
        const rec = F().lib.get(id);
        if (rec) openChartEditor(rec, false);
      },
      onDelete(id, name) {
        if (state.activeId === id) {
          const first = getAllCases()[0];
          if (first) loadChart(first.input, { id: first.id });
          else clearChart();
        } else {
          syncPresetSelect();
          if (state.tab === 'compare') render();
        }
        _libUiState.activeId = state.tempChart ? '' : state.activeId;
        toast(`已删除：${name}`);
      },
      onClear() {
        clearChart();
        _libUiState.activeId = '';
        toast('已清空命例库');
      },
      onChanged(msg) {
        if (!state.data) {
          const defId = F()?.lib?.defaultId();
          const first = (defId && F().lib.get(defId)) || getAllCases()[0];
          if (first) loadChart(first.input, { id: first.id });
        } else {
          syncPresetSelect();
          if (state.tab === 'compare') render();
        }
        _libUiState.activeId = state.tempChart ? '' : state.activeId;
        if (msg) toast(msg);
      },
    });
    dlg.showModal();
    dlg.focus({ preventScroll: true });
  }

  function bindEvents() {
    // Theme menu: auto (default, follows system) / light / dark
    const mq = global.matchMedia?.('(prefers-color-scheme: dark)');
    const systemTheme = () => (mq?.matches ? 'dark' : 'light');
    const getThemePref = () => {
      try {
        const sv = global.localStorage?.getItem('astrolab-theme');
        if (sv === 'light' || sv === 'dark') return sv;
      } catch {}
      return 'auto';
    };
    const themeBtn = $('lab-theme');
    const themeMenu = $('lab-theme-menu');
    const closeThemeMenu = () => {
      if (!themeMenu) return;
      themeMenu.hidden = true;
      themeBtn?.setAttribute('aria-expanded', 'false');
    };
    const applyThemePref = (pref, persist = false) => {
      const p = (pref === 'light' || pref === 'dark') ? pref : 'auto';
      if (persist) {
        try {
          if (p === 'auto') global.localStorage?.removeItem('astrolab-theme');
          else global.localStorage?.setItem('astrolab-theme', p);
        } catch {}
      }
      const mode = p === 'auto' ? systemTheme() : p;
      document.documentElement.dataset.theme = mode;
      const tc = document.getElementById('lab-theme-color');
      if (tc) tc.setAttribute('content', mode === 'dark' ? '#0b0e17' : '#f4f6fa');
      if (themeBtn) {
        themeBtn.dataset.pref = p;
        themeBtn.title = p === 'auto' ? '外观：自动（跟随系统）' : (p === 'dark' ? '外观：深色' : '外观：浅色');
      }
      themeMenu?.querySelectorAll('[data-theme-pref]').forEach(el => {
        const on = el.dataset.themePref === p;
        el.classList.toggle('active', on);
        el.setAttribute('aria-checked', String(on));
      });
    };

    applyThemePref(getThemePref(), false);
    const syncAutoTheme = () => { if (getThemePref() === 'auto') applyThemePref('auto', false); };
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', syncAutoTheme);
      else if (mq.addListener) mq.addListener(syncAutoTheme);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncAutoTheme();
    });
    themeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!themeMenu) return;
      const nextOpen = themeMenu.hidden;
      themeMenu.hidden = !nextOpen;
      themeBtn.setAttribute('aria-expanded', String(nextOpen));
    });
    themeMenu?.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-theme-pref]');
      if (!opt) return;
      applyThemePref(opt.dataset.themePref, true);
      closeThemeMenu();
    });
    document.addEventListener('click', (e) => {
      if (themeMenu && !themeMenu.hidden && !e.target.closest('.theme-wrap')) closeThemeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && themeMenu && !themeMenu.hidden) closeThemeMenu();
    });

    // Brand Home & Library buttons
    $('lab-home')?.addEventListener('click', () => {
      if (state.data && state.tab !== 'overview') { state.tab = 'overview'; render(); }
    });
    $('lab-lib-open')?.addEventListener('click', openLibraryDialog);

    // Backdrop dismiss for all sheet dialogs
    ['lab-chart-dialog', 'lab-library-dialog', 'lab-copy-dialog'].forEach(id => {
      const d = $(id);
      d?.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    });

    // Global focus year helper
    const setYear = (y) => {
      if (!state.data) return;
      if (!Number.isFinite(y) || y < 1) { render(); return; }
      state.focusYear = Math.max(1800, Math.min(2200, Math.round(y)));
      state.bazi.lnYr = state.focusYear;
      state.bazi.dyGz = null;
      state.bazi.segIdx = -1;
      state.west.targetDate = replaceTargetYear(state.west.targetDate, state.focusYear);
      state.qizheng.age = Math.max(0, Math.min(106, state.focusYear - state.data.input.year));
      render();
    };

    const setWestDate = date => {
      // Keep an empty picker from silently displaying a different day from the report.
      state.west.lrDate=null;
      state.west.targetExplicit = !!date;
      if(!date) state.west.targetTime='00:00';
      state.west.targetDate = date || state.focusYear+'-01-01';
      const year = Number(date?.slice(0,4));
      if (year && year !== state.focusYear) setYear(year);
      else render();
    };

    const pop = $('lab-glossary');
    if (pop) {
      pop.addEventListener('click', (e) => {
        if (e.target === pop || e.target.closest('[data-close-glossary]')) pop.close();
      });
    }

    // Tabs (clean instant switch; clicking active Compare/Export toggles back to previous tab!)
    document.querySelectorAll('[data-tab]').forEach(b => {
      b.onclick = () => {
        if (!state.data) return;
        const target = b.dataset.tab;
        if (state.tab === target) {
          if (target === 'compare' || target === 'export') {
            state.tab = (state.prevTab && state.prevTab !== target) ? state.prevTab : 'overview';
            render();
          }
          return;
        }
        if (state.tab !== 'compare' && state.tab !== 'export') state.prevTab = state.tab;
        state.tab = target;
        render();
      };
    });

    // Keep the second row mounted when switching chart tabs.
    const ctx = $('lab-ctx-bar');
    ctx.querySelector('[data-ctx-edit]').addEventListener('click', () => {
      const curRec = state.tempChart || F()?.lib?.get(state.activeId) || getAllCases()[0];
      openChartEditor(curRec, !curRec);
    });
    ctx.querySelectorAll('[data-yr-step]').forEach(btn => {
      btn.addEventListener('click', () => setYear(state.focusYear + Number(btn.dataset.yrStep)));
    });
    ctx.querySelector('[data-tl-today]').addEventListener('click', () => setYear(new Date().getFullYear()));

    // Delegated clicks & inputs inside #lab-main
    const main = $('lab-main');
    main.addEventListener('click', (e) => {
      const btn = e.target.closest('button, [data-wbody], [data-qzbody], [data-vplanet]');
      if (!btn) return;
      const ds = btn.dataset;

      if (ds.ctxNew !== undefined) { openChartEditor(null, true); return; }
      if (ds.openLib !== undefined) { openLibraryDialog(); return; }

      if (ds.tab) {
        const target = ds.tab;
        if (state.tab === target) {
          if (target === 'compare' || target === 'export') {
            state.tab = (state.prevTab && state.prevTab !== target) ? state.prevTab : 'overview';
            render();
          }
          return;
        }
        if (state.tab !== 'compare' && state.tab !== 'export') state.prevTab = state.tab;
        state.tab = target;
        render(); return;
      }
      if (ds.gotoTab) {
        if (state.tab !== 'compare' && state.tab !== 'export') state.prevTab = state.tab;
        state.tab = ds.gotoTab;
        render(); return;
      }
      if (ds.tlStep) { setYear(state.focusYear + Number(ds.tlStep)); return; }
      if (ds.tlToday !== undefined) { setYear(new Date().getFullYear()); return; }
      if (ds.tlYear) { setYear(Number(ds.tlYear)); return; }

      // Birth-time sensitivity (Overview)
      if (ds.sensMin !== undefined) {
        state.sens = { minutes: Number(ds.sensMin) || 0, offset: 0 };
        render(); return;
      }
      if (ds.sensStep !== undefined) {
        const m = state.sens.minutes || 15;
        state.sens.offset = Math.max(-m, Math.min(m, (state.sens.offset || 0) + Number(ds.sensStep)));
        render(); return;
      }
      if (ds.sensJump !== undefined) {
        const fromCut = btn.classList.contains('sens-cut-btn');
        const m = state.sens.minutes || 60;
        state.sens.offset = Math.max(-m, Math.min(m, Number(ds.sensJump) || 0));
        render();
        if (fromCut) {
          const card = main.querySelector('.sens-card');
          if (card) {
            const top = Math.max(0, card.getBoundingClientRect().top + window.scrollY - (document.querySelector('.lab-header').offsetHeight+12));
            window.scrollTo({ top, behavior: 'smooth' });
          }
        }
        return;
      }

      // On-demand Annual Deep-Dive Reader
      if (ds.annToggle) {
        const ar = state.annual[ds.annToggle];
        if (ar) { ar.open = !ar.open; render(); }
        return;
      }
      if (ds.annSec) {
        const [sysKey, idxStr] = ds.annSec.split(':');
        if (state.annual[sysKey]) {
          const rail=btn.closest('.ann-sec-rail'), top=rail.getBoundingClientRect().top;
          const reserve=global.AstroLabLayout.visibleHeight(main.querySelector('.ann-body'));
          state.annual[sysKey].secIdx = Number(idxStr) || 0;
          render();
          const body=main.querySelector('.ann-body');
          if(body&&reserve)body.style.minHeight=reserve+'px';
          const next=main.querySelector('.ann-sec-rail');
          if(next&&top>=0&&top<innerHeight) {
            const dy=next.getBoundingClientRect().top-top;
            if(Math.abs(dy)>0.5)window.scrollBy({top:dy,behavior:'instant'});
          }
        }
        return;
      }

      // Western
      if (ds.woverlay) { state.west.overlay = ds.woverlay; render(); return; }
      if (ds.wclear !== undefined) { setWestDate(''); return; }
      if (ds.wshift) {
        setWestDate(shiftTargetDays(state.west.targetDate, Number(ds.wshift))); return;
      }
      if (ds.wshiftMo) {
        setWestDate(shiftCalendarMonths(state.west.targetDate, Number(ds.wshiftMo))); return;
      }
      if (ds.wsryr) {
        const y = Math.max(1800, Math.min(2200, (Number(String(state.west.targetDate).slice(0, 4)) || state.focusYear) + Number(ds.wsryr)));
        setYear(y); return;
      }
      if (ds.wlrmon) {
        const next=shiftCalendarMonths(state.west.lrDate||state.west.targetDate,Number(ds.wlrmon));
        state.west.lrDate=next;
        setYear(Number(next.slice(0,4))); return;
      }
      if (ds.wsrlocToggle !== undefined) {
        state.west.srLocOpen = !state.west.srLocOpen;
        render();
        if (state.west.srLocOpen) $('w-sr-search')?.focus();
        return;
      }
      if (ds.wsrlocReset !== undefined || ds.wsrlocBirth !== undefined) {
        const {lat,lon,tz,locationName}=state.data.input;
        state.west.srCustomLoc = ds.wsrlocBirth !== undefined ? {lat,lon,tz,name:locationName||'出生地'} : null;
        state.west.srQuery = '';
        state.west.srLocOpen = false;
        render(); return;
      }
      if (ds.wsrpick) {
        try {
          const loc = JSON.parse(ds.wsrpick);
          state.west.srCustomLoc = {
            name: loc.name, lat: Number(loc.lat), lon: Number(loc.lon),
            tz: Number(loc.tz), ...(loc.tzName ? { tzName: loc.tzName } : {}),
          };
          state.west.srQuery = '';
          state.west.srLocOpen = false;
          render();
        } catch {}
        return;
      }
      if (ds.wsrApplyCoord !== undefined) {
        const fields = ['w-sr-lat','w-sr-lon','w-sr-tz'].map(id => $(id));
        for (const input of fields) if (!input.reportValidity()) return;
        const [lat,lon,tz] = fields.map(input => input.valueAsNumber);
        state.west.srCustomLoc = { name: global.AstroCommon.fmtCoord(lat,lon,2), lat, lon, tz };
        state.west.srLocOpen = false;
        render();
        return;
      }
      if (ds.wasp) { state.west.filterOpen = true; state.west.enabledAspects[ds.wasp] = !state.west.enabledAspects[ds.wasp]; render(); return; }
      if (ds.wbody !== undefined) {
        state.west.selectedBody = state.west.selectedBody === ds.wbody || !ds.wbody ? null : ds.wbody;
        render(); return;
      }
      if (ds.tryear !== undefined || ds.trplanet !== undefined) {
        const card=btn.closest('.tr-card'), L=global.AstroLabLayout;
        const rails=L.captureRails(card);
        if(ds.tryear!==undefined)state.west.swimYear=Number(ds.tryear);
        else state.west.swimPlanet=state.west.swimPlanet===ds.trplanet?'':ds.trplanet;
        const tmp=document.createElement('div');
        tmp.innerHTML=global.AstroLabCharts.renderWesternSwimlane(state.data,state.focusYear,state.west);
        const next=tmp.firstElementChild;
        card.replaceWith(next);
        L.restoreRails(next,rails);
        return;
      }

      // Vedic
      if (ds.vstyle) { state.vedic.chartStyle = ds.vstyle; render(); return; }
      if (ds.vov) { state.vedic.overlays[ds.vov] = !state.vedic.overlays[ds.vov]; render(); return; }
      if (ds.vplanet !== undefined) {
        const wrap = btn.closest('.vchart-wrap');
        if (wrap && wrap.parentElement?.classList.contains('v-duo')) {
          state.vedic.deckIdx = [...wrap.parentElement.children].indexOf(wrap);
        }
        state.vedic.selPlanet = (!ds.vplanet || state.vedic.selPlanet === ds.vplanet) ? null : ds.vplanet;
        render(); return;
      }
      if (ds.vsb) { state.vedic.sbMode = ds.vsb; render(); return; }
      if (ds.dmd !== undefined) { state.vedic.expMd = Number(ds.dmd); state.vedic.expAd = -1; render(); return; }
      if (ds.dad !== undefined) { state.vedic.expAd = Number(ds.dad); render(); return; }

      // ZiWei
      if (ds.zwbi !== undefined) {
        const clicked = ds.zwbi === '' ? null : Number(ds.zwbi);
        if (clicked === null || state.ziwei.selBi === clicked) {
          state.ziwei.selBi = null;
          state.ziwei.chain = [];
        } else {
          state.ziwei.selBi = clicked;
          state.ziwei.chain = [clicked];
        }
        render(); return;
      }
      if (ds.zwhop !== undefined) {
        const next = Number(ds.zwhop);
        state.ziwei.selBi = next;
        if (state.ziwei.chain.length >= 4) state.ziwei.chain = state.ziwei.chain.slice(-3);
        state.ziwei.chain.push(next);
        render(); return;
      }
      if (ds.zwreset !== undefined) { state.ziwei.chain = state.ziwei.selBi !== null ? [state.ziwei.selBi] : []; render(); return; }
      if (ds.zwlines !== undefined) { state.ziwei.showLines=!state.ziwei.showLines; render(); return; }
      if (ds.zwlayer !== undefined) { state.ziwei.showTimeLayer = !state.ziwei.showTimeLayer; render(); return; }

      // Keep the DaYun rail mounted across board updates.
      if (ds.bzdy) {
        state.bazi.dyGz = state.bazi.dyGz === ds.bzdy ? null : ds.bzdy;
        const rail = btn.closest('.h-rail.well-rail');
        const stage = main.querySelector('.bz-stage');
        if (rail && stage) {
          const prevRail = global.AstroLabLayout.readRail(rail);

          // Re-render ONLY the pillar board and WuXing panel in-place, and glide thumb to the resolved active DaYun pill
          const tmp = document.createElement('div');
          const bRef = state.data.bazi;
          const sInfo = bRef.getYearSegments ? bRef.getYearSegments(state.focusYear) : null;
          const sArr = sInfo?.segments || [];
          const sIdx = sArr.length ? (state.bazi.segIdx >= 0 && state.bazi.segIdx < sArr.length ? state.bazi.segIdx : sArr.length - 1) : -1;
          tmp.innerHTML = global.AstroLabCharts.renderBaZiInteractive(bRef, { ...state.bazi, focusYear: state.focusYear, activeSeg: sIdx >= 0 ? sArr[sIdx] : null });
          const targetGz = tmp.querySelector('[data-bzdy].active')?.dataset?.bzdy || '';
          const targetBtn = targetGz ? [...rail.querySelectorAll('[data-bzdy]')].find(p => p.dataset.bzdy === targetGz) : null;

          rail.querySelectorAll('.pill-btn').forEach(p => p.classList.toggle('active', p === targetBtn));
          const card = stage.closest('.lab-card');
          if (card) {
            card.querySelectorAll('[data-bzseg]').forEach(p => {
              p.classList.toggle('active', state.bazi.dyGz == null && Number(p.dataset.bzseg) === sIdx);
            });
          }

          const curBoard = stage.querySelector('.bz-board');
          const newBoard = tmp.querySelector('.bz-board');
          const curWx = stage.querySelector('.bz-wx-panel');
          const newWx = tmp.querySelector('.bz-wx-panel');
          if (curBoard && newBoard) curBoard.replaceWith(newBoard);
          if (curWx && newWx) curWx.replaceWith(newWx);

          global.AstroLabLayout.syncRail(rail,prevRail);
          return;
        }
        render(); return;
      }
      if (ds.bzseg !== undefined) {
        state.bazi.segIdx = Number(ds.bzseg);
        state.bazi.dyGz = null;
        render(); return;
      }
      if (ds.bzwx) { state.bazi.selWx = state.bazi.selWx === ds.bzwx ? null : ds.bzwx; render(); return; }
      if (ds.bzwxmode) { state.bazi.wxMode = ds.bzwxmode; render(); return; }
      if (ds.bzwxalgo) { state.bazi.wxAlgo = ds.bzwxalgo; render(); return; }

      // QiZheng
      if (ds.qzbody !== undefined) { state.qizheng.selBody = (!ds.qzbody || state.qizheng.selBody === ds.qzbody) ? null : ds.qzbody; render(); return; }
      if (ds.qzageStep) {
        state.qizheng.age = Math.max(0, Math.min(106, (state.qizheng.age ?? 0) + Number(ds.qzageStep)));
        render(); return;
      }
      if (ds.qzageNow !== undefined) {
        state.qizheng.age = Math.max(0, Math.min(106, state.focusYear - state.data.input.year));
        render(); return;
      }

      // Compare swap
      if (ds.cmpSwap !== undefined) {
        if (state.cmpIdxB < 0) return;
        const tmpIdx = state.cmpIdxA; state.cmpIdxA = state.cmpIdxB; state.cmpIdxB = tmpIdx;
        const tmpId = state.cmpIdA; state.cmpIdA = state.cmpIdB; state.cmpIdB = tmpId;
        render(); return;
      }

      // Structured Module Help & Glossary Sheet
      if (ds.help || ds.term) {
        const key = ds.help || ds.term;
        const L = global.AstroLabLayout;
        const doc = L.HELP_DOCS[key];
        const pop = $('lab-glossary');
        const kicker = $('gl-kicker');
        if (kicker) kicker.textContent = doc?.kicker || '术语速查';
        $('gl-title').textContent = doc?.title || key;
        $('gl-body').innerHTML = L.renderHelpBody(key);
        pop.showModal();
        pop.focus({ preventScroll: true });
        $('gl-body').scrollTop = 0;
        return;
      }

      // Sync typed year before exporting ONLY when year actually changed (never rewrite cross-year targetDate!)
      const applyYearInPlace = (y) => {
        if (y === state.focusYear) return;
        state.focusYear = y;
        state.bazi.lnYr = y;
        state.bazi.dyGz = null;
        state.bazi.segIdx = -1;
        state.west.targetDate = replaceTargetYear(state.west.targetDate, y);
        state.qizheng.age = Math.max(0, Math.min(106, y - state.data.input.year));
        main.querySelectorAll('[data-west-target]').forEach(el => { el.textContent = formatWestTargetLabel(); });
        syncToday(y);
      };
      const syncFocusYearFromInput = () => {
        const raw = String($('lab-year')?.value || '').trim();
        if (/^\d{4}$/.test(raw)) {
          const y = Number(raw);
          if (y >= 1800 && y <= 2200) applyYearInPlace(y);
        }
      };
      // Export lab (zero-lag on-demand build ONLY when user clicks copy/download/zip/single!)
      const getExpOpts = (scope = "archive") => {
        syncFocusYearFromInput();
        return { year:state.focusYear, ...state.exportOpts[scope], west:buildWestReportOpts() };
      };
      if (ds.expCopy || ds.expDl) {
        const prof = ds.expCopy || ds.expDl;
        const V2 = global.AstroExporterV2;
        const eo = getExpOpts();
        const out = prof === 'ai'
          ? V2.buildAiCompactMd(state.data, { year: state.focusYear })
          : V2.buildFastMergedMd(state.data, eo);
        if (ds.expCopy) {
          copyTextSafe(out.content, out.filename);
        } else {
          global.MultiSystemExporter.triggerDownload(out.filename, out.content, 'text/markdown;charset=utf-8');
          toast(`已导出 ${out.filename}（${utf8Kb(out.content)} KB）`);
        }
        return;
      }
      if (ds.expZip !== undefined) {
        const V2 = global.AstroExporterV2;
        const zip = V2.buildFastZip(state.data, getExpOpts());
        global.MultiSystemExporter.triggerDownload(zip.filename, zip.bytes, 'application/zip');
        toast(`已打包导出 ${zip.filename}`);
        return;
      }
      if (ds.expSingleCopy) {
        const V2 = global.AstroExporterV2;
        const out = V2.buildFastSingleMd(state.data, ds.expSingleCopy, getExpOpts('single'));
        copyTextSafe(out.content, out.filename);
        return;
      }
      if (ds.expSingle) {
        const V2 = global.AstroExporterV2;
        const out = V2.buildFastSingleMd(state.data, ds.expSingle, getExpOpts('single'));
        global.MultiSystemExporter.triggerDownload(out.filename, out.content, 'text/markdown;charset=utf-8');
        toast(`已导出 ${out.filename}（${utf8Kb(out.content)} KB）`);
        return;
      }
    });

    // Live in-place slider & year-input updates (NEVER destroy export buttons on blur!)
    $('lab-year').addEventListener('input', (e) => {
      const raw = String(e.target.value || '').trim();
      if (/^\d{4}$/.test(raw)) {
        const y = Number(raw);
        if (y >= 1800 && y <= 2200 && y !== state.focusYear) {
          state.focusYear = y;
          state.bazi.lnYr = y;
          state.bazi.dyGz = null;
          state.bazi.segIdx = -1;
          state.west.targetDate = replaceTargetYear(state.west.targetDate, y);
          state.qizheng.age = Math.max(0, Math.min(106, y - state.data.input.year));
          main.querySelectorAll('[data-west-target]').forEach(el => { el.textContent = formatWestTargetLabel(); });
          syncToday(y);
        }
      }
    });
    main.addEventListener('input', (e) => {
      if (e.target.classList.contains('sens-slider')) {
        state.sens.offset = Number(e.target.value) || 0;
        const card = main.querySelector('.sens-card');
        if (card && F()?.renderSensitivityCard) {
          const tmp = document.createElement('div');
          tmp.innerHTML = F().renderSensitivityCard(state.data, state.focusYear, state.sens);
          const offEl = card.querySelector('.sens-off-val');
          const stEl = card.querySelector('.sens-stamp-val');
          const newOff = tmp.querySelector('.sens-off-val');
          const newSt = tmp.querySelector('.sens-stamp-val');
          if (offEl && newOff) offEl.textContent = newOff.textContent;
          if (stEl && newSt) stEl.textContent = newSt.textContent;
          const curGrid = card.querySelector('.sens-sys-grid');
          const newGrid = tmp.querySelector('.sens-sys-grid');
          if (curGrid && newGrid) curGrid.innerHTML = newGrid.innerHTML;
        }
        return;
      }

      if (e.target.id === 'w-sr-search') {
        state.west.srQuery = e.target.value;
        const box = $('w-sr-matches');
        if (box && F()?.searchPlaces) {
          const list = F().searchPlaces(state.west.srQuery, { date: state.data ? getReturnSearchDate(state.data) : '' });
          box.innerHTML = list.length
            ? list.map(m => `<button type="button" class="sr-match-btn" data-wsrpick="${escH(JSON.stringify(m))}">${escH(m.label)} <small>UTC${m.tz >= 0 ? '+' : ''}${m.tz}</small></button>`).join('')
            : (state.west.srQuery ? '<span class="sr-empty-hint">未找到匹配城市，可直接填写下方经纬度</span>' : '');
        }
        return;
      }

      if (e.target.id === 'w-orb') {
        state.west.maxOrb = Number(e.target.value);
        const orbVal = main.querySelector('.orb-val');
        if (orbVal) orbVal.textContent = `≤ ${state.west.maxOrb}°`;
        const sumSpan = main.querySelector('.ctrl-fold > summary span');
        if (sumSpan) {
          const aspKeys = ['合', '拱', '六合', '刑', '冲'];
          const en = aspKeys.filter(k => state.west.enabledAspects[k]);
          const actStr = en.length === aspKeys.length ? '全部主相位' : (en.join('、') || '无');
          sumSpan.textContent = `相位筛选 · ${actStr} · ≤${state.west.maxOrb}°`;
        }
        const bi = global.AstroLabCharts.renderWesternBiWheelSvg(state.data, { ...state.west, focusYear: state.focusYear, srLoc:state.west.srCustomLoc });
        const svgHost = main.querySelector('.w-svg-host');
        const matHost = main.querySelector('.w-matrix-host');
        if (svgHost) svgHost.innerHTML = bi.svg;
        if (matHost) matHost.innerHTML = global.AstroLabCharts.renderWesternAspectMatrix(bi.computedAspects, state.west.enabledAspects, state.west.selectedBody);
        if (state.west.selectedBody) {
          const wCnMap = { Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星', Uranus: '天王', Neptune: '海王', Pluto: '冥王' };
          const selAsps = bi.computedAspects.filter(a => state.west.enabledAspects[a.type] && (a.a === state.west.selectedBody || a.b === state.west.selectedBody));
          const cardSecs = main.querySelectorAll('.w-wheel-pane .qz-box .detail-sec');
          const aspSec = cardSecs.length ? cardSecs[cardSecs.length - 1] : null;
          if (aspSec) {
            aspSec.innerHTML = `<small>相关主相位</small>` + (selAsps.length ? `<div class="hit-list">${selAsps.map(a => {
              const other = a.a === state.west.selectedBody ? a.b : a.a;
              const cls = (a.type === '刑' || a.type === '冲') ? 'warn' : (a.type === '拱' ? 'good' : (a.type === '六合' ? 'blue' : 'gold'));
              return `<div class="hit-row"><span class="badge ${cls}">${a.type}</span><strong>${wCnMap[other] || other}</strong><span class="hit-orb">${a.orb.toFixed(1)}°</span></div>`;
            }).join('')}</div>` : '<p class="detail-note">当前容许度内无主相位</p>');
          }
        }
        return;
      }

      if (e.target.classList.contains('qz-age-slider')) {
        const age = Number(e.target.value);
        state.qizheng.age = age;
        const ageEl = main.querySelector('.qz-age-val');
        const yrEl = main.querySelector('.qz-yr-val');
        if (ageEl) ageEl.textContent = `${age.toFixed(1)} 岁`;
        if (yrEl) yrEl.textContent = `（${state.data.input.year + Math.floor(age)} 年）`;
        const tmp = document.createElement('div');
        tmp.innerHTML = global.AstroLabCharts.renderQiZhengInteractive(state.data.qizheng, { ...state.qizheng, birthYear: state.data.input.year, focusYear: state.focusYear });
        const curSvg = main.querySelector('.qz-svg-host');
        const newSvg = tmp.querySelector('.qz-svg-host');
        const curInfo = main.querySelector('.qz-info-col');
        const newInfo = tmp.querySelector('.qz-info-col');
        if (curSvg && newSvg) curSvg.innerHTML = newSvg.innerHTML;
        if (curInfo && newInfo) curInfo.innerHTML = newInfo.innerHTML;
        return;
      }
    });

    $('lab-year').addEventListener('change', (e) => {
      const y = Number(e.target.value);
      if (state.tab === 'export') {
        if (Number.isFinite(y) && y >= 1800 && y <= 2200) {
          const ny = Math.round(y);
          if (ny !== state.focusYear) {
            state.focusYear = ny;
            state.bazi.lnYr = state.focusYear;
            state.bazi.dyGz = null;
            state.bazi.segIdx = -1;
            state.west.targetDate = replaceTargetYear(state.west.targetDate, state.focusYear);
            state.qizheng.age = Math.max(0, Math.min(106, state.focusYear - state.data.input.year));
          }
          e.target.value = String(state.focusYear);
          main.querySelectorAll('[data-west-target]').forEach(el => { el.textContent = formatWestTargetLabel(); });
          syncToday(state.focusYear);
        } else {
          e.target.value = String(state.focusYear);
        }
        return;
      }
      setYear(y);
    });
    main.addEventListener('change', (e) => {
      if (e.target.id === 'w-target-date') { setWestDate(e.target.value); }
      if (e.target.id === 'w-target-time') { state.west.targetExplicit=true; state.west.targetTime = e.target.value || '00:00'; render(); }
      if (e.target.id === 'v-right-varga' || e.target.id === 'v-right-varga-m') {
        state.vedic.rightVarga = Number(e.target.value);
        if (e.target.id === 'v-right-varga-m') state.vedic.deckIdx = 1;
        render();
      }
      if (e.target.id === 'v-dasha-sys') { state.vedic.dashaSys = e.target.value; state.vedic.expMd = -1; state.vedic.expAd = -1; render(); }
      if (e.target.dataset.cmpSlot === 'a') {
        const pool = getComparePool();
        state.cmpIdxA = Number(e.target.value);
        state.cmpIdA = pool[state.cmpIdxA]?.id || '';
        render();
      }
      if (e.target.dataset.cmpSlot === 'b') {
        const pool = getComparePool();
        state.cmpIdxB = Number(e.target.value);
        state.cmpIdB = pool[state.cmpIdxB]?.id || '';
        render();
      }
      if (e.target.matches('[data-exp-annual], [data-exp-daily]')) {
        const group=e.target.closest('[data-exp-scope]');
        const annual=group.querySelector('[data-exp-annual]');
        const daily=group.querySelector('[data-exp-daily]');
        if (e.target===daily && daily.checked) annual.checked=true;
        if (!annual.checked) daily.checked=false;
        state.exportOpts[group.dataset.expScope]={annual:annual.checked,daily:daily.checked};
      }
    });

    main.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target.closest?.('[role="button"][data-wbody], [role="button"][data-qzbody], [role="button"][data-vplanet]');
      if (!el || el.tagName === 'BUTTON') return;
      e.preventDefault();
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const mast=document.querySelector('.lab-header');
    const syncMast=()=>document.documentElement.style.setProperty('--mast-height',mast.offsetHeight+'px');
    syncMast();
    new ResizeObserver(syncMast).observe(mast);
    // Both navigation bars belong to mast. Preserve browser zoom and horizontal gestures.
    mast.addEventListener('wheel', e => {
      if (!e.ctrlKey && e.cancelable && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.preventDefault();
    }, {passive:false});
    // Share press feedback between primary mouse, pen and touch input.
    let pressed;
    const release = event => {
      if (!pressed || (event?.pointerId != null && event.pointerId !== pressed.id)) return;
      const {el, origin} = pressed;
      pressed = null;
      const rebound = event?.type === 'pointerup' && el.isConnected && el.animate &&
        !global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const style = rebound ? getComputedStyle(el) : null;
      const scale = style?.scale;
      const target = style?.getPropertyValue('--press-scale').trim();
      el.classList.remove('touch-pressed');
      if (origin) el.style.removeProperty('--press-origin');
      if (!target || !scale || scale === 'none') return;
      // A quick click can finish before the first painted frame.
      const quick = Number(scale) > (1 + Number(target)) / 2;
      const frames = quick ? [{scale},{scale:target,offset:.25},{scale:'1'}] : [{scale},{scale:'1'}];
      if (origin) frames.forEach(frame => { frame.transformOrigin = origin; });
      el.animate(frames,{id:'lab-rebound',duration:quick ? 180 : 140,easing:'ease-out'});
    };
    document.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      release();
      const el = e.target.closest('button:enabled, summary, [role="button"], .exp-controls label');
      if (!el) return;
      el.getAnimations?.().find(a=>a.id==='lab-rebound')?.cancel();
      // Keep a press at the very edge inside the shrinking hit target.
      let origin;
      if (e.pointerType === 'mouse') {
        const r = el.getBoundingClientRect();
        const edge = t => t < .03 ? '0%' : t > .97 ? '100%' : '50%';
        const x = edge((e.clientX-r.left)/r.width), y = edge((e.clientY-r.top)/r.height);
        if (x !== '50%' || y !== '50%') {
          origin = x+' '+y;
          el.style.setProperty('--press-origin',origin);
        }
      }
      pressed = {el, origin, id:e.pointerId};
      el.classList.add('touch-pressed');
    }, {capture:true, passive:true});
    for (const type of ['pointerup','pointercancel']) {
      document.addEventListener(type, release, {capture:true, passive:true});
    }
    global.addEventListener('blur', release);
    bindEvents();
    const hash = new URLSearchParams((global.location?.hash || '').replace(/^#/, ''));
    const validTabs = ['overview', 'vedic', 'western', 'bazi', 'ziwei', 'qizheng', 'compare', 'export'];
    if (validTabs.includes(hash.get('tab'))) state.tab = hash.get('tab');
    if (['natal', 'transit', 'sr', 'lr', 'progressed', 'solararc'].includes(hash.get('overlay'))) state.west.overlay = hash.get('overlay');
    if (hash.get('theme') === 'dark' || hash.get('theme') === 'light') {
      const m = hash.get('theme');
      document.documentElement.dataset.theme = m;
      const tc = document.getElementById('lab-theme-color');
      if (tc) tc.setAttribute('content', m === 'dark' ? '#0b0e17' : '#f4f6fa');
    }
    const defId = F()?.lib?.defaultId();
    const initRec = (defId && F().lib.get(defId)) || getAllCases()[0];
    if (initRec) loadChart(initRec.input, { id: initRec.id });
    else render();
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
