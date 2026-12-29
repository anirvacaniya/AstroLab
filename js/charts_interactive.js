/* AstroLab Experimental Interactive Visual Instruments (Zero external dependencies, pure SVG + Vanilla JS)
 * 1. Cross-System 5-Track Lifecycle Resonance Timeline (0-90y scrubber + 5-system snapshot)
 * 2. Western Interactive Bi-Wheel (Natal + Transit/SR/Prog/SolarArc) + Time Slider + Aspect Matrix + 10y Swimlane
 * 3. Vedic Dual-Varga Workbench (D-1 + D-n, South/North toggle, Arudha/SL/SAV overlays, Drishti) + Shadbala 6-Stack + AV Heatmap + Dasha Drill-down
 * 4. ZiWei 4x4 SVG Flying-Star Bezier Overlay (Lu/Quan/Ke/Ji + Clash + Chain Tracer) + 4-Layer Time Stacker
 * 5. BaZi Dynamic 6-Pillar Workbench (Natal + DaYun + LiuNian) + Stem/Branch Arc Diagram + Root Highlighter + Dual WuXing Ring
 * 6. QiZheng 3-Ring Astrolabe + 0-106y DongWei Pointer Scrubber + Trine/Opp & EnYongChouNan Highlighter
 */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const N = (x) => ((x % 360) + 360) % 360;
  const diff180 = (a, b) => { let d = ((a - b) % 360 + 540) % 360 - 180; return d; };
  const pad2 = (n) => String(n).padStart(2, '0');

  const SIGNS_CN = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
  const SIGNS_SHORT = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];
  const SIGNS_GLYPH = ['♈\uFE0E', '♉\uFE0E', '♊\uFE0E', '♋\uFE0E', '♌\uFE0E', '♍\uFE0E', '♎\uFE0E', '♏\uFE0E', '♐\uFE0E', '♑\uFE0E', '♒\uFE0E', '♓\uFE0E'];
  const P_GLYPH = { Sun: '☉\uFE0E', Moon: '☽\uFE0E', Mercury: '☿\uFE0E', Venus: '♀\uFE0E', Mars: '♂\uFE0E', Jupiter: '♃\uFE0E', Saturn: '♄\uFE0E', Uranus: '♅\uFE0E', Neptune: '♆\uFE0E', Pluto: '♇\uFE0E', 'True Node': '☊\uFE0E' };
  const P_CN = { Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星', Uranus: '天王', Neptune: '海王', Pluto: '冥王', 'True Node': '北交' };
  const VD_CN = {
    Su: '太阳', Sun: '太阳', Mo: '月亮', Moo: '月亮', Moon: '月亮',
    Ma: '火星', Mar: '火星', Mars: '火星', Me: '水星', Merc: '水星',
    Ju: '木星', Jup: '木星', Ve: '金星', Ven: '金星',
    Sa: '土星', Sat: '土星', Ra: '罗睺', Rah: '罗睺', Ke: '计都', Ket: '计都', As: '上升',
    Ar: '白羊', Ta: '金牛', Ge: '双子', Cn: '巨蟹', Le: '狮子', Vi: '处女',
    Li: '天秤', Sc: '天蝎', Sg: '射手', Cp: '摩羯', Aq: '水瓶', Pi: '双鱼',
    Mangala: '吉祥', Pingala: '赤焰', Dhanya: '丰饶', Bhramari: '游旋',
    Bhadrika: '善妙', Ulka: '流星', Siddha: '成就', Sankata: '危厄',
  };
  const NAK_CN = {
    Ashwini: '娄宿', Bharani: '胃宿', Krittika: '昴宿', Rohini: '毕宿', Mrigashira: '觜宿',
    Ardra: '参宿', Punarvasu: '井宿', Pushya: '鬼宿', Ashlesha: '柳宿',
    Magha: '星宿', 'Purva Phalguni': '张宿', 'Uttara Phalguni': '翼宿', Hasta: '轸宿', Chitra: '角宿',
    Swati: '亢宿', Vishakha: '氐宿', Anuradha: '房宿', Jyeshtha: '心宿',
    Mula: '尾宿', 'Purva Ashadha': '箕宿', 'Uttara Ashadha': '斗宿', Shravana: '女宿', Dhanishta: '虚宿',
    Shatabhisha: '危宿', 'Purva Bhadrapada': '室宿', 'Uttara Bhadrapada': '壁宿', Revati: '奎宿',
  };
  const PADA_CN = { '1': '一足', '2': '二足', '3': '三足', '4': '四足' };
  const vdName = (s) => {
    const k = String(s || '').trim();
    if (VD_CN[k]) return VD_CN[k];
    const head = k.split(/[\s(（]/)[0];
    return VD_CN[head] || k;
  };
  const vdNakCn = (s) => {
    const raw = String(s || '').trim();
    const m = raw.match(/^([A-Za-z ]+?)\s+P([1-4])/);
    if (!m) return raw;
    const cn = NAK_CN[m[1].trim()];
    return cn ? `${cn}${PADA_CN[m[2]] || `第${m[2]}足`}` : raw;
  };
  const SIGN_RULER_MOD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Pluto', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
  const SIGN_RULER_CL = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const WX_MAP = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水', 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };
  const orbitColors={Sun:'#c37919',Moon:'#70809b',Mercury:'#229972',Venus:'#be568e',Mars:'#d64936',
    Jupiter:'#3b82d6',Saturn:'#d4872c',Uranus:'#1fa19c',Neptune:'#7c5ce6',Pluto:'#d14b6a'};
  const WX_COLOR = { 木:'#2a9d6f', 火:'#e05a47', 土:'#c48a2c', 金:'#7c859e', 水:'#3b82d6' };

  function parseSignLon(fmt) {
    const m = String(fmt || '').match(/(\S+)\s+(\d+)°(\d+)'(?:\s*([\d.]+)")?/);
    if (!m) return 0;
    const si = SIGNS_CN.indexOf(m[1].replace('座', ''));
    return (si >= 0 ? si * 30 : 0) + Number(m[2]) + Number(m[3]) / 60 + (Number(m[4] || 0) / 3600);
  }

  function inYear(startStr, endStr, yr) {
    const s = Number(String(startStr || '').slice(0, 4));
    const e = Number(String(endStr || '').slice(0, 4)) || s;
    return yr >= s && yr <= e;
  }

  function isoToYearFloat(str) {
    const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return Number(m[1]) + (Number(m[2]) - 1) / 12 + (Number(m[3]) - 1) / 365.25;
  }

  // =========================================================================
  // 1. CROSS-SYSTEM 5-TRACK LIFECYCLE RESONANCE TIMELINE (0–90 YEARS)
  // =========================================================================
  function renderMultiSystemTimeline(data, focusYear) {
    const birthYr = data.input.year + (data.input.month - 1) / 12 + (data.input.day - 1) / 365.25;
    const spanYears = 90;
    const minYr = data.input.year;
    const maxYr = minYr + spanYears;
    const pct = (y) => Math.max(0, Math.min(100, ((y - minYr) / spanYears) * 100));

    // Track 1: Vedic Vimshottari (clip birth remainder to exact birthday so tracks align cleanly at 0岁)
    const vdBlocks = data.vedic.vimshottari.map(m => {
      const a = Math.max(birthYr, isoToYearFloat(m.start) ?? birthYr);
      const b = isoToYearFloat(m.end) ?? maxYr;
      const cn = vdName(m.lord);
      return { a, b, label: cn, tip: `印占百二大运 · ${cn} (${m.start}~${m.end})`, sys: 'vedic' };
    }).filter(x => x.b > birthYr && x.a < maxYr);

    // Track 2: Western Firdaria
    const ctxW = global.AstroReport.context(data, { year: focusYear });
    const firdRaw = global.AstroReport.firdariaCycle(ctxW);
    const firdGrouped = [];
    for (const [span, major] of firdRaw) {
      const [s, e] = span.split(' → ');
      const a = isoToYearFloat(s), b = isoToYearFloat(e);
      if (firdGrouped.length && firdGrouped.at(-1).label === major) firdGrouped.at(-1).b = b;
      else firdGrouped.push({ a, b, label: major, tip: `西占法达 · ${major} (${s.slice(0, 10)}~${e.slice(0, 10)})`, sys: 'western' });
    }

    // Track 3: BaZi DaYun
    const bzBlocks = data.bazi.daYunRows.map(r => ({
      a: r.startYear, b: r.endYear, label: `${r.gz} ${r.stemGod}`,
      tip: `八字大运 · ${r.step} ${r.gz} (${r.startYear}~${r.endYear} · ${r.inter})`, sys: 'bazi'
    })).filter(x => x.b > minYr && x.a < maxYr);

    // Track 4: ZiWei DaXian (read palace baseName + dxStr directly for exact palace labels)
    const zwFinal = data.ziwei.palaces.map(p => {
      const m = String(p.dxStr).match(/(\d{4})\D+(\d{4})/);
      if (!m) return null;
      return { a: Number(m[1]), b: Number(m[2]) + 1, label: p.baseName, tip: `紫微大限 · ${p.baseName} ${p.gz} (${p.dxStr})`, sys: 'ziwei' };
    }).filter(x => x && x.b > minYr && x.a < maxYr).sort((x, y) => x.a - y.a);

    // Track 5: QiZheng DongWei
    const qzBlocks = data.qizheng.dongWeiLimits.map(l => {
      const [s, e] = String(l.dateStr).split('~').map(x => x.trim());
      const a = Math.max(birthYr, isoToYearFloat(s) ?? (birthYr + l.startAge));
      const b = isoToYearFloat(e) ?? (birthYr + l.endAge);
      return { a, b, label: l.house.replace('限', ''), tip: `七政洞微 · ${l.step} ${l.house} ${l.gong} (${l.dateStr})`, sys: 'qizheng' };
    }).filter(x => x.b > birthYr && x.a < maxYr);

    const tracks = [
      { key: 'vedic', name: '印占大运', color: '#7c5ce6', blocks: vdBlocks },
      { key: 'western', name: '西占法达', color: '#2b7de9', blocks: firdGrouped },
      { key: 'bazi', name: '八字大运', color: '#d4872c', blocks: bzBlocks },
      { key: 'ziwei', name: '紫微大限', color: '#d14b6a', blocks: zwFinal },
      { key: 'qizheng', name: '七政洞微', color: '#229972', blocks: qzBlocks },
    ];

    const phaseCn = { Rising: '初入期', Peak: '顶峰期', Setting: '尾声期' };
    const formatSade = (s) => {
      if (!s) return '';
      const signCn = String(s.sign || '').split(' ').pop();
      if (s.type === 'Sade Sati') return `土星七年半 · ${phaseCn[s.phase] || s.phase} (${signCn})`;
      return `土星小周期 · ${signCn}`;
    };

    const curPct = pct(focusYear + 0.5);
    const ticks = Array.from({ length: 10 }, (_, i) => minYr + i * 10);

    // 5-System Snapshot at focusYear
    const actVdMd = data.vedic.vimshottari.find(m => inYear(m.start, m.end, focusYear));
    const actVdAd = actVdMd?.ads.find(a => inYear(a.start, a.end, focusYear));
    const actSade = data.vedic.sadeSati.find(s => inYear(s.start, s.end, focusYear));
    const actProfs = global.AstroReport.profectionYears(ctxW).filter(p => p.start < `${focusYear + 1}-01-01` && p.end > `${focusYear}-01-01`);
    const actProf = actProfs[actProfs.length - 1] || actProfs[0];
    const actBzDy = data.bazi.daYunRows.find(r => focusYear >= r.startYear && focusYear < r.endYear);
    const actBzLn = data.bazi.liuNianRows.find(r => r.year === focusYear);
    const actZwLn = (data.ziwei.liuNianRows || []).find(r => Number(String(r.yearStr).slice(0, 4)) === focusYear);
    const actQzLim = data.qizheng.dongWeiLimits.find(l => {
      const [s, e] = String(l.dateStr).split('~').map(x => x.trim());
      return inYear(s, e, focusYear);
    });

    const snapCards = [
      { sys: 'vedic', tag: '印占', color: '#7c5ce6', title: actVdMd ? `${vdName(actVdMd.lord)}大运 · ${actVdAd ? vdName(actVdAd.lord) + '次限' : '—'}` : '—', sub: actSade ? formatSade(actSade) : (actVdMd ? `${actVdMd.start} ~ ${actVdMd.end}` : '超出周期') },
      { sys: 'western', tag: '西占', color: '#2b7de9', title: actProf ? `H${actProf.house} ${actProf.sign} · 年主 ${actProf.lord}` : '—', sub: actProf ? `法达 ${actProf.changes.map(c => `${c.major} / ${c.minor}`).join(' → ')}` : '—' },
      { sys: 'bazi', tag: '八字', color: '#d4872c', title: actBzLn ? `${actBzLn.gz}流年 · ${actBzDy ? actBzDy.gz + '大运' : '童限'}` : '—', sub: actBzLn ? `${actBzLn.gods} · ${actBzLn.inter || '平和'}` : '—' },
      { sys: 'ziwei', tag: '紫微', color: '#d14b6a', title: actZwLn ? `${actZwLn.yearStr} · ${String(actZwLn.col3 || '').replace(/[[［\]］]/g, '').replace(/\s*[（(]([^）)]+)[）)]/, ' · $1').trim()}` : '—', sub: actZwLn ? `${actZwLn.dxLabel} · ${String(actZwLn.sihua || '').replace(/[[［]([^\]］]+)[\]］]/g, '（$1）').replace(/\s*\/\s*/g, ' / ').slice(0, 46)}` : '—' },
      { sys: 'qizheng', tag: '七政', color: '#229972', title: actQzLim ? `${actQzLim.house} · ${actQzLim.gong.split('（')[0]}` : '—', sub: actQzLim ? `${actQzLim.spanStr} · ${actQzLim.guardOpp.slice(0, 34)}` : '—' },
    ];

    const age = Math.max(0, focusYear - minYr);

    return `
      <div class="lab-card tl-card">
        <div class="tl-top-row">
          <div>
            <h3>五系运限共振轴 ${global.AstroLabLayout?.helpBtn ? global.AstroLabLayout.helpBtn('overview', '五系共振轴说明') : ''}</h3>
            <p class="lab-sub">${minYr}–${maxYr} · 左右滑动定位</p>
          </div>
          <div class="tl-readout">
            <span class="tl-yr-pair"><strong>${focusYear}</strong><span>（${age} 岁）</span></span>
          </div>
        </div>
        <div class="tl-split">
          <div class="tl-left-col">
            <div class="tl-axis-spacer"></div>
            ${tracks.map(tr => `<button type="button" class="tl-label" data-goto-tab="${tr.key}" style="--trk:${tr.color}"><span>${tr.name}</span></button>`).join('')}
          </div>
          <div class="tl-viewport">
            <div class="tl-playhead" aria-hidden="true"></div>
            <div class="tl-scroll-mask">
              <div class="tl-scroll-stage" data-tl-min="${minYr}" data-tl-span="${spanYears}" data-tl-focus="${focusYear}">
                <div class="tl-canvas">
                  <div class="tl-axis">
                    ${ticks.map(y => `<span style="left:${pct(y).toFixed(1)}%">${y}<em>${y - minYr}岁</em></span>`).join('')}
                  </div>
                  <div class="tl-tracks">
                    ${tracks.map(tr => `
                      <div class="tl-lane">
                        ${tr.blocks.map((bl, idx) => {
                          const l = pct(bl.a), r = pct(bl.b), rawW = Math.max(0.25, Math.min(100 - l, r - l));
                          const active = focusYear >= Math.floor(bl.a) && focusYear < Math.ceil(bl.b);
                          const midYr = Math.round((Math.max(minYr, bl.a) + Math.min(maxYr, bl.b)) / 2);
                          const clean = bl.label.replace(/点$/, '');
                          const shortLbl = rawW >= 4.2 ? clean : (rawW >= 2.0 ? clean.replace(/星$/, '').slice(0, 2) : (rawW >= 1.15 ? clean.slice(0, 1) : ''));
                          return `<button type="button" class="tl-seg${active ? ' active' : ''}${rawW < 3.6 ? ' is-short' : ''}" data-tl-year="${midYr}" data-tl-a="${bl.a.toFixed(3)}" data-tl-b="${bl.b.toFixed(3)}" data-goto-sys="${bl.sys}"
                            style="left:${l.toFixed(2)}%;width:calc(${rawW.toFixed(3)}% - 2px);--trk:${tr.color};--alt:${idx % 2}" title="${esc(bl.tip)}">
                            ${shortLbl ? `<span>${esc(shortLbl)}</span>` : ''}
                          </button>`;
                        }).join('')}
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="tl-snap-list" aria-label="${focusYear} 年五系交会共振">
          ${snapCards.map(sc => `
            <button type="button" class="snap-row" data-goto-tab="${sc.sys}" style="--trk:${sc.color}">
              <span class="snap-pill">${sc.tag}</span>
              <span class="snap-body">
                <strong>${esc(sc.title)}</strong>
                <small>${esc(sc.sub)}</small>
              </span>
              <i class="snap-arr" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M6 3.5 10.5 8 6 12.5"/></svg></i>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 2. WESTERN INTERACTIVE BI-WHEEL + ASPECT MATRIX + 10Y SWIMLANE GANTT
  // =========================================================================
  function calcOuterRingBodies(data, overlayMode, targetIso, opts = {}) {
    if (overlayMode === 'natal') return null;
    const E = global.AstroEphem;
    const inp = data.input;
    const birthJd = E.julday(inp.year, inp.month, inp.day, inp.hour + inp.minute / 60 + (inp.second || 0) / 3600 - inp.tz);
    const m = String(targetIso || `${new Date().getFullYear()}-01-01`).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const ty = m ? Number(m[1]) : new Date().getFullYear();
    const tm = m ? Number(m[2]) : 1;
    const td = m ? Number(m[3]) : 1;
    const tmMatch = String(opts.targetTime || '00:00').match(/^(\d{1,2}):(\d{2})/);
    const th = tmMatch ? Math.min(23, Number(tmMatch[1])) : 0;
    const tmin = tmMatch ? Math.min(59, Number(tmMatch[2])) : 0;
    const targetJd = E.julday(ty, tm, td, th + tmin / 60 - inp.tz);
    const ids = [
      ['Sun', E.BODY.SUN], ['Moon', E.BODY.MOON], ['Mercury', E.BODY.MERCURY], ['Venus', E.BODY.VENUS],
      ['Mars', E.BODY.MARS], ['Jupiter', E.BODY.JUPITER], ['Saturn', E.BODY.SATURN],
      ['Uranus', E.BODY.URANUS], ['Neptune', E.BODY.NEPTUNE], ['Pluto', E.BODY.PLUTO],
    ];
    if (overlayMode === 'transit') {
      return {
        label: `行运 · ${ty}-${pad2(tm)}-${pad2(td)} ${pad2(th)}:${pad2(tmin)}`,
        bodies: ids.map(([enKey, id]) => {
          const p = E.calcBody(targetJd, id);
          return { enKey, glyph: P_GLYPH[enKey], lon: N(p.lon), retro: p.speed < 0 };
        }),
      };
    }
    if (targetJd < birthJd && ['progressed','solararc'].includes(overlayMode)) {
      return {label:'早于出生时刻，未推算',bodies:[]};
    }
    if (overlayMode === 'progressed') {
      const ageYrs = (targetJd - birthJd) / 365.2422;
      const progJd = birthJd + ageYrs;
      return {
        label: `次限推运 · ${ageYrs.toFixed(1)}岁`,
        bodies: ids.map(([enKey, id]) => {
          const p = E.calcBody(progJd, id);
          return { enKey, glyph: P_GLYPH[enKey], lon: N(p.lon), retro: p.speed < 0 };
        }),
      };
    }
    if (overlayMode === 'solararc') {
      const ageYrs = (targetJd - birthJd) / 365.2422;
      const natalSun = E.calcBody(birthJd, E.BODY.SUN).lon;
      const progSun = E.calcBody(birthJd + ageYrs, E.BODY.SUN).lon;
      const arc = N(progSun - natalSun);
      return {
        label: `太阳弧 (+${arc.toFixed(2)}° · ${ageYrs.toFixed(1)}岁)`,
        bodies: ids.map(([enKey,id]) => {
          return { enKey, glyph: P_GLYPH[enKey], lon: N(E.calcBody(birthJd,id).lon + arc), retro: false };
        }),
      };
    }
    if (overlayMode === 'sr') {
      const srLoc = opts.srLoc;
      if (!srLoc) return null;
      const natalSun = E.calcBody(birthJd, E.BODY.SUN).lon;
      let jd = E.julday(ty, inp.month, inp.day, inp.hour - inp.tz);
      for (let k = 0; k < 12; k++) {
        const d = diff180(E.calcBody(jd, E.BODY.SUN).lon, natalSun);
        jd -= d / 0.9856;
        if (Math.abs(d) < 1e-5) break;
      }
      const srHouses = E.houses(jd, srLoc.lat, srLoc.lon, 'P');
      const fmtSignMin = (lon) => {
        const v = N(lon);
        const s = Math.floor(v / 30);
        const rem = (v % 30) * 60;
        return `${SIGNS_CN[s]} ${pad2(Math.floor(rem / 60))}°${pad2(Math.floor(rem % 60))}'`;
      };
      const rv = E.revjul(jd);
      const retDate = `${rv.y}-${pad2(rv.m)}-${pad2(rv.d)}`;
      const effTz = (srLoc.tzName && global.WorldGeoDB?.getTzOffset) ? global.WorldGeoDB.getTzOffset(srLoc.tzName, retDate) : srLoc.tz;
      const timeStr = E.jdToLocalStr(jd, effTz, 0).slice(0, 16);
      return {
        label: `太阳返照 · ${ty}年 · ${srLoc.name}`,
        srInfo: {
          year: ty, timeStr, locName: srLoc.name,
          ascLon: srHouses.asc, mcLon: srHouses.mc,
          ascStr: fmtSignMin(srHouses.asc), mcStr: fmtSignMin(srHouses.mc),
        },
        bodies: ids.map(([enKey, id]) => {
          const p = E.calcBody(jd, id);
          return { enKey, glyph: P_GLYPH[enKey], lon: N(p.lon), retro: p.speed < 0 };
        }),
      };
    }
    if (overlayMode === 'lr') {
      const srLoc = opts.srLoc;
      if (!srLoc) return null;
      const natalMoon = E.calcBody(birthJd, E.BODY.MOON).lon;
      let jd = targetJd;
      for (let k = 0; k < 14; k++) {
        const cur = E.calcBody(jd, E.BODY.MOON);
        const d = diff180(cur.lon, natalMoon);
        const spd = Math.max(10, Math.min(16, cur.speed || 13.1764));
        jd -= d / spd;
        if (Math.abs(d) < 1e-5) break;
      }
      const lrHouses = E.houses(jd, srLoc.lat, srLoc.lon, 'P');
      const fmtSignMin = (lon) => {
        const v = N(lon);
        const s = Math.floor(v / 30);
        const rem = (v % 30) * 60;
        return `${SIGNS_CN[s]} ${pad2(Math.floor(rem / 60))}°${pad2(Math.floor(rem % 60))}'`;
      };
      const rv = E.revjul(jd);
      const retDate = `${rv.y}-${pad2(rv.m)}-${pad2(rv.d)}`;
      const effTz = (srLoc.tzName && global.WorldGeoDB?.getTzOffset) ? global.WorldGeoDB.getTzOffset(srLoc.tzName, retDate) : srLoc.tz;
      const timeStr = E.jdToLocalStr(jd, effTz, 0).slice(0, 16);
      return {
        label: `月亮返照 · ${timeStr.slice(0, 7)} · ${srLoc.name}`,
        lrInfo: {
          year: ty, month: tm, timeStr, locName: srLoc.name,
          ascLon: lrHouses.asc, mcLon: lrHouses.mc,
          ascStr: fmtSignMin(lrHouses.asc), mcStr: fmtSignMin(lrHouses.mc),
        },
        bodies: ids.map(([enKey, id]) => {
          const p = E.calcBody(jd, id);
          return { enKey, glyph: P_GLYPH[enKey], lon: N(p.lon), retro: p.speed < 0 };
        }),
      };
    }
    return null;
  }

  function renderWesternBiWheelSvg(data, opts = {}) {
    const w = data.western;
    const pending=opts.targetExplicit===false && ['transit','progressed','solararc'].includes(opts.overlay);
    const overlay = pending?'natal':opts.overlay || 'natal';
    const targetDate = (overlay==='lr' && opts.lrDate) || opts.targetDate || `${opts.focusYear || new Date().getFullYear()}-01-01`;
    const selectedBody = opts.selectedBody || null;
    const maxOrb = opts.maxOrb ?? 8;
    const enabledAspects = opts.enabledAspects || { '合': true, '拱': true, '六合': true, '刑': true, '冲': true };
    const outer = calcOuterRingBodies(data, overlay, targetDate, opts);

    const cx = 270, cy = 270;
    const R_BI = 262, R_OUT = outer ? 226 : 254, R_SIGN = outer ? 190 : 210, R_HOUSE = outer ? 170 : 188;
    const R_NATAL = outer ? 140 : 150, R_ASP = outer ? 98 : 104;
    const ascLon = w.angleRows[0].lon;
    const mcLon = w.angleRows[1].lon;
    const toRad = lon => ((180 - (lon - ascLon)) * Math.PI) / 180;
    const pt = (r, lon) => [cx + r * Math.cos(toRad(lon)), cy + r * Math.sin(toRad(lon))];
    const P_SHORT_CN = {
      Sun: '日', Moon: '月', Mercury: '水', Venus: '金', Mars: '火',
      Jupiter: '木', Saturn: '土', Uranus: '天', Neptune: '海', Pluto: '冥',
      NorthNode: '北', SouthNode: '南', Chiron: '凯',
    };
    const ELEM_COL = ['var(--warn)', 'var(--gold)', 'var(--blue)', 'var(--ok)'];

    const arcSec = (rIn, rOut, a1, a2) => {
      const [x1, y1] = pt(rOut, a1), [x2, y2] = pt(rOut, a2), [x3, y3] = pt(rIn, a2), [x4, y4] = pt(rIn, a1);
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 0 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 1 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
    };

    const R_CASING = outer ? R_BI + 4 : R_OUT + 6;
    let svg = `<svg viewBox="0 0 540 540" class="biwheel-svg" role="img" aria-label="西占交互星盘">`;
    svg += `<defs>
      <linearGradient id="w-casing" x1="18%" y1="4%" x2="82%" y2="96%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="55%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </linearGradient>
      <radialGradient id="w-bezel" cx="35%" cy="22%" r="78%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="76%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </radialGradient>
      <linearGradient id="w-track" x1="20%" y1="5%" x2="80%" y2="95%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="100%" stop-color="var(--surface-2)"/>
      </linearGradient>
      <radialGradient id="w-el-0" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R_OUT}">
        <stop offset="${Math.round((R_SIGN / R_OUT) * 100)}%" stop-color="var(--warn)" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="var(--warn)" stop-opacity="0.13"/>
      </radialGradient>
      <radialGradient id="w-el-1" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R_OUT}">
        <stop offset="${Math.round((R_SIGN / R_OUT) * 100)}%" stop-color="var(--gold)" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.13"/>
      </radialGradient>
      <radialGradient id="w-el-2" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R_OUT}">
        <stop offset="${Math.round((R_SIGN / R_OUT) * 100)}%" stop-color="var(--blue)" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="var(--blue)" stop-opacity="0.13"/>
      </radialGradient>
      <radialGradient id="w-el-3" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R_OUT}">
        <stop offset="${Math.round((R_SIGN / R_OUT) * 100)}%" stop-color="var(--ok)" stop-opacity="0.055"/>
        <stop offset="100%" stop-color="var(--ok)" stop-opacity="0.12"/>
      </radialGradient>
      <radialGradient id="w-well" cx="50%" cy="66%" r="64%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="68%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </radialGradient>
      <linearGradient id="w-cap" x1="25%" y1="0%" x2="75%" y2="100%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </linearGradient>
      <filter id="w-drop" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="1" stdDeviation="1.1" flood-color="#1e293b" flood-opacity="0.09"/>
      </filter>
      <marker id="arr-disp" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)"/>
      </marker>
    </defs>`;

    // Crisp inlaid porcelain bezel ring (zero muddy dark outer drop-shadow smudge!)
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_CASING}" fill="url(#w-casing)" stroke="var(--border-strong)" stroke-width="1"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_CASING - 1.1}" fill="none" stroke="var(--shine)" stroke-width="1.2" opacity="0.9"/>`;

    if (outer) {
      svg += `<circle cx="${cx}" cy="${cy}" r="${R_BI}" fill="url(#w-bezel)" stroke="var(--border-strong)" stroke-width="0.9" stroke-dasharray="4,3"/>`;
    }
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_OUT}" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="0.9"/>`;

    // 12 Glazed Enamel Zodiac Sectors (recessed gently inside porcelain casing)
    for (let s = 0; s < 12; s++) {
      svg += `<path d="${arcSec(R_SIGN, R_OUT, s * 30, (s + 1) * 30)}" fill="url(#w-el-${s % 4})" stroke="none"/>`;
      const [x1, y1] = pt(R_SIGN, s * 30), [x2, y2] = pt(R_OUT, s * 30);
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--border-strong)" stroke-width="0.7" opacity="0.65"/>`;
      const [zx, zy] = pt((R_OUT + R_SIGN) / 2, s * 30 + 15);
      svg += `<text x="${zx.toFixed(1)}" y="${zy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12.5" fill="${ELEM_COL[s % 4]}" font-weight="800">${SIGNS_CN[s]}</text>`;
    }
    // Delicate ceramic bevel specular rims separating concentric tiers
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_OUT - 0.8}" fill="none" stroke="rgba(15,23,42,0.055)" stroke-width="1"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_SIGN + 0.9}" fill="none" stroke="var(--shine)" stroke-width="1.1" opacity="0.85"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_SIGN}" fill="url(#w-track)" stroke="var(--border-strong)" stroke-width="0.9"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_HOUSE}" fill="var(--surface)" stroke="var(--border)" stroke-width="0.8"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_HOUSE - 0.8}" fill="none" stroke="var(--shine)" stroke-width="0.9" opacity="0.75"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_ASP + 0.9}" fill="none" stroke="var(--shine)" stroke-width="1.1" opacity="0.8"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_ASP}" fill="url(#w-well)" stroke="var(--border-strong)" stroke-width="0.9"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_ASP - 0.9}" fill="none" stroke="rgba(15,23,42,0.05)" stroke-width="1.2"/>`;

    // 12 Houses
    w.houseRows.forEach((h, idx) => {
      const lon = parseSignLon(h.placidus);
      const isAxis = idx % 3 === 0;
      const [x1, y1] = pt(R_ASP, lon), [x2, y2] = pt(isAxis ? R_OUT : R_SIGN, lon);
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isAxis ? 'var(--accent)' : 'var(--border-strong)'}" stroke-width="${isAxis ? 1.8 : 0.8}" ${isAxis ? '' : 'stroke-dasharray="3,2"'}/>`;
      const nextLon = parseSignLon(w.houseRows[(idx + 1) % 12].placidus);
      const midLon = lon + ((nextLon - lon + 360) % 360) / 2;
      const [hx, hy] = pt((R_SIGN + R_HOUSE) / 2, midLon);
      svg += `<text x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="${isAxis ? 'var(--accent)' : 'var(--text-muted)'}">${idx + 1}</text>`;
    });

    // Repulsion helper for radial planet rings
    function spread(items, minGap) {
      const arr = items.map(x => ({ ...x, dispLon: x.lon })).sort((a, b) => a.lon - b.lon);
      // Keep longitudes unwrapped during relaxation. A temporarily inverted
      // pair has a negative gap, not a nearly 360° separation.
      for (let pass=0; pass<160; pass++) {
        let changed=false;
        for (let i=0;i<arr.length;i++) {
          const a=arr[i], b=arr[(i+1)%arr.length];
          const gap=b.dispLon-a.dispLon+(i===arr.length-1?360:0);
          if (gap>=minGap-0.0001) continue;
          const correction=(minGap-gap)/2;
          a.dispLon-=correction;
          b.dispLon+=correction;
          changed=true;
        }
        if(!changed)break;
      }
      for(const p of arr)p.dispLon=N(p.dispLon);
      return arr;
    }

    const natal = spread(w.planetRows.slice(0, 11).map(p => {
      const enKey = p.name.startsWith('True Node') ? 'True Node' : p.name.split(' ')[0];
      const lon = parseSignLon(p.degFmt);
      const degPart = String(p.degFmt).split(' ')[1] || '';
      const hNum = String(p.hp || '').replace(/^H/i, '');
      const sIdx = Math.floor(lon / 30);
      return {
        enKey, name: p.name, cn: P_CN[enKey] || enKey, lon,
        signIdx: sIdx,
        locStr: `${SIGNS_CN[sIdx]}${hNum ? hNum + '宫' : ''}`,
        degTxt: degPart.split('°')[0] ? `${Number(degPart.split('°')[0])}°` : '',
        fullDeg: degPart.slice(0, 6),
        retro: String(p.speedStr).includes('逆'),
        glyph: P_GLYPH[enKey] || '•',
      };
    }), 22);
    // Guarantee zero 2D circle overlap even in tight stelliums (Euclidean repulsion on dispLon + radial stagger)
    for (let i = 0; i < natal.length; i++) {
      const prevGap = (natal[i].lon - natal[(i - 1 + natal.length) % natal.length].lon + 360) % 360;
      const nextGap = (natal[(i + 1) % natal.length].lon - natal[i].lon + 360) % 360;
      natal[i].rOff = (prevGap < 20 || nextGap < 20) ? ([14, -14, 2][i % 3]) : 0;
    }
    for (let pass = 0; pass < 36; pass++) {
      let moved = false;
      for (let i = 0; i < natal.length; i++) {
        for (let j = i + 1; j < natal.length; j++) {
          const a = natal[i], b = natal[j];
          const [ax, ay] = pt(R_NATAL + (a.rOff || 0), a.dispLon);
          const [bx, by] = pt(R_NATAL + (b.rOff || 0), b.dispLon);
          const dist = Math.hypot(bx - ax, by - ay);
          if (dist < 33) {
            const dLon = diff180(b.dispLon, a.dispLon);
            const dir = dLon >= 0 ? 1 : -1;
            const push = Math.max(0.8, (33 - dist) * 0.28);
            a.dispLon = N(a.dispLon - dir * push);
            b.dispLon = N(b.dispLon + dir * push);
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    const pCoords = {};
    natal.forEach(p => { pCoords[p.enKey] = pt(R_ASP, p.lon); });

    // Aspect filtering & chords (either natal-natal or outer-to-natal bi-wheel!)
    const ASP_DEFS = [
      { key: '合', deg: 0, color: 'var(--gold)', dash: '' },
      { key: '六合', deg: 60, color: 'var(--blue)', dash: '4,2' },
      { key: '刑', deg: 90, color: 'var(--warn)', dash: '' },
      { key: '拱', deg: 120, color: 'var(--ok)', dash: '' },
      { key: '冲', deg: 180, color: 'var(--warn)', dash: '6,2' },
    ];

    const computedAspects = [];
    if (!outer) {
      for (let i = 0; i < natal.length; i++) {
        for (let j = i + 1; j < natal.length; j++) {
          const dist = Math.abs(diff180(natal[i].lon, natal[j].lon));
          for (const ad of ASP_DEFS) {
            const orb = Math.abs(dist - ad.deg);
            if (orb <= maxOrb) {
              computedAspects.push({ a: natal[i].enKey, b: natal[j].enKey, aLon: natal[i].lon, bLon: natal[j].lon, aLoc: natal[i].locStr, bLoc: natal[j].locStr, type: ad.key, orb, color: ad.color, dash: ad.dash });
              break;
            }
          }
        }
      }
    } else {
      const biOrb = Math.min(maxOrb, 4);
      for (const ob of outer.bodies) {
        const obSign = SIGNS_CN[Math.floor(ob.lon / 30)];
        for (const nb of natal.slice(0, 10)) {
          const dist = Math.abs(diff180(ob.lon, nb.lon));
          for (const ad of ASP_DEFS) {
            const orb = Math.abs(dist - ad.deg);
            if (orb <= biOrb) {
              computedAspects.push({ a: ob.enKey, b: nb.enKey, aLon: ob.lon, bLon: nb.lon, aLoc: obSign, bLoc: nb.locStr, type: ad.key, orb, color: ad.color, dash: ad.dash, cross: true });
              break;
            }
          }
        }
      }
    }

    // Draw aspect chords
    for (const asp of computedAspects) {
      if (!enabledAspects[asp.type]) continue;
      const [x1, y1] = pt(R_ASP, asp.aLon);
      const [x2, y2] = pt(R_ASP, asp.bLon);
      const involves = !selectedBody || asp.a === selectedBody || asp.b === selectedBody;
      const opacity = involves ? (selectedBody ? 0.95 : 0.52) : 0.08;
      const width = involves && selectedBody ? 2.1 : (asp.orb < 1.5 ? 1.5 : 1.0);
      svg += `<line class="bi-asp-line" data-a="${esc(asp.a)}" data-b="${esc(asp.b)}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
        stroke="${asp.color}" stroke-width="${width}" ${asp.dash ? `stroke-dasharray="${asp.dash}"` : ''} opacity="${opacity}">
        <title>${asp.cross ? '外环 ' : ''}${P_CN[asp.a] || asp.a} ${asp.type} 本命 ${P_CN[asp.b] || asp.b} (容许度 ${asp.orb.toFixed(2)}°)</title></line>`;
    }

    // Dispositor curved arrow when a natal planet is selected!
    if (selectedBody && !outer) {
      const sel = natal.find(p => p.enKey === selectedBody);
      if (sel) {
        const rulerKey = SIGN_RULER_CL[sel.signIdx];
        const ruler = natal.find(p => p.enKey === rulerKey);
        if (ruler && ruler.enKey !== sel.enKey) {
          const [x1, y1] = pt(R_ASP - 4, sel.lon);
          const [x2, y2] = pt(R_ASP - 4, ruler.lon);
          svg += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx} ${cy} ${x2.toFixed(1)} ${y2.toFixed(1)}"
            fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5,3" marker-end="url(#arr-disp)" opacity="0.9">
            <title>古典定位链：${sel.cn} → ${ruler.cn}</title></path>`;
        }
      }
    }

    // Draw Natal Planets as tactile porcelain ceramic medallions with crisp Chinese labels
    for (const p of natal) {
      const [ax, ay] = pt(R_ASP, p.lon);
      const [tx, ty] = pt(R_HOUSE - 1, p.lon);
      const [px, py] = pt(R_NATAL + (p.rOff || 0), p.dispLon);
      const isSel = selectedBody === p.enKey;
      const linked = !selectedBody || isSel || computedAspects.some(a => enabledAspects[a.type] && ((a.a === selectedBody && a.b === p.enKey) || (a.b === selectedBody && a.a === p.enKey)));
      const pChar = P_SHORT_CN[p.enKey] || p.cn.slice(0, 1);
      svg += `<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--border-strong)" stroke-width="0.7" opacity="${linked ? 0.55 : 0.15}"/>`;
      svg += `<g class="wheel-planet${isSel ? ' selected' : ''}${linked ? '' : ' dimmed'}" data-wbody="${esc(p.enKey)}" role="button" tabindex="0">
        <title>点击锁定 ${p.cn} (${p.degTxt}) 及其相位与定位星</title>
        <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${isSel ? 4 : 2.5}" fill="${isSel ? 'var(--accent)' : 'var(--text-2)'}"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="15.5" fill="${isSel ? 'var(--accent)' : 'url(#w-cap)'}" stroke="${isSel ? 'var(--accent)' : 'var(--border-strong)'}" stroke-width="${isSel ? 1.8 : 1}" filter="url(#w-drop)"/>
        <text x="${px.toFixed(1)}" y="${(py - 4).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="800" fill="${isSel ? '#fff' : 'var(--text)'}">${esc(pChar)}${p.retro ? `<tspan font-size="7.5" fill="${isSel ? '#ffd2d2' : 'var(--warn)'}" dy="-3">逆</tspan>` : ''}</text>
        <text x="${px.toFixed(1)}" y="${(py + 8.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="8.5" font-weight="600" fill="${isSel ? 'rgba(255,255,255,0.88)' : 'var(--text-muted)'}">${esc(p.degTxt)}</text>
      </g>`;
    }

    // Keep axis ticks fixed, move captions clear of planets and other captions.
    // Draw leaders below planets.
    const outerSpread = outer ? spread(outer.bodies,8) : [];
    const occupied = outerSpread.map(p=>[...pt((R_BI+R_OUT)/2,p.dispLon),13,13]);
    const placeAxis=(lon,radius,w,h,color,dashed=false)=>{
      const [tx,ty]=pt(R_OUT,lon);
      for(let step=0;step<=360;step++){
        const delta=Math.ceil(step/2)*(step%2?1:-1);
        const [x,y]=pt(radius,lon+delta);
        const lx=Math.max(w+4,Math.min(536-w,x)), ly=Math.max(h+4,Math.min(536-h,y));
        if(occupied.some(([px,py,pw,ph])=>Math.abs(px-lx)<pw+w+3 && Math.abs(py-ly)<ph+h+3))continue;
        occupied.push([lx,ly,w,h]);
        if(dashed||step){
          const [ax,ay]=pt(R_OUT+7,lon);
          svg+=`<polyline points="${tx},${ty} ${ax},${ay} ${lx},${ly}" fill="none" stroke="${color}" stroke-width="1.25"${dashed?' stroke-dasharray="3,2"':''}/>`;
        }
        return [lx,ly];
      }
      return pt(radius,lon);
    };
    const [ascX,ascY]=placeAxis(ascLon,249,17,10,'var(--accent)');
    const [mcx,mcy]=placeAxis(mcLon,R_OUT+10,17,10,'var(--gold)');
    if (outer) {
      const retInfo = outer.srInfo || outer.lrInfo;
      const retTags = !retInfo ? [] : outer.lrInfo ? [['月升', retInfo.ascLon, 'var(--ok)'], ['月天', retInfo.mcLon, 'var(--gold)']] : [['返升', retInfo.ascLon, 'var(--ok)'], ['返天', retInfo.mcLon, 'var(--gold)']];
      const placed = retTags.map(([lbl,lon,col])=>[lbl,col,...placeAxis(lon,R_BI-6,14,8,col,true)]);
      for (const p of outerSpread) {
        const [tx, ty] = pt(R_OUT + 1, p.lon);
        const [px, py] = pt((R_BI + R_OUT) / 2, p.dispLon);
        const isSel = selectedBody === p.enKey;
        const ink=orbitColors[p.enKey]||'var(--text-2)';
        const pChar = P_SHORT_CN[p.enKey] || (P_CN[p.enKey] || '').slice(0, 1) || p.glyph;
        svg += `<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${ink}" stroke-width="0.8" opacity="0.6"/>`;
        svg += `<g class="wheel-planet outer${isSel ? ' selected' : ''}" data-wbody="${esc(p.enKey)}" role="button" tabindex="0">
          <title>${esc(outer.label)} · ${P_CN[p.enKey]} ${SIGNS_CN[Math.floor(p.lon / 30)]} ${(p.lon % 30).toFixed(1)}°</title>
          <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="12.5" fill="url(#w-cap)" stroke="${ink}" stroke-width="${isSel ? 2 : 1.1}" filter="url(#w-drop)"/>
          <text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="800" fill="${ink}">${esc(pChar)}</text>
        </g>`;
      }
      for(const [lbl,col,lx,ly] of placed){
          svg += `<rect x="${(lx - 14).toFixed(1)}" y="${(ly - 8).toFixed(1)}" width="28" height="16" rx="8" fill="var(--surface)" stroke="${col}" stroke-width="1"/>`;
          svg += `<text x="${lx.toFixed(1)}" y="${(ly + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="8.5" font-weight="800" fill="${col}">${lbl}</text>`;
      }
    }

    // Porcelain-glazed ASC / MC pills
    svg += `<rect x="${ascX-17}" y="${ascY-10}" width="34" height="20" rx="10" fill="url(#w-cap)" stroke="var(--accent)" stroke-width="1.2" filter="url(#w-drop)"/>`;
    svg += `<text x="${ascX}" y="${ascY+3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--accent)">上升</text>`;
    svg += `<rect x="${(mcx - 17).toFixed(1)}" y="${(mcy - 10).toFixed(1)}" width="34" height="20" rx="10" fill="url(#w-cap)" stroke="var(--gold)" stroke-width="1.2" filter="url(#w-drop)"/>`;
    svg += `<text x="${mcx.toFixed(1)}" y="${(mcy + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--gold)">中天</text>`;
    svg += `</svg>`;

    return { svg, computedAspects, outerLabel: outer?.label || '本命单环', srInfo: outer?.srInfo || null, lrInfo: outer?.lrInfo || null };
  }

  function renderWesternAspectMatrix(computedAspects, enabledAspects, selectedBody) {
    const active = computedAspects
      .filter(a => enabledAspects[a.type])
      .filter(a => !selectedBody || a.a === selectedBody || a.b === selectedBody)
      .sort((x, y) => x.orb - y.orb);

    const isCross = active.some(a => a.cross);
    const conjN = active.filter(a => a.type === '合').length;
    const trineN = active.filter(a => a.type === '拱').length;
    const sextN = active.filter(a => a.type === '六合').length;
    const hardN = active.filter(a => a.type === '刑' || a.type === '冲').length;
    const maxOrbRef = Math.max(1, ...active.map(a => a.orb), isCross ? 4 : 8);

    const badgeCls = (t) => (t === '刑' || t === '冲') ? 'warn' : (t === '拱' ? 'good' : (t === '六合' ? 'blue' : 'gold'));
    const titlePrefix = selectedBody ? `${P_CN[selectedBody] || selectedBody} 相关相位` : (isCross ? '跨环相位明细' : '本命主要相位');

    return `
      <div class="asp-list-head">
        <strong>${esc(titlePrefix)}</strong>
        <div class="asp-sum-pills">
          <span class="badge">${active.length} 组</span>
          ${conjN ? `<span class="badge gold">合 ${conjN}</span>` : ''}
          ${trineN ? `<span class="badge good">拱 ${trineN}</span>` : ''}
          ${sextN ? `<span class="badge blue">六合 ${sextN}</span>` : ''}
          ${hardN ? `<span class="badge warn">刑 / 冲 ${hardN}</span>` : ''}
        </div>
      </div>
      <div class="asp-card-list">
        ${active.length ? active.map(a => {
          const tightness = Math.max(12, Math.round((1 - a.orb / (maxOrbRef + 0.5)) * 100));
          const focusTarget = selectedBody ? (a.a === selectedBody ? a.b : a.a) : a.a;
          return `<button type="button" class="asp-row${a.cross ? ' is-cross' : ''}" data-wbody="${esc(focusTarget)}" style="--ac:${a.color}">
            <span class="asp-pair">
              <span class="asp-body">${a.cross ? '<em class="asp-ring">外</em>' : ''}<b>${esc(P_CN[a.a] || a.a)}</b></span>
              <span class="badge ${badgeCls(a.type)} asp-type">${esc(a.type)}</span>
              <span class="asp-body">${a.cross ? '<em class="asp-ring">本</em>' : ''}<b>${esc(P_CN[a.b] || a.b)}</b></span>
            </span>
            <span class="asp-loc">${esc(a.aLoc || '')} · ${esc(a.bLoc || '')}</span>
            <span class="asp-orb-col">
              <strong>${a.orb.toFixed(1)}°</strong>
              <span class="asp-meter"><i style="width:${tightness}%"></i></span>
            </span>
          </button>`;
        }).join('') : '<div class="tr-empty">当前筛选与容许度下无相位</div>'}
      </div>
    `;
  }

  const _outerTransitCache = new Map();
  function outerTransitKey(data, focusYear) {
    const i = data.input || {};
    return `${i.year}-${i.month}-${i.day}-${i.hour}-${i.minute}-${i.second || 0}-${i.tz}-${i.lat}-${i.lon}|${focusYear}`;
  }
  function hasOuterTransitsCached(data, focusYear) {
    return _outerTransitCache.has(outerTransitKey(data, focusYear));
  }
  function scanOuterTransitsFast(data, focusYear) {
    const yr = Number(focusYear);
    if (!Number.isInteger(yr) || yr < 1799 || yr > 2320) {
      throw new RangeError('外行星扫描基准年份无效');
    }
    const key = outerTransitKey(data, yr);
    if (_outerTransitCache.has(key)) return _outerTransitCache.get(key);

    const R = global.AstroReport;
    const c = R.context(data, { year: yr, annual: [] });
    const { date, natal, axes, longitude } = c;
    const { N: norm, diff, grid, root, track, sorted, splits, planets: P } = R;
    const focusStart = c.jd(yr - 10, 1);
    const focusEnd = c.jd(yr + 11, 1);
    const targets = [...natal, ...axes];
    const pointNames = [...P, '上升', '中天', '下降', '天底'];
    // Scan Sun, Moon, ASC, MC only (DSC/IC are exact 180° mirrors of ASC/MC, avoiding duplicate transits!)
    const focusTargets = [0, 1, 10, 11];
    const focusAngles = [0, 90, 120, 180];
    const aspMap = { 0: '合', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };

    const rows = [];
    for (let k = 5; k < 10; k++) {
      const step = k === 5 ? 12 : (k === 6 ? 18 : 24);
      const fn = (t) => longitude(k, t);
      const pts = grid(focusStart, focusEnd, step);
      const lons = pts.map(fn);
      const vel = (t) => diff(fn(t + 0.005), fn(t - 0.005)) / 0.01;
      const extra = [];
      let prevD = diff(lons[1], lons[0]);
      for (let m = 2; m < pts.length; m++) {
        const curD = diff(lons[m], lons[m - 1]);
        if (prevD * curD <= 0 && (prevD !== 0 || curD !== 0)) {
          const a = pts[m - 2], b = pts[m];
          const va = vel(a), vb = vel(b);
          if (va * vb <= 0) extra.push(root(vel, a, b, va, vb));
        }
        prevD = curD;
      }
      const orb10 = track(sorted([...pts, ...extra]), fn);
      const planet = P[k];
      const shortPlanet = planet.replace(/星$/, '').length === 1 ? planet : planet.replace(/星$/, '');

      for (const j of focusTargets) {
        const targetLon = targets[j];
        const targetPt = pointNames[j];
        for (const angle of focusAngles) {
          const wins = [];
          for (const delta of (angle === 0 || angle === 180) ? [angle] : [angle, -angle]) {
            const aim = norm(targetLon + delta);
            const hits = orb10.hits(aim);
            const bounds = [...orb10.hits(norm(aim - 1)), ...orb10.hits(norm(aim + 1))];
            for (const [a, b, mid] of splits(focusStart, focusEnd, bounds)) {
              if (Math.abs(diff(orb10.fn(mid), aim)) > 1) continue;
              wins.push({ a, b, exact: hits.filter(t => t >= a && t < b) });
            }
          }
          if (!wins.length) continue;
          wins.sort((x, y) => x.a - y.a);
          const total = wins.reduce((s, w) => s + w.exact.length, 0);
          const isHard = angle === 90 || angle === 180;
          const isSoft = angle === 60 || angle === 120;
          for (const w of wins) {
            rows.push({
              _jd: w.a,
              start: date(w.a).slice(0, 10),
              end: date(w.b).slice(0, 10),
              label: `${planet} ${angle}° ${targetPt}`,
              planet,
              shortPlanet,
              aspName: aspMap[angle] || '合',
              targetPt,
              total,
              exactDates: w.exact.map(t => date(t).slice(0, 10)),
              isHard,
              isSoft,
            });
          }
        }
      }
    }
    rows.sort((a, b) => a._jd - b._jd);
    if (_outerTransitCache.size >= 12) _outerTransitCache.delete(_outerTransitCache.keys().next().value);
    _outerTransitCache.set(key, rows);
    return rows;
  }

  function renderWesternSwimlane(data, focusYear, opts = {}) {
    const minYr = focusYear - 10, maxYr = focusYear + 11;
    if (opts.deferIfCold && !hasOuterTransitsCached(data, focusYear)) {
      return `
        <div class="lab-card tr-card" data-tr-pending="${focusYear}">
          <div class="tl-top-row">
            <div>
              <h3>外行星行运重点窗口 ${global.AstroLabLayout?.helpBtn ? global.AstroLabLayout.helpBtn('western_transits', '外行星重点窗口说明') : ''}</h3>
              <p class="lab-sub">${minYr}–${maxYr - 1} · 点年份查看过境</p>
            </div>
            <span class="badge">加载中…</span>
          </div>
          <div class="tr-empty">正在扫描 ${minYr}–${maxYr - 1} 年外行星过境窗口…</div>
        </div>
      `;
    }
    const rows = scanOuterTransitsFast(data, focusYear);
    const years = Array.from({ length: 21 }, (_, i) => minYr + i);
    const selYear = (opts.swimYear >= minYr && opts.swimYear < maxYr) ? opts.swimYear : focusYear;
    const selPlanet = opts.swimPlanet || '';

    const lanes = [
      { p: '木星', short: '木', color: orbitColors.Jupiter },
      { p: '土星', short: '土', color: orbitColors.Saturn },
      { p: '天王星', short: '天', color: orbitColors.Uranus },
      { p: '海王星', short: '海', color: orbitColors.Neptune },
      { p: '冥王星', short: '冥', color: orbitColors.Pluto },
    ];
    const colOf = Object.fromEntries(lanes.map(l => [l.p, l.color]));

    // Count active events per year & planet for intuitive 10-year stacked bar picker
    const yrOverlap = (r, y) => {
      const a = isoToYearFloat(r.start), b = isoToYearFloat(r.end);
      return a != null && b != null && a < y + 1 && b >= y;
    };
    const yearStats = years.map(y => {
      const list = rows.filter(r => yrOverlap(r, y));
      const byP = lanes.map(l => ({ ...l, n: list.filter(r => r.planet === l.p).length }));
      return { y, total: list.length, byP };
    });
    const maxCnt = Math.max(1, ...yearStats.map(s => s.total));

    const yearRows = rows.filter(r => yrOverlap(r, selYear) && (!selPlanet || r.planet === selPlanet));
    const planetCounts = Object.fromEntries(lanes.map(l => [l.p, rows.filter(r => yrOverlap(r, selYear) && r.planet === l.p).length]));

    return `
      <div class="lab-card tr-card">
        <div class="tl-top-row">
          <div>
            <h3>外行星行运重点窗口 ${global.AstroLabLayout?.helpBtn ? global.AstroLabLayout.helpBtn('western_transits', '外行星重点窗口说明') : ''}</h3>
            <p class="lab-sub">${minYr}–${maxYr - 1} · 点年份查看过境</p>
          </div>
          <span class="badge">${selYear}年 · ${yearRows.length}项</span>
        </div>

        <div class="tr-bars" role="tablist" aria-label="21 年外行星行运密度">
          ${yearStats.map(st => {
            const isSel = st.y === selYear;
            const isFocus = st.y === focusYear;
            return `<button type="button" class="tr-bar-col${isSel ? ' active' : ''}${isFocus ? ' is-now' : ''}" data-tryear="${st.y}">
              <span class="tr-bar-num">${st.total}</span>
              <span class="tr-bar-track">
                <span class="tr-bar-stack" style="height:${Math.max(8, Math.round((st.total / maxCnt) * 100))}%">
                  ${st.byP.filter(x => x.n > 0).map(x => `<i style="flex:${x.n};--sc:${x.color}"></i>`).join('')}
                </span>
              </span>
              <span class="tr-bar-yr">${String(st.y).slice(2)}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="h-rail well-rail fit-rail tr-pfilter" aria-label="按外行星筛选">
          <button type="button" class="pill-btn${!selPlanet ? ' active' : ''}" data-trplanet="">全部 ${rows.filter(r => yrOverlap(r, selYear)).length}</button>
          ${lanes.map(l => `<button type="button" class="pill-btn${selPlanet === l.p ? ' active' : ''}" data-trplanet="${l.p}">
            <i class="tr-dot" style="background:${l.color}"></i>${l.short} ${planetCounts[l.p]}
          </button>`).join('')}
        </div>

        <div class="tr-list">
          ${yearRows.length ? yearRows.map(r => {
            const fmtD = (s) => String(s || '').replace(/-/g, '.');
            return `<div class="tr-item" style="--trk:${colOf[r.planet] || 'var(--primary)'}">
              <div class="tr-item-top">
                <span class="tr-planet"><i></i>${esc(r.shortPlanet)}</span>
                <span class="badge ${r.isHard ? 'warn' : (r.aspName === '六合' ? 'blue' : (r.isSoft ? 'good' : 'gold'))} tr-asp">${esc(r.aspName)}</span>
                <strong class="tr-title">${esc(r.targetPt)}</strong>
                <span class="tr-win">${esc(fmtD(r.start))} – ${esc(fmtD(r.end))}</span>
              </div>
              <div class="tr-item-meta">
                ${r.exactDates.length
                  ? `<span class="tr-meta-lbl">精确正相</span><span class="tr-meta-val">${esc(r.exactDates.map(fmtD).join(' · '))}</span>`
                  : `<span class="tr-meta-lbl">近距过境</span><span class="tr-meta-val muted">进入 ±1° 容许度（未成正相）</span>`}
              </div>
            </div>`;
          }).join('') : '<div class="tr-empty">该筛选条件下无外行星精确过境窗口</div>'}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 3. VEDIC DUAL-VARGA WORKBENCH + SHADBALA 6-STACK + AV HEATMAP + DASHA TREE
  // =========================================================================
  const VEDIC_EXALT = { Su: 0, Mo: 1, Ma: 9, Me: 5, Ju: 3, Ve: 11, Sa: 6, Ra: 2, Ke: 8 };
  const VEDIC_DEBIL = { Su: 6, Mo: 7, Ma: 3, Me: 11, Ju: 9, Ve: 5, Sa: 0, Ra: 8, Ke: 2 };
  const VEDIC_OWN = { Su: [4], Mo: [3], Ma: [0, 7], Me: [2, 5], Ju: [8, 11], Ve: [1, 6], Sa: [9, 10], Ra: [10], Ke: [7] };

  function grahaDrishti(pKey, fromSign) {
    const out = new Set([(fromSign + 6) % 12]);
    if (pKey === 'Ma') { out.add((fromSign + 3) % 12); out.add((fromSign + 7) % 12); }
    if (pKey === 'Ju') { out.add((fromSign + 4) % 12); out.add((fromSign + 8) % 12); }
    if (pKey === 'Sa') { out.add((fromSign + 2) % 12); out.add((fromSign + 9) % 12); }
    return out;
  }

  function renderVedicSquareChart(v, vargaIdx, opts = {}) {
    const row = v.vargaTable[vargaIdx] || v.vargaTable[0];
    const isD1 = vargaIdx === 0;
    const style = opts.chartStyle || 'south';
    const selPlanet = opts.selPlanet || null;
    const overlays = opts.overlays || { arudha: true, sl: false, sav: false };
    const keys = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'];
    const cnMap = { As: '升', Su: '日', Mo: '月', Ma: '火', Me: '水', Ju: '木', Ve: '金', Sa: '土', Ra: '罗', Ke: '计' };
    const signOf = (k) => SIGNS_CN.indexOf(String(row.cells[k] || '').split(' ')[0]);
    const asSign = signOf('As');
    const d1SignOf = (k) => SIGNS_CN.indexOf(String(v.vargaTable[0].cells[k] || '').split(' ')[0]);

    const aspectTargets = (selPlanet && selPlanet !== 'As') ? grahaDrishti(selPlanet, signOf(selPlanet)) : new Set();
    const arudhaRow = v.arudhaVargaTable[vargaIdx] || {};
    const tagCn = (t) => ({ AL: '命幻', UL: '偶幻', SL: '吉升', HL: '时升', GL: '刻升' }[t] || t.replace(/^A(\d+)$/, '幻$1'));
    const cleanVt = (s) => {
      const str = String(s || '');
      const m = str.match(/[（(]([^）)]*[\u4e00-\u9fa5][^）)]*)[）)]/);
      if (m) return m[1].trim();
      return str.replace(/^D-\d+\s*/, '').replace(/[A-Za-z]+/g, '').replace(/[（()）]/g, '').trim() || str;
    };

    // Prepare items per sign (0..11)
    const signData = Array.from({ length: 12 }, (_, s) => {
      const bodies = keys.filter(k => signOf(k) === s);
      const arudhas = overlays.arudha ? Object.entries(arudhaRow).filter(([k, val]) => /^(AL|UL|A\d+)$/.test(k) && val === SIGNS_CN[s]).map(([k]) => k) : [];
      const spRow = v.spVargaTable[vargaIdx] || {};
      const specials = overlays.sl ? ['SL', 'HL', 'GL'].filter(k => spRow[k] === SIGNS_CN[s]) : [];
      const sav = isD1 ? v.savJh[s] : null;
      return { s, house: ((s - asSign + 12) % 12) + 1, bodies, arudhas, specials, sav };
    });

    if (style === 'north') {
      // North Indian Diamond SVG (fixed houses 1..12, rotating signs!)
      const housePolys = [
        '150,0 225,75 150,150 75,75',       // H1
        '0,0 150,0 75,75',                  // H2
        '0,0 75,75 0,150',                  // H3
        '75,75 150,150 75,225 0,150',       // H4
        '0,150 75,225 0,300',               // H5
        '0,300 75,225 150,300',             // H6
        '150,150 225,225 150,300 75,225',   // H7
        '150,300 225,225 300,300',          // H8
        '300,150 300,300 225,225',          // H9
        '225,75 300,150 225,225 150,150',   // H10
        '300,0 300,150 225,75',             // H11
        '150,0 300,0 225,75',               // H12
      ];
      const houseCenters = [
        [150, 75], [75, 27], [29, 75], [75, 150], [29, 225], [75, 273],
        [150, 225], [225, 273], [271, 225], [225, 150], [271, 75], [225, 27],
      ];
      const uid = `ni-${opts.slot || vargaIdx}-${vargaIdx}`;
      let defs = '', fills = '', rings = '', texts = '';
      for (let h = 0; h < 12; h++) {
        const s = (asSign + h) % 12;
        const sd = signData[s];
        const [cx, cy] = houseCenters[h];
        const poly = housePolys[h];
        const isAsp = aspectTargets.has(s);
        const hasSel = Boolean(selPlanet && sd.bodies.includes(selPlanet));
        const isDiamond = h === 0 || h === 3 || h === 6 || h === 9;

        // Layer 1: polygon background fill (under grid lines)
        let fillCls = '';
        if (hasSel) fillCls = 'is-sel';
        else if (isAsp) fillCls = 'is-asp';
        else if (overlays.sav && sd.sav != null && sd.sav >= 31) fillCls = 'is-sav-hi';
        else if (overlays.sav && sd.sav != null && sd.sav <= 24) fillCls = 'is-sav-lo';
        else if (h === 0) fillCls = 'is-lagna';
        if (fillCls) fills += `<polygon class="ni-poly ${fillCls}" points="${poly}"/>`;

        // Layer 3: crisp inner polygon outline for focused / aspected house
        if (hasSel || isAsp) {
          defs += `<clipPath id="${uid}-h${h}"><polygon points="${poly}"/></clipPath>`;
          rings += `<polygon class="ni-ring ${hasSel ? 'is-sel' : 'is-asp'}" points="${poly}" clip-path="url(#${uid}-h${h})"/>`;
        }

        // Layer 4: dynamically centered typography stack with explicit alphabetic baseline (identical in Safari & Chrome!)
        const signFs = isDiamond ? 10.5 : 9.5;
        const bodyFs = isDiamond ? 15 : 13;
        const tagFs = isDiamond ? 9.5 : 8.2;
        const rows = [];
        const savVal = (overlays.sav && sd.sav != null) ? sd.sav : null;
        rows.push({ type: 'sign', h: signFs, fs: signFs, sign: SIGNS_CN[s], sav: savVal });
        if (sd.bodies.length) {
          const perRow = isDiamond ? 4 : 3;
          for (let i = 0; i < sd.bodies.length; i += perRow) {
            rows.push({ type: 'planets', h: bodyFs, fs: bodyFs, items: sd.bodies.slice(i, i + perRow) });
          }
        }
        const allTags = [...sd.arudhas, ...sd.specials];
        if (allTags.length) {
          const tagPerRow = isDiamond ? 4 : 2;
          const cap = isDiamond ? 4 : 4;
          const shown = allTags.slice(0, cap);
          for (let i = 0; i < shown.length; i += tagPerRow) {
            rows.push({ type: 'tags', h: tagFs, fs: tagFs, items: shown.slice(i, i + tagPerRow) });
          }
        }
        const gap = rows.length >= 4 ? (isDiamond ? 4 : 2.8) : (isDiamond ? 6.5 : 4.5);
        const totalH = rows.reduce((acc, r) => acc + r.h, 0) + gap * (rows.length - 1);
        let curY = cy - totalH / 2;
        let gInner = '';
        for (const r of rows) {
          const ty = (curY + r.h * 0.84).toFixed(1);
          if (r.type === 'sign') {
            const savCls = r.sav >= 31 ? ' hi' : (r.sav <= 24 ? ' lo' : '');
            const savPart = r.sav != null ? `<tspan class="ni-sav${savCls}">·${r.sav}</tspan>` : '';
            gInner += `<text class="ni-sign" x="${cx}" y="${ty}" text-anchor="middle">${r.sign}${savPart}</text>`;
          } else if (r.type === 'planets') {
            const spans = r.items.map(k => `<tspan class="ni-p${selPlanet === k ? ' is-sel' : ''}" data-vplanet="${k}" role="button" tabindex="0">${cnMap[k]}</tspan>`).join(' ');
            gInner += `<text class="ni-bodies" x="${cx}" y="${ty}" text-anchor="middle">${spans}</text>`;
          } else {
            gInner += `<text class="ni-tags" x="${cx}" y="${ty}" text-anchor="middle">${r.items.map(tagCn).join(' ')}</text>`;
          }
          curY += r.h + gap;
        }
        texts += `<g class="ni-house ${isDiamond ? 'is-d' : 'is-t'}">${gInner}</g>`;
      }
      const svg = `<svg viewBox="0 0 300 300" class="north-svg">
        ${defs ? `<defs>${defs}</defs>` : ''}
        ${fills}
        <path class="ni-lines" d="M0,0 L300,300 M300,0 L0,300 M150,0 L300,150 L150,300 L0,150 Z"/>
        ${rings}
        ${texts}
      </svg>`;
      return `<div class="vchart-wrap"><div class="vchart-title"><strong>${esc(row.vKey)}</strong><span>${esc(cleanVt(row.vTitle))}</span></div>${svg}</div>`;
    }

    // South Indian 4x4 grid
    const order = [11, 0, 1, 2, 10, 3, 9, 4, 8, 7, 6, 5];
    const cells = order.map(s => {
      const sd = signData[s];
      const isAsp = aspectTargets.has(s);
      const hasSel = selPlanet && sd.bodies.includes(selPlanet);
      let savBg = '';
      if (overlays.sav && sd.sav != null) {
        savBg = sd.sav >= 31 ? 'sav-hi' : (sd.sav <= 24 ? 'sav-lo' : 'sav-mid');
      }
      const pHtml = sd.bodies.map(k => {
        const isVarg = !isD1 && k !== 'As' && signOf(k) === d1SignOf(k);
        const isEx = VEDIC_EXALT[k] === s;
        const isDeb = VEDIC_DEBIL[k] === s;
        const isOwn = (VEDIC_OWN[k] || []).includes(s);
        const dig = isEx ? '↑' : (isDeb ? '↓' : (isOwn ? '★' : ''));
        return `<button type="button" class="vp-chip${selPlanet === k ? ' sel' : ''}${isVarg ? ' varg' : ''}" data-vplanet="${k}"
          title="${k}${isVarg ? ' · Vargottama(同落一宫)' : ''}${isEx ? ' · 耀升' : ''}${isDeb ? ' · 落陷' : ''}${isOwn ? ' · 入庙' : ''}">
          ${cnMap[k]}${dig ? `<em>${dig}</em>` : ''}</button>`;
      }).join('');
      return `<div class="si-cell${s === asSign ? ' lagna' : ''}${hasSel ? ' sel-box' : ''}${isAsp ? ' asp-box' : ''} ${savBg}">
        <div class="si-head"><span>${SIGNS_CN[s]}</span><em>${sd.house}宫${overlays.sav && sd.sav != null ? ` · <b>${sd.sav}</b>` : ''}</em></div>
        <div class="si-bodies">${pHtml}</div>
        ${(sd.arudhas.length || sd.specials.length) ? `<div class="si-tags">${[...sd.arudhas, ...sd.specials].map(t => `<i>${tagCn(t)}</i>`).join('')}</div>` : ''}
      </div>`;
    });

    return `<div class="vchart-wrap">
      <div class="si-grid">
        ${cells.slice(0, 5).join('')}
        <div class="si-center">
          <strong>${esc(row.vKey)}</strong>
          <span>${esc(cleanVt(row.vTitle))}</span>
          <small>上升 ${SIGNS_CN[asSign]}</small>
          ${selPlanet ? `<b class="si-focus">聚焦 ${cnMap[selPlanet]} · 金框为相位</b>` : '<small>点击任意星体跨盘联动</small>'}
        </div>
        ${cells.slice(5).join('')}
      </div>
    </div>`;
  }

  function renderVedicShadbalaStack(v, mode = 'jhora') {
    const src = mode === 'jhora' ? v.shadbalaJhora : v.shadbala;
    const P7 = [['Su', '太阳'], ['Mo', '月亮'], ['Ma', '火星'], ['Me', '水星'], ['Ju', '木星'], ['Ve', '金星'], ['Sa', '土星']];
    const PARTS = [
      ['sthana', '位置', '#6c63d4'],
      ['dig', '方向', '#5b9bd5'],
      ['kala', '时间', '#3aa88b'],
      ['chesta', '运动', '#dfa048'],
      ['naisargika', '自然', '#a07ad8'],
      ['drik', '相位', '#de6e82'],
    ];
    const maxTot = Math.max(...P7.map(([k]) => src[k].total), 550);
    return `
      <div class="sb-top">
        <div class="sb-legend">
          ${PARTS.map(([, name, col]) => `<span><i style="--sc:${col}"></i>${name}</span>`).join('')}
        </div>
        <div class="sb-val-head" aria-hidden="true">
          <span title="六力总分（Rupa）">总力</span>
          <span title="相对最低要求标准的达标率">达标</span>
        </div>
      </div>
      <div class="sb-stack-list">
        ${P7.map(([k, cn]) => {
          const s = src[k];
          const posSum = PARTS.reduce((acc, [pk]) => acc + Math.max(0, s[pk]), 0) || 1;
          const totalW = Math.min(100, (posSum / maxTot) * 100);
          const segs = PARTS.map(([pk, name, col]) => {
            const val = Math.max(0, s[pk]);
            const flexW = (val / posSum) * 100;
            return flexW >= 1.2 ? `<i style="width:${flexW.toFixed(2)}%;--sc:${col}" title="${cn} ${name}力：${s[pk].toFixed(2)} Virupa"></i>` : '';
          }).join('');
          const pctCls = s.ratio >= 1.2 ? 'good' : (s.ratio < 1.0 ? 'warn' : '');
          return `<button type="button" class="sb-row" data-vplanet="${k}">
            <span class="sb-name"><b>${cn}</b><small>#${s.rank}</small></span>
            <span class="sb-bar"><span class="sb-fill" style="width:${totalW.toFixed(2)}%">${segs}</span></span>
            <span class="sb-val ${pctCls}"><strong>${s.rupas.toFixed(2)}</strong><em>${(s.ratio * 100).toFixed(0)}%</em></span>
          </button>`;
        }).join('')}
      </div>
    `;
  }

  function renderVedicAvHeatmap(v) {
    const asS = Math.floor(v.d1Rows[0].lahLon / 30);
    const P = [['As', '上升'], ['Su', '太阳'], ['Mo', '月亮'], ['Ma', '火星'], ['Me', '水星'], ['Ju', '木星'], ['Ve', '金星'], ['Sa', '土星']];
    // Soft luminous multi-level heat intensity (0..8 for BAV, 18..42 for SAV)
    const heatAttr = (val, isSav) => {
      if (!isSav) {
        if (val >= 5) {
          const pct = [0, 0, 0, 0, 0, 6, 10, 14, 19][Math.min(8, val)] || 19;
          return `class="hm-v hi${val >= 7 ? ' peak' : ''}" style="--hp:${pct}%"`;
        }
        if (val <= 2) {
          const pct = [19, 13, 8][Math.max(0, val)] || 8;
          return `class="hm-v lo${val <= 1 ? ' peak' : ''}" style="--hp:${pct}%"`;
        }
        return 'class="hm-v mid"';
      }
      if (val >= 30) {
        const pct = Math.min(19, Math.round(6 + (val - 30) * 1.25));
        return `class="hm-v sav hi${val >= 36 ? ' peak' : ''}" style="--hp:${pct}%"`;
      }
      if (val <= 25) {
        const pct = Math.min(19, Math.round(6 + (25 - val) * 1.35));
        return `class="hm-v sav lo${val <= 20 ? ' peak' : ''}" style="--hp:${pct}%"`;
      }
      return 'class="hm-v sav mid"';
    };
    return `<div class="hm-wrap"><table class="hm-table">
      <thead><tr><th>星体</th>${SIGNS_CN.map((s, i) => `<th>${s}<small>${((i - asS + 12) % 12) + 1}宫</small></th>`).join('')}<th>总计</th><th>净权</th></tr></thead>
      <tbody>
        ${P.map(([k, cn]) => {
          const arr = v.bavJh[k];
          return `<tr><th>${cn}</th>${arr.map(x => `<td><span ${heatAttr(x, false)}>${x}</span></td>`).join('')}<td class="hm-tot">${arr.reduce((a, b) => a + b, 0)}</td><td class="hm-pinda">${v.pindas[k].sodhya}</td></tr>`;
        }).join('')}
        <tr class="sav-row"><th>总分</th>${v.savJh.map(x => `<td><span ${heatAttr(x, true)}>${x}</span></td>`).join('')}<td class="hm-tot">${v.savJh.reduce((a, b) => a + b, 0)}</td><td class="hm-pinda">—</td></tr>
      </tbody>
    </table></div>`;
  }

  function renderVedicDashaTree(v, opts = {}) {
    const sys = opts.dashaSys || 'vimshottari';
    const yr = opts.focusYear || new Date().getFullYear();
    const expMd = opts.expMd ?? -1;
    const expAd = opts.expAd ?? -1;
    const listMap = {
      vimshottari: v.vimshottari,
      kalachakra: v.kalachakra.rows,
      narayanaDasa: v.narayanaDasa,
      sudasa: v.sudasa,
      drigdasa: v.drigdasa,
      ashtottari: v.ashtottari,
      yogini: v.yogini,
      moolaDasa: v.moolaDasa,
      charaDasa: v.charaDasa,
    };
    const mds = listMap[sys] || v.vimshottari;
    // Dates are half-open, with implicit ends at the next start or parent boundary.
    const overlaps = (start,end) => start < (yr+1)+'-01-01' && end > yr+'-01-01' && end > start;
    const mdMatches = m => overlaps(m.start,m.end);
    const activeIdx = expMd >= 0 ? expMd : Math.max(0, mds.findIndex(mdMatches));
    const curMd = mds[activeIdx] || mds[0];
    const ads = curMd?.ads || [];
    const adEnd = j => ads[j]?.end || ads[j+1]?.start || curMd?.end;
    const adMatches = (a,j) => overlaps(a.start,adEnd(j));
    const activeAdIdx = expAd >= 0 ? expAd : Math.max(0, ads.findIndex(adMatches));
    const curAd = ads[activeAdIdx];
    const pds = curAd?.pds || [];

    return `
      <div class="h-rail well-rail dasha-rail" aria-label="选择印占大运">
        ${mds.map((m, i) => {
          const lbl = vdName(m.lord || m.sign);
          const isCur = mdMatches(m);
          return `<button type="button" class="pill-btn${i === activeIdx ? ' active' : ''}${isCur ? ' is-now' : ''}" data-dmd="${i}" title="${lbl} (${m.start} ~ ${m.end})">
            ${esc(lbl)} <small>${String(m.start).slice(0, 4)}</small>
          </button>`;
        }).join('')}
      </div>
      ${curMd ? `
        <div class="dasha-drill">
          <div class="drill-head"><strong>大运 · ${esc(vdName(curMd.lord || curMd.sign))}</strong><span>${curMd.start} ~ ${curMd.end}（${curMd.years || ''}年）</span></div>
          <div class="h-rail well-rail ad-rail" aria-label="选择印占次限">
            ${ads.map((a, j) => {
              const lbl = vdName(a.lord || a.sign);
              const isCur = adMatches(a,j);
              return `<button type="button" class="pill-btn${j === activeAdIdx ? ' active' : ''}${isCur ? ' is-now' : ''}" data-dad="${j}">
                ${esc(lbl)} <small>${String(a.start).slice(0, 7)}</small>
              </button>`;
            }).join('')}
          </div>
          ${pds.length ? `
            <div class="pd-strip">
              <small>三限细排 · ${esc(vdName(curMd.lord || curMd.sign))} / ${esc(vdName(curAd.lord || curAd.sign))}</small>
              <div class="pd-row">${pds.map((p,k) => `<span class="${overlaps(p.start,p.end || pds[k+1]?.start || adEnd(activeAdIdx)) ? 'now' : ''}"><b>${esc(vdName(p.lord || p.sign))}</b>${p.start}</span>`).join('')}</div>
            </div>
          ` : ''}
        </div>
      ` : ''}
    `;
  }

  // =========================================================================
  // 4. ZIWEI 4x4 SVG FLYING-STAR OVERLAY + 4-LAYER TIME STACKER
  // =========================================================================
  function renderZiWeiInteractive(z, opts = {}) {
    const selBi = opts.selBi === undefined ? z.palaces[0].bi : opts.selBi;
    const isNatal = selBi === null;
    const chain = isNatal ? [] : (opts.chain && opts.chain.length ? opts.chain : [selBi]);
    const yr = opts.focusYear || new Date().getFullYear();
    const showTimeLayer = opts.showTimeLayer !== false;

    const byBi = (bi) => z.palaces.find(p => p.bi === ((bi % 12) + 12) % 12);
    const branchOrder = [5, 6, 7, 8, 4, 9, 3, 10, 2, 1, 0, 11]; // 巳午未申 / 辰酉 / 卯戌 / 寅丑子亥
    // Grid coordinates (col 0..3, row 0..3) for SVG arrows over 4x4 grid (400x400 viewBox)
    const biToCoord = {
      5: [50, 50], 6: [150, 50], 7: [250, 50], 8: [350, 50],
      4: [50, 150], 9: [350, 150],
      3: [50, 250], 10: [350, 250],
      2: [50, 350], 1: [150, 350], 0: [250, 350], 11: [350, 350],
    };

    // Active DaXian & LiuNian overlay badges
    const lnRow = (z.liuNianRows || []).find(r => Number(String(r.yearStr).slice(0, 4)) === yr);
    const dxPal = z.palaces.find(p => {
      const m = String(p.dxStr).match(/(\d{4})\D+(\d{4})/);
      return m && yr >= Number(m[1]) && yr <= Number(m[2]);
    });
    const lnBranchChar = lnRow?.col3?.match(/[[［].(.)[\]］]/)?.[1];
    const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
    const lnBi = lnBranchChar ? BRANCHES.indexOf(lnBranchChar) : -1;

    // Build SVG flying star arrows from selected palace (skipped in clean natal view!)
    const FLIGHT_STYLE = [
      ['lu', '禄', '#229972'],
      ['quan', '权', '#7c5ce6'],
      ['ke', '科', '#2b7de9'],
      ['ji', '忌', '#dc3848'],
    ];

    const selPal = isNatal ? null : byBi(selBi);
    const flight = selPal ? z.sihuaMatrix[selPal.pIdx] : null;
    const arrowEls = [];
    const targetBadges = new Map(); // bi -> ['禄', ...]

    if (!isNatal && selPal && flight) {
      FLIGHT_STYLE.forEach(([fk, label, color], idx) => {
        const val = flight[fk] || '';
        const targetPal = z.palaces.find(p => val.includes('［' + p.gz.slice(-1) + '］') || val.includes('[' + p.gz.slice(-1) + ']'));
        if (!targetPal) return;
        if (!targetBadges.has(targetPal.bi)) targetBadges.set(targetPal.bi, []);
        targetBadges.get(targetPal.bi).push({ label, color });

        const [x1, y1] = biToCoord[selBi];
        const [x2, y2] = biToCoord[targetPal.bi];
        if (opts.showLines && targetPal.bi !== selBi) {
          const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2;
          const cx = midX + (200 - midX) * 0.28 + (idx - 1.5) * 12;
          const cy = midY + (200 - midY) * 0.28 + (idx - 1.5) * 10;
          arrowEls.push(`<path d="M ${x1} ${y1} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" marker-end="url(#zw-${fk})" opacity="0.82"/>`);
          // Dashed Ji Clash to opposite palace!
          if (fk === 'ji') {
            const oppBi = (targetPal.bi + 6) % 12;
            const [ox, oy] = biToCoord[oppBi];
            arrowEls.push(`<line x1="${x2}" y1="${y2}" x2="${ox}" y2="${oy}" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-dasharray="5,4" opacity="0.55"/>`);
          }
        }
      });

      // Draw chain hop trace if user clicked multiple hops
      if (opts.showLines && chain.length > 1) {
        for (let i = 0; i < chain.length - 1; i++) {
          const [x1, y1] = biToCoord[chain[i]], [x2, y2] = biToCoord[chain[i + 1]];
          arrowEls.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--accent)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-dasharray="2,3" opacity="0.45"/>`);
        }
      }
    }

    const svgOverlay = arrowEls.length ? `<svg class="zw-svg-overlay" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        ${FLIGHT_STYLE.map(([fk, , col]) => `<marker id="zw-${fk}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 8 5 L 0 9 z" fill="${col}"/></marker>`).join('')}
      </defs>
      ${arrowEls.join('')}
    </svg>` : '';

    // Parse 生年四化 so 禄/权/科/忌 badges render directly on their stars inside the 12 palaces!
    const natalShByStar = new Map();
    const SH_COL = { 禄: '#229972', 权: '#7c5ce6', 科: '#2b7de9', 忌: '#dc3848' };
    String(z.meta.natalSiHua || '').split(/[|｜]/).forEach(tok => {
      const m = tok.trim().match(/^(.+?)化([禄权科忌])/);
      if (m) natalShByStar.set(m[1].trim(), { lbl: m[2], col: SH_COL[m[2]] });
    });

    const cells = branchOrder.map(bi => {
      const p = byBi(bi);
      const delta = isNatal ? -1 : (bi - selBi + 12) % 12;
      const isLit = !isNatal && delta === 0;
      const isTri = !isNatal && [4, 6, 8].includes(delta);
      const badges = [];
      if (showTimeLayer && dxPal && dxPal.bi === bi) badges.push('<i class="zw-layer dx" title="大限命宫">大</i>');
      if (showTimeLayer && lnBi === bi) badges.push(`<i class="zw-layer ln" title="${yr} 年流年命宫">流</i>`);
      const majorList = p.majors === '—' ? [] : p.majors.split('、').map(s => {
        const m = s.match(/^([^([（\[［]+)(.*)$/);
        const starName = m ? m[1].trim() : s.trim();
        const bri = m && m[2] ? m[2].replace(/[()（）[\]［］]/g, '').slice(0, 1) : '';
        const nsh = natalShByStar.get(starName);
        return `<b>${esc(starName)}${bri ? `<i>${esc(bri)}</i>` : ''}${nsh ? `<em class="zw-nsh" style="--fc:${nsh.col}">${nsh.lbl}</em>` : ''}</b>`;
      });
      const auxList = p.aux === '—' ? [] : p.aux.split('、').map(s => s.replace(/[（(][^）)]*[）)]/g, '').replace(/[[［][^\]］]*[\]］]/g, '').trim()).filter(Boolean).sort((a,b)=>Number(natalShByStar.has(b))-Number(natalShByStar.has(a))).map(name => {
        const nsh = natalShByStar.get(name);
        return `<span>${esc(name)}${nsh ? `<em class="zw-nsh" style="--fc:${nsh.col}">${nsh.lbl}</em>` : ''}</span>`;
      });
      const isShen = String(p.title || '').includes('身');
      const isLaiYin = String(p.title || '').includes('来因');
      const hits=targetBadges.get(bi)||[];
      const extra = count => auxList.length>count ? `<small>+${auxList.length-count}</small>` : '';
      const summary=[p.title,p.gz,p.majors==='—'?'空宫':p.majors,p.aux==='—'?'':'辅曜 '+p.aux,'大限 '+p.dxStr,
        ...hits.map(h=>(isLit?'自化':'飞入')+h.label),showTimeLayer&&dxPal===p?'大限命宫':'',showTimeLayer&&lnBi===bi?'流年命宫':''].filter(Boolean).join(' · ');
      return `<button type="button" class="zw-cell${isLit ? ' lit' : ''}${isTri ? ' linked' : ''}" data-zwbi="${bi}" title="${esc(summary)}" aria-label="${esc(summary)}" aria-pressed="${isLit}">
        <div class="zw-top"><strong>${esc(p.baseName)}</strong><span>${esc(p.gz)}</span></div>
        <div class="zw-stars">${majorList.length ? majorList.join('') : '<span class="zw-empty">空宫</span>'}</div>
        <div class="zw-aux">${auxList.join('')}<i>${extra(1)}</i><i>${extra(2)}</i><i>${extra(4)}</i></div>
        <div class="zw-signals">
          ${isShen?'<em class="zw-mark shen">身</em>':''}${isLaiYin?'<em class="zw-mark ly" title="来因宫">因</em>':''}
          ${hits.length ? `<span class="zw-hit-group${isLit?' is-self':''}">${isLit?'自':''}${hits.map(({label,color})=>`<b style="--fc:${color}">${label}</b>`).join('')}</span>` : ''}
        </div>
        <div class="zw-foot"><small>${esc(p.dxStr.split(' ')[0])}</small><div class="zw-badges">${badges.join('')}</div></div>
      </button>`;
    });

    const fmtZwBrk = (s) => String(s || '').replace(/[[［]([^\]］]+)[\]］]/g, '（$1）');
    const laiYinClean = String(z.meta.laiYin || '').replace(/[[［\]］]/g, '').trim();
    const flightBtnsHtml = flight ? FLIGHT_STYLE.map(([fk, lbl, col]) => {
      const val = flight[fk] || '';
      const tPal = z.palaces.find(p => val.includes('［' + p.gz.slice(-1) + '］') || val.includes('[' + p.gz.slice(-1) + ']'));
      return `<button type="button" class="zw-fbtn" ${tPal ? `data-zwhop="${tPal.bi}"` : 'disabled'} style="--fc:${col}">
        <b>${lbl}</b><span>${esc(fmtZwBrk(val))}</span>
      </button>`;
    }).join('') : '';
    const chainStr = chain.map(bi => byBi(bi).baseName).join(' → ');
    const destinations = flight ? FLIGHT_STYLE.map(([key,label,color])=>{
      const palace=z.palaces.find(p=>targetBadges.get(p.bi)?.some(t=>t.label===label));
      return palace ? `<button type="button" data-zwhop="${palace.bi}" title="${esc(flight[key])}" style="--fc:${color}"><b>${label}</b>${palace.bi===selBi?'自化':esc(palace.baseName)}</button>` : '';
    }).join(''):'';
    const centerHtml = `<div class="zw-center">
      <span class="zw-center-bureau">${esc(z.meta.bureauName)}${laiYinClean ? ` · 来因 ${esc(laiYinClean)}` : ''}</span>
      <strong class="zw-center-pal">${isNatal ? '本命盘' : `${esc(selPal.baseName)} · ${esc(selPal.gz)}`}</strong>
      ${isNatal ? `<span class="zw-center-meta">命主${esc(z.meta.mingZhu)} · 身主${esc(z.meta.shenZhu)}</span>
          <p class="zw-center-hint">点宫位查看星曜与飞星</p>`
        : `<div class="zw-destinations">${destinations}</div>
           <button type="button" data-zwlines aria-pressed="${!!opts.showLines}" class="pill-btn sm${opts.showLines?' active':''}">${opts.showLines?'隐藏飞线':'显示飞线'}</button>`}
    </div>`;

    const natalShItems = z.meta.natalSiHua.split(/[|｜]/).map(x => x.trim()).filter(Boolean).map(tok => {
      const m = tok.match(/^(.+?)化([禄权科忌])(?:[（(]([^）)]+)[）)])?/);
      if (!m) return { lbl: '', star: tok, loc: '', col: 'var(--primary)' };
      const colMap = { 禄: '#229972', 权: '#7c5ce6', 科: '#2b7de9', 忌: '#dc3848' };
      return { lbl: m[2], star: m[1], loc: (m[3] || '').replace(/^入/, ''), col: colMap[m[2]] || 'var(--primary)' };
    });
    const splitTags = (s) => (!s || s === '—') ? [] : s.split('、').map(x => x.trim()).filter(Boolean);
    const palaceDetail = isNatal ? `<div class="zw-palace-detail">
      <div class="detail-head">
        <div class="detail-title"><strong>本命盘</strong><span class="detail-sub">${esc(z.meta.bureauName)}</span></div>
        <span class="badge">点宫看飞星</span>
      </div>
      <div class="detail-kv cols-2">
        <div><small>命宫 / 身宫</small><strong>${esc(z.meta.mingGong.replace(/[[［\]］]/g, ''))} · ${esc(z.meta.shenGong.replace(/[[［\]］]/g, ''))}</strong></div>
        <div><small>命主 / 身主</small><strong>${esc(z.meta.mingZhu)} · ${esc(z.meta.shenZhu)}</strong></div>
      </div>
      <div class="zw-natal-sh-grid">
        ${natalShItems.map(it => `<span class="zw-sh-chip" style="--fc:${it.col}"><b>${esc(it.lbl)}</b><span>${esc(it.star)}</span>${it.loc ? `<small>${esc(it.loc)}</small>` : ''}</span>`).join('')}
      </div>
    </div>` : `<div class="zw-palace-detail">
      <div class="detail-head">
        <div class="detail-title"><strong>${esc(selPal.title)}</strong><span class="detail-sub">${esc(selPal.gz)}</span></div>
        <span class="badge">大限 ${esc(selPal.dxStr.split(' ')[0])}</span>
      </div>
      <div class="detail-kv cols-2">
        <div><small>主星</small><div class="detail-tags">${splitTags(selPal.majors).length ? splitTags(selPal.majors).map(t => `<span class="d-tag strong">${esc(t)}</span>`).join('') : '<span class="d-tag muted">空宫</span>'}</div></div>
        <div><small>辅曜</small><div class="detail-tags">${splitTags(selPal.aux).length ? splitTags(selPal.aux).map(t => `<span class="d-tag">${esc(t)}</span>`).join('') : '<span class="d-tag muted">无</span>'}</div></div>
      </div>
      <div class="zw-flight-btns">${flightBtnsHtml}</div>
      ${chain.length > 1 ? `<div class="zw-chain"><span>追踪：${esc(chainStr)}</span><button type="button" data-zwreset>重置</button></div>` : ''}
    </div>`;

    return `<div class="zw-board-wrap">
        <div class="zw-grid">
          ${cells.slice(0, 5).join('')}${centerHtml}${cells.slice(5).join('')}
        </div>
        ${svgOverlay}
      </div>
      ${palaceDetail}`;
  }

  // =========================================================================
  // 5. BAZI DYNAMIC 6-PILLAR + STEM/BRANCH ARC DIAGRAM + ROOT HIGHLIGHTER
  // =========================================================================
  const STEM_CLASH = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];
  const STEM_COMB = [['甲', '己', '合土'], ['乙', '庚', '合金'], ['丙', '辛', '合水'], ['丁', '壬', '合木'], ['戊', '癸', '合火']];
  const BR_CLASH = [['子', '午', '冲'], ['丑', '未', '冲'], ['寅', '申', '冲'], ['卯', '酉', '冲'], ['辰', '戌', '冲'], ['巳', '亥', '冲']];
  const BR_COMB = [['子', '丑', '六合'], ['寅', '亥', '六合'], ['卯', '戌', '六合'], ['辰', '酉', '六合'], ['巳', '申', '六合'], ['午', '未', '六合']];
  const BR_HARM = [['子', '未', '害'], ['丑', '午', '害'], ['寅', '巳', '害'], ['卯', '辰', '害'], ['申', '亥', '害'], ['酉', '戌', '害']];

  function detectRelations(pillars) {
    const stemArcs = [], branchArcs = [];
    for (let i = 0; i < pillars.length; i++) {
      for (let j = i + 1; j < pillars.length; j++) {
        const s1 = pillars[i].gz[0], s2 = pillars[j].gz[0];
        const b1 = pillars[i].gz[1], b2 = pillars[j].gz[1];
        for (const [a, b, tag] of STEM_COMB) {
          if ((s1 === a && s2 === b) || (s1 === b && s2 === a)) stemArcs.push({ i, j, label: `${s1}${s2}${tag}`, kind: 'comb' });
        }
        for (const [a, b] of STEM_CLASH) {
          if ((s1 === a && s2 === b) || (s1 === b && s2 === a)) stemArcs.push({ i, j, label: `${s1}${s2}冲`, kind: 'clash' });
        }
        for (const [a, b, tag] of BR_COMB) {
          if ((b1 === a && b2 === b) || (b1 === b && b2 === a)) branchArcs.push({ i, j, label: `${b1}${b2}${tag}`, kind: 'comb' });
        }
        for (const [a, b, tag] of BR_CLASH) {
          if ((b1 === a && b2 === b) || (b1 === b && b2 === a)) branchArcs.push({ i, j, label: `${b1}${b2}${tag}`, kind: 'clash' });
        }
        for (const [a, b, tag] of BR_HARM) {
          if ((b1 === a && b2 === b) || (b1 === b && b2 === a)) branchArcs.push({ i, j, label: `${b1}${b2}${tag}`, kind: 'harm' });
        }
      }
    }
    return { stemArcs, branchArcs };
  }

  // 4 Classical & Quantitative BaZi Five-Element Algorithms (all normalized to 100%)
  const BZ_HIDDEN_W = {
    子: [['癸', 1.0]], 丑: [['己', 0.6], ['癸', 0.3], ['辛', 0.1]], 寅: [['甲', 0.6], ['丙', 0.3], ['戊', 0.1]],
    卯: [['乙', 1.0]], 辰: [['戊', 0.6], ['乙', 0.3], ['癸', 0.1]], 巳: [['丙', 0.6], ['庚', 0.3], ['戊', 0.1]],
    午: [['丁', 0.7], ['己', 0.3]], 未: [['己', 0.6], ['丁', 0.3], ['乙', 0.1]], 申: [['庚', 0.6], ['壬', 0.3], ['戊', 0.1]],
    酉: [['辛', 1.0]], 戌: [['戊', 0.6], ['辛', 0.3], ['丁', 0.1]], 亥: [['壬', 0.7], ['甲', 0.3]],
  };
  const WX_GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const WX_CTRL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const SEASON_FACTOR = {
    寅: { 木: 1.30, 火: 1.15, 水: 0.95, 金: 0.80, 土: 0.70 },
    卯: { 木: 1.30, 火: 1.15, 水: 0.95, 金: 0.80, 土: 0.70 },
    巳: { 火: 1.30, 土: 1.15, 木: 0.95, 水: 0.80, 金: 0.70 },
    午: { 火: 1.30, 土: 1.15, 木: 0.95, 水: 0.80, 金: 0.70 },
    申: { 金: 1.30, 水: 1.15, 土: 0.95, 火: 0.80, 木: 0.70 },
    酉: { 金: 1.30, 水: 1.15, 土: 0.95, 火: 0.80, 木: 0.70 },
    亥: { 水: 1.30, 木: 1.15, 金: 0.95, 土: 0.80, 火: 0.70 },
    子: { 水: 1.30, 木: 1.15, 金: 0.95, 土: 0.80, 火: 0.70 },
    辰: { 土: 1.25, 木: 1.10, 金: 1.05, 火: 0.90, 水: 0.85 },
    未: { 土: 1.25, 火: 1.12, 金: 0.95, 木: 0.90, 水: 0.78 },
    戌: { 土: 1.25, 金: 1.12, 火: 0.98, 木: 0.82, 水: 0.80 },
    丑: { 土: 1.25, 水: 1.10, 金: 1.08, 木: 0.80, 火: 0.78 },
  };
  const STEM_COMB_WX = { 甲己: '土', 己甲: '土', 乙庚: '金', 庚乙: '金', 丙辛: '水', 辛丙: '水', 丁壬: '木', 壬丁: '木', 戊癸: '火', 癸戊: '火' };
  const BR_COMB_WX = { 子丑: '土', 丑子: '土', 寅亥: '木', 亥寅: '木', 卯戌: '火', 戌卯: '火', 辰酉: '金', 酉辰: '金', 巳申: '水', 申巳: '水', 午未: '土', 未午: '土' };
  const SANHE_GROUPS = [['申', '子', '辰', '水'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金'], ['亥', '卯', '未', '木']];
  const SANHUI_GROUPS = [['寅', '卯', '辰', '木'], ['巳', '午', '未', '火'], ['申', '酉', '戌', '金'], ['亥', '子', '丑', '水']];
  const WX_ALGO_META = {
    hidden:   { label: '藏干', note: '按天干与地支本中余气 6:3:1 等权统计' },
    seasonal: { label: '月令', note: '计入月令提纲与四季旺相休囚死，大运重于流年' },
    interact: { label: '生克', note: '叠加通根透干、盖头截脚与全局生克泄耗' },
    clash:    { label: '冲合', note: '按柱位计三会、三合、六合、五合与干支冲害' },
  };
  const SVG_WX_ARR = '<svg class="wx-arr" viewBox="0 0 14 10" aria-hidden="true"><path d="M1 5h11m0 0-3-3m3 3-3 3"/></svg>';

  function calcBaZiWuXing(pillars, monthBranch, algo = 'seasonal') {
    const WXS = ['木', '火', '土', '金', '水'];
    // Natal 4 pillars sum to 100 (Year 18, Month 36, Day 24, Hour 22); DaYun 22 (8+14), LiuNian 14 (5+9)
    const stemBaseW = [8, 12, 10, 10, 8, 5];
    const brBaseW   = [10, 24, 14, 12, 14, 9];
    const sf = SEASON_FACTOR[monthBranch] || { 木: 1, 火: 1, 土: 1, 金: 1, 水: 1 };
    const monthWx = WX_MAP[monthBranch];

    // Per-slot structured scores so all rules act strictly on participating slots (never corrupting unrelated pillars!)
    const slots = pillars.map((p, idx) => {
      const s = p.gz[0], b = p.gz[1];
      const sw = algo === 'hidden' ? 10 : (stemBaseW[idx] ?? 6);
      const bw = algo === 'hidden' ? 10 : (brBaseW[idx] ?? 10);
      const sWx = WX_MAP[s];
      const hList = (BZ_HIDDEN_W[b] || [[b, 1]]).map(([ch, ratio]) => ({
        ch, ratio, wx: WX_MAP[ch], val: bw * ratio * (algo === 'hidden' ? 1 : sf[WX_MAP[ch]]),
      }));
      return {
        idx, isDyn: idx >= 4, s, b, sWx, bWx: WX_MAP[b],
        sVal: sw * (algo === 'hidden' ? 1 : sf[sWx]),
        hList,
        sMult: 1,
        bMult: 1,
      };
    });

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const applyPairWx = (aWx, bWx, onA, onB, strength = 1) => {
      if (WX_GEN[aWx] === bWx) { onB(1 + 0.10 * strength); onA(1 - 0.04 * strength); }
      else if (WX_GEN[bWx] === aWx) { onA(1 + 0.10 * strength); onB(1 - 0.04 * strength); }
      else if (WX_CTRL[aWx] === bWx) { onB(1 - 0.10 * strength); onA(1 - 0.03 * strength); }
      else if (WX_CTRL[bWx] === aWx) { onA(1 - 0.10 * strength); onB(1 - 0.03 * strength); }
    };

    if (algo === 'interact' || algo === 'clash') {
      // 1) 通根透干: weighted by actual root depth (本气 1.0/0.6 vs 余气 0.1); revealed hidden stem gets +12%
      const allStemWx = new Set(slots.map(x => x.sWx));
      slots.forEach(sl => {
        let bestRoot = 0;
        slots.forEach(other => {
          const factor = other.idx === sl.idx ? 1.0 : (other.isDyn ? 0.6 : 0.8);
          other.hList.forEach(h => {
            if (h.wx === sl.sWx) bestRoot = Math.max(bestRoot, h.ratio * factor);
          });
        });
        if (bestRoot > 0) sl.sMult *= (1 + 0.28 * bestRoot);
        sl.hList.forEach(h => { if (allStemWx.has(h.wx)) h.val *= 1.12; });

        // 2) 同柱生克 (坐生/相生 vs 盖头/截脚)
        if (WX_GEN[sl.bWx] === sl.sWx) { sl.sMult *= 1.10; sl.bMult *= 0.96; }
        else if (WX_GEN[sl.sWx] === sl.bWx) { sl.bMult *= 1.08; sl.sMult *= 0.96; }
        else if (WX_CTRL[sl.sWx] === sl.bWx) { sl.bMult *= 0.86; sl.sMult *= 0.96; } // 盖头
        else if (WX_CTRL[sl.bWx] === sl.sWx) { sl.sMult *= 0.84; sl.bMult *= 0.96; } // 截脚
      });

      // 3) 原局邻柱生克 (0↔1, 1↔2, 2↔3) — strictly within the 4 natal pillars!
      const natCount = Math.min(4, slots.length);
      for (let i = 0; i < natCount - 1; i++) {
        const a = slots[i], b = slots[i + 1];
        applyPairWx(a.sWx, b.sWx, f => { a.sMult *= f; }, f => { b.sMult *= f; }, 0.9);
        applyPairWx(a.bWx, b.bWx, f => { a.bMult *= f; }, f => { b.bMult *= f; }, 0.85);
      }

      // 4) 岁运相互作用 (大运↔流年) + 岁运全局作用原局四柱 (never just Hour pillar!)
      if (slots.length >= 6) {
        const dy = slots[4], ln = slots[5];
        applyPairWx(dy.sWx, ln.sWx, f => { dy.sMult *= f; }, f => { ln.sMult *= f; }, 0.9);
        applyPairWx(dy.bWx, ln.bWx, f => { dy.bMult *= f; }, f => { ln.bMult *= f; }, 0.9);
      }
      for (let d = 4; d < slots.length; d++) {
        const dyn = slots[d];
        const w = d === 4 ? 0.32 : 0.24; // Distributed across all 4 natal pillars
        for (let n = 0; n < natCount; n++) {
          const nat = slots[n];
          applyPairWx(dyn.sWx, nat.sWx, f => { dyn.sMult *= f; }, f => { nat.sMult *= f; }, w);
          applyPairWx(dyn.bWx, nat.bWx, f => { dyn.bMult *= f; }, f => { nat.bMult *= f; }, w);
        }
      }
    }

    // Apply clamped slot multipliers before clash/combination pass
    const extraShift = Object.fromEntries(WXS.map(w => [w, 0]));
    slots.forEach(sl => {
      sl.sVal *= clamp(sl.sMult, 0.55, 1.55);
      const bm = clamp(sl.bMult, 0.55, 1.55);
      sl.hList.forEach(h => { h.val *= bm; });
    });

    if (algo === 'clash') {
      const sCap = slots.map(() => 1);
      const bCap = slots.map(() => 1);
      const stemHitCount = new Map();

      // Track stem competition (争合): count how many pillars carry each stem
      slots.forEach(sl => stemHitCount.set(sl.s, (stemHitCount.get(sl.s) || 0) + 1));

      // Per-pair stem combinations/clashes & branch combinations/clashes/harms (strictly affecting participating slots!)
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const a = slots[i], b = slots[j];
          const isAdjOrDyn = Math.abs(i - j) === 1 || a.isDyn || b.isDyn;
          const prox = isAdjOrDyn ? 1.0 : 0.45; // 紧贴 / 岁运重，隔柱遥合 / 遥冲轻

          // 天干五合: 当令真化才转五行，否则合绊减力；争合不化且减半单次影响
          const sHua = STEM_COMB_WX[a.s + b.s];
          if (sHua) {
            const isZhengHe = (stemHitCount.get(a.s) > 1 || stemHitCount.get(b.s) > 1);
            const canHua = !isZhengHe && (sHua === monthWx) && prox >= 0.9;
            if (canHua) {
              const takeA = a.sVal * 0.35, takeB = b.sVal * 0.35;
              sCap[i] *= 0.65; sCap[j] *= 0.65;
              extraShift[sHua] += (takeA + takeB) * 1.05;
            } else {
              const drag = isZhengHe ? 0.08 * prox : 0.14 * prox;
              sCap[i] *= (1 - drag);
              sCap[j] *= (1 - drag);
            }
          }
          // 天干四冲 (甲庚/乙辛/丙壬/丁癸): 受克方损重，主克方轻耗
          if (STEM_CLASH.some(([x, y]) => (a.s === x && b.s === y) || (a.s === y && b.s === x))) {
            if (WX_CTRL[a.sWx] === b.sWx) { sCap[j] *= (1 - 0.20 * prox); sCap[i] *= (1 - 0.07 * prox); }
            else if (WX_CTRL[b.sWx] === a.sWx) { sCap[i] *= (1 - 0.20 * prox); sCap[j] *= (1 - 0.07 * prox); }
          }

          // 地支六合: 当令则化，余作合绊
          const bHua = BR_COMB_WX[a.b + b.b];
          if (bHua) {
            const canHua = (bHua === monthWx) && prox >= 0.9;
            if (canHua) {
              const sumA = a.hList.reduce((s, h) => s + h.val, 0);
              const sumB = b.hList.reduce((s, h) => s + h.val, 0);
              bCap[i] *= 0.72; bCap[j] *= 0.72;
              extraShift[bHua] += (sumA + sumB) * 0.30;
            } else {
              bCap[i] *= (1 - 0.10 * prox);
              bCap[j] *= (1 - 0.10 * prox);
            }
          }

          // 地支六冲: 只扣减参与冲的两个地支，土冲本气微动余气受损
          if (BR_CLASH.some(([x, y]) => (a.b === x && b.b === y) || (a.b === y && b.b === x))) {
            if (a.bWx === b.bWx) { // 辰戌 / 丑未 土支相冲: 藏干余气受损，本气土反激微旺
              [a, b].forEach(sl => sl.hList.forEach(h => { h.val *= (h.wx === '土' ? 1.06 : 0.78); }));
            } else if (WX_CTRL[a.bWx] === b.bWx) {
              bCap[j] *= (1 - 0.24 * prox); bCap[i] *= (1 - 0.08 * prox);
            } else if (WX_CTRL[b.bWx] === a.bWx) {
              bCap[i] *= (1 - 0.24 * prox); bCap[j] *= (1 - 0.08 * prox);
            }
          }

          // 地支六害: 参与两支轻损
          if (BR_HARM.some(([x, y]) => (a.b === x && b.b === y) || (a.b === y && b.b === x))) {
            bCap[i] *= (1 - 0.07 * prox); bCap[j] *= (1 - 0.07 * prox);
          }
        }
      }

      // Apply clamped per-slot clash/combine multipliers (no single slot wiped out by repeated pairs)
      slots.forEach((sl, idx) => {
        sl.sVal *= clamp(sCap[idx], 0.50, 1.25);
        const bm = clamp(bCap[idx], 0.50, 1.25);
        sl.hList.forEach(h => { h.val *= bm; });
      });

      // 三会方局 & 三合/半合局: boost proportional to the participating branches (not unrelated pillars!)
      const brSet = new Set(slots.map(x => x.b));
      for (const [b1, b2, b3, wx] of SANHUI_GROUPS) {
        if (brSet.has(b1) && brSet.has(b2) && brSet.has(b3)) {
          const partSum = slots.filter(s => s.b === b1 || s.b === b2 || s.b === b3).reduce((acc, s) => acc + s.hList.reduce((a, h) => a + h.val, 0), 0);
          extraShift[wx] += partSum * 0.35;
        }
      }
      for (const [b1, b2, b3, wx] of SANHE_GROUPS) {
        const has1 = brSet.has(b1), has2 = brSet.has(b2), has3 = brSet.has(b3);
        if (has1 && has2 && has3) {
          const partSum = slots.filter(s => s.b === b1 || s.b === b2 || s.b === b3).reduce((acc, s) => acc + s.hList.reduce((a, h) => a + h.val, 0), 0);
          extraShift[wx] += partSum * 0.28;
        } else if (has2 && (has1 || has3)) {
          const partSum = slots.filter(s => s.b === b1 || s.b === b2 || s.b === b3).reduce((acc, s) => acc + s.hList.reduce((a, h) => a + h.val, 0), 0);
          extraShift[wx] += partSum * 0.14;
        }
      }
    }

    const totals = Object.fromEntries(WXS.map(w => [w, extraShift[w]]));
    slots.forEach(sl => {
      totals[sl.sWx] += sl.sVal;
      sl.hList.forEach(h => { totals[h.wx] += h.val; });
    });

    const sum = WXS.reduce((acc, w) => acc + Math.max(0, totals[w]), 0) || 1;
    return WXS.map(w => ({ w, pct: (Math.max(0, totals[w]) / sum) * 100 }));
  }

  function renderBaZiInteractive(b, opts = {}) {
    const yr = opts.focusYear || new Date().getFullYear();
    const lnYr = opts.lnYr ?? yr;
    const selWx = opts.selWx || null;
    const wxMode = opts.wxMode || 'all';
    const wxAlgo = WX_ALGO_META[opts.wxAlgo] ? opts.wxAlgo : 'seasonal';
    const showDynWx = wxMode === 'all';
    const segInfo = b.getYearSegments ? b.getYearSegments(lnYr) : null;
    const activeSeg = opts.activeSeg !== undefined
      ? opts.activeSeg
      : (segInfo?.segments?.length ? segInfo.segments[segInfo.segments.length - 1] : null);
    const manualDy = opts.dyGz != null;
    const dyGz = manualDy ? opts.dyGz : (activeSeg ? activeSeg.dyGz : null);
    const dyRow = dyGz ? b.daYunRows.find(r => r.gz === dyGz) : null;

    const shortTitles = ['年柱', '月柱', '日柱', '时柱'];
    const pillars = b.pillars.slice(0, 4).map((p, i) => ({ ...p, title: shortTitles[i], dynamic: false }));
    if (dyRow) pillars.push({ title: '大运', gz: dyRow.gz, stemGod: dyRow.stemGod, hidden: dyRow.hidden, dmCs: dyRow.cs, nayin: dyRow.nayin, dynamic: 'dy' });
    if (!manualDy && activeSeg) {
      pillars.push({
        title: activeSeg.lnYear === lnYr ? String(lnYr) : `${activeSeg.lnYear}岁`,
        gz: activeSeg.lnGz,
        stemGod: activeSeg.stemGod,
        hidden: '—',
        dmCs: activeSeg.cs,
        nayin: activeSeg.nayin,
        dynamic: 'ln',
      });
    }

    const BZ_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const dmStem = b.pillars[2]?.gz?.[0] || '甲';
    const dmIdx = BZ_STEMS.indexOf(dmStem);
    const bzTenGod = (st) => {
      const ti = BZ_STEMS.indexOf(st);
      if (dmIdx < 0 || ti < 0) return '';
      const samePol = (dmIdx % 2) === (ti % 2);
      const diff = (Math.floor(ti / 2) - Math.floor(dmIdx / 2) + 5) % 5;
      if (diff === 0) return samePol ? '比肩' : '劫财';
      if (diff === 1) return samePol ? '食神' : '伤官';
      if (diff === 2) return samePol ? '偏财' : '正财';
      if (diff === 3) return samePol ? '七杀' : '正官';
      return samePol ? '偏印' : '正印';
    };

    const { stemArcs, branchArcs } = detectRelations(pillars);
    const colW = 100 / pillars.length;
    const drawArcs = (arcs, flip) => {
      const H = 82;
      if (!arcs.length) {
        return `<div class="bz-arc-stage${flip ? ' is-bot' : ' is-top'} is-empty"><span class="bz-arc-empty">${flip ? '地支无显性六合 / 冲 / 害' : '天干无显性五合 / 相冲'}</span></div>`;
      }
      // Fixed-height arc stage with smooth cubic SVG arches + crisp native HTML pills
      const sorted = arcs.map((a, idx) => ({
        ...a, idx,
        x1: (a.i + 0.5) * colW * 6,
        x2: (a.j + 0.5) * colW * 6,
        pw: a.label.length * 21 + 18, // estimated pill width in 600-unit space (safe at 390px)
      })).sort((a, b) => (Math.abs(a.x2 - a.x1) - Math.abs(b.x2 - b.x1)) || (a.x1 - b.x1));
      const placed = [];
      let maxTier = 0;
      const items = sorted.map((a) => {
        const halfW = a.pw / 2 + 4;
        const mx = Math.max(halfW, Math.min(600 - halfW, (a.x1 + a.x2) / 2));
        let tier = 0;
        while (placed.some(p => p.tier === tier && Math.abs(p.mx - mx) < (p.pw + a.pw) / 2 + 6)) tier++;
        placed.push({ mx, tier, pw: a.pw });
        if (tier > maxTier) maxTier = tier;
        return { ...a, mx, tier };
      });
      const step = maxTier > 0 ? Math.min(22, (H - 30) / maxTier) : 22;
      const lines = [];
      const pills = [];
      items.forEach((a) => {
        const y0 = flip ? 0 : H;
        const apexDist = 15 + a.tier * step;
        const cy = flip ? y0 + apexDist * (4 / 3) : y0 - apexDist * (4 / 3);
        const my = flip ? y0 + apexDist : y0 - apexDist;
        const span = a.x2 - a.x1;
        const c1x = a.x1 + span * 0.14;
        const c2x = a.x2 - span * 0.14;
        const col = a.kind === 'comb' ? 'var(--ok)' : (a.kind === 'clash' ? 'var(--warn)' : 'var(--gold)');
        lines.push(`<path d="M ${a.x1.toFixed(1)} ${y0} C ${c1x.toFixed(1)} ${cy.toFixed(1)} ${c2x.toFixed(1)} ${cy.toFixed(1)} ${a.x2.toFixed(1)} ${y0}" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke" ${a.kind === 'harm' ? 'stroke-dasharray="4,2"' : ''} opacity="0.82"/>`);
        pills.push(`<span class="bz-arc-pill is-${a.kind}" style="left:${(a.mx / 6).toFixed(2)}%;top:${((my / H) * 100).toFixed(2)}%">${esc(a.label)}</span>`);
      });
      return `<div class="bz-arc-stage${flip ? ' is-bot' : ' is-top'}"><svg class="bz-arc-svg" viewBox="0 0 600 ${H}" preserveAspectRatio="none">${lines.join('')}</svg>${pills.join('')}</div>`;
    };

    const monthBranch = b.pillars[1]?.gz?.[1] || '寅';
    const natWx = calcBaZiWuXing(b.pillars.slice(0, 4), monthBranch, wxAlgo);
    const allWx = calcBaZiWuXing(pillars, monthBranch, wxAlgo);

    return `
      <div class="bz-stage">
        <div class="bz-scroll-stage">
          <div class="bz-board">
            ${drawArcs(stemArcs, false)}
            <div class="bz-pillars" style="grid-template-columns:repeat(${pillars.length},minmax(0,1fr))">
              ${pillars.map((p, idx) => {
                const s = p.gz[0], br = p.gz[1];
                const sWx = WX_MAP[s], bWx = WX_MAP[br];
                const hidList = (BZ_HIDDEN_W[br] || []).map(([ch]) => ({ ch, god: bzTenGod(ch), tw: WX_MAP[ch] }));
                return `<div class="bz-col${idx === 2 ? ' day' : ''}${p.dynamic ? ' dyn ' + p.dynamic : ''}">
                  <div class="bz-col-head">${esc(p.title)}</div>
                  <div class="bz-god">${esc(p.stemGod)}</div>
                  <button type="button" class="bz-glyph${selWx === sWx ? ' lit' : (selWx ? ' dim' : '')}" data-bzwx="${sWx}" style="--wc:${WX_COLOR[sWx]}" title="点击高亮同五行通根透干">${esc(s)}<small>${sWx}</small></button>
                  <button type="button" class="bz-glyph${selWx === bWx ? ' lit' : (selWx ? ' dim' : '')}" data-bzwx="${bWx}" style="--wc:${WX_COLOR[bWx]}" title="点击高亮同五行">${esc(br)}<small>${bWx}</small></button>
                  <div class="bz-hidden">${hidList.map(h => `<span class="bz-hid-row${selWx && h.tw === selWx ? ' root-lit' : ''}" style="--wc:${WX_COLOR[h.tw] || 'var(--text-muted)'}"><b class="bz-hid-s">${esc(h.ch)}</b><em class="bz-hid-g">${esc(h.god)}</em></span>`).join('')}</div>
                  <div class="bz-meta"><span class="bz-cs">${esc(p.dmCs)}</span><span class="bz-ny">${esc(p.nayin)}</span></div>
                </div>`;
              }).join('')}
            </div>
            ${drawArcs(branchArcs, true)}
          </div>
        </div>
        <div class="h-rail well-rail bz-dy-rail" aria-label="选择大运">
          ${b.daYunRows.map(r => `<button type="button" class="pill-btn${r.gz === dyGz ? ' active' : ''}" data-bzdy="${esc(r.gz)}">${esc(r.gz)} <small>${r.startYear}</small></button>`).join('')}
        </div>
        <div class="bz-wx-panel">
          <div class="wx-panel-head">
            <h4>五行分布</h4>
            <div class="seg-group" aria-label="五行分布口径">
              <button type="button" class="pill-btn${!showDynWx ? ' active' : ''}" data-bzwxmode="natal">原局</button>
              <button type="button" class="pill-btn${showDynWx ? ' active' : ''}" data-bzwxmode="all">含岁运</button>
            </div>
          </div>
          <div class="h-rail well-rail fit-rail" aria-label="五行算法切换">
            ${Object.entries(WX_ALGO_META).map(([k, m]) => `<button type="button" class="pill-btn${wxAlgo === k ? ' active' : ''}" data-bzwxalgo="${k}">${m.label}</button>`).join('')}
          </div>
          <p class="wx-algo-note">${WX_ALGO_META[wxAlgo].note}</p>
          <div class="wx-list">
          ${(() => {
            const maxPct = Math.max(35, ...natWx.map(v => v.pct), ...(showDynWx ? allWx.map(v => v.pct) : [0]));
            const fmtPct = (v) => (v > 0 && v < 1) ? '<1%' : `${Math.round(v)}%`;
            return natWx.map((x, i) => {
              const pNat = Math.round(x.pct);
              const pAll = Math.round(allWx[i].pct);
              const bothSub1 = (x.pct > 0 && x.pct < 1) && (allWx[i].pct > 0 && allWx[i].pct < 1);
              const delta = bothSub1 ? 0 : (pAll - pNat);
              const deltaHtml = delta > 0
                ? `<em class="wx-delta up">+${delta}%</em>`
                : (delta < 0 ? `<em class="wx-delta dn">${delta}%</em>` : '<em class="wx-delta eq">0%</em>');
              return `<button type="button" class="wx-cmp-row${selWx === x.w ? ' active' : ''}" data-bzwx="${x.w}" style="--wc:${WX_COLOR[x.w]}">
                <b class="wx-tag">${x.w}</b>
                <span class="wx-bars">
                  ${showDynWx
                    ? `<i class="nat" style="width:${(x.pct / maxPct) * 100}%"></i>
                       <i class="all" style="width:${(allWx[i].pct / maxPct) * 100}%"></i>`
                    : `<i class="all" style="width:${(x.pct / maxPct) * 100}%"></i>`}
                </span>
                <span class="wx-stat${showDynWx ? '' : ' is-nat'}">
                  ${showDynWx
                    ? `<span class="wx-old">${fmtPct(x.pct)}</span>${SVG_WX_ARR}<strong>${fmtPct(allWx[i].pct)}</strong>${deltaHtml}`
                    : `<strong>${x.pct > 0 && x.pct < 1 ? '<1%' : x.pct.toFixed(1) + '%'}</strong>`}
                </span>
              </button>`;
            }).join('');
          })()}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 6. QIZHENG 3-RING ASTROLABE + 0–106Y DONGWEI SCRUBBER + EN-YONG HIGHLIGHT
  // =========================================================================
  // Cut at the largest empty arc, so a cluster across 0° stays together.
  // Only the badges move. The actual longitude still drives the chart and readings.
  function placeQiZhengBodies(source, inner, outer) {
    const sorted = source.map(b => ({ ...b, angle:N(b.lon) })).sort((a,b) => a.angle - b.angle);
    const n = sorted.length;
    if (!n) return [];
    let cut = 0, widest = sorted[0].angle + 360 - sorted[n-1].angle;
    for (let i = 1; i < n; i++) {
      const gap = sorted[i].angle - sorted[i-1].angle;
      if (gap > widest) { widest = gap; cut = i; }
    }
    const bodies = sorted.slice(cut).concat(sorted.slice(0,cut));
    const angles = bodies.map((b,i) => b.angle + (i + cut >= n ? 360 : 0));
    const mid = (inner + outer) / 2;
    const clearance = 36; // two 14.5-unit disks, strokes and a visible gutter
    const crowd = 2 * Math.asin(clearance / (2 * mid)) * 180 / Math.PI;
    bodies.forEach((b,i) => {
      const prev = i > 0 && angles[i] - angles[i-1] < crowd;
      const next = i+1 < n && angles[i+1] - angles[i] < crowd;
      b.radius = prev ? (bodies[i-1].radius === outer ? inner : outer) : (next ? outer : mid);
    });

    // Non-neighbours may share a track. Enforce all chord lengths in both
    // directions around the circle, then average the two feasible placements.
    const gaps = bodies.map(({radius:r},i) => bodies.map(({radius:t},j) => {
      const cos = (r*r + t*t - clearance*clearance) / (2*r*t);
      return Math.acos(Math.min(1,cos)) * 180 / Math.PI - (j < i ? 360 : 0);
    }));
    const forward = angles.slice(), backward = angles.slice();
    for (let pass = 0; pass < n; pass++) {
      let moved = false;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const gap = gaps[i][j];
        if (forward[j] < forward[i]+gap) { forward[j] = forward[i]+gap; moved = true; }
        if (backward[i] > backward[j]-gap) { backward[i] = backward[j]-gap; moved = true; }
      }
      if (!moved) break;
    }
    bodies.forEach((b,i) => { b.dispLon = N((forward[i]+backward[i])/2); });
    return bodies;
  }

  function renderQiZhengInteractive(q, opts = {}) {
    const birthYr = opts.birthYear || 1991;
    const age = opts.age ?? Math.max(0, Math.min(106, (opts.focusYear || new Date().getFullYear()) - birthYr));
    const selBody = opts.selBody || null;

    const cx = 250, cy = 250;
    const R_XIU = 234, R_PAL = 200, R_STAR = 150, R_IN = 76;
    const BR = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
    const XIU_COL = { 木: 'var(--ok)', 火: 'var(--warn)', 土: 'var(--gold)', 金: 'var(--text-2)', 水: 'var(--blue)', 日: 'var(--gold)', 月: 'var(--blue)' };
    const toRad = lon => ((-90 - lon) * Math.PI) / 180;
    const pt = (r, lon) => [cx + r * Math.cos(toRad(lon)), cy + r * Math.sin(toRad(lon))];

    // Compute exact DongWei pointer longitude at `age`
    const actLim = q.dongWeiLimits.find(l => age >= l.startAge && age <= l.endAge) || q.dongWeiLimits[0];
    let limLon = actLim.startLon;
    if (actLim.endAge > actLim.startAge) {
      const frac = Math.max(0, Math.min(1, (age - actLim.startAge) / (actLim.endAge - actLim.startAge)));
      let span = actLim.endLon - actLim.startLon;
      if (span > 180) span -= 360;
      if (span < -180) span += 360;
      limLon = N(actLim.startLon + frac * span);
    }

    // Find bodies within 5° conjunction or opposition to DongWei pointer
    const hitBodies = q.bodies11.map(b => {
      const dConj = Math.abs(diff180(b.lon, limLon));
      const dOpp = Math.abs(diff180(b.lon, N(limLon + 180)));
      if (dConj <= 5) return { body: b, kind: '顶度', orb: dConj };
      if (dOpp <= 5) return { body: b, kind: '对冲', orb: dOpp };
      return null;
    }).filter(Boolean);

    let svg = `<svg viewBox="0 0 500 500" class="qz-svg" role="img" aria-label="七政四余动态洞微星盘">`;
    svg += `<defs>
      <linearGradient id="qz-casing" x1="18%" y1="4%" x2="82%" y2="96%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="58%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </linearGradient>
      <radialGradient id="qz-bezel" cx="35%" cy="25%" r="75%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="82%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </radialGradient>
      <radialGradient id="qz-well" cx="50%" cy="64%" r="62%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="72%" stop-color="var(--surface-2)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </radialGradient>
      <linearGradient id="qz-cap" x1="25%" y1="0%" x2="75%" y2="100%">
        <stop offset="0%" stop-color="var(--surface)"/>
        <stop offset="100%" stop-color="var(--surface-alt)"/>
      </linearGradient>
      <radialGradient id="qz-hit-cap" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="var(--hit-top)"/>
        <stop offset="100%" stop-color="var(--hit-bot)"/>
      </radialGradient>
      <linearGradient id="qz-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="500" y2="500">
        <stop offset="0%" stop-color="#f2c46d"/>
        <stop offset="100%" stop-color="#b9771c"/>
      </linearGradient>
      <filter id="qz-drop" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="1" stdDeviation="1.1" flood-color="#1e293b" flood-opacity="0.09"/>
      </filter>
    </defs>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_XIU + 6}" fill="url(#qz-casing)" stroke="var(--border-strong)" stroke-width="1"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_XIU + 4.9}" fill="none" stroke="var(--shine)" stroke-width="1.2" opacity="0.9"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_XIU}" fill="url(#qz-bezel)" stroke="var(--border-strong)" stroke-width="0.9"/>`;

    // 28 Precessed Mansions
    (q.mansions || []).forEach(m => {
      const a0 = m.startLon, w = (m.endLon - m.startLon + 360) % 360, am = (a0 + w / 2) % 360;
      const [x1, y1] = pt(R_PAL, a0), [x2, y2] = pt(R_XIU, a0);
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--border)" stroke-width="0.7"/>`;
      if (w >= 4) {
        const [tx, ty] = pt((R_XIU + R_PAL) / 2, am);
        svg += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="${XIU_COL[m.name[1]] || 'var(--text-muted)'}">${esc(m.name[0])}</text>`;
      }
    });

    svg += `<circle cx="${cx}" cy="${cy}" r="${R_PAL}" fill="url(#qz-bezel)" stroke="var(--border-strong)" stroke-width="1.2"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_STAR}" fill="url(#qz-well)" stroke="var(--border)" stroke-width="0.9"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${R_IN}" fill="var(--surface-2)" stroke="var(--border-strong)" stroke-width="1.1"/>`;

    // 12 Palaces
    let palaceLabels = '';
    for (let i = 0; i < 12; i++) {
      const a0 = i * 30, am = a0 + 15;
      const [x1, y1] = pt(R_IN, a0), [x2, y2] = pt(R_PAL, a0);
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--border-strong)" stroke-width="0.9"/>`;
      const row = q.palace12Rows.find(r => r.gong.startsWith(BR[i]));
      const hName = row ? row.house.split('（')[0] : '';
      const isLimPal = actLim.gong.startsWith(BR[i]);
      if (hName === '命宫' || isLimPal) {
        const [p1x, p1y] = pt(R_PAL, a0), [p2x, p2y] = pt(R_PAL, a0 + 30);
        const [p3x, p3y] = pt(R_STAR, a0 + 30), [p4x, p4y] = pt(R_STAR, a0);
        svg += `<path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} A ${R_PAL} ${R_PAL} 0 0 0 ${p2x.toFixed(1)} ${p2y.toFixed(1)} L ${p3x.toFixed(1)} ${p3y.toFixed(1)} A ${R_STAR} ${R_STAR} 0 0 1 ${p4x.toFixed(1)} ${p4y.toFixed(1)} Z"
          fill="${isLimPal ? 'rgba(212,135,44,0.22)' : 'rgba(107,101,230,0.14)'}"/>`;
      }
      const [rx, ry] = pt((R_PAL + R_STAR) / 2, am);
      palaceLabels += `<text x="${rx.toFixed(1)}" y="${(ry - 6).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" fill="var(--text)">${BR[i]}</text>`;
      palaceLabels += `<text x="${rx.toFixed(1)}" y="${(ry + 8).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" fill="var(--text-2)">${esc(hName.replace('宫', ''))}</text>`;
    }

    // Selected body trine & opposition chords
    if (selBody) {
      const sb = q.bodies11.find(x => x.short === selBody);
      if (sb) {
        for (const off of [120, 180, 240]) {
          const [x1, y1] = pt(R_IN, sb.lon), [x2, y2] = pt(R_IN, N(sb.lon + off));
          svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${off === 180 ? 'var(--warn)' : 'var(--ok)'}" stroke-width="1.6" stroke-dasharray="4,2"/>`;
        }
      }
    }

    // Glowing arcs from DongWei pointer to hit bodies (subtle dashed chords so center readout stays crisp)
    const [lx, ly] = pt(R_IN, limLon);
    for (const h of hitBodies) {
      const [bx, by] = pt(R_IN, h.body.lon);
      svg += `<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="var(--gold)" stroke-width="1.9" stroke-dasharray="5,3" opacity="0.65"/>`;
    }

    // Tapered golden DongWei pointer needle with luminous jewel tip
    const [nx, ny] = pt(R_PAL, limLon);
    svg += `<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="url(#qz-gold)" stroke-width="2.6" stroke-linecap="round"/>`;
    svg += `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="5.5" fill="url(#qz-gold)" stroke="var(--surface)" stroke-width="1.4" filter="url(#qz-drop)"/>`;

    // End the pointer before the mansion names and keep palace text above it.
    svg += `<g paint-order="stroke" stroke="var(--surface)" stroke-width="2" stroke-linejoin="round">${palaceLabels}</g>`;

    // Draw anchors on the nearest ring edge, beneath all interactive badges.
    const bodies = placeQiZhengBodies(q.bodies11, R_IN+18, R_STAR-19);
    svg += '<g pointer-events="none" aria-hidden="true">';
    for (const b of bodies) {
      const [ax,ay] = pt(b.radius === R_IN+18 ? R_IN : R_STAR, b.lon);
      const [px,py] = pt(b.radius, b.dispLon);
      const ink = selBody === b.short ? 'var(--accent)' : 'var(--text-2)';
      svg += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${ink}" stroke-width="1.2" opacity=".65"/>
        <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="1.8" fill="${ink}"/>`;
    }
    svg += '</g>';
    for (const b of bodies) {
      const [px, py] = pt(b.radius, b.dispLon);
      const isSel = selBody === b.short;
      const isHit = hitBodies.some(h => h.body.short === b.short);
      svg += `<g class="wheel-planet${isSel ? ' selected' : ''}" data-qzbody="${esc(b.short)}" role="button" tabindex="0">
        <title>${esc(b.name)} · ${esc(b.gongFmt)} · ${esc(b.xiuFmt)} · ${esc(b.huaYaoStr)}</title>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="14.5" fill="${isSel ? 'var(--accent)' : (isHit ? 'url(#qz-hit-cap)' : 'url(#qz-cap)')}" stroke="${isSel ? 'var(--accent)' : (isHit ? 'var(--gold)' : 'var(--border-strong)')}" stroke-width="${isSel || isHit ? 1.8 : 1}" filter="url(#qz-drop)"/>
        <text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="800" fill="${isSel ? '#fff' : 'var(--text)'}">${esc(b.short)}</text>
      </g>`;
    }

    // Raised porcelain center hub cap with subtle horological bezel ticks
    svg += `<circle cx="${cx}" cy="${cy}" r="58" fill="url(#qz-cap)" stroke="var(--border-strong)" stroke-width="1.2" filter="url(#qz-drop)"/>`;
    for (let d = 0; d < 360; d += 15) {
      const [t1x, t1y] = pt(54, d), [t2x, t2y] = pt(50.5, d);
      svg += `<line x1="${t1x.toFixed(1)}" y1="${t1y.toFixed(1)}" x2="${t2x.toFixed(1)}" y2="${t2y.toFixed(1)}" stroke="var(--primary)" stroke-width="0.9" opacity="0.22"/>`;
    }
    const hubGong = String(actLim.gong || '').split(' ')[0].replace(/[（(]([^）)]+)[）)]/, '·$1').split(/[（(]/)[0];
    svg += `<g class="qz-center-text" style="font-variant-numeric:tabular-nums">
      <text x="${cx}" y="${cy - 19}" text-anchor="middle" dominant-baseline="central" font-size="9.5" fill="var(--text-muted)">洞微行限 · ${age.toFixed(1)} 岁</text>
      <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="15.5" font-weight="800" fill="var(--gold)">${esc(actLim.house)}</text>
      <text x="${cx}" y="${cy + 19}" text-anchor="middle" dominant-baseline="central" font-size="10" fill="var(--text-2)">${esc(hubGong)} ${(limLon % 30).toFixed(1)}°</text>
    </g>`;
    svg += `</svg>`;

    const selObj = selBody ? q.bodies11.find(x => x.short === selBody) : null;
    const cleanQzName = (b) => {
      const m = { 罗: '罗睺', 计: '计都', 孛: '月孛', 气: '紫气', 日: '太阳', 月: '太阴', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星' };
      return m[b.short] || String(b.name || '').split(/\s+/)[0];
    };
    const qzNameParts = selObj ? String(selObj.name || '').trim().split(/\s+/) : [];
    const qzTitleMain = selObj ? cleanQzName(selObj) : '';
    const qzTitleSub = qzNameParts[1] && qzNameParts[1] !== qzTitleMain ? qzNameParts[1] : '';
    const qzHuaTags = selObj && selObj.huaYaoStr && selObj.huaYaoStr !== '—'
      ? selObj.huaYaoStr.split(/[;；]/).flatMap(seg => {
          const s = seg.trim();
          const m = s.match(/^([甲乙丙丁戊己庚辛壬癸]年化)(.+)$/);
          return m ? m[2].split('、').map(x => x.trim()).filter(Boolean) : [s];
        }).filter(Boolean)
      : [];

    return `
      <div class="qz-stage">
        <div class="qz-wheel-col">
          <div class="qz-svg-host">${svg}</div>
        </div>
        <div class="qz-ctrl-col">
          <div class="qz-slider-bar">
            <div class="qz-slider-head">
              <label>洞微限度 <strong class="qz-age-val">${Number(age).toFixed(1)} 岁</strong> <span class="qz-yr-val">（${birthYr + Math.floor(age)} 年）</span></label>
              <div class="qz-mini-steps">
                <button type="button" class="pill-btn sm" data-qzage-step="-1">−1 岁</button>
                <button type="button" class="pill-btn sm ghost" data-qzage-now>基准年</button>
                <button type="button" class="pill-btn sm" data-qzage-step="1">+1 岁</button>
              </div>
            </div>
            <input type="range" class="qz-age-slider" min="0" max="106" step="0.5" value="${age}" aria-label="拖动洞微年龄">
          </div>
          <div class="h-rail well-rail m-body-rail" aria-label="十一曜快选">
            <button type="button" class="pill-btn${!selBody ? ' active' : ''}" data-qzbody="">全部</button>
            ${q.bodies11.map(b => `<button type="button" class="pill-btn${selBody === b.short ? ' active' : ''}" data-qzbody="${esc(b.short)}">${esc(cleanQzName(b))} <small>${esc(b.shortGongFmt.split(" ")[0])}</small></button>`).join('')}
          </div>
        </div>
        <div class="qz-info-col">
          ${selObj ? `
            <div class="qz-box highlight">
              <div class="detail-head">
                <div class="detail-title">
                  <strong>${esc(qzTitleMain)}</strong>
                  ${qzTitleSub ? `<span class="detail-sub">${esc(qzTitleSub)}</span>` : ''}
                  <span class="badge${selObj.motion.includes('逆') ? ' warn' : ''}">${esc(selObj.motion.replace(/\s*[（(][^）)]*[）)]/, ''))}</span>
                </div>
                <button type="button" class="pill-btn sm ghost" data-qzbody="">清除</button>
              </div>
              <div class="detail-kv-stack">
                <div class="detail-kv cols-3">
                  <div><small>所在宫度</small><strong>${esc(selObj.gongFmt.replace(/(\d+°\d+['′])[\d.]+["″]?/, '$1'))}</strong></div>
                  <div><small>二十八宿</small><strong>${esc(selObj.xiuFmt.replace(/\s*[（(][^）)]*[）)]/, ''))}</strong></div>
                  <div><small>本命宫位</small><strong>${esc(selObj.houseStr)}</strong></div>
                </div>
                <div class="detail-kv cols-2">
                  <div><small>运行速度</small><strong>${esc(selObj.motion)}</strong></div>
                  <div><small>昼夜向背</small><strong>${esc(selObj.sectStr)}</strong></div>
                </div>
              </div>
              ${qzHuaTags.length ? `<div class="detail-sec"><small>神煞与化曜</small><div class="detail-tags">${qzHuaTags.map(t => `<span class="d-tag">${esc(t)}</span>`).join('')}</div></div>` : ''}
            </div>
          ` : ''}
          <div class="qz-box">
            <div class="detail-head">
              <div class="detail-title"><strong>${esc(actLim.step)} · ${esc(actLim.house)}</strong></div>
              <span class="badge gold">${esc(actLim.dateStr)}</span>
            </div>
            ${(() => {
              const gongClean = String(actLim.gong || '').replace(/[（(]([^）)]+)[）)]\s*[（(]([^）)]+)[）)]/, '·$1（$2）').replace(/[（(]/g, '（').replace(/[）)]/g, '）');
              const rateM = String(actLim.spanStr || '').match(/([\d.]+)°\/y/);
              const rateStr = rateM ? `${Number(rateM[1]).toFixed(2)}° / 年` : String(actLim.spanStr || '');
              const QZ_FULL = { 日: '太阳', 月: '太阴', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 罗: '罗睺', 计: '计都', 孛: '月孛', 气: '紫气', 真孛: '真月孛' };
              const expandQzTok = (s) => String(s || '').replace(/^(真孛|[日月水金火木土罗计孛气])(?=\s|\d|$)/, (_, k) => QZ_FULL[k] || k);
              const guardParts = String(actLim.guardOpp || '').split(/\s*[|｜]\s*/).map(s => s.trim()).filter(Boolean).map(seg => {
                const m = seg.match(/^(守|冲|三方)[:：]\s*(.+)$/);
                if (!m) return { lbl: '', cls: '', items: [expandQzTok(seg)] };
                const cls = m[1] === '冲' ? 'warn' : (m[1] === '守' ? 'gold' : 'good');
                const items = m[2].split(/[、,，]/).map(x => expandQzTok(x.trim())).filter(Boolean);
                return { lbl: m[1], cls, items };
              });
              return `
                <div class="detail-kv-stack">
                  <div class="detail-kv qz-lim-meta">
                    <div><small>行限宫位</small><strong>${esc(gongClean)}</strong></div>
                    <div><small>推进速率</small><strong>${esc(rateStr)}</strong></div>
                    <div><small>量天尺起止</small><strong>${esc(actLim.liangTianChi)}</strong></div>
                  </div>
                  ${guardParts.length ? `<div class="detail-kv">
                    <div>
                      <small>宫内守照</small>
                      <div class="qz-guard-rows">
                        ${guardParts.map(g => `<div class="qz-guard-row">
                          ${g.lbl ? `<span class="badge ${g.cls}">${esc(g.lbl)}</span>` : ''}
                          <div class="detail-tags">${g.items.map(it => `<span class="d-tag">${esc(it)}</span>`).join('')}</div>
                        </div>`).join('')}
                      </div>
                    </div>
                  </div>` : ''}
                </div>
              `;
            })()}
            ${hitBodies.length ? `
              <div class="detail-sec">
                <small>限度触发（±5°）</small>
                <div class="hit-list">
                  ${hitBodies.map(h => {
                    const gongShort = String(h.body.gongFmt || '').replace(/[（(][^）)]*[）)]/g, '').replace(/(\d+°\d+['′])[\d.]+["″]?/, '$1').trim();
                    const xiuShort = String(h.body.xiuFmt || '').split(' ')[0];
                    return `<div class="hit-row">
                      <span class="badge ${h.kind === '顶度' ? 'gold' : 'warn'}">${esc(h.kind)}</span>
                      <strong>${esc(cleanQzName(h.body))}</strong>
                      <span class="hit-sub">${esc(xiuShort)} · ${esc(gongShort)}</span>
                      <span class="hit-orb">${h.orb.toFixed(1)}°</span>
                    </div>`;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  global.AstroLabCharts = {
    vdName,
    vdNakCn,
    hasOuterTransitsCached,
    scanOuterTransitsFast,
    renderMultiSystemTimeline,
    renderWesternBiWheelSvg,
    renderWesternAspectMatrix,
    renderWesternSwimlane,
    renderVedicSquareChart,
    renderVedicShadbalaStack,
    renderVedicAvHeatmap,
    renderVedicDashaTree,
    renderZiWeiInteractive,
    renderBaZiInteractive,
    renderQiZhengInteractive,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
