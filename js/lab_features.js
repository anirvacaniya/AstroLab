/* AstroLab Experimental Features Module (strictly isolated in experiment/)
 * 1. Persistent Local Chart Library (localStorage, groups, search, default star, AstroLibrary JSON import/export)
 * 2. Custom Chart Form / Editor Dialog (Gregorian, 1900-2115 Lunar->Gregorian, ChinaGeoDB 3203 districts + 34 world cities, 3-level cascade, geolocation, uncertainty)
 * 3. Birth-Time Uncertainty Sensitivity Analysis Card (Overview live minute scrubber + 1-sec bisection cutpoints via AstroReport)
 * 4. Western Classical Cards (Receptions / Mutual Receptions, Arabic Lots, Annual Profection & Firdaria hero + 21y table)
 * 5. Vedic Extra Cards (Sade Sati timeline + Bhava Bala 12-house strength)
 * 6. On-Demand Native Annual Deep-Dive Reader (zero initial cost; parses AstroReport Markdown into porcelain chapter pills + native responsive tables)
 * 7. Clipboard Copy Fallback Dialog
 */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const stripArcSec = (s) => String(s || '').replace(/(\d+°\d+['′])[\d.]+["″]?/g, '$1').trim();
  const cleanCnMeta = (s) => String(s || '')
    .replace(/[（(][A-Za-z0-9\s/.-]+[）)]/g, '')
    .replace(/\bPlacidus\b/g, '普拉西德分宫')
    .replace(/\bWhole Sign\b/g, '整宫制')
    .replace(/\bH(\d+)\b/g, '第$1宫')
    .trim();

  const ZONES = [-12, -11, -10, -9.5, -9, -8, -7, -6, -5, -4, -3.5, -3, -2, -1, 0, 1, 2, 3, 3.5, 4, 4.5, 5, 5.5, 5.75, 6, 6.5, 7, 8, 8.75, 9, 9.5, 10, 10.5, 11, 12, 12.75, 13, 14];

  const WORLD_CITIES = [
    { name: '东京', alias: 'Tokyo', lat: 35.6762, lon: 139.6503, tz: 9 },
    { name: '大阪', alias: 'Osaka', lat: 34.6937, lon: 135.5023, tz: 9 },
    { name: '首尔', alias: 'Seoul', lat: 37.5665, lon: 126.9780, tz: 9 },
    { name: '新加坡', alias: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 8 },
    { name: '吉隆坡', alias: 'Kuala Lumpur', lat: 3.1390, lon: 101.6869, tz: 8 },
    { name: '曼谷', alias: 'Bangkok', lat: 13.7563, lon: 100.5018, tz: 7 },
    { name: '胡志明市', alias: 'Ho Chi Minh', lat: 10.8231, lon: 106.6297, tz: 7 },
    { name: '雅加达', alias: 'Jakarta', lat: -6.2088, lon: 106.8456, tz: 7 },
    { name: '马尼拉', alias: 'Manila', lat: 14.5995, lon: 120.9842, tz: 8 },
    { name: '新德里', alias: 'New Delhi', lat: 28.6139, lon: 77.2090, tz: 5.5 },
    { name: '孟买', alias: 'Mumbai', lat: 19.0760, lon: 72.8777, tz: 5.5 },
    { name: '迪拜', alias: 'Dubai', lat: 25.2048, lon: 55.2708, tz: 4 },
    { name: '伊斯坦布尔', alias: 'Istanbul', lat: 41.0082, lon: 28.9784, tz: 3 },
    { name: '莫斯科', alias: 'Moscow', lat: 55.7558, lon: 37.6173, tz: 3 },
    { name: '伦敦', alias: 'London', lat: 51.5074, lon: -0.1278, tz: 0 },
    { name: '巴黎', alias: 'Paris', lat: 48.8566, lon: 2.3522, tz: 1 },
    { name: '柏林', alias: 'Berlin', lat: 52.5200, lon: 13.4050, tz: 1 },
    { name: '法兰克福', alias: 'Frankfurt', lat: 50.1109, lon: 8.6821, tz: 1 },
    { name: '苏黎世', alias: 'Zurich', lat: 47.3769, lon: 8.5417, tz: 1 },
    { name: '阿姆斯特丹', alias: 'Amsterdam', lat: 52.3676, lon: 4.9041, tz: 1 },
    { name: '马德里', alias: 'Madrid', lat: 40.4168, lon: -3.7038, tz: 1 },
    { name: '罗马', alias: 'Rome', lat: 41.9028, lon: 12.4964, tz: 1 },
    { name: '纽约', alias: 'New York NYC', lat: 40.7128, lon: -74.0060, tz: -5 },
    { name: '波士顿', alias: 'Boston', lat: 42.3601, lon: -71.0589, tz: -5 },
    { name: '芝加哥', alias: 'Chicago', lat: 41.8781, lon: -87.6298, tz: -6 },
    { name: '洛杉矶', alias: 'Los Angeles LA', lat: 34.0522, lon: -118.2437, tz: -8 },
    { name: '旧金山', alias: 'San Francisco SF', lat: 37.7749, lon: -122.4194, tz: -8 },
    { name: '西雅图', alias: 'Seattle', lat: 47.6062, lon: -122.3321, tz: -8 },
    { name: '多伦多', alias: 'Toronto', lat: 43.6532, lon: -79.3832, tz: -5 },
    { name: '温哥华', alias: 'Vancouver', lat: 49.2827, lon: -123.1207, tz: -8 },
    { name: '悉尼', alias: 'Sydney', lat: -33.8688, lon: 151.2093, tz: 10 },
    { name: '墨尔本', alias: 'Melbourne', lat: -37.8136, lon: 144.9631, tz: 10 },
    { name: '奥克兰', alias: 'Auckland', lat: -36.8485, lon: 174.7633, tz: 12 },
    { name: '圣保罗', alias: 'Sao Paulo', lat: -23.5505, lon: -46.6333, tz: -3 },
  ];

  function searchPlaces(q, opts) {
    const s = String(q || '').trim().toLowerCase();
    if (!s) return [];
    const out = [];
    const seen = new Set();
    if (global.ChinaGeoDB?.search) {
      global.ChinaGeoDB.search(s).slice(0, 6).forEach(r => {
        const key = `${Number(r.lat).toFixed(2)},${Number(r.lon).toFixed(2)}`;
        seen.add(key);
        out.push({ name: r.dist || r.city || r.label, label: r.label, lat: r.lat, lon: r.lon, tz: r.tz ?? 8 });
      });
    }
    if (global.WorldGeoDB?.search) {
      const worldHits = global.WorldGeoDB.search(s, { limit: 10, date: opts?.date || '' });
      for (const w of worldHits) {
        const key = `${Number(w.lat).toFixed(2)},${Number(w.lon).toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(w);
        if (out.length >= 12) break;
      }
      return out.slice(0, 12);
    }
    for (const c of WORLD_CITIES) {
      if (c.name.toLowerCase().includes(s) || c.alias.toLowerCase().includes(s)) {
        out.push({ name: c.name, label: `${c.name} · ${c.alias.split(' ')[0]}`, lat: c.lat, lon: c.lon, tz: c.tz });
      }
      if (out.length >= 10) break;
    }
    return out.slice(0, 10);
  }

  // =========================================================================
  // 1. PERSISTENT LOCAL CHART LIBRARY (100% COMPATIBLE WITH PRODUCTION astrolab.library.v1)
  // =========================================================================
  // Match the four retired demo IDs without embedding their labels. Users
  // can import arbitrary IDs, so the prefix alone must never hide a record.
  const LEGACY_SEED_KEYS = new Set([
    0x29db4e156b106fe4n, 0x8d2805e9c2893ed1n, 0x98c89192d511b3a9n, 0xe7d4bb1b49e87037n
  ]);
  function isLegacySeed(id) {
    if (typeof id !== 'string' || !/^preset-[a-z]{2,7}$/.test(id)) return false;
    // FNV-1a for compatibility matching only.
    let h = 0xcbf29ce484222325n;
    for (const ch of id) h = BigInt.asUintN(64, (h ^ BigInt(ch.charCodeAt(0))) * 0x100000001b3n);
    return LEGACY_SEED_KEYS.has(h);
  }
  const STORAGE_KEY = global.privatePlaces ? 'astrolab.library.private.v1' : 'astrolab.library.v1';
  const OLD_EXP_KEYS = ['astrolab_exp_library_v2', 'astrolab_exp_library_v1'];
  const BASE_GROUPS = ['我的', '朋友', '同学', '家人', '客户', '名人', '其他'];
  let _memStore = null;

  function parseAnyLibraryRaw(raw) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.cases)) return null;
      let cases = [];
      let groups = [];
      if (parsed.format && parsed.version === 1 && global.AstroLibrary?.parse) {
        const res = global.AstroLibrary.parse(parsed, ZONES);
        cases = [...res.records.values()];
        groups = res.names || [];
      } else {
        cases = parsed.cases.filter(c => c && c.input && !isLegacySeed(c.id));
        groups = Array.isArray(parsed.groups) ? parsed.groups.filter(g => g && g !== '内置示例') : [];
      }
      const defId = parsed.defaultCaseId ?? parsed.defaultId ?? null;
      return { cases, groups, defaultCaseId: defId };
    } catch {
      return null;
    }
  }

  function lsGet(k) { try { return global.localStorage?.getItem(k) ?? null; } catch { return null; } }
  function lsSet(k, v) { try { global.localStorage?.setItem(k, v); } catch {} }
  function lsDel(k) { try { global.localStorage?.removeItem(k); } catch {} }

  function loadStore() {
    if (_memStore) return _memStore;
    const prod = parseAnyLibraryRaw(lsGet(STORAGE_KEY));
    const mergedMap = new Map();
    const groupSet = new Set();
    let defaultCaseId = null;
    let needsSave = false;

    if (prod) {
      for (const g of prod.groups) if (g && g !== '内置示例') groupSet.add(g);
      for (const c of prod.cases) if (c && !isLegacySeed(c.id)) mergedMap.set(c.id, c);
      if (prod.defaultCaseId && mergedMap.has(prod.defaultCaseId)) defaultCaseId = prod.defaultCaseId;
    }

    // Merge any records created earlier in experiment-only keys without losing production DB
    for (const k of OLD_EXP_KEYS) {
      const extra = parseAnyLibraryRaw(lsGet(k));
      if (!extra) continue;
      for (const g of extra.groups) if (g && g !== '内置示例') groupSet.add(g);
      for (const c of extra.cases) {
        if (c && !isLegacySeed(c.id) && !mergedMap.has(c.id)) {
          mergedMap.set(c.id, c);
          needsSave = true;
        }
      }
      if (!defaultCaseId && extra.defaultCaseId && mergedMap.has(extra.defaultCaseId)) {
        defaultCaseId = extra.defaultCaseId;
      }
      lsDel(k);
    }

    const cases = [...mergedMap.values()];
    if (!defaultCaseId && cases.length) defaultCaseId = cases[0].id;

    _memStore = {
      format: 'astrolab',
      version: 1,
      cases,
      groups: [...groupSet],
      defaultCaseId: defaultCaseId || null,
    };
    if (needsSave) saveStore();
    return _memStore;
  }

  function saveStore() {
    if (!_memStore) return;
    const payload = {
      format: 'astrolab',
      version: 1,
      cases: _memStore.cases,
      groups: _memStore.groups,
      defaultCaseId: _memStore.defaultCaseId || null,
    };
    lsSet(STORAGE_KEY, JSON.stringify(payload));
  }

  const lib = {
    ZONES,
    searchPlaces,
    list() { return loadStore().cases; },
    get(id) { return loadStore().cases.find(c => c.id === id) || null; },
    defaultId() {
      const s = loadStore();
      return (s.defaultCaseId && s.cases.some(c => c.id === s.defaultCaseId)) ? s.defaultCaseId : (s.cases[0]?.id || '');
    },
    setDefault(id) {
      const s = loadStore();
      if (s.cases.some(c => c.id === id)) { s.defaultCaseId = id; saveStore(); }
    },
    groups(includeBase = false) {
      const s = loadStore();
      if (includeBase) {
        return [...new Set([...BASE_GROUPS, ...s.groups, ...s.cases.map(c => c.category || '我的')])].filter(Boolean);
      }
      const counts = new Map(s.groups.filter(Boolean).map(g => [g, 0]));
      for (const c of s.cases) {
        const cat = c.category || '我的';
        counts.set(cat, (counts.get(cat) || 0) + 1);
      }
      return [...counts.keys()];
    },
    addGroup(g) {
      const name = String(g || '').trim();
      if (!name) return;
      const s = loadStore();
      if (!s.groups.includes(name)) { s.groups.push(name); saveStore(); }
    },
    save(rec) {
      const s = loadStore();
      const id = rec.id || (global.crypto?.randomUUID?.() || `astro-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      const name = String(rec.name || rec.input?.name || '未命名').trim();
      const category = String(rec.category || '我的').trim() || '我的';
      const cleanRec = {
        id,
        name,
        category,
        note: String(rec.note || '').trim(),
        input: {
          name,
          year: Number(rec.input.year),
          month: Number(rec.input.month),
          day: Number(rec.input.day),
          hour: Number(rec.input.hour),
          minute: Number(rec.input.minute),
          second: Number(rec.input.second || 0),
          gender: rec.input.gender === 'F' ? 'F' : 'M',
          tz: Number(rec.input.tz),
          lat: Number(rec.input.lat),
          lon: Number(rec.input.lon),
          locationName: String(rec.input.locationName || '').trim(),
          uncertaintyMinutes: rec.input.uncertaintyMinutes ? Number(rec.input.uncertaintyMinutes) : null,
        },
      };
      const idx = s.cases.findIndex(c => c.id === id);
      if (idx >= 0) s.cases[idx] = cleanRec;
      else s.cases.unshift(cleanRec);
      saveStore();
      return cleanRec;
    },
    remove(id) {
      const s = loadStore();
      const idx = s.cases.findIndex(c => c.id === id);
      if (idx < 0) return false;
      s.cases.splice(idx, 1);
      const stillUsed = new Set(s.cases.map(c => c.category || '我的'));
      s.groups = s.groups.filter(g => stillUsed.has(g));
      if (s.defaultCaseId === id) s.defaultCaseId = s.cases[0]?.id || null;
      saveStore();
      return true;
    },
    clear() {
      _memStore = { format: 'astrolab', version: 1, cases: [], groups: [], defaultCaseId: null };
      saveStore();
    },
    exportJson() {
      const s = loadStore();
      return JSON.stringify({
        format: 'astrolab',
        version: 1,
        exportedAt: new Date().toISOString(),
        groups: s.groups,
        defaultCaseId: s.defaultCaseId || null,
        cases: s.cases,
      }, null, 2);
    },
    importJson(rawText) {
      const data = JSON.parse(rawText);
      if (!global.AstroLibrary?.parse) throw new Error('未加载 AstroLibrary 解析器');
      const parsed = global.AstroLibrary.parse(data, ZONES);
      const s = loadStore();
      if (parsed.names.length) {
        s.groups = [...new Set([...parsed.names, ...s.groups])];
      }
      const prevIds = new Set(s.cases.map(c => c.id));
      const importedIds = new Set(parsed.records.keys());
      const localOnly = s.cases.filter(c => !importedIds.has(c.id));
      let added = 0, updated = 0, missingLat = 0;
      const importedList = [];
      for (const rec of parsed.records.values()) {
        if (rec.input.lat == null) {
          rec.input.lat = 35;
          missingLat++;
          const tag = '[纬度待确认：导入时缺失纬度，已暂填 35°N]';
          if (!String(rec.note || '').includes('纬度待确认')) {
            rec.note = rec.note ? `${rec.note} ${tag}` : tag;
          }
        }
        if (prevIds.has(rec.id)) updated++;
        else added++;
        importedList.push(rec);
      }
      s.cases = [...importedList, ...localOnly];
      if (data.defaultCaseId && s.cases.some(c => c.id === data.defaultCaseId)) {
        s.defaultCaseId = data.defaultCaseId;
      }
      saveStore();
      return { added, updated, lunar: parsed.lunar, invalid: parsed.invalid, missingLat, issues: parsed.issues };
    },
  };

  // =========================================================================
  // 2. CUSTOM CHART EDITOR DIALOG
  // =========================================================================
  const SVG_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const SVG_LOC = '<svg class="icon" style="width:14px;height:14px" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>';
  const SVG_CHEV = '<svg class="chev-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';

  function fmtTzLabel(z) {
    const sign = z >= 0 ? '+' : '-';
    const az = Math.abs(z);
    const h = Math.floor(az), m = Math.round((az - h) * 60);
    return `UTC${sign}${pad2(h)}:${pad2(m)}`;
  }

  function buildChartFormFields(rec, opts = {}) {
    const isNew = Boolean(opts.isNew);
    const now = new Date();
    const inp = rec?.input || {
      name: '', year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(),
      hour: now.getHours(), minute: now.getMinutes(), second: now.getSeconds(),
      gender: 'F', tz: 8, lat: 39.9042, lon: 116.4074, locationName: '北京', uncertaintyMinutes: null,
    };
    const dateVal = `${inp.year}-${pad2(inp.month)}-${pad2(inp.day)}`;
    const timeVal = `${pad2(inp.hour)}:${pad2(inp.minute)}:${pad2(inp.second || 0)}`;
    const groups = lib.groups(true);
    const curCat = rec?.category || '我的';
    const unc = Number(inp.uncertaintyMinutes || 0);
    const provs = global.ChinaGeoDB?.getProvinces ? global.ChinaGeoDB.getProvinces() : [];
    const fmtC = (la, lo) => global.AstroCommon?.fmtCoord ? global.AstroCommon.fmtCoord(la, lo, 2) : `${Number(la).toFixed(2)}, ${Number(lo).toFixed(2)}`;
    const coordSummary = `${inp.locationName || '自定义坐标'} · ${fmtC(inp.lat, inp.lon)}`;

    return `
      <div class="cf-row-name">
        <label class="cf-field">
          <span>姓名</span>
          <input type="text" name="name" value="${esc(isNew || (rec?.name || inp.name) === '未命名' ? '' : (rec?.name || inp.name || ''))}" placeholder="输入姓名" maxlength="80" autocomplete="off">
        </label>
        <div class="cf-field cf-gender-col">
          <span>性别</span>
          <div class="seg-group cf-gender-seg" role="radiogroup" aria-label="性别">
            <button type="button" class="pill-btn${inp.gender !== 'F' ? ' active' : ''}" data-cf-gender="M">男</button>
            <button type="button" class="pill-btn${inp.gender === 'F' ? ' active' : ''}" data-cf-gender="F">女</button>
          </div>
          <input type="hidden" name="gender" value="${inp.gender === 'F' ? 'F' : 'M'}">
        </div>
      </div>

      <div class="cf-grid-2">
        <div class="cf-field">
          <div class="cf-lbl-row">
            <span>公历日期</span>
            <button type="button" class="cf-inline-btn cf-toggle-lunar">农历转入</button>
          </div>
          <input type="date" name="date" min="1800-01-01" max="2200-12-31" value="${dateVal}" required>
        </div>
        <div class="cf-field">
          <div class="cf-lbl-row">
            <span>出生时间</span>
            <button type="button" class="cf-inline-btn cf-toggle-unc${unc ? ' on' : ''}">${unc ? `误差 ±${unc}分` : '设置误差'}</button>
          </div>
          <input type="time" name="time" step="1" value="${timeVal}" required>
        </div>
      </div>

      <div class="cf-drawer cf-lunar-drawer" hidden>
        <div class="cf-lunar-row">
          <label class="cf-mini"><span>农历年</span><input type="number" class="cf-ly" min="1900" max="2115" value="${Math.max(1900, Math.min(2115, inp.year))}"></label>
          <label class="cf-mini"><span>月</span><select class="cf-lm">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join('')}</select></label>
          <label class="cf-mini"><span>日</span><select class="cf-ld">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">${i + 1}日</option>`).join('')}</select></label>
          <button type="button" class="pill-btn cf-leap-btn" aria-pressed="false">闰月</button>
          <button type="button" class="pill-btn primary cf-lunar-go">换算</button>
        </div>
        <p class="cf-hint cf-lunar-msg">1900–2115 农历精准换算并自动填入公历日期</p>
      </div>

      <div class="cf-drawer cf-unc-drawer" hidden>
        <div class="cf-lbl-row"><span>出生时间误差（用于五系敏感度临界点扫描）</span></div>
        <div class="cf-unc-picks">
          ${[[0, '关闭'], [5, '±5分'], [15, '±15分'], [30, '±30分'], [60, '±60分']].map(([m, lbl]) =>
            `<button type="button" class="pill-btn sm${unc === m ? ' active' : ''}" data-cf-unc="${m}">${lbl}</button>`
          ).join('')}
        </div>
        <input type="hidden" name="uncertaintyMinutes" value="${unc}">
      </div>

      <div class="cf-field">
        <div class="cf-lbl-row">
          <span>出生地点</span>
          <div class="cf-lbl-acts">
            ${provs.length ? `<button type="button" class="cf-inline-btn cf-toggle-cascade">省市区县</button>` : ''}
            <button type="button" class="cf-inline-btn cf-toggle-coords">手填坐标</button>
          </div>
        </div>
        <div class="cf-place-bar">
          <input type="search" class="st-search cf-place-search" value="${esc(inp.locationName || '')}" placeholder="输入城市、区县或全球城市…" autocomplete="off">
          <button type="button" class="pill-btn sm cf-geo-btn" title="定位当前位置">${SVG_LOC}<span>定位</span></button>
        </div>
        <div class="sr-matches cf-place-matches"></div>
        <div class="cf-coord-chip cf-place-status">${esc(coordSummary)}</div>
      </div>

      ${provs.length ? `
        <div class="cf-drawer cf-cascade-drawer" hidden>
          <div class="cf-cascade">
            <select class="cf-prov" aria-label="省份"><option value="">省份</option>${provs.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}</select>
            <select class="cf-city" aria-label="城市" disabled><option value="">城市</option></select>
            <select class="cf-dist" aria-label="区县" disabled><option value="">区县</option></select>
          </div>
        </div>
      ` : ''}

      <div class="cf-drawer cf-coords-drawer" hidden>
        <div class="cf-grid-3">
          <label class="cf-mini"><span>地名标签</span><input type="text" name="locationName" value="${esc(inp.locationName || '')}" placeholder="北京"></label>
          <label class="cf-mini"><span>纬度 °N</span><input type="number" name="lat" step="0.0001" min="-90" max="90" value="${Number(inp.lat).toFixed(4)}" required></label>
          <label class="cf-mini"><span>经度 °E</span><input type="number" name="lon" step="0.0001" min="-180" max="180" value="${Number(inp.lon).toFixed(4)}" required></label>
        </div>
      </div>

      <div class="cf-grid-2">
        <label class="cf-field">
          <span>出生时区</span>
          <select name="tz">
            ${ZONES.map(z => `<option value="${z}" ${Math.abs(z - Number(inp.tz)) < 0.01 ? 'selected' : ''}>${fmtTzLabel(z)}</option>`).join('')}
          </select>
        </label>
        <div class="cf-field">
          <div class="cf-lbl-row">
            <span>命例分组</span>
            <button type="button" class="cf-inline-btn cf-toggle-meta${!isNew && rec?.note ? ' on' : ''}">备注</button>
          </div>
          <select name="category">
            ${groups.map(g => `<option value="${esc(g)}" ${g === curCat ? 'selected' : ''}>${esc(g)}</option>`).join('')}
            <option value="__new__">+ 新建分组…</option>
          </select>
        </div>
      </div>

      <label class="cf-field cf-new-cat-wrap" hidden>
        <span>新分组名称</span>
        <input type="text" name="newCategory" placeholder="输入分组名，如：家人、朋友">
      </label>

      <div class="cf-drawer cf-meta-drawer" ${!isNew && rec?.note ? '' : 'hidden'}>
        <label class="cf-mini">
          <span>备注（选填）</span>
          <input type="text" name="note" value="${esc(isNew ? '' : (rec?.note || ''))}" placeholder="便于查找的备注，如：已校对医院出生证明">
        </label>
      </div>
      <p class="cf-err" hidden></p>
    `;
  }

  function renderChartDialog(rec, opts = {}) {
    const isNew = Boolean(opts.isNew);
    return `
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="gl-head">
        <div>
          <span class="gl-kicker">${isNew ? '新建排盘' : '编辑命盘'}</span>
          <h3>${isNew ? '录入出生资料' : esc(rec?.name || rec?.input?.name || '编辑命盘')}</h3>
        </div>
        <button type="button" class="gl-x" data-close-dialog aria-label="关闭">${SVG_X}</button>
      </div>
      <form class="gl-scroll cf-form" data-rec-id="${esc(isNew ? '' : (rec?.id || ''))}">
        ${buildChartFormFields(rec, opts)}
      </form>
      <div class="gl-foot cf-foot">
        <button type="button" class="pill-btn cf-run-only">仅排盘</button>
        <button type="button" class="pill-btn primary cf-save-run">保存并排盘</button>
      </div>
    `;
  }

  function renderStartScreen() {
    return `
      <section class="start-shell">
        <div class="start-hero">
          <div class="badge">本地离线星历 · 五系同步推演</div>
          <h1>绘制本命星图</h1>
          <p>输入一次出生信息，同步生成印度占星、西方占星、四柱八字、紫微斗数与七政四余交互盘面。</p>
        </div>
        <div class="lab-card start-card">
          <form class="cf-form" data-rec-id="">
            ${buildChartFormFields(null, { isNew: true })}
          </form>
          <div class="start-foot">
            <div class="cf-foot">
              <button type="button" class="pill-btn cf-run-only">仅排盘</button>
              <button type="button" class="pill-btn primary cf-save-run">保存并排盘</button>
            </div>
            <div class="start-sub-acts">
              <label class="cf-inline-btn lib-import-lbl">
                <span>导入 JSON 备份</span>
                <input type="file" class="start-import-file" accept=".json,application/json" hidden>
              </label>
              <span class="start-privacy">出生资料仅保存在本地，不上传服务器</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function bindChartFormContainer(root, handlers, opts = {}) {
    const form = root.querySelector('.cf-form');
    if (!form) return;
    const errEl = root.querySelector('.cf-err');
    const showErr = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.hidden = !msg;
    };

    root.querySelectorAll('[data-close-dialog]').forEach(b => { b.onclick = () => opts.onClose?.(); });
    root.querySelectorAll('[data-cf-gender]').forEach(b => {
      b.onclick = () => {
        form.elements.gender.value = b.dataset.cfGender;
        const rail = b.parentElement;
        const prev = global.AstroLabLayout.readRail(rail);
        root.querySelectorAll('[data-cf-gender]').forEach(x => x.classList.toggle('active', x === b));
        global.AstroLabLayout.syncRail(rail,prev);
      };
    });

    // Inline toggle drawers (matching production's clean compact form hierarchy!)
    const bindToggle = (btnSel, drawerSel) => {
      const btn = root.querySelector(btnSel);
      const dr = root.querySelector(drawerSel);
      if (btn && dr) {
        btn.onclick = () => {
          dr.hidden = !dr.hidden;
          btn.classList.toggle('active', !dr.hidden);
        };
      }
    };
    bindToggle('.cf-toggle-lunar', '.cf-lunar-drawer');
    bindToggle('.cf-toggle-unc', '.cf-unc-drawer');
    bindToggle('.cf-toggle-cascade', '.cf-cascade-drawer');
    bindToggle('.cf-toggle-coords', '.cf-coords-drawer');
    bindToggle('.cf-toggle-meta', '.cf-meta-drawer');

    const uncToggleBtn = root.querySelector('.cf-toggle-unc');
    root.querySelectorAll('[data-cf-unc]').forEach(b => {
      b.onclick = () => {
        const v = Number(b.dataset.cfUnc) || 0;
        form.elements.uncertaintyMinutes.value = String(v);
        root.querySelectorAll('[data-cf-unc]').forEach(x => x.classList.toggle('active', x === b));
        if (uncToggleBtn) {
          uncToggleBtn.textContent = v ? `误差 ±${v}分` : '设置误差';
          uncToggleBtn.classList.toggle('on', v > 0);
        }
      };
    });

    const catSel = form.elements.category;
    const newCatWrap = root.querySelector('.cf-new-cat-wrap');
    if (catSel && newCatWrap) {
      catSel.onchange = () => {
        newCatWrap.hidden = catSel.value !== '__new__';
        if (!newCatWrap.hidden) form.elements.newCategory?.focus();
      };
    }

    const leapBtn = root.querySelector('.cf-leap-btn');
    if (leapBtn) {
      leapBtn.onclick = () => {
        const on = !leapBtn.classList.contains('active');
        leapBtn.classList.toggle('active', on);
        leapBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
    }

    const lunarGo = root.querySelector('.cf-lunar-go');
    if (lunarGo) {
      lunarGo.onclick = () => {
        const ly = Number(root.querySelector('.cf-ly')?.value);
        const lm = Number(root.querySelector('.cf-lm')?.value);
        const ld = Number(root.querySelector('.cf-ld')?.value);
        const leap = Boolean(leapBtn?.classList.contains('active'));
        const msg = root.querySelector('.cf-lunar-msg');
        const res = global.AstroLibrary?.solar ? global.AstroLibrary.solar(ly, lm, ld, leap) : null;
        if (!res) {
          if (msg) { msg.textContent = `无此农历日期（请检查 ${ly} 年是否有${leap ? '闰' : ''}${lm}月${ld}日）`; msg.classList.add('is-err'); }
          return;
        }
        const iso = `${res[0]}-${pad2(res[1])}-${pad2(res[2])}`;
        form.elements.date.value = iso;
        if (msg) { msg.textContent = `已换算并填入公历：${iso}`; msg.classList.remove('is-err'); }
      };
    }

    const pSearch = root.querySelector('.cf-place-search');
    const pMatches = root.querySelector('.cf-place-matches');
    const pStatus = root.querySelector('.cf-place-status');
    const updateCoordChip = () => {
      if (!pStatus) return;
      const nm = form.elements.locationName.value.trim() || '自定义坐标';
      const la = Number(form.elements.lat.value), lo = Number(form.elements.lon.value);
      const coordTxt = (Number.isFinite(la) && Number.isFinite(lo))
        ? (global.AstroCommon?.fmtCoord ? global.AstroCommon.fmtCoord(la, lo, 2) : `${la.toFixed(2)}, ${lo.toFixed(2)}`)
        : '—';
      pStatus.textContent = `${nm} · ${coordTxt}`;
    };
    form.elements.lat?.addEventListener('input', updateCoordChip);
    form.elements.lon?.addEventListener('input', updateCoordChip);
    form.elements.locationName?.addEventListener('input', updateCoordChip);
    const applyPlace = (loc) => {
      form.elements.locationName.value = loc.name || loc.label || '';
      form.elements.lat.value = Number(loc.lat).toFixed(4);
      form.elements.lon.value = Number(loc.lon).toFixed(4);
      if (loc.tz != null && Number.isFinite(Number(loc.tz))) {
        const nearest = ZONES.reduce((best, z) => Math.abs(z - loc.tz) < Math.abs(best - loc.tz) ? z : best, 8);
        form.elements.tz.value = String(nearest);
      }
      if (pMatches) pMatches.innerHTML = '';
      if (pSearch) pSearch.value = loc.name || loc.label || '';
      updateCoordChip();
    };
    if (pSearch && pMatches) {
      pSearch.oninput = () => {
        const birthDate = form.elements.date?.value || '';
        const list = searchPlaces(pSearch.value, { date: birthDate });
        pMatches.innerHTML = list.length
          ? list.map(m => `<button type="button" class="sr-match-btn" data-cf-pick="${esc(JSON.stringify(m))}">${esc(m.label)} <small>${fmtTzLabel(m.tz)}</small></button>`).join('')
          : (pSearch.value.trim() ? '<span class="exp-param-hint">未找到匹配城市，可直接填写下方经纬度</span>' : '');
      };
      pMatches.onclick = (e) => {
        const btn = e.target.closest('[data-cf-pick]');
        if (!btn) return;
        try { applyPlace(JSON.parse(btn.dataset.cfPick)); } catch {}
      };
    }

    const provSel = root.querySelector('.cf-prov');
    const citySel = root.querySelector('.cf-city');
    const distSel = root.querySelector('.cf-dist');
    if (provSel && citySel && distSel && global.ChinaGeoDB) {
      provSel.onchange = () => {
        const p = provSel.value;
        const cities = p ? global.ChinaGeoDB.getCities(p) : [];
        citySel.innerHTML = `<option value="">选择城市…</option>` + cities.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
        citySel.disabled = !cities.length;
        distSel.innerHTML = '<option value="">区县</option>';
        distSel.disabled = true;
      };
      citySel.onchange = () => {
        const p = provSel.value, cName = citySel.value;
        const cities = p ? global.ChinaGeoDB.getCities(p) : [];
        const cObj = cities.find(x => x.name === cName);
        if (cObj) applyPlace({ name: `${p === cName ? p : `${p} ${cName}`}`, lat: cObj.lat, lon: cObj.lon, tz: 8 });
        const dists = (p && cName) ? global.ChinaGeoDB.getDistricts(p, cName) : [];
        distSel.innerHTML = `<option value="">选择区县…</option>` + dists.map(d => `<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('');
        distSel.disabled = !dists.length;
      };
      distSel.onchange = () => {
        const p = provSel.value, cName = citySel.value, dName = distSel.value;
        const dists = (p && cName) ? global.ChinaGeoDB.getDistricts(p, cName) : [];
        const dObj = dists.find(x => x.name === dName);
        if (dObj) applyPlace({ name: `${cName === dName ? cName : `${cName} ${dName}`}`, lat: dObj.lat, lon: dObj.lon, tz: 8 });
      };
    }

    const geoBtn = root.querySelector('.cf-geo-btn');
    if (geoBtn) {
      geoBtn.onclick = () => {
        if (!navigator.geolocation) { showErr('当前浏览器不支持地理定位'); return; }
        geoBtn.disabled = true;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            geoBtn.disabled = false;
            const lat = pos.coords.latitude, lon = pos.coords.longitude;
            const near = global.ChinaGeoDB?.findNearest ? global.ChinaGeoDB.findNearest(lat, lon, 120) : null;
            const tzGuess = Math.round((-new Date().getTimezoneOffset() / 60) * 2) / 2;
            applyPlace({
              name: near ? (near.dist || near.city || near.label) : (global.AstroCommon?.fmtCoord ? global.AstroCommon.fmtCoord(lat, lon, 2) : `${lat.toFixed(2)}, ${lon.toFixed(2)}`),
              lat, lon, tz: near ? 8 : tzGuess,
            });
            showErr('');
          },
          () => { geoBtn.disabled = false; showErr('定位失败或未授权，请使用城市搜索或手动输入坐标'); },
          { timeout: 6000 }
        );
      };
    }

    const collectRecord = () => {
      const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.elements.date.value);
      const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(form.elements.time.value);
      if (!dm || !tm) { showErr('请填写有效的公历日期与时刻'); return null; }
      const year = +dm[1], month = +dm[2], day = +dm[3];
      const hour = +tm[1], minute = +tm[2], second = +(tm[3] || 0);
      if (year < 1800 || year > 2200) { showErr('年份需在 1800–2200 范围内'); return null; }
      const dtChk = new Date(Date.UTC(year, month - 1, day));
      if (month < 1 || month > 12 || dtChk.getUTCFullYear() !== year || dtChk.getUTCMonth() !== month - 1 || dtChk.getUTCDate() !== day) {
        showErr('请填写合法的公历日期'); return null;
      }
      if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
        showErr('请填写合法的出生时刻'); return null;
      }
      const rawLat = String(form.elements.lat.value ?? '').trim();
      const rawLon = String(form.elements.lon.value ?? '').trim();
      const rawTz = String(form.elements.tz.value ?? '').trim();
      if (!rawLat || !rawLon || !rawTz) {
        showErr('经纬度和时区不能为空'); return null;
      }
      const lat = Number(rawLat), lon = Number(rawLon), tz = Number(rawTz);
      if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180 || !Number.isFinite(tz) || Math.abs(tz) > 14) {
        showErr('请检查经纬度与时区范围（纬度 ±90°，经度 ±180°，时区 ±14）'); return null;
      }
      const locName = String(form.elements.locationName.value || '').trim();
      const name = String(form.elements.name.value || '').trim() || '未命名';
      let category = form.elements.category.value;
      if (category === '__new__') category = String(form.elements.newCategory.value || '').trim() || '我的';
      const unc = Number(form.elements.uncertaintyMinutes.value) || null;
      showErr('');
      return {
        id: form.dataset.recId || undefined,
        name,
        category,
        note: String(form.elements.note.value || '').trim(),
        input: {
          name, year, month, day, hour, minute, second,
          gender: form.elements.gender.value === 'F' ? 'F' : 'M',
          tz, lat, lon,
          locationName: locName,
          uncertaintyMinutes: unc,
        },
      };
    };

    const runOnly = root.querySelector('.cf-run-only');
    const saveRun = root.querySelector('.cf-save-run');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (saveRun) saveRun.click();
      else if (runOnly) runOnly.click();
    });
    if (runOnly) runOnly.onclick = () => {
      const rec = collectRecord();
      if (!rec) return;
      opts.onClose?.();
      handlers.onRunOnly?.(rec);
    };
    if (saveRun) saveRun.onclick = () => {
      const rec = collectRecord();
      if (!rec) return;
      const saved = lib.save(rec);
      opts.onClose?.();
      handlers.onSaveAndRun?.(saved);
    };

    const startImp = root.querySelector('.start-import-file');
    if (startImp) {
      startImp.onchange = () => {
        const file = startImp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const res = lib.importJson(String(reader.result || ''));
            handlers.onImported?.(res);
          } catch (err) {
            showErr(`导入失败：${err.message || err}`);
          } finally {
            startImp.value = '';
          }
        };
        reader.readAsText(file, 'utf-8');
      };
    }
  }

  function bindChartDialog(dlg, handlers) {
    bindChartFormContainer(dlg, handlers, { onClose: () => dlg.close() });
  }

  function bindStartScreen(root, handlers) {
    bindChartFormContainer(root, handlers, {});
  }

  // =========================================================================
  // 3. CHART LIBRARY DIALOG
  // =========================================================================
  const SVG_STAR_ON = '<svg class="icon" style="width:14px;height:14px" viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9Z"/></svg>';
  const SVG_STAR_OFF = '<svg class="icon" style="width:14px;height:14px" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9Z"/></svg>';

  function renderLibraryDialog(ui = {}) {
    const cases = lib.list();
    const groups = lib.groups(false);
    const defId = lib.defaultId();
    const activeId = ui.activeId || '';
    const filterGroup = ui.group || '';
    const query = String(ui.query || '').trim().toLowerCase();
    const filtered = cases.filter(c => {
      if (filterGroup && (c.category || '我的') !== filterGroup) return false;
      if (!query) return true;
      const hay = `${c.name} ${c.category} ${c.note} ${c.input?.locationName || ''} ${c.input?.year}-${pad2(c.input?.month)}-${pad2(c.input?.day)}`.toLowerCase();
      return hay.includes(query);
    });
    filtered.sort((a, b) => Number(b.id === defId) - Number(a.id === defId));

    return `
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="gl-head">
        <div>
          <span class="gl-kicker">本地离线存档 · 共 ${cases.length} 份</span>
          <h3>命例库</h3>
        </div>
        <div class="lib-head-acts">
          <button type="button" class="pill-btn sm primary" data-lib-new>+ 新建命例</button>
          <button type="button" class="gl-x" data-close-dialog aria-label="关闭">${SVG_X}</button>
        </div>
      </div>
      <div class="lib-tools">
        <input type="search" id="lib-search" class="st-search" value="${esc(ui.query || '')}" placeholder="按姓名、地点、年份或备注搜索…">
        <div class="h-rail well-rail fit-rail" aria-label="分组筛选">
          <button type="button" class="pill-btn${!filterGroup ? ' active' : ''}" data-lib-grp="">全部</button>
          ${groups.map(g => `<button type="button" class="pill-btn${filterGroup === g ? ' active' : ''}" data-lib-grp="${esc(g)}">${esc(g)}</button>`).join('')}
        </div>
      </div>
      <div class="gl-scroll lib-list">
        ${filtered.length ? filtered.map(c => {
          const inp = c.input;
          const isCur = c.id === activeId;
          const isDef = c.id === defId;
          return `<div class="lib-row${isCur ? ' active' : ''}">
            <button type="button" class="lib-star${isDef ? ' on' : ''}" data-lib-def="${esc(c.id)}" title="${isDef ? '当前默认命例' : '设为启动默认'}">${isDef ? SVG_STAR_ON : SVG_STAR_OFF}</button>
            <button type="button" class="lib-main-btn" data-lib-load="${esc(c.id)}">
              <div class="lib-row-top">
                <strong>${esc(c.name)}</strong>
                ${!filterGroup ? `<span class="badge">${esc(c.category || '我的')}</span>` : ''}
                ${isCur ? '<span class="badge good">当前</span>' : ''}
              </div>
              <small>${inp.year}-${pad2(inp.month)}-${pad2(inp.day)} ${pad2(inp.hour)}:${pad2(inp.minute)} · ${inp.gender === 'F' ? '女' : '男'}${inp.locationName ? ` · ${esc(inp.locationName)}` : ''}${inp.uncertaintyMinutes ? ` · ±${inp.uncertaintyMinutes}分` : ''}</small>
            </button>
            <div class="lib-row-acts">
              <button type="button" class="pill-btn sm" data-lib-edit="${esc(c.id)}">编辑</button>
              <button type="button" class="pill-btn sm ghost" data-lib-del="${esc(c.id)}">删除</button>
            </div>
          </div>`;
        }).join('') : '<div class="tr-empty">命例库为空，点右上角「+ 新建命例」或下方导入 JSON 备份</div>'}
      </div>
      <div class="gl-foot lib-foot">
        <label class="pill-btn sm lib-import-lbl">
          <span>导入 JSON</span>
          <input type="file" id="lib-import-file" accept=".json,application/json" hidden>
        </label>
        <button type="button" class="pill-btn sm" data-lib-export>导出 JSON</button>
        <button type="button" class="pill-btn sm lib-clear-btn" data-lib-clear ${cases.length || groups.length ? '' : 'disabled'}>清空全部</button>
      </div>
    `;
  }

  function bindLibraryDialog(dlg, uiState, handlers) {
    global.AstroLabLayout.centerInitialRails(dlg);
    const rerender = () => {
      const previous = global.AstroLabLayout.captureRails(dlg);
      const handle=dlg.querySelector('.sheet-handle');
      dlg.innerHTML = renderLibraryDialog(uiState);
      if(handle)dlg.querySelector('.sheet-handle')?.replaceWith(handle);
      global.AstroLabLayout.restoreRails(dlg,previous);
      bindLibraryDialog(dlg, uiState, handlers);
    };
    dlg.querySelectorAll('[data-close-dialog]').forEach(b => { b.onclick = () => dlg.close(); });
    const sEl = dlg.querySelector('#lib-search');
    if (sEl) {
      let composing = false;
      const updateLibListOnly = () => {
        uiState.query = sEl.value;
        const listEl = dlg.querySelector('.lib-list');
        if (!listEl) { rerender(); return; }
        const tmp = document.createElement('div');
        tmp.innerHTML = renderLibraryDialog(uiState);
        const nextList = tmp.querySelector('.lib-list');
        if (nextList) {
          listEl.innerHTML = nextList.innerHTML;
          listEl.querySelectorAll('[data-lib-load]').forEach(b => {
            b.onclick = () => { dlg.close(); handlers.onLoad?.(b.dataset.libLoad); };
          });
          listEl.querySelectorAll('[data-lib-edit]').forEach(b => {
            b.onclick = () => { dlg.close(); handlers.onEdit?.(b.dataset.libEdit); };
          });
          listEl.querySelectorAll('[data-lib-def]').forEach(b => {
            b.onclick = () => { lib.setDefault(b.dataset.libDef); handlers.onChanged?.('已设为默认命例'); rerender(); };
          });
          listEl.querySelectorAll('[data-lib-del]').forEach(b => {
            b.onclick = () => {
              const id = b.dataset.libDel;
              const rec = lib.get(id);
              if (!rec) return;
              if (lib.remove(id)) {
                handlers.onDelete?.(id, rec.name);
                rerender();
              }
            };
          });
        }
      };
      sEl.addEventListener('compositionstart', () => { composing = true; });
      sEl.addEventListener('compositionend', () => { composing = false; updateLibListOnly(); });
      sEl.oninput = () => { if (!composing) updateLibListOnly(); };
    }
    dlg.querySelectorAll('[data-lib-grp]').forEach(b => {
      b.onclick = () => { uiState.group = b.dataset.libGrp; rerender(); };
    });
    dlg.querySelector('[data-lib-new]')?.addEventListener('click', () => {
      dlg.close();
      handlers.onNew?.();
    });
    dlg.querySelectorAll('[data-lib-load]').forEach(b => {
      b.onclick = () => { dlg.close(); handlers.onLoad?.(b.dataset.libLoad); };
    });
    dlg.querySelectorAll('[data-lib-edit]').forEach(b => {
      b.onclick = () => { dlg.close(); handlers.onEdit?.(b.dataset.libEdit); };
    });
    dlg.querySelectorAll('[data-lib-def]').forEach(b => {
      b.onclick = () => { lib.setDefault(b.dataset.libDef); handlers.onChanged?.('已设为默认命例'); rerender(); };
    });
    dlg.querySelectorAll('[data-lib-del]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.libDel;
        const rec = lib.get(id);
        if (!rec) return;
        if (lib.remove(id)) {
          handlers.onDelete?.(id, rec.name);
          rerender();
        }
      };
    });
    dlg.querySelector('[data-lib-export]')?.addEventListener('click', () => {
      const json = lib.exportJson();
      const fn = `AstroLab_Library_${new Date().toISOString().slice(0, 10)}.json`;
      global.MultiSystemExporter?.triggerDownload(fn, json, 'application/json;charset=utf-8');
      handlers.onChanged?.(`已导出 ${fn}`);
    });
    const clrBtn = dlg.querySelector('[data-lib-clear]');
    if (clrBtn) {
      let armed = false, armTm = 0;
      clrBtn.onclick = () => {
        if (!armed) {
          armed = true;
          clrBtn.textContent = '确认清空';
          clrBtn.classList.add('is-armed');
          clearTimeout(armTm);
          armTm = setTimeout(() => {
            armed = false;
            clrBtn.textContent = '清空全部';
            clrBtn.classList.remove('is-armed');
          }, 3200);
          return;
        }
        clearTimeout(armTm);
        lib.clear();
        uiState.group = '';
        uiState.query = '';
        uiState.activeId = '';
        handlers.onClear?.();
        rerender();
      };
    }
    const imp = dlg.querySelector('#lib-import-file');
    if (imp) {
      imp.onchange = () => {
        const file = imp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const res = lib.importJson(String(reader.result || ''));
            handlers.onChanged?.(`导入完成：新增 ${res.added}，更新 ${res.updated}${res.lunar ? `（含农历 ${res.lunar}）` : ''}${res.invalid ? `，跳过无效 ${res.invalid}` : ''}${res.missingLat ? `，${res.missingLat} 条缺纬度已暂填 35°N（请在备注与坐标中核对）` : ''}`);
            rerender();
          } catch (err) {
            handlers.onChanged?.(`导入失败：${err.message || err}`);
          }
        };
        reader.readAsText(file, 'utf-8');
      };
    }
  }

  // =========================================================================
  // 4. BIRTH-TIME UNCERTAINTY SENSITIVITY ANALYSIS CARD (SHARED EXACT ENGINE)
  // =========================================================================
  // Shares AstroReport.scanSensitivity(data, minutes) directly so Overview UI,
  // AI Compact 0.2, and Full Archive sensitivity tables are 100% identical.
  function getSensitivityAnalysis(data, focusYear, minutes) {
    if (!minutes || minutes <= 0) return null;
    if (!global.AstroReport?.scanSensitivity) return null;
    return global.AstroReport.scanSensitivity(data, minutes);
  }

  const SYS_META = [
    ['vedic', '印占', '#7c5ce6'],
    ['western', '西占', '#2b7de9'],
    ['bazi', '八字', '#d4872c'],
    ['ziwei', '紫微', '#d14b6a'],
    ['qizheng', '七政', '#229972'],
  ];

  function renderSensitivityCard(data, focusYear, sensState = {}) {
    const userMins = Math.max(0, Math.min(60, Math.round(Number(data?.input?.uncertaintyMinutes || 0))));
    const minutes = Math.max(0, Math.min(60, Math.round(Number(sensState.minutes || 0))));
    const openMins = userMins > 0 ? userMins : 60;
    const rangeOpts = [...new Set([...(userMins > 0 ? [userMins] : []), 5, 15, 60])].sort((a, b) => a - b);
    const header = count => `
      <button type="button" class="ann-head-btn" data-sens-min="${minutes ? 0 : openMins}" aria-expanded="${!!minutes}">
        <div class="ann-head-txt">
          <h3>出生时间敏感度分析</h3>
          <p class="lab-sub">${minutes ? `±${minutes} 分钟五系盘面变化节点（精确到秒）` : `扫描出生时刻误差对五系盘面的影响${userMins > 0 ? `（档案误差 ±${userMins} 分钟）` : ''}`}</p>
        </div>
        ${count == null ? '' : `<span class="badge card-count">${count} 个节点</span>`}
        <span class="deck-chevron">${SVG_CHEV}</span>
      </button>`;
    if (!minutes) return `<div class="lab-card ann-card sens-card is-closed">${header()}</div>`;

    const analysis = getSensitivityAnalysis(data, focusYear, minutes);
    if (!analysis || !analysis.times?.length) {
      return `<div class="lab-card ann-card sens-card is-open">${header()}<div class="ann-content tr-empty">当前出生年份超出敏感度扫描边界</div></div>`;
    }

    const times = analysis.times;
    const baseIdx = times.findIndex(t => t.offset === 0);
    const curOff = Number.isFinite(sensState.offset) ? Math.max(times[0].offset, Math.min(times.at(-1).offset, sensState.offset)) : 0;
    const curIdx = Math.max(0, times.findIndex(t => t.offset === curOff));
    const curStamp = times[curIdx]?.stamp || '';
    const offLbl = curOff === 0 ? '原时刻' : `${curOff > 0 ? '+' : ''}${curOff} 分`;

    // Collect changed, stable, and unassessable fields + cutpoints
    const changedGroups = [];
    const stableFields = [];
    const unassessableFields = [];
    const allCuts = [];
    for (const [sysKey, sysName, col] of SYS_META) {
      const sd = analysis.systems?.[sysKey];
      if (!sd) continue;
      const changed = [];
      for (const f of sd.fields || []) {
        if (f.unassessable) {
          unassessableFields.push(`${f.key}（表外不可评估）`);
          continue;
        }
        const uniqVals = new Set(f.values);
        if (uniqVals.size > 1) {
          changed.push({
            key: f.key,
            base: f.values[baseIdx >= 0 ? baseIdx : 0],
            cur: f.values[curIdx],
            differs: f.values[curIdx] !== f.values[baseIdx >= 0 ? baseIdx : 0],
          });
        } else {
          stableFields.push(`${f.key}：${f.values[0]}`);
        }
      }
      if (changed.length) changedGroups.push({ sysKey, sysName, col, fields: changed });
      for (const cut of sd.cuts || []) {
        allCuts.push({ ...cut, sysName, col });
      }
    }
    allCuts.sort((a, b) => a.offset - b.offset);

    const truncBanner = (analysis.truncatedBefore || analysis.truncatedAfter)
      ? `<div class="sens-trunc-note">请求 ±${minutes} 分钟（${esc(analysis.requestedStart)} 至 ${esc(analysis.requestedEnd)}），受 1800–2200 历表边界${analysis.truncatedBefore && analysis.truncatedAfter ? '双端' : analysis.truncatedBefore ? '前端' : '后端'}截断，实际采样 ${esc(analysis.actualStart)} 至 ${esc(analysis.actualEnd)}（共 ${times.length} 个整分钟样本）。</div>`
      : '';

    return `
      <div class="lab-card ann-card sens-card is-open">
        ${header(allCuts.length)}
        <div class="ann-content">
        <div class="seg-group sens-range" aria-label="敏感度范围">
          ${rangeOpts.map(m => `<button type="button" class="pill-btn sm${minutes === m ? ' active' : ''}" data-sens-min="${m}">±${m}分</button>`).join('')}
        </div>
        ${truncBanner}
        <div class="sens-scrub-box">
          <div class="qz-slider-head">
            <label>时刻偏移 <strong class="sens-off-val">${offLbl}</strong> <span class="sens-stamp-val">（${esc(curStamp)}）</span></label>
            <div class="qz-mini-steps">
              <button type="button" class="pill-btn sm" data-sens-step="-1">−1分</button>
              <button type="button" class="pill-btn sm" data-sens-jump="0">原时刻</button>
              <button type="button" class="pill-btn sm" data-sens-step="1">+1分</button>
            </div>
          </div>
          <input type="range" class="sens-slider" min="${times[0].offset}" max="${times.at(-1).offset}" step="1" value="${curOff}" aria-label="出生时间分钟偏移">
        </div>

        ${changedGroups.length ? `
          <div class="sens-sys-grid">
            ${changedGroups.map(g => `
              <div class="sens-sys-box" style="--sc:${g.col}">
                <div class="sens-sys-head"><span class="snap-pill" style="--trk:${g.col}">${g.sysName}</span><small>${g.fields.length} 项存在变动</small></div>
                <div class="sens-field-list">
                  ${g.fields.map(f => `
                    <div class="sens-field-row${f.differs ? ' is-diff' : ''}">
                      <span class="sens-fk">${esc(f.key.replace(/^(印占|西占|八字|紫微|七政)\s*/, ''))}</span>
                      <strong class="sens-fv">${esc(f.cur)}</strong>
                      ${f.differs ? `<small class="sens-fb">原 ${esc(f.base)}</small>` : ''}
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<div class="tr-empty">在 ±${minutes} 分钟采样内，已检可评估核心字段均无变化。</div>`}

        ${allCuts.length ? `
          <div class="detail-sec">
            <small>盘面变化节点（点击跳转）</small>
            <div class="hit-list">
              ${allCuts.map(c => {
                const jumpMin = Math.max(times[0].offset, Math.min(times.at(-1).offset, Math.ceil(c.offset / 60)));
                const secLbl = `${c.offset >= 0 ? '+' : ''}${(c.offset / 60).toFixed(1)}分`;
                return `<button type="button" class="hit-row sens-cut-btn" data-sens-jump="${jumpMin}">
                  <span class="snap-pill" style="--trk:${c.col}">${esc(c.sysName)}</span>
                  <strong>${esc(c.key.replace(/^(印占|西占|八字|紫微|七政)\s*/, ''))}</strong>
                  <span class="hit-sub">${esc(c.change)}</span>
                  <span class="hit-orb">${esc(c.stamp.slice(-8))}（${secLbl}）</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${(stableFields.length || unassessableFields.length) ? `
          <details class="ctrl-fold">
            <summary>
              <span>已检未变字段${unassessableFields.length ? '与不可评估字段' : ''}</span>
              <span class="badge card-count">${stableFields.length} 项${unassessableFields.length ? ` · 不可评估 ${unassessableFields.length} 项` : ''}</span>
              ${SVG_CHEV}
            </summary>
            <div class="ctrl-fold-body">
              <div class="detail-tags">${stableFields.map(s => `<span class="d-tag">${esc(s)}</span>`).join('')}${unassessableFields.map(s => `<span class="d-tag t-warn">${esc(s)}</span>`).join('')}</div>
            </div>
          </details>
        ` : ''}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 5. WESTERN CLASSICAL CARDS (RECEPTIONS, ARABIC LOTS, PROFECTION & FIRDARIA)
  // =========================================================================
  function renderWesternClassicalCards(data, focusYear) {
    const w = data.western;
    const L = global.AstroLabLayout;
    const R = global.AstroReport;

    // Profection & Firdaria (current year hero + ±10y SmartTable)
    const ctxW = R.context(data, { year: focusYear });
    const profs = R.profectionYears(ctxW);
    const activeProfs = profs.filter(p => p.start < `${focusYear + 1}-01-01` && p.end > `${focusYear}-01-01`);
    const curProf = activeProfs[activeProfs.length - 1] || activeProfs[0] || profs[0];
    const lo = focusYear - 10, hi = focusYear + 10;
    const winProfs = profs.filter(p => {
      const y = Number(String(p.start).slice(0, 4));
      return y >= lo && y <= hi;
    });

    const profHeroHtml = curProf ? `
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>古典小限与法达（${focusYear} 年）</h3>
            <p class="lab-sub">整宫年度小限（Profection）与 75 年法达周期（Firdaria）</p>
          </div>
          <span class="badge gold">年主星 · ${esc(curProf.lord)}</span>
        </div>
        <div class="detail-kv cols-3">
          <div><small>本年小限宫位</small><strong>第 ${curProf.house} 宫 · ${esc(curProf.sign)}（${curProf.age} 岁）</strong></div>
          <div><small>小限有效区间</small><strong>${esc(curProf.start.slice(0, 10))} ~ ${esc(curProf.end.slice(0, 10))}</strong></div>
          <div><small>当前法达主 / 副星</small><strong>${esc((curProf.changes || []).map(c => `${c.major} / ${c.minor}`).join(' → ') || '—')}</strong></div>
        </div>
        ${activeProfs.length > 1 ? `
          <div class="detail-sec">
            <small>${focusYear} 年内跨生日交接</small>
            <div class="hit-list">
              ${activeProfs.map(p => `<div class="hit-row">
                <span class="badge">第 ${p.house} 宫</span>
                <strong>${esc(p.sign)} · 年主 ${esc(p.lord)}</strong>
                <span class="hit-sub">${esc(p.start.slice(0, 10))} ~ ${esc(p.end.slice(0, 10))}</span>
                <span class="hit-orb">${p.age} 岁</span>
              </div>`).join('')}
            </div>
          </div>
        ` : ''}
        ${L.renderSmartTable('w-prof-21', `前后 10 年小限与法达（${lo}–${hi}）`, ['周岁', '小限区间', '宫位与星座', '年主星', '法达主 / 副星'], winProfs.map(p => ({
          focus: activeProfs.includes(p),
          cells: [
            `${p.age} 岁`,
            `${p.start.slice(0, 10)} ~ ${p.end.slice(0, 10)}`,
            `第 ${p.house} 宫 · ${p.sign}`,
            p.lord,
            (p.changes || []).map(c => `${c.major} / ${c.minor}（${c.start.slice(5, 10)}）`).join(' → ') || '—',
          ],
        })), { open: false })}
      </div>
    ` : '';

    // Receptions & Arabic Lots side-by-side
    const recRows = (w.receptions || []).map(r => {
      const isMut = String(r.type).includes('互容');
      return `<div class="hit-row w-rec-row">
        <span class="badge ${isMut ? 'good' : 'gold'}">${isMut ? '互容' : '接纳'}</span>
        <div class="w-rec-body">
          <strong>${esc(r.pair)}</strong>
          <small>${esc(r.basis)}</small>
        </div>
        <span class="hit-orb">${esc(r.aspect)}</span>
      </div>`;
    }).join('');

    const lotRows = (w.arabicLots || []).map(l => {
      const cnName = String(l.name || '').replace(/^[A-Za-z\s]+/, '').trim() || l.name;
      return `<div class="w-lot-item">
        <div class="w-lot-top">
          <strong>${esc(cnName)}</strong>
          <span class="badge">${esc(cleanCnMeta(l.hp))}</span>
        </div>
        <div class="w-lot-deg">${esc(stripArcSec(l.degFmt))} <small>整宫 ${esc(cleanCnMeta(l.hw))}</small></div>
        <small class="w-lot-fml">${esc(l.formula)}</small>
      </div>`;
    }).join('');

    const classicalDuo = `
      <div class="two-col">
        <div class="lab-card">
          <div class="lab-card-head">
            <div><h3>古典接纳与互容</h3><p class="lab-sub">古典七曜间的入庙、耀升与多重尊贵接纳</p></div>
            <span class="badge">${(w.receptions || []).length} 组</span>
          </div>
          ${recRows ? `<div class="hit-list">${recRows}</div>` : '<div class="tr-empty">本命古典七曜间无显著接纳互容</div>'}
        </div>
        <div class="lab-card">
          <div class="lab-card-head">
            <div><h3>阿拉伯点 / 希腊点</h3><p class="lab-sub">${esc(cleanCnMeta(w.sect))}昼夜公式计算</p></div>
            <span class="badge">${(w.arabicLots || []).length} 项</span>
          </div>
          <div class="w-lot-grid">${lotRows}</div>
        </div>
      </div>
    `;

    return profHeroHtml + classicalDuo;
  }

  // =========================================================================
  // 6. VEDIC EXTRA CARDS (SADE SATI & BHAVA BALA)
  // =========================================================================
  function renderVedicExtraCards(data, focusYear, sbMode = 'jhora') {
    const v = data.vedic;
    const phaseCn = { Rising: '初入期', Peak: '顶峰期', Setting: '尾声期' };
    const sadeList = v.sadeSati || [];
    const sadeHtml = sadeList.map(s => {
      const sy = Number(String(s.start).slice(0, 4)), ey = Number(String(s.end).slice(0, 4));
      const isNow = focusYear >= sy && focusYear <= ey;
      const isPast = ey < focusYear;
      const signCn = String(s.sign || '').split(' ').pop();
      const typeLbl = s.type === 'Sade Sati' ? `土星七年半 · ${phaseCn[s.phase] || s.phase}` : '土星小周期（Kantaka/Ashtama）';
      return `<div class="hit-row${isNow ? ' is-now' : (isPast ? ' is-past' : '')}">
        <span class="badge ${isNow ? 'warn' : (s.type === 'Sade Sati' ? 'gold' : '')}">${isNow ? '当期' : (isPast ? '过往' : '未来')}</span>
        <div class="w-rec-body">
          <strong>${esc(typeLbl)} · ${esc(signCn)}</strong>
          <small>${esc(s.start)} ~ ${esc(s.end)}</small>
        </div>
      </div>`;
    }).join('');

    const bbArr = (sbMode === 'modern' ? v.bhavaBala : v.bhavaBalaJhora) || [];
    const maxR = Math.max(10, ...bbArr.map(x => x.rupas || 0));
    const houseNames = ['命宫', '财帛', '兄弟', '田宅', '子女', '疾厄', '夫妻', '疾厄 / 寿', '迁移 / 运', '事业', '福德 / 利', '隐秘 / 玄'];
    const bbHtml = bbArr.map(b => {
      const pct = Math.max(14, Math.min(100, Math.round((b.rupas / maxR) * 100)));
      const isTop = b.rank <= 3;
      const isWeak = b.rank >= 10;
      const col = isTop ? 'var(--ok)' : (isWeak ? 'var(--warn)' : 'var(--primary)');
      return `<div class="bhava-row">
        <span class="bhava-h"><strong>H${b.house}</strong><small>${houseNames[b.house - 1] || ''}</small></span>
        <span class="bhava-track"><i style="width:${pct}%;--bc:${col}"></i></span>
        <span class="bhava-val"><strong>${b.rupas.toFixed(2)}</strong><span class="badge ${isTop ? 'good' : (isWeak ? 'warn' : '')}">#${b.rank}</span></span>
      </div>`;
    }).join('');

    return `
      <div class="two-col">
        <div class="lab-card">
          <div class="lab-card-head">
            <div><h3>十二宫宫力（Bhava Bala）</h3><p class="lab-sub">${sbMode === 'modern' ? '现代口径' : 'JHora 古法口径'} · 单位 Rupa（按强弱排名 #1–#12）</p></div>
          </div>
          <div class="bhava-grid">${bbHtml}</div>
        </div>
        <div class="lab-card">
          <div class="lab-card-head">
            <div><h3>土星七年半（Sade Sati）</h3><p class="lab-sub">土星过境本命月亮前后三宫及四 / 八宫小周期</p></div>
            <span class="badge">${sadeList.length} 段</span>
          </div>
          <div class="hit-list sade-list">${sadeHtml || '<div class="tr-empty">暂无周期记录</div>'}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 7. ON-DEMAND NATIVE ANNUAL DEEP-DIVE READER (ZERO INITIAL COST, NO RAW MD)
  // =========================================================================
  const READER_META = {
    vedic: { title: '印度占星年度专题', sub: '九曜过境与 BAV、三限多运、完整岁盘、Mudda 分运、Tajaka 相位与 Sahams' },
    western: { title: '西方占星年度专题', sub: '太阳返照详表、月返摘要、次限与太阳弧、逆行阴影' },
    bazi: { title: '四柱八字年度专题', sub: '节令十二流月、二十四节气精确交节、四层作用与月度神煞' },
    ziwei: { title: '紫微斗数年度专题', sub: '十二宫叠盘、流年十大运曜、斗君十二流月与月度四化冲会' },
    qizheng: { title: '七政四余年度专题', sub: '七政留逆、流曜交会、太岁神煞与流年小限' },
  };

  function parseMarkdownSections(md) {
    const raw = String(md || '').trim();
    if (!raw) return [];
    const blocks = raw.split(/\n(?=###\s+)/);
    const sections = [];
    for (const blk of blocks) {
      const lines = blk.trim().split('\n');
      if (!lines.length) continue;
      let title = '专题概览';
      let startIdx = 0;
      if (lines[0].startsWith('### ')) {
        title = lines[0].replace(/^###\s+/, '').trim();
        startIdx = 1;
      } else if (lines[0].startsWith('## ')) {
        title = lines[0].replace(/^##\s+/, '').trim();
        startIdx = 1;
      }
      const bodyLines = lines.slice(startIdx);
      const nodes = [];
      let i = 0;
      while (i < bodyLines.length) {
        const ln = bodyLines[i].trim();
        if (!ln) { i++; continue; }
        // Markdown pipe table
        if (ln.startsWith('|') && i + 1 < bodyLines.length && /^\|[\s:-]+\|/.test(bodyLines[i + 1].trim())) {
          const splitRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
          const headers = splitRow(ln);
          i += 2;
          const rows = [];
          while (i < bodyLines.length && bodyLines[i].trim().startsWith('|')) {
            rows.push(splitRow(bodyLines[i]));
            i++;
          }
          nodes.push({ kind: 'table', headers, rows });
          continue;
        }
        // Bullet list
        if (/^[-*]\s+/.test(ln)) {
          const items = [];
          while (i < bodyLines.length && /^[-*]\s+/.test(bodyLines[i].trim())) {
            items.push(bodyLines[i].trim().replace(/^[-*]\s+/, ''));
            i++;
          }
          nodes.push({ kind: 'list', items });
          continue;
        }
        // Subheading ####
        if (ln.startsWith('#### ')) {
          nodes.push({ kind: 'h4', text: ln.replace(/^####\s+/, '').trim() });
          i++;
          continue;
        }
        // Paragraph
        nodes.push({ kind: 'p', text: ln });
        i++;
      }
      if (nodes.length) sections.push({ title, nodes });
    }
    return sections;
  }

  function fmtInlineMd(s) {
    return esc(s)
      .replace(/\[([^\]]+)\]\((https:\/\/[^\s()]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function classifyAnnualTag(tok) {
    const t = String(tok || '').trim();
    if (!t) return '';
    if (/^(逆|逆行|顺转逆|入伏|顺伏|逆伏|燃烧|无分|忌|冲|刑|害|死|囚|铁像|弱)/.test(t) || /遮蔽|叠忌|对冲重忌|自化忌|冲[（(]|天克地冲|天刑|岁破|官符|白虎|羊刃/.test(t)) return 't-warn';
    if (/^(顺|顺行|逆转顺|出伏|顺入|有分|一致|旺|相|金像|银像|禄|顺行)/.test(t) || /无遮蔽|叠禄|生年禄|吉|天乙|禄神|文昌/.test(t)) return 't-good';
    if (/^(铜像|同星异化|同宫异星|本限已有|合|三合|六合|三会|拱)/.test(t) || /叠权|生年权|留转/.test(t)) return 't-gold';
    if (/^(科|权|D1|D9|D10|H\d+|Mo-H\d+)/.test(t) || /叠科|生年科/.test(t)) return 't-accent';
    return '';
  }

  function splitTopLevel(str, delims = '、;；｜') {
    const out = [];
    let cur = '', depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '(' || ch === '（' || ch === '[' || ch === '［') depth++;
      else if ((ch === ')' || ch === '）' || ch === ']' || ch === '］') && depth > 0) depth--;
      if (depth === 0 && delims.includes(ch)) {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function detectAnnualColModes(headers, rows) {
    return headers.map((hdr, ci) => {
      const h = String(hdr || '').trim();
      if (/^流月[禄权科忌]$/.test(h)) return 'zw-sh';
      if (/^(状态|行向|转向|方向|起|止|末界|Bindu|Murti|叠加|来源|不拆闰月|近合筛选|本命宫|大限宫|流年宫|月亮宫|太岁|小限|斗君|地支|局|同座|节令|月令|旺衰|气势|格局|象义|性质|相位|合冲)$/.test(h)
        || /Vedha|遮蔽|四像|状态|转向|方向/.test(h)) return 'badge';

      const vals = rows.map(r => String(r[ci] ?? '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim())
        .filter(v => v && v !== '—' && v !== '-' && v !== '无');
      if (!vals.length) return 'auto';
      if (vals.every(v => /^\d{4}-\d{2}-\d{2}/.test(v))) return 'date';
      if (vals.every(v => /^[+-]?\d+(?:\.\d+)?(?:°|%|日|天|岁|分)?$/.test(v) || /^(?:\d+|—)\s*\/\s*(?:\d+|—)$/.test(v))) return 'num';

      const isTagHdr = /受照|占星|神煞|岁冲|干根|通根|冲合|刑冲|合冲|关系|同我|生我|我生|我克|克我|所掌宫|交集|触达|叠盘|运曜|作用|触发|要素|星曜|藏干/.test(h);
      const maxPartLen = isTagHdr ? 24 : 14;
      const splitAll = vals.map(v => splitTopLevel(v));
      const hasMulti = splitAll.some(ps => ps.length >= 2);
      const allShort = splitAll.every(ps => ps.length <= 12 && ps.every(p => p.length <= maxPartLen && !/[。]/.test(p)));
      if ((isTagHdr && allShort) || (hasMulti && allShort && ci > 0)) return 'tags';
      return 'auto';
    });
  }

  function fmtAnnualCell(rawVal, header, colIdx, mode = 'auto') {
    const raw = String(rawVal == null ? '' : rawVal).trim();
    if (!raw || raw === '—' || raw === '-' || raw === '无') {
      return '<span class="muted-dash">—</span>';
    }
    const clean = raw.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();

    // 1. Date / timestamp / range cells -> crisp tabular formatting
    if (mode === 'date' || /^\d{4}-\d{2}-\d{2}/.test(clean)) {
      const pretty = esc(clean)
        .replace(/\s*(?:→|~)\s*/g, '<i class="ann-arr">→</i>');
      return `<span class="ann-dt">${pretty}</span>`;
    }

    // 2. Pure numeric / angle / BAV-SAV ratio cells
    if (mode === 'num' || /^[+-]?\d+(?:\.\d+)?(?:°|%|日|天|岁|分)?$/.test(clean) || /^(?:\d+|—)\s*\/\s*(?:\d+|—)$/.test(clean)) {
      return `<span class="ann-num">${esc(clean)}</span>`;
    }

    // 3. ZiWei SiHua monthly cells (supports 1 or more tags: 叠禄/叠忌 + 对冲重忌)
    if (mode === 'zw-sh') {
      const m = clean.match(/^(.+?→[^（(]+(?:[（(][^）)]+[）)])?)\s+((?:叠[禄权科忌]|对冲重忌).+)$/);
      if (m) {
        const tagParts = m[2].split(/\s*·\s*/).filter(Boolean);
        const pills = tagParts.map(t => `<span class="d-tag ${classifyAnnualTag(t)}">${esc(t)}</span>`).join(' ');
        return `<span class="ann-txt">${esc(m[1])}</span> ${pills}`;
      }
    }

    // 4. Short status / badge columns (uniform single pill, or pill + parenthetical detail)
    if (mode === 'badge' && !/[;；]/.test(clean)) {
      if (clean.length <= 20) {
        const cls = classifyAnnualTag(clean);
        return `<span class="d-tag${cls ? ' ' + cls : ''}">${esc(clean)}</span>`;
      }
      const pm = clean.match(/^([^(（]+)[（(]([^)）]+)[)）]$/);
      if (pm) {
        const cls = classifyAnnualTag(clean);
        return `<span class="d-tag${cls ? ' ' + cls : ''}">${esc(pm[1].trim())}</span> <span class="ann-sub">${esc(pm[2].trim())}</span>`;
      }
    }

    // 5. Tag-list column (column-consistent: BOTH 1-item and multi-item cells render as .d-tag pills!)
    if (mode === 'tags') {
      const parts = splitTopLevel(clean);
      if (parts.length) {
        return `<div class="st-tags">${parts.map(p => {
          const cls = classifyAnnualTag(p);
          return `<span class="d-tag${cls ? ' ' + cls : ''}">${esc(p)}</span>`;
        }).join('')}</div>`;
      }
    }

    // 6. Lead column bold identifier (short, non-sentence)
    if (colIdx === 0 && clean.length <= 18 && !/[。；;]/.test(clean)) {
      return `<strong class="ann-key">${esc(clean)}</strong>`;
    }

    // 7. Inline semantic polish for rich prose cells (arrows, bold, code)
    return '<span class="ann-txt">'+fmtInlineMd(raw)
      .replace(/\s*→\s*/g, '<i class="ann-arr">→</i>')+'</span>';
  }

  function renderAnnualReaderCard(sysKey, data, focusYear, rs = {}) {
    const meta = READER_META[sysKey];
    if (!meta) return '';
    const open = Boolean(rs.open);
    const westOpt = rs.west || undefined;
    const subtitle=sysKey==='western'&&!westOpt?.location ? '日月回归时刻、次限与太阳弧、逆行阴影' : meta.sub;

    const SVG_CHEV = '<svg class="chev-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';

    if (!open) {
      return `
        <div class="lab-card ann-card is-closed">
          <button type="button" class="ann-head-btn" data-ann-toggle="${sysKey}" aria-expanded="false">
            <div class="ann-head-txt">
              <h3>${focusYear} 年${meta.title}</h3>
              <p class="lab-sub">${subtitle}</p>
            </div>
            <span class="deck-chevron">${SVG_CHEV}</span>
          </button>
        </div>
      `;
    }

    const rep = global.AstroExporterV2.getSharedReport(data, {
      year: focusYear,
      annual: [sysKey],
      daily: [],
      fullTransits: false,
      west: sysKey === 'western' ? westOpt : undefined,
    });
    const rawPart = rep.parts?.[sysKey] || '';
    // Only typeset the reader copy. Keep URLs, inline code, dates and ratios intact.
    const readerText = rawPart.replace(/https?:\/\/\S+|`[^`\n]*`|([\u3400-\u9fff）)°])[ \t]*\/[ \t]*(?=[\u3400-\u9fff])/g,
      (match, left) => left ? left + ' / ' : match);
    const sections = parseMarkdownSections(readerText);
    const activeSecIdx = Math.max(0, Math.min(sections.length - 1, Number(rs.secIdx || 0)));
    const curSec = sections[activeSecIdx];
    const shortTitle = title => {
      if (sysKey === 'qizheng') return title;
      if (title.startsWith('太阳返照盘 · ')) return title.includes('年生日对应') ? '太阳返照盘 · '+focusYear+' 年生日' : '太阳返照盘 · '+title.slice(8,18);
      return title.length > 18 ? title.slice(0,16)+'…' : title;
    };

    const renderNodes = (nodes) => nodes.map(n => {
      if (n.kind === 'h4') return `<h4 class="ann-h4">${fmtInlineMd(n.text)}</h4>`;
      if (n.kind === 'p') return `<p class="ann-note">${fmtInlineMd(n.text)}</p>`;
      if (n.kind === 'list') return `<ul class="ann-bullets">${n.items.map(it => `<li>${fmtInlineMd(it)}</li>`).join('')}</ul>`;
      if (n.kind === 'table') {
        const colModes = detectAnnualColModes(n.headers, n.rows);
        return `<div class="st-scroll ann-tbl-wrap">
          <table class="st-table ann-table">
            <thead><tr>${n.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${n.rows.map(r => `<tr>${r.map((c, ci) => `<td class="${['zw-sh','tags'].includes(colModes[ci]) || (colModes[ci]==='date' && c.length>20) ? 'st-wide' : ''}" data-label="${esc(n.headers[ci] || '')}">${fmtAnnualCell(c, n.headers[ci], ci, colModes[ci])}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>`;
      }
      return '';
    }).join('');

    return `
      <div class="lab-card ann-card is-open">
        <button type="button" class="ann-head-btn" data-ann-toggle="${sysKey}" aria-expanded="true">
          <div class="ann-head-txt">
            <h3>${focusYear} 年${meta.title}</h3>
            <p class="lab-sub">${subtitle}</p>
          </div>
          <span class="badge card-count" aria-live="polite">${sections.length ? `${activeSecIdx+1}/${sections.length} 节` : '0 节'}</span>
          <span class="deck-chevron">${SVG_CHEV}</span>
        </button>
        <div class="ann-content">
          ${sections.length ? `
            <div class="h-rail well-rail ann-sec-rail" aria-label="专题章节切换，共 ${sections.length} 节">
              ${sections.map((s, idx) => `<button type="button" class="pill-btn${idx === activeSecIdx ? ' active' : ''}" data-ann-sec="${sysKey}:${idx}" title="${esc(s.title)}" aria-label="${esc(s.title)}">${esc(shortTitle(s.title))}</button>`).join('')}
            </div>
            <div class="ann-body">
              ${curSec && shortTitle(curSec.title)!==curSec.title ? '<strong class="ann-key">'+esc(curSec.title)+'</strong>' : ''}
              ${curSec ? renderNodes(curSec.nodes) : ''}
            </div>
          ` : '<div class="tr-empty">当前年份暂无专题明细</div>'}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 8. CLIPBOARD COPY FALLBACK DIALOG
  // =========================================================================
  function showCopyFallback(dlg, title, text) {
    if (!dlg) return;
    dlg.innerHTML = `
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="gl-head">
        <div>
          <span class="gl-kicker">手动复制回退</span>
          <h3>${esc(title || '复制档案内容')}</h3>
        </div>
        <button type="button" class="gl-x" data-close-dialog aria-label="关闭">${SVG_X}</button>
      </div>
      <p class="lab-sub" style="margin:0">当前浏览器环境未开启剪贴板写入权限，请点「全选文字」后按 ⌘C / Ctrl+C 复制：</p>
      <textarea class="copy-fallback-ta" readonly rows="10">${esc(text)}</textarea>
      <div class="gl-foot cf-foot">
        <button type="button" class="pill-btn" data-close-dialog>关闭</button>
        <button type="button" class="pill-btn primary" id="cf-sel-all">全选文字</button>
      </div>
    `;
    dlg.querySelectorAll('[data-close-dialog]').forEach(b => { b.onclick = () => dlg.close(); });
    const ta = dlg.querySelector('.copy-fallback-ta');
    dlg.querySelector('#cf-sel-all')?.addEventListener('click', () => {
      ta?.focus();
      ta?.select();
    });
    dlg.showModal();
    setTimeout(() => { ta?.focus(); ta?.select(); }, 30);
  }

  global.AstroLabFeatures = {
    lib,
    WORLD_CITIES,
    ZONES,
    searchPlaces,
    renderChartDialog,
    bindChartDialog,
    renderStartScreen,
    bindStartScreen,
    renderLibraryDialog,
    bindLibraryDialog,
    renderSensitivityCard,
    renderWesternClassicalCards,
    renderVedicExtraCards,
    renderAnnualReaderCard,
    showCopyFallback,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
