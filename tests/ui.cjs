// Zero-dependency Headless Chrome UI Regression Test (CDP over --remote-debugging-pipe).
// Requires only local Chrome (no Playwright / npm packages needed).
// Verifies both index.html (desktop 1360px) and AstroLab.html (mobile 390px):
//   1) AI compact copy === real downloaded file
//   2) Unified civil-year policy (no birthday toggle) + Western target-moment inheritance
//   3) Archive copy === download + ZIP contains exact Western single MD
//   4) Direct first click after typing #lab-year triggers download for new year (no blur-eats-click)
//   5) Leap-day 2024-02-29 -> common year 2025 refreshes cleanly with zero page errors
//   6) Zero horizontal overflow & zero page errors
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('未找到本地 Chrome，可通过 CHROME_PATH 环境变量指定路径');
}

function launchCdp(chromePath, userDataDir) {
  const proc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-crash-reporter',
    '--disable-background-networking',
    '--disable-sync',
    '--no-first-run',
    `--user-data-dir=${userDataDir}`,
    '--remote-debugging-pipe',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  const tx = proc.stdio[3];
  const rx = proc.stdio[4];
  let seq = 0, rawBuf = Buffer.alloc(0);
  const pending = new Map();
  const listeners = new Map();

  rx.on('data', (chunk) => {
    rawBuf = Buffer.concat([rawBuf, chunk]);
    let nulIdx;
    while ((nulIdx = rawBuf.indexOf(0)) !== -1) {
      const part = rawBuf.subarray(0, nulIdx).toString('utf8');
      rawBuf = rawBuf.subarray(nulIdx + 1);
      if (!part) continue;
      const msg = JSON.parse(part);
      if (msg.id) {
        const p = pending.get(msg.id);
        if (p) {
          pending.delete(msg.id);
          if (msg.error) p.reject(new Error(`${msg.error.message} (${msg.error.code})`));
          else p.resolve(msg.result);
        }
      } else if (msg.method) {
        for (const fn of listeners.get(msg.method) || []) fn(msg.params, msg.sessionId);
      }
    }
  });

  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP timeout: ${method}`));
    }, 15000);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    tx.write(JSON.stringify(payload) + '\0');
  });

  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
    return () => listeners.get(method)?.delete(fn);
  };

  const close = () => new Promise((resolve) => {
    if (proc.exitCode !== null || proc.killed) return resolve();
    const tm = setTimeout(() => { try { proc.kill('SIGKILL'); } catch {} resolve(); }, 1500);
    proc.once('exit', () => { clearTimeout(tm); resolve(); });
    try { proc.kill('SIGTERM'); } catch { clearTimeout(tm); resolve(); }
  });

  return { proc, send, on, close };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runPage(cdp, file, width, dlDir) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p = {}) => cdp.send(m, p, sessionId);

  const errors = [];
  const offEx = cdp.on('Runtime.exceptionThrown', (params, sid) => {
    if (sid !== sessionId) return;
    const d = params.exceptionDetails;
    errors.push(d.exception?.description || d.text || 'Runtime error');
  });

  const downloads = [];
  let dlWaiter = null;
  const pendingDl = new Map();
  const offDlWill = cdp.on('Browser.downloadWillBegin', (p) => {
    pendingDl.set(p.guid, p.suggestedFilename);
  });
  const offDlProg = cdp.on('Browser.downloadProgress', (p) => {
    if (p.state === 'completed') {
      const name = pendingDl.get(p.guid) || '';
      downloads.push(name);
      if (dlWaiter) {
        const w = dlWaiter; dlWaiter = null;
        w.resolve({ filename: name, bytes: fs.readFileSync(path.join(dlDir, name)) });
      }
    }
  });

  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width, height: 860, deviceScaleFactor: width < 780 ? 2 : 1, mobile: width < 780,
    });
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow', downloadPath: dlDir, eventsEnabled: true,
    });
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.lastCopied = t; } } });`,
    });

    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };

    const waitFor = async (selector, timeoutMs = 10000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeoutMs) {
        if (await evalJs(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return;
        await sleep(50);
      }
      throw new Error(`Timeout waiting for ${selector}`);
    };

    // Real CDP mouse click (triggers genuine mousedown -> blur -> change -> mouseup -> click sequence!)
    const mouseClick = async (selector, textMatch = null) => {
      const box = await evalJs(`(() => {
        const list = [...document.querySelectorAll(${JSON.stringify(selector)})];
        const el = ${textMatch ? `list.find(x => (x.textContent || '').includes(${JSON.stringify(textMatch)}))` : 'list[0]'};
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
      })()`);
      assert(box && box.w > 0 && box.h > 0, `Element not clickable: ${selector} ${textMatch || ''}`);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await sleep(80);
    };

    const fillInput = async (selector, value, commit = true) => {
      await waitFor(selector);
      await evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        el.focus();
        el.value = ${JSON.stringify(value)};
        el.dispatchEvent(new Event('input', { bubbles: true }));
        ${commit ? "el.dispatchEvent(new Event('change', { bubbles: true })); el.blur();" : ''}
      })()`);
      await sleep(60);
    };

    const clickDownload = async (selector) => {
      const p = new Promise((resolve, reject) => {
        const tm = setTimeout(() => { dlWaiter = null; reject(new Error(`Download timeout: ${selector}`)); }, 12000);
        dlWaiter = { resolve: (v) => { clearTimeout(tm); resolve(v); } };
      });
      await mouseClick(selector);
      return await p;
    };

    // Navigate
    let loaded = false;
    const offLoad = cdp.on('Page.loadEventFired', (_, sid) => { if (sid === sessionId) loaded = true; });
    await send('Page.navigate', { url: pathToFileURL(path.join(root, file)).href });
    const tNav = Date.now();
    while (!loaded && Date.now() - tNav < 15000) await sleep(50);
    offLoad();
    await waitFor('input[name=name]');

    // 1. Enter sample chart & run without saving
    await fillInput('input[name=name]', 'sample');
    await fillInput('input[name=date]', '2000-06-18');
    await fillInput('input[name=time]', '15:25:01');
    await mouseClick('.cf-run-only');
    await waitFor('.lab-header #lab-ctx-bar:not([hidden]) [data-tab=export]');
    assert(await evalJs(`(()=>{
      const head=document.querySelector('.lab-header').getBoundingClientRect();
      const boxes=selectors=>selectors.map(s=>document.querySelector(s).getBoundingClientRect());
      const aligned=items=>items.every((r,i)=>r.width>0 && r.left>=0 && r.right<=innerWidth &&
        Math.abs((r.top+r.bottom-items[0].top-items[0].bottom)/2)<1 && (i===0 || r.left>=items[i-1].right));
      const top=boxes(['#lab-home','#lab-lib-open','#lab-theme']);
      const bottom=boxes(['[data-ctx-edit]','.ctx-export-btn','.ctx-today-btn','.lab-year-grp']).filter(r=>r.width);
      const nav=document.querySelector('.lab-tabs'),last=nav.lastElementChild;
      return aligned(top)&&aligned(bottom)&&bottom[0].top>=top[1].bottom&&bottom[0].bottom<head.bottom&&
        Math.abs(top[1].left-bottom.at(-1).left)<0.1 && nav.scrollWidth<=nav.clientWidth+1 &&
        last.dataset.tab==='compare' && last.textContent.trim()==='合盘';
    })()`),'Chart and year controls must share the second header row');
    const overflow = await evalJs('document.documentElement.scrollWidth - window.innerWidth');
    assert(overflow <= 1, `${file} ${width}px horizontal overflow: ${overflow}px`);

    // 2. AI compact copy === real downloaded file
    const waitForExportRelease = () => evalJs(`Promise.all(document.querySelector('.ctx-export-btn')
      .getAnimations().filter(a=>a.id==='lab-rebound').map(a=>a.finished)).then(()=>true)`);
    // A real mouse press must animate, not just change brightness.
    const point = await evalJs(`(()=>{
      const r=document.querySelector('.ctx-export-btn').getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    })()`);
    await send('Input.dispatchMouseEvent', {type:'mousePressed', ...point, button:'left', clickCount:1});
    const pressState = await evalJs(`(async ()=>{
      const btn=document.querySelector('.ctx-export-btn');
      const motion=btn.getAnimations().find(a=>a.animationName==='lab-press');
      if (motion) await motion.finished;
      return {pressed:btn.classList.contains('touch-pressed'),scale:getComputedStyle(btn).scale,
        reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
    })()`);
    assert(pressState.pressed && (pressState.reduced ? pressState.scale==='none' : +pressState.scale<=.96),
      'Primary mouse press feedback: '+JSON.stringify(pressState));
    await send('Input.dispatchMouseEvent', {type:'mouseReleased', ...point, button:'left', clickCount:1});
    await waitForExportRelease();
    assert(await evalJs(`getComputedStyle(document.querySelector('.ctx-export-btn')).scale==='none'`),
      'Release should restore normal size');
    assert(await evalJs(`(()=>{
      const get = selector => document.querySelector(selector);
      const mast = get('.lab-header'), tabs = get('.lab-tabs');
      if (getComputedStyle(mast).position!=='fixed' ||
          [mast,tabs].some(el=>getComputedStyle(el).touchAction.includes('pan-y'))) return false;
      const controls = ['.ctx-id-pill','.ctx-export-btn','[data-exp-copy=ai]','[data-exp-dl=ai]'].map(get);
      return controls.every(el=>{
        el.classList.add('touch-pressed');
        const style = getComputedStyle(el);
        const ok = style.filter==='brightness(0.9)' && style.opacity==='1';
        el.classList.remove('touch-pressed');
        return ok;
      });
    })()`), 'Keep navigation stationary and use the same press feedback for light and primary buttons');
    const thisYear = await evalJs('new Date().getFullYear()');
    await fillInput('#lab-year', String(thisYear+1), true);
    await waitFor('.ctx-today-btn:not([hidden])');
    await mouseClick('.ctx-today-btn');
    assert(await evalJs('document.querySelector(".ctx-today-btn").hidden && +document.querySelector("#lab-year").value===new Date().getFullYear()'), 'Hide reset at the current year');
    await fillInput('#lab-year', '2026', true);
    await mouseClick('[data-exp-copy=ai]');
    const aiDl = await clickDownload('[data-exp-dl=ai]');
    const aiCopied = await evalJs('window.lastCopied');
    assert.equal(aiDl.bytes.toString('utf8'), aiCopied, 'AI copy !== download');

    // 3. Western tab: no birthday button + set target date 2026-08-09 + read page annual range & target
    await mouseClick('[data-tab=western]');
    assert.equal(await evalJs('document.querySelectorAll("[data-wperiod=birthday]").length'), 0, 'Birthday button must be removed');
    await mouseClick('[data-woverlay=transit]');
    assert.equal(await evalJs('document.querySelector("#w-target-date").value'), '');
    await fillInput('#w-target-date', '2026-08-09', true);
    assert.equal(await evalJs('new Set([...document.querySelectorAll(".wheel-planet.outer circle")].map(el=>el.getAttribute("stroke"))).size'),10);
    await mouseClick('[data-ann-toggle=western]');
    await waitFor('[data-ann-sec]');
    await mouseClick('[data-ann-sec]', '区间与目标星位');
    await sleep(450);
    assert(await evalJs(`(()=>{
      const rail=document.querySelector('.ann-sec-rail'),btn=rail.querySelector('button.active');
      const pos=btn.getBoundingClientRect(),root=rail.getBoundingClientRect();
      const goal=rail.scrollLeft+pos.left-root.left-rail.clientLeft+(pos.width-rail.clientWidth)/2;
      const expected=Math.max(0,Math.min(goal,rail.scrollWidth-rail.clientWidth));
      const count=document.querySelector('.ann-head-btn .card-count');
      return Math.abs(rail.scrollLeft-expected)<1 && count.textContent.includes('/'+rail.querySelectorAll('button').length+' 节');
    })()`),'Selected chapter centered and numbered in the header');
    const annText = await evalJs('document.querySelector(".ann-card")?.innerText || ""');
    const pageTarget = annText.match(/目标时刻 [0-9: -]+/)?.[0];
    const pageRange = annText.match(/公历年 \d{4}-.{36}/)?.[0];
    assert(pageTarget?.includes('2026-08-09'), `Page target missing 2026-08-09: ${pageTarget}`);

    // 4. Export Western single: verify range & target moment match page 1:1
    await mouseClick('[data-tab=export]');
    await waitFor('[data-exp-annual]');
    const westDl = await clickDownload('[data-exp-single=western]');
    const westTxt = westDl.bytes.toString('utf8');
    const fileRange = westTxt.match(/(?:生日年|公历年) \d{4}-.{36}/)?.[0];
    const fileTarget = westTxt.match(/目标时刻 [0-9: -]+/)?.[0];
    assert.equal(fileRange, pageRange, 'Western single range mismatch');
    assert.equal(fileTarget, pageTarget, 'Western single target mismatch');

    // 5. Two independent sets of switches, independent AI report and matching ZIP members.
    const stable = await evalJs(`(()=>{
      const a=document.querySelector('[data-exp-annual]'), d=document.querySelector('[data-exp-daily]');
      const pos=()=>Array.from(document.querySelectorAll('.export-lab button'),el=>{
        const r=el.getBoundingClientRect();return [r.x,r.y,r.width].join(',');
      }).join('|');
      const before=pos();
      if(!a.checked||d.checked||document.querySelectorAll('.export-lab input').length!==4)return false;
      a.click(); if(a.checked||d.checked||pos()!==before)return false;
      const sa=document.querySelector('.exp-systems [data-exp-annual]'),sd=document.querySelector('.exp-systems [data-exp-daily]');
      if(!sa.checked||sd.checked)return false;
      sd.click(); if(a.checked||d.checked||!sa.checked||!sd.checked)return false;
      sa.click(); if(sa.checked||sd.checked)return false;
      sa.click();
      d.click(); if(!a.checked||!d.checked||pos()!==before)return false;
      a.click(); if(a.checked||d.checked||pos()!==before)return false;
      a.click(); return a.checked&&!d.checked&&a.isConnected&&pos()===before;
    })()`);
    assert(stable, 'Global toggles must preserve button positions and valid combinations');
    await mouseClick('.exp-systems [data-exp-daily]');
    await mouseClick('[data-exp-copy=ai]');
    assert.equal(await evalJs('window.lastCopied'),aiCopied,'Global scopes changed the AI report');
    const dailyWest = await clickDownload('[data-exp-single=western]');
    assert(dailyWest.filename.endsWith('_日级.md')&&dailyWest.bytes.toString('utf8').includes('行运 · 九星换座'));
    // Single-system detail remains on while the merged archive and ZIP stay annual.
    await mouseClick('[data-exp-copy=archive]');
    const mergedDl = await clickDownload('[data-exp-dl=archive]');
    assert.equal(mergedDl.bytes.toString('utf8'), await evalJs('window.lastCopied'), 'Archive copy !== download');
    const zipDl = await clickDownload('[data-exp-zip]');
    assert(zipDl.bytes.includes(Buffer.from(zipDl.filename.slice(0,-4)+'/'+westDl.filename)), 'ZIP member must match the Western download name');
    assert(zipDl.bytes.includes(Buffer.from(westTxt, 'utf8')), 'ZIP must contain exact Western single MD');

    await mouseClick('.exp-systems [data-exp-daily]');

    // 6. Type #lab-year 2024 WITHOUT blurring/Tab, immediately real-mouse-click download once
    const beforeCount = downloads.length;
    await fillInput('#lab-year', '2024', false);
    const dl2024 = await clickDownload('[data-exp-dl=archive]');
    assert.equal(downloads.length, beforeCount + 1, 'First click after typing year must trigger download');
    assert(dl2024.filename.includes('_2024_'), `Expected 2024 filename, got ${dl2024.filename}`);

    // 7. Cross-year target date (2027-08-09 17:43 under 2026) must stay consistent between page annual reader & single download
    await fillInput('#lab-year', '2026', true);
    await mouseClick('[data-tab=western]');
    await mouseClick('[data-woverlay=transit]');
    await fillInput('#w-target-date', '2027-08-09', true);
    await fillInput('#w-target-time', '17:43', true);
    const annCross = await evalJs('document.querySelector(".ann-card")?.innerText || ""');
    const annCrossTarget = annCross.match(/目标时刻 (\d{4}-\d\d-\d\d \d\d:\d\d)/)?.[1];
    await mouseClick('[data-tab=export]');
    const westCrossDl = await clickDownload('[data-exp-single=western]');
    const fileCrossTarget = westCrossDl.bytes.toString('utf8').match(/目标时刻 (\d{4}-\d\d-\d\d \d\d:\d\d)/)?.[1];
    assert.equal(fileCrossTarget, '2027-08-09 17:43');
    assert(westCrossDl.filename.includes('_2027_'));
    assert.match(westCrossDl.bytes.toString('utf8'), /2027-08-09 17:43:00 取样（所选目标）/);
    assert.equal(fileCrossTarget, annCrossTarget, `Cross-year target mismatch: page=${annCrossTarget}, file=${fileCrossTarget}`);

    // 8. Leap-day 2024-02-29 17:43 -> typing 2025 in export tab updates hint live AND keeps 17:43 on download
    await fillInput('#lab-year', '2024', true);
    await mouseClick('[data-tab=western]');
    await fillInput('#w-target-date', '2024-02-29', true);
    await mouseClick('[data-tab=export]');
    await fillInput('#lab-year', '2025', false);
    const liveHint = await evalJs('document.querySelector("[data-west-target]")?.textContent?.trim() || ""');
    const west25Dl = await clickDownload('[data-exp-single=western]');
    const file25Target = west25Dl.bytes.toString('utf8').match(/目标时刻 (\d{4}-\d\d-\d\d \d\d:\d\d)/)?.[1];
    assert.equal(file25Target, '2025-02-28 17:43', `Leap-day clamp failed: ${file25Target}`);
    assert.equal(liveHint, '2025-02-28 17:43', `Live export hint stale: ${liveHint}`);

    // 9. Empty target date + step button must not throw Invalid time value
    await mouseClick('[data-tab=western]');
    await fillInput('#w-target-date', '', true);
    const errBeforeStep = errors.length;
    await mouseClick('[data-wshift="7"]');
    await sleep(150);
    assert.equal(errors.length, errBeforeStep, `Empty date step threw: ${errors.join('; ')}`);

    // 10. Date-step endpoints (1800-01-01 / 2200-12-31) must clamp cleanly without wrap-around
    for (const [ymd, sel, expected] of [
      ['2024-01-31', '[data-wshift-mo="1"]', '2024-02-29'],
      ['2025-03-31', '[data-wshift-mo="-1"]', '2025-02-28'],
      ['2200-12-31', '[data-wshift="7"]', '2200-12-31'],
      ['2200-12-31', '[data-wshift-mo="1"]', '2200-12-31'],
      ['1800-01-01', '[data-wshift="-7"]', '1800-01-01'],
      ['1800-01-01', '[data-wshift-mo="-1"]', '1800-01-01'],
    ]) {
      await fillInput('#w-target-date', ymd, true);
      await mouseClick(sel);
      const got = await evalJs('document.querySelector("#w-target-date")?.value || ""');
      assert.equal(got, expected, `Date step clamp failed: ${ymd} ${sel} -> ${got}, expected ${expected}`);
    }

    // 11. Round-5 UI consistency: (a) 11:05 ±5m overview sensitivity === export 0.2; (b) 2000-01-09 BaZi 2001 handover segments & 2105 beyond-9th-DaYun
    await mouseClick('[data-ctx-edit]');
    await waitFor('input[name=date]');
    await fillInput('input[name=date]', '2000-01-01', true);
    await fillInput('input[name=time]', '11:05:00', true);
    await mouseClick('[data-cf-gender=M]');
    await mouseClick('.cf-toggle-coords');
    await fillInput('input[name=lat]', '35', true);
    await fillInput('input[name=lon]', '120', true);
    await mouseClick('.cf-toggle-unc');
    await mouseClick('[data-cf-unc="5"]');
    await mouseClick('.cf-run-only');
    await mouseClick('[data-tab=overview]');
    await waitFor('.sens-card');
    assert(await evalJs(`document.querySelector('.sens-card .ann-head-btn .card-count')?.textContent===document.querySelectorAll('.sens-cut-btn').length+' 个节点'`));
    const sensText = await evalJs('document.querySelector(".sens-card")?.innerText || ""');
    assert(sensText.includes('±5 分钟'), `Overview sensitivity should open at ±5m, got: ${sensText.slice(0, 120)}`);
    assert(sensText.includes('戊午') && sensText.includes('11:03:07'), `Overview sensitivity must show 戊午 center and 11:03:07 cut: ${sensText.slice(0, 300)}`);
    assert(sensText.includes('庚午'), 'Overview sensitivity must show 庚午 ZiWei center');
    assert(await evalJs(`(()=>{
      const rail=document.querySelector('.sens-range'),box=rail.getBoundingClientRect();
      const opts=[...rail.querySelectorAll('button')].map(e=>e.getBoundingClientRect());
      return opts.every(r=>Math.abs(r.width-opts[0].width)<0.1 && Math.abs(r.top+r.bottom-box.top-box.bottom)<0.1)&&
        Math.abs(opts[0].left-box.left-(box.right-opts.at(-1).right))<0.1;
    })()`),'Sensitivity selector must have balanced insets and equal segments');

    await mouseClick('.sens-card .ann-head-btn');
    assert(await evalJs(`!!document.querySelector('.sens-card.is-closed [aria-expanded=false]')`));
    await mouseClick('.sens-card .ann-head-btn');
    await waitFor('.sens-card .sens-slider');
    await mouseClick('[data-ctx-edit]');
    await waitFor('input[name=date]');
    await fillInput('input[name=date]', '2000-01-09', true);
    await fillInput('input[name=time]', '12:00:00', true);
    await mouseClick('.cf-toggle-unc');
    await mouseClick('[data-cf-unc="0"]');
    await mouseClick('.cf-run-only');
    await mouseClick('[data-tab=bazi]');
    await fillInput('#lab-year', '2001', true);
    await waitFor('[data-bzseg="0"]');
    const segBtns = await evalJs('[...document.querySelectorAll("[data-bzseg]")].map(b => b.getAttribute("aria-label"))');
    assert.equal(segBtns.length, 3, `Expected 3 real BaZi segments in 2001, got: ${JSON.stringify(segBtns)}`);
    assert(segBtns[0].includes('童限 / 庚辰') && segBtns[1].includes('丙子 / 庚辰') && segBtns[2].includes('丙子 / 辛巳'), `Unexpected 2001 segments: ${JSON.stringify(segBtns)}`);
    // All segments belong to the year, even if the board initially selects the last one.
    await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const inspectYearDeck = async (id,n) => {
      const result = await evalJs(`(()=>{
        const deck=document.querySelector('[data-smart-id="${id}"]');
        deck.open=true;
        const q=s=>deck.querySelector(s), area=q('.st-scroll'), locate=q('[data-st-locate]');
        const items=[...deck.querySelectorAll('.row-focus')];
        const bar=q('.st-toolbar'),box=el=>el.getBoundingClientRect();
        const first=box(q('.st-search')),last=box(locate);
        if (items.length!==${n} || Math.abs(first.left-box(q('.deck-title')).left)>1 ||
            Math.abs(last.right-box(bar).right)>1 || [...bar.children].some(el=>el.offsetHeight!==36 ||
            el.scrollWidth>el.clientWidth+1)) return 'year records or controls';
        const head=q('thead').offsetHeight;
        const span=box(items.at(-1)).bottom-box(items[0]).top;
        const fits=span<=area.clientHeight-head;
        area.scrollTop=area.scrollHeight;
        for(let i=0;i<=items.length;i++) {
          locate.click();
          const target=items[fits?0:i%items.length];
          const top=box(target).top-box(area).top-area.clientTop-head;
          if (top< -1 || top>5 && area.scrollTop+area.clientHeight<area.scrollHeight-1)
            return 'missed year segment '+i;
          if (fits && box(items.at(-1)).bottom>box(area).top+area.clientTop+area.clientHeight+1)
            return 'missed end of year';
        }
        const input=q('.st-search');
        input.value='无匹配记录';input.dispatchEvent(new Event('input'));
        if (!locate.disabled) return 'filtered year should disable locator';
        input.value='';input.dispatchEvent(new Event('input'));
        return locate.disabled?'year locator did not recover':'ok';
      })()`);
      assert.equal(result,'ok',id+': '+result);
    };
    await inspectYearDeck('bz-ln',3);
    await mouseClick('[data-tab=ziwei]');
    await inspectYearDeck('zw-ln',1);
    await mouseClick('[data-tab=western]');
    await inspectYearDeck('w-prof-21',2);
    await mouseClick('[data-tab=bazi]');
    await send('Emulation.setEmulatedMedia', {features:[]});
    await mouseClick('[data-bzseg="0"]');
    const col0Text = await evalJs('[...document.querySelectorAll(".bz-col")].map(c => c.innerText.replace(/\\s+/g, "")).join("|")');
    assert(col0Text.includes('庚金辰土') && !col0Text.includes('辛金巳火') && !col0Text.includes('大运'), `Segment 0 must show 童限 + 庚辰 without 辛巳: ${col0Text}`);

    await fillInput('#lab-year', '2105', true);
    await sleep(100);
    const b2105 = await evalJs('document.querySelector(".bz-card-head")?.innerText + "||" + [...document.querySelectorAll(".bz-col-head")].map(c => c.textContent.trim()).join(",")');
    assert(b2105.includes('超出九运') && !b2105.includes('大运'), `Year 2105 must show 超出九运 without fallback DaYun: ${b2105}`);

    assert(await evalJs(`(()=>{
      const deck=document.querySelector('[data-smart-id=bz-ln]'),count=deck.querySelector('summary .st-count');
      if (!count || deck.querySelector('.deck-body .st-count')) return false;
      deck.open=false;
      if(count.offsetWidth) return false;
      deck.open=true;
      const n=deck.querySelectorAll('tbody tr').length;
      const search=deck.querySelector('.st-search');
      search.value='无匹配记录'; search.dispatchEvent(new Event('input'));
      if (!count.offsetWidth || count.textContent!=='0 / '+n+' 条') return false;
      search.value=''; search.dispatchEvent(new Event('input'));
      return count.textContent===n+' 条';
    })()`),'Show table count in the expanded header only and update when filtering');

    // 12. Compare button toggles back to previous tab (bazi) on second click and hides single-chart ctx-bar; Export persists ctx-bar DOM (no flash)
    await mouseClick('[data-tab=compare]');
    await sleep(80);
    assert.equal(await evalJs('document.querySelector("[data-tab=compare]")?.classList.contains("active")'), true, 'Compare tab should activate');
    assert.equal(await evalJs('document.querySelector("#lab-ctx-bar")?.hidden'), true, 'Compare tab must hide single-chart ctx-bar (name/export/year)');
    await mouseClick('[data-tab=compare]');
    await sleep(80);
    assert.equal(await evalJs('document.querySelector("[data-tab=bazi]")?.classList.contains("active")'), true, 'Second click on Compare must return to previous tab (bazi)');
    assert.equal(await evalJs('document.querySelector("#lab-ctx-bar")?.hidden'), false, 'Returning from Compare must restore ctx-bar');
    await evalJs('window.__expBtnRef = document.querySelector(".ctx-export-btn")');
    await mouseClick('[data-tab=export]');
    await waitForExportRelease();
    assert.equal(await evalJs('document.querySelector(".ctx-export-btn") === window.__expBtnRef'), true, 'Export button DOM node must persist across clicks without flashing/recreating');
    assert.equal(await evalJs('document.querySelector(".ctx-export-btn")?.classList.contains("active")'), false, 'Export button must NOT show selected active class');
    const expLayout=await evalJs(`(()=>{
      const rows=[...document.querySelectorAll('.exp-sys-row')];
      const archive=[...document.querySelectorAll('.exp-archive .exp-actions button')];
      const widths=archive.map(el=>el.getBoundingClientRect().width);
      const heights=rows.map(el=>el.getBoundingClientRect().height);
      return archive.map(el=>el.textContent.trim()).join('|')==='复制 MD|导出 MD|分系 ZIP' &&
        archive.every(el=>el.querySelector('svg').getBoundingClientRect().width>0 && el.scrollWidth<=el.clientWidth+1) &&
        Math.max(...widths)-Math.min(...widths)<1 && Math.max(...heights)-Math.min(...heights)<1 &&
        rows.length===5 && rows.every(row=>{
        const buttons=row.querySelectorAll('button');
        if(buttons.length!==2 || row.querySelector('input'))return false;
        const [copy,download]=Array.from(buttons,b=>b.getBoundingClientRect());
        return copy.right<=download.left && copy.top===download.top && download.right<=innerWidth;
      }) && document.querySelectorAll('.exp-archive [role=switch]').length===2 &&
        document.documentElement.scrollWidth<=innerWidth+1;
    })()`);
    assert(expLayout,'Expected five flat rows with copy and download actions and two archive switches');

    // Replay historical breakpoints from both directions on the same live page.
    if (width < 780) {
      let prev;
      const seen = new Map();
      const widths = [320,321,359,360,373,374,375,376,390,510,779,780,781,782,879,880,881,882,1120];
      for (const w of [...widths, ...widths.slice().reverse()]) {
        await send('Emulation.setDeviceMetricsOverride', {width:w, height:860, deviceScaleFactor:2, mobile:true});
        const sizes = await evalJs(`(()=>{
          const box=s=>document.querySelector(s).getBoundingClientRect();
          const name=document.querySelector('.ctx-name-row strong'), original=name.textContent;
          const tag=document.querySelector('.ctx-temp-tag'),reset=document.querySelector('.ctx-today-btn');
          const saved=[tag.hidden,reset.hidden];
          const results=[];
          for (const temp of [false,true]) for (const current of [false,true]) for (const text of ['abc','王子安','A'.repeat(80)]) {
            name.textContent=text;
            tag.hidden=!temp;
            reset.hidden=current;
            const pill=box('.ctx-id-pill'),lib=box('#lab-lib-open'),year=box('.lab-year-grp');
            const exp=box('.ctx-export-btn'),today=box('.ctx-today-btn'),nav=document.querySelector('.lab-tabs');
            if (Math.abs(lib.left-year.left)>.25 || pill.right>exp.left || exp.right>(today.width ? today.left : year.left) ||
                today.right>year.left || year.right>innerWidth || nav.scrollWidth>nav.clientWidth+1 ||
                text.length===3 && name.scrollWidth>name.clientWidth+1) throw new Error('Header overflow at '+innerWidth);
            const gap = parseFloat(getComputedStyle(document.querySelector('.ctx-bar')).columnGap);
            const spare=(today.width ? today.left : year.left)-exp.right-gap;
            const inset=name.getBoundingClientRect().left-pill.left;
            const savedShortName=current && !temp && text==='abc';
            if ((spare>0.25 || savedShortName) && (name.scrollWidth>name.clientWidth+1 ||
                Math.abs(inset-16)>0.1 || Math.abs(exp.width-78)>0.1 || (!current && Math.abs(today.width-47)>0.1)))
              throw new Error('Controls compressed while there is still room at '+innerWidth);
            results.push([pill.width,pill.left,exp.left,exp.width,year.left,box('.lab-header').height]);
          }
          [tag.hidden,reset.hidden]=saved;
          name.textContent=original;
          return results;
        })()`);
        if (prev && Math.abs(prev.w-w)===1) sizes.forEach((r,i)=>r.forEach((x,j)=>
          assert(Math.abs(x-prev.sizes[i][j])<=1.05,'Header jump at '+w+'px')));
        if (seen.has(w)) assert.deepEqual(sizes,seen.get(w),'Directional layout change at '+w+'px');
        seen.set(w,sizes);
        prev={w,sizes};
      }
    }

    assert.deepEqual(errors, [], `${file} ${width}px page errors: ${errors.join('; ')}`);
    console.log(`[OK] Headless Chrome UI passed: ${file} (${width}px) · ${downloads.length} downloads verified`);
  } finally {
    offEx(); offDlWill(); offDlProg();
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

(async () => {
  const chromePath = findChrome();
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'astrolab-ui-'));
  const userDataDir = path.join(tmpBase, 'profile');
  const dlDir = path.join(tmpBase, 'downloads');
  fs.mkdirSync(dlDir, { recursive: true });

  const cdp = launchCdp(chromePath, userDataDir);
  try {
    const ver = await cdp.send('Browser.getVersion');
    console.log(`Using ${ver.product}`);
    await runPage(cdp, 'index.html', 1360, dlDir);
    await runPage(cdp, 'AstroLab.html', 390, dlDir);
    console.log('ALL HEADLESS CHROME UI CHECKS PASSED');
  } finally {
    await cdp.close();
    fs.rmSync(tmpBase, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
