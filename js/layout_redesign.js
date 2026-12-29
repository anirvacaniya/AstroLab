/* AstroLab Experimental Layout & Smart Data Deck Engine
 * - Progressive disclosure: Bento KPI Strip -> Visual Instrument -> Collapsible SmartTable Deck
 * - Zero-dependency SmartTable: instant keyword search, facet filter pills, column sorting
 * - Objective Glossary Popover for astrological terms
 * - Dual-Chart Side-by-Side Comparison View
 * - Export Lab (live speed & size benchmark + preview of Full Archive / AI Compact / JSON)
 */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Strictly objective, structured help documentation for every module & instrument
  const HELP_DOCS = {
    overview: {
      kicker: '五系总览 · 基本介绍',
      title: '五系运限共振轴',
      intro: '将印度占星（恒星黄道）、西方占星（回归黄道）、四柱八字（真太阳时与节气）、紫微斗数（阴历定局）与七政四余（实测二十八宿）五套体系的长期大运放在同一条 0–90 岁时间轴上，方便在同一公历年份横向对照各体系的周期切换。',
      guide: [
        '直接左右滑动五系时间轴轨道，中央固定红线所指即为当前年份，顶部岁数与下方五系交会清单实时同步刷新。',
        '点击任意彩色大运块或顶部年份步进（‹ / ›），时间轴会自动平滑滑至该年份对准中线。',
        '点击左栏体系名或下方任意一行交会摘要，即可直达对应体系的完整交互排盘页。',
      ],
      terms: [
        ['真太阳时', '按出生地经度与均时差修正后的当地太阳时间，用于八字、印占与七政等历算基准。'],
        ['印占大运', 'Vimshottari 120 年星宿大运，按出生月亮所在月宿与余限起算。'],
        ['西占法达', 'Firdaria 75 年古典主副星周期，昼生从太阳起、夜生从月亮起。'],
        ['八字大运', '按月柱干支与性别顺逆排布，每步约 10 年，与流年共同作用原局。'],
        ['紫微大限', '由命宫起按五行局定起运岁数，每十年行经十二宫之一。'],
        ['七政洞微', '洞微百六限从命宫逆行十二宫，按固定限年推进并检视过境顶度。'],
      ],
    },
    vedic_varga: {
      kicker: '印度占星 · 基本介绍',
      title: '双分盘联动',
      intro: '印度占星（Jyotish）采用恒星黄道（本工具默认 Lahiri 岁差），以 D-1 本命盘（Rashi）观察基础格局，并配合 D-9 九分盘（Navamsha）等 21 种分盘检视星体深层状态与细分领域。',
      guide: [
        '手机端可左右滑动或点顶部开关切换「D-1 本命」与对比分盘；下拉选择任意分盘（如 D-9、D-10）会自动切至该分盘。',
        '点击盘内任意星体芯片（如 土、木），双盘会同步高亮该星落宫，并用金框标出其 Graha Drishti（行星照射宫位）。',
        '盘下可自由切换南印（星座固定）/ 北印（宫位固定）盘式，以及叠加 Arudha、特殊上升点与 SAV 热力底色。',
      ],
      terms: [
        ['Vargottama', '星体在 D-1 本命盘与 D-9 九分盘落入同一星座，传统上视为状态稳固。'],
        ['↑ / ★ / ↓', '星体尊贵状态速记：↑ 耀升（Exalted）、★ 入庙（Own Sign）、↓ 落陷（Debilitated）。'],
        ['Arudha (AL/UL)', '显像宫：由本宫数至宫主星落宫的宫距，再由宫主星同向再数相同宫距（遇本宫或对宫取第十宫）。'],
        ['特殊点 (SL/HL/GL)', '分别对应 Sree Lagna（吉祥上升）、Hora Lagna（时辰上升）、Ghatika Lagna（刻上升）。'],
      ],
    },
    vedic_shadbala: {
      kicker: '印度占星 · 力量体系',
      title: 'Shadbala 六力量化分析',
      intro: 'Shadbala 是古典印度占星用来客观量化七曜（日月水金火木土）综合强度的六维评分体系，单位为 Virupa，60 Virupa 折合 1 Rupa。',
      guide: [
        '彩色堆叠条按六种分力比例构成，右侧显示总 Rupa 与相对古典最低标准的达标百分比（≥100% 达标，≥120% 偏强）。',
        '点击任一行星条，可联动高亮上方双分盘中该行星的落宫与照射宫位。',
        '顶部可切换「古法」（对齐 JHora 古典口径）与「现代」两套计算口径。',
      ],
      terms: [
        ['位置力 Sthana', '基于星座尊贵、分盘落位、角 / 续 / 果宫与度数位置所得力量。'],
        ['方向力 Dig', '行星落入其最契合方位角宫（如木 / 水在东一宫、日 / 火在南十宫）所得力量。'],
        ['时间力 Kala', '依据昼夜、月相（Paksha）、年月日时主星等时间因素所得力量。'],
        ['运动力 Chesta', '外行星与内行星依据逆行、留或视运动速度所得力量（日月采用特定算法）。'],
        ['自然 / 相位力', '自然力（Naisargika）为七曜固有亮度排序；相位力（Drik）由吉凶星照射加减而成。'],
      ],
    },
    vedic_av: {
      kicker: '印度占星 · 点阵体系',
      title: 'Ashtakavarga 八分法热力矩阵',
      intro: '八分法（Ashtakavarga）统计七曜与上升彼此在十二星座中投射的吉点（Bindu，0 或 1 分），用于评估各星座的先天承载力与行运过境基准。',
      guide: [
        '每一行代表单颗星的 BAV（0–8 分）：绿色高亮表示 ≥5 分偏强，红色表示 ≤2 分偏弱。',
        '最底行 SAV 为七曜求和（十二星座总分恒为 337 分）：≥31 分标绿为高分宫，≤24 分标红为低分宫。',
        '手机端可横向滑动查看全部十二星座，左侧星体名列保持固定；末尾 Pinda 为净缩后的综合权重分。',
      ],
      terms: [
        ['BAV', 'Bhinnashtakavarga，单颗行星对十二星座各自的 0–8 分分布。'],
        ['SAV', 'Sarvashtakavarga，七曜 BAV 逐宫累加的总分，均值约 28 分 / 宫，总和恒为 337 分。'],
        ['Sodhya Pinda', '经过三方缩减（Trikona）与同主缩减（Ekadhipatya）后乘以星座与星体系数得到的净分。'],
      ],
    },
    vedic_dasha: {
      kicker: '印度占星 · 运限体系',
      title: 'Dasha 多体系三级大运',
      intro: 'Dasha 将人生划分为按星体或星座轮转的层级时间段（MD 大运 → AD 次限 → PD 三限）。本模块整合了 9 套古典与流派大运体系，点击即可逐级下钻展开。',
      guide: [
        '在下拉框中切换大运体系（默认 Vimshottari 120 年，亦含 Kalachakra 时轮、Narayana、Sudasa、Drigdasa、Chara 等）。',
        '横向滑动顶部大运条（MD）点击任一阶段，下方自动展开对应次限（AD）；再点任一次限即可查看三限（PD）。',
        '金框标记代表当前基准年份所处的活跃运限阶段。',
      ],
      terms: [
        ['MD / AD / PD', 'Mahadasha（大运）、Antardasha（次限 / 小运）、Pratyantardasha（三限 / 流月级）。'],
        ['Sade Sati', '土星行运经过本命月亮前后共三宫（十二、一、二宫）的周期，约 7.5 年，分初入、顶峰、尾声三段。'],
        ['Kalachakra', '时轮大运，依据出生月亮所在星宿足（108 足）区分顺行 Savya 与逆行 Apasavya 周期。'],
      ],
    },
    western_wheel: {
      kicker: '西方占星 · 基本介绍',
      title: '西占交互星盘与相位',
      intro: '采用回归黄道与 Placidus 分宫制（同时提供整宫对照），直观呈现本命星体落座、四轴与主相位，并可实时叠加行运、太阳返照、次限与太阳弧双环。',
      guide: [
        '日返和月返需要选择返照地。可点「采用出生地」，也可搜索城市或输入坐标。未指定时，年度专题只列回归时刻。',
        '选择行运、次限或太阳弧后，设置日期即可查看双环。清空日期后，西占年度专题仍保留全年事件，省去单日推运盘。',
        '点击星盘星体或盘下星体胶囊，可单独锁定该星的相位网、显示古典定位星虚线箭头，并在盘下弹出精确度分秒速览卡。',
        '展开「相位筛选」可开关合 / 拱 / 六合 / 刑 / 冲五种主相位并实时拖动容许度滑杆；下方相位列表按容许度从小到大排序。',
      ],
      terms: [
        ['合 / 六合 / 拱', '0° 合相（能量聚焦）、60° 六合与 120° 拱相（传统归为和谐相位）。'],
        ['刑 / 冲', '90° 刑相与 180° 冲相（传统归为张力 / 紧张相位）。'],
        ['容许度 Orb', '两星实际夹角与标准相位角度的允许偏差，数值越小表示相位越精确紧密。'],
        ['太阳返照 / 次限 / 太阳弧', '太阳返照为每年太阳回到本命同度时刻；次限按出生后 1 天对应 1 年；太阳弧按太阳推进弧度平移全盘。'],
      ],
    },
    western_transits: {
      kicker: '西方占星 · 中长期推运',
      title: '外行星行运重点窗口',
      intro: '扫描基准年前后各 10 年（共 21 年）内，木星、土星、天王星、海王星、冥王星对本命太阳、月亮、上升与中天形成 ±1° 精确主相位的所有窗口。',
      guide: [
        '上方 21 年堆叠柱按颜色分层显示每年外行星事件数量，一眼定位共振密集年份；点击任意一年柱子即可切换明细（手机端可左右滑动浏览全部年份）。',
        '中间行星胶囊可按木、土、天、海、冥单独过滤当年事件。',
        '每张卡片列出过境行星、相位与目标点、进入与离开 ±1° 容许度的窗口期，以及精确正相日期（逆行可能触发 3 次精确）。',
      ],
      terms: [
        ['±1° 重点窗口', '外行星移动较慢，进入目标 ±1° 区间往往持续数周至数月，是观察阶段性节奏的核心窗口。'],
        ['精确正相日期', '行运行星与本命点黄经差恰好等于 0°/90°/120°/180° 的日期；因外行星逆行可能多次回扫。'],
      ],
    },
    bazi: {
      kicker: '四柱八字 · 基本介绍',
      title: '动态六柱与冲合关系',
      intro: '依据出生地真太阳时与节气交节时刻排定年、月、日、时四柱，并在同屏拼入所选大运（第 5 柱）与基准流年（第 6 柱），实时计算六柱间的天干地支互动与五行消长。',
      guide: [
        '遇到交运年，标题右侧的日期是每段的起点。点击日期可切换立春或交运前后的大运与流年。',
        '横滑六柱盘下方的大运条切换不同 10 年大运，六柱干支、上方天干弧线、下方地支弧线与五行分布实时重算。',
        '点击任意天干、地支或下方五行行，会在六柱及地支藏干中高亮同五行字，直观检视「通根透干」。',
        '下方「流年推演」支持关键词搜索，或按冲、合、刑 / 穿、伏吟一键筛选特定年份。',
      ],
      terms: [
        ['通根透干', '天干五行在地支藏干（本气 / 中气 / 余气）中有同类支撑称通根；地支藏干显露于天干称透干。'],
        ['天干五合 / 相冲', '五合：甲己、乙庚、丙辛、丁壬、戊癸；相冲：甲庚、乙辛、丙壬、丁癸。'],
        ['地支六合 / 冲 / 害', '六合（如子丑、寅亥）、六冲（如子午、卯酉）、六害 / 穿（如子未、丑午），弧线绿色为合、红色为冲、金色虚线为害。'],
        ['五行原局 vs 含岁运', '浅色短条为原局四柱 8 字五行分布，深色条为叠加当前大运与流年共 12 字后的变化。'],
      ],
    },
    ziwei: {
      kicker: '紫微斗数 · 基本介绍',
      title: '紫微十二宫与飞星盘',
      intro: '以阴历出生时间定五行局与十二宫（4×4 盘面），一屏呈现各宫主星庙旺、辅曜、大限岁数，并支持以任意宫位为起点绘制宫干四化飞星曲线与三方四正联动。',
      guide: [
        '点击盘面任意宫位（或横滑上方十二宫快选条），绿框标出三方四正，彩色曲线画出该宫天干飞出的禄(绿) / 权(紫) / 科(蓝) / 忌(红)及忌冲对宫虚线。',
        '中宫可切换飞线。再次点击选中宫位回到本命盘。身、因表示身宫、来因宫，大、流表示大限命宫和流年命宫。辅曜旁的加号表示还有其他辅曜。',
        '盘下方展示当前宫位完整星曜明细，点击「禄 / 权 / 科 / 忌」按钮可继续以落宫为起点接力追踪飞星链路（如禄转忌）。',
        '右上角「叠盘」开关可叠加显示基准年对应的大限命宫（蓝标）与流年命宫（金标）。',
      ],
      terms: [
        ['三方四正', '本宫、对宫（迁移位）及三合宫（差四、八宫），构成观察该宫事务的核心联动组。'],
        ['生年四化 vs 宫干飞化', '星名旁的实色标记为生年四化。选宫后下方的彩色标记表示该宫天干触发的飞化，带「自」表示自化。'],
        ['禄转忌 / 忌冲', '由 A 宫化禄入 B 宫，再点 B 宫看其化忌落入 C 宫即“禄转忌”；化忌落宫会用虚线直冲其正对宫位。'],
      ],
    },
    qizheng: {
      kicker: '七政四余 · 基本介绍',
      title: '二十八宿星盘与洞微行限',
      intro: '七政四余是中国古典实测天文占星术：盘面由外向内依次为含岁差的二十八宿、十二地支宫位（配命财官等十二人事宫）及十一曜（日月金木水火土七政 + 罗计孛气四余）。',
      guide: [
        '拖动 0–106 岁洞微滑块（或点 −1 / 今年 / +1）移动金色限度指针，指针扫过星体 ±5° 内会自动标出「顶度」或「对冲」。',
        '星体靠近时，圆徽会向内外交错排开。沿细线找到的小圆点标记星体的实际黄经。',
        '点击星盘上的十一曜圆徽或下方快选胶囊，会画出该星的三方（绿虚线）与对冲（红虚线）照射，并展开其宿度、顺逆与化曜详情。',
      ],
      terms: [
        ['洞微量天尺', '洞微百六限从命宫起逆行十二宫，按各宫固定年限匀速推进，用于推算各年龄的限度落点。'],
        ['顶度 / 对冲', '洞微限度指针行至某星 ±5° 范围内称顶度（同度触发），行至其正对面 180° ±5° 称对冲。'],
        ['四余', '罗睺（北交点）、计都（南交点）、月孛（月球远地点）、紫气（传统虚星）。'],
        ['化曜', '依生年干支推演的科名、文星、魁星、官星、禄神、喜神、爵星等职司星体。'],
      ],
    },
    compare: {
      kicker: '合盘对比 · 基本介绍',
      title: '合盘与紧密相位',
      intro: '任选两份命例同屏对照印占、西占、八字、紫微、七政的核心结构，并自动计算两盘西占十颗主行星之间容许度 ≤3° 的紧密跨盘相位。',
      guide: [
        '在顶部选择盘 A 与盘 B，点击右侧双向箭头按钮可一键互换两盘角色。',
        '下方「西占紧密跨盘相位」默认按容许度由小到大排列，可按合相、刑 / 冲、拱 / 六合快速筛选。',
      ],
      terms: [
        ['跨盘紧密相位', '仅筛取盘 A 与盘 B 行星夹角误差 ≤3° 的主相位（合 / 六合 / 刑 / 拱 / 冲），过滤松散噪音。'],
      ],
    },
    export: {
      kicker: '离线导出 · 基本介绍',
      title: '命盘档案导出',
      intro: '所有排盘与文档生成均在本地浏览器离线完成，不上传任何数据。提供「AI 精炼档案」与「完整归档」两档导出方案，支持一键复制、下载 Markdown 或五系打包 ZIP。',
      guide: [
        '「AI 精炼档案」把五个体系的出生盘、主要运势周期和重要日期汇总成一份文档。西占部分还列出所选年份前后各十年的次限变化，例如月亮何时换星座、进入本命盘的下一宫。',
        '完整归档与单系导出始终含本命和全周期。完整归档控制合并文档和分系 ZIP。单系导出的五行共用另一组独立开关。开启日级会同时开启年度，关闭年度会同时关闭日级。',
      ],
      terms: [
        ['YAML Frontmatter', '位于 Markdown 顶部的结构化元数据块，包含姓名、真太阳时、经纬度与推运窗口，便于 AI 准确读取基础信息。'],
      ],
    },
  };

  // Backward-compatible flat lookup for any legacy single-term references
  const GLOSSARY = Object.fromEntries(
    Object.entries(HELP_DOCS).map(([k, doc]) => [k, doc.intro])
  );
  GLOSSARY.SadeSati = HELP_DOCS.vedic_dasha.terms[1][1];
  GLOSSARY.Vargottama = HELP_DOCS.vedic_varga.terms[0][1];
  GLOSSARY.Arudha = HELP_DOCS.vedic_varga.terms[2][1];
  GLOSSARY.Shadbala = HELP_DOCS.vedic_shadbala.intro;
  GLOSSARY.Ashtakavarga = HELP_DOCS.vedic_av.intro;
  GLOSSARY['禄转忌'] = HELP_DOCS.ziwei.terms[2][1];
  GLOSSARY['通根透干'] = HELP_DOCS.bazi.terms[0][1];
  GLOSSARY['洞微量天尺'] = HELP_DOCS.qizheng.terms[0][1];

  const SVG_INFO = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.7 5.7a2.4 2.4 0 0 1 4.6.8c0 1.4-2.3 1.7-2.3 3"/><circle cx="8" cy="12.2" r=".9" fill="currentColor" stroke="none"/></svg>';

  function helpBtn(key, label) {
    if (!HELP_DOCS[key]) return '';
    const title = label || '查看说明';
    return `<button type="button" class="help-btn" data-help="${esc(key)}" aria-label="${esc(title)}" title="${esc(title)}">${SVG_INFO}</button>`;
  }

  function renderHelpBody(key) {
    const doc = HELP_DOCS[key];
    if (!doc) return `<p class="gl-intro">${esc(GLOSSARY[key] || '')}</p>`;
    return `
      <p class="gl-intro">${esc(doc.intro)}</p>
      ${doc.guide?.length ? `
        <div class="gl-sec">
          <h4>怎么看与怎么用</h4>
          <ul class="gl-list">${doc.guide.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${doc.terms?.length ? `
        <div class="gl-sec">
          <h4>关键术语速查</h4>
          <dl class="gl-dl">${doc.terms.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        </div>
      ` : ''}
    `;
  }

  function termBadge(term) {
    if (HELP_DOCS[term]) return helpBtn(term);
    if (!GLOSSARY[term]) return esc(term);
    return `<button type="button" class="term-btn" data-term="${esc(term)}">${esc(term)}<i>?</i></button>`;
  }

  const BENTO_ICONS = {
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.2v5l3.2 1.8"/></svg>',
    vedic: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 4l16 16M20 4 4 20M12 4l8 8-8 8-8-8Z"/></svg>',
    west: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2"/></svg>',
    bazi: '<svg viewBox="0 0 24 24"><path d="M5 4v16M9.7 4v16M14.3 4v16M19 4v16M3 10h18M3 15h18"/></svg>',
    ziwei: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/></svg>',
    qizheng: '<svg viewBox="0 0 24 24"><path d="M16.5 15.5A6.5 6.5 0 0 1 8.5 7.5a6.5 6.5 0 1 0 8 8Z"/><path d="M16.5 5v3M15 6.5h3"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M18.8 14.2a7.2 7.2 0 0 1-9-9 7.5 7.5 0 1 0 9 9Z"/></svg>',
    asc: '<svg viewBox="0 0 24 24"><path d="M3.5 16h17M7.8 16a4.2 4.2 0 0 1 8.4 0M12 6v4.2m0-4.2-2.4 2.4M12 6l2.4 2.4"/></svg>',
    mc: '<svg viewBox="0 0 24 24"><path d="M12 4v15.5M6.8 9 12 4l5.2 5M5 19.5h14"/></svg>',
    cycle: '<svg viewBox="0 0 24 24"><path d="M18.6 12a6.6 6.6 0 1 1-1.9-4.7"/><path d="M18.6 4.5v3.6H15"/></svg>',
    bar: '<svg viewBox="0 0 24 24"><path d="M5.5 18.5v-6M12 18.5v-12M18.5 18.5v-9"/></svg>',
    void: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" stroke-dasharray="3.5 3"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/></svg>',
  };

  function renderBentoStrip(items) {
    return `<div class="bento-wrap">
      <div class="bento-strip" data-swipe-deck>${items.map(([k, v, sub, meta]) => {
        const m = meta || {};
        const badgeStyle = m.color ? ` style="--bc:${m.color}"` : '';
        const iconHtml = m.seal
          ? `<span class="bento-mark is-seal"${badgeStyle}>${esc(m.seal)}</span>`
          : (m.icon && BENTO_ICONS[m.icon] ? `<span class="bento-mark"${badgeStyle}>${BENTO_ICONS[m.icon]}</span>` : '');
        return `<div class="bento-item${iconHtml ? ' has-mark' : ''}">
          ${iconHtml}
          <div class="bento-txt">
            <small>${esc(k)}</small>
            <strong>${esc(v)}</strong>
            ${sub ? `<span>${esc(sub)}</span>` : ''}
          </div>
        </div>`;
      }).join('')}</div>
      <div class="swipe-dots" aria-hidden="true">${items.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>
    </div>`;
  }

  const SVG_CHEV = '<svg class="chev-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  const SVG_SWAP = '<svg class="swap-svg" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7h12m0 0-3-3m3 3-3 3M16 13H4m0 0 3-3m-3 3 3 3"/></svg>';

  function renderSmartTable(id, title, headers, rows, opts = {}) {
    const facets = opts.facets || [];
    const open = opts.open !== false;
    const term = opts.term ? termBadge(opts.term) : '';
    return `
      <details class="smart-deck" ${open ? 'open' : ''} data-smart-id="${esc(id)}">
        <summary>
          <div class="deck-title"><strong>${esc(title)}</strong>${term}</div>
          <span class="badge card-count st-count" aria-live="polite">${rows.length} 条</span>
          <span class="deck-chevron">${SVG_CHEV}</span>
        </summary>
        <div class="deck-body">
          ${rows.length > 6 ? `
            <div class="st-toolbar">
              <input type="search" class="st-search" placeholder="筛选关键词…" aria-label="筛选 ${esc(title)}">
              ${facets.length ? `<div class="h-rail well-rail st-facets" aria-label="快捷筛选">
                <button type="button" class="pill-btn active" data-st-facet="">全部</button>
                ${facets.map(f => `<button type="button" class="pill-btn" data-st-facet="${esc(f.pattern)}">${esc(f.label)}</button>`).join('')}
              </div>` : ''}
              ${rows.some(r=>r.focus) ? '<button type="button" class="pill-btn" data-st-locate>定位基准年</button>' : ''}
            </div>
          ` : ''}
          <div class="st-scroll">
            <table class="st-table">
              <thead><tr>${headers.map((h, i) => `<th data-st-sort="${i}" role="button" tabindex="0">${esc(h)}</th>`).join('')}</tr></thead>
              <tbody>
                ${rows.map(r => {
                  const cells = Array.isArray(r) ? r : r.cells;
                  const focus = !Array.isArray(r) && r.focus;
                  const cellRaw = (c) => (c && typeof c === 'object' && 'raw' in c) ? String(c.raw) : String(c == null ? '' : c);
                  const cellHtml = (c) => (c && typeof c === 'object' && 'html' in c) ? c.html : esc(c);
                  const raw = cells.map(cellRaw).join(' ').replace(/<[^>]+>/g, '');
                  return `<tr class="${focus ? 'row-focus' : ''}" data-st-raw="${esc(raw)}">${cells.map((c, ci) => `<td data-label="${esc(headers[ci] || '')}" data-sort-val="${esc(cellRaw(c))}">${cellHtml(c)}</td>`).join('')}</tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    `;
  }

  function captureTables(root) {
    const state = new Map();
    root.querySelectorAll('.smart-deck').forEach(deck => {
      const sorted = deck.querySelector('[data-sort-dir]');
      const scroll = deck.querySelector('.st-scroll');
      state.set(deck.dataset.smartId, {
        open:deck.open, query:deck.querySelector('.st-search')?.value || '',
        facet:deck.querySelector('[data-st-facet].active')?.dataset.stFacet,
        col:sorted?.dataset.stSort, dir:sorted?.dataset.sortDir,
        top:scroll?.scrollTop || 0, left:scroll?.scrollLeft || 0
      });
    });
    return state;
  }

  function bindSmartTables(container,previous) {
    container.querySelectorAll('.smart-deck').forEach(deck => {
      const saved = previous && previous.get(deck.dataset.smartId);
      if (saved) deck.open = saved.open;
      const search = deck.querySelector('.st-search');
      if (saved && search) search.value = saved.query;
      const locate = deck.querySelector('[data-st-locate]');
      const scroll = deck.querySelector('.st-scroll');
      const facets = [...deck.querySelectorAll('[data-st-facet]')];
      if (saved?.facet && facets.some(b=>b.dataset.stFacet===saved.facet))
        facets.forEach(b=>b.classList.toggle('active', b.dataset.stFacet===saved.facet));
      const countEl = deck.querySelector('.st-count');
      const tbody = deck.querySelector('tbody');
      if (!tbody) return;
      const allRows = [...tbody.querySelectorAll('tr')];
      let activeFacet = deck.querySelector('[data-st-facet].active')?.dataset.stFacet || '';
      // Keep the whole year together. For tall or separately sorted cards,
      // subsequent presses visit the remaining visible records in display order.
      let lastLocated = null;
      locate?.addEventListener('click', () => {
        const rows = [...tbody.querySelectorAll('.row-focus:not([hidden])')];
        if (!rows.length || !scroll) return;
        const head = scroll.querySelector('thead')?.offsetHeight || 0;
        const top = scroll.getBoundingClientRect().top + scroll.clientTop + head;
        const span = rows.at(-1).getBoundingClientRect().bottom - rows[0].getBoundingClientRect().top;
        const space = scroll.clientHeight - head;
        const together = span <= space;
        const row = together ? rows[0] : rows[(rows.indexOf(lastLocated)+1) % rows.length];
        lastLocated = together ? null : row;
        const inset = together ? Math.min(4, (space-span)/2) : 4;
        const rect = row.getBoundingClientRect();
        const dy = rect.top - top - inset;
        const target = Math.max(0, Math.min(scroll.scrollHeight-scroll.clientHeight, scroll.scrollTop+dy));
        const behavior = reduceMotion() || Math.abs(dy)>scroll.clientHeight*2 ? 'instant' : 'smooth';
        // If the table starts near the bottom of the screen, reveal the
        // result without pushing the locator behind the sticky header.
        const button = locate.getBoundingClientRect();
        const nav = document.querySelector('.lab-tabs');
        const bottom = nav && getComputedStyle(nav).position==='fixed' ? nav.getBoundingClientRect().top : innerHeight;
        const mast = document.querySelector('.lab-header')?.getBoundingClientRect().bottom || 0;
        const end = rect.top + scroll.scrollTop - target + (together ? span : rect.height);
        const shift = Math.min(end-bottom+8, button.top-mast-8);
        scroll.scrollTo({top:target, behavior});
        if (button.top < bottom && shift > 1) global.scrollBy({top:shift, behavior});
      });
      scroll?.addEventListener('wheel', () => { lastLocated=null; }, {passive:true});
      scroll?.addEventListener('touchmove', () => { lastLocated=null; }, {passive:true});

      const applyFilter = () => {
        lastLocated = null;
        const q = (search?.value || '').trim().toLowerCase();
        const re = activeFacet ? new RegExp(activeFacet, 'i') : null;
        let shown = 0;
        for (const tr of allRows) {
          const text = (tr.dataset.stRaw || '').toLowerCase();
          const ok = (!q || text.includes(q)) && (!re || re.test(tr.dataset.stRaw || ''));
          tr.hidden = !ok;
          if (ok) shown++;
        }
        if (locate) locate.disabled = !tbody.querySelector('.row-focus:not([hidden])');
        if (scroll) scroll.scrollTop = 0;
        if (countEl) countEl.textContent = shown === allRows.length ? `${shown} 条` : `${shown} / ${allRows.length} 条`;
      };

      if (search) search.addEventListener('input', () => { if (scroll) scroll.style.minHeight = ''; applyFilter(); });
      const facetRail = deck.querySelector('.st-facets');
      deck.querySelectorAll('[data-st-facet]').forEach(btn => {
        btn.addEventListener('click', () => {
          const prev = readRail(facetRail);
          activeFacet = btn.dataset.stFacet;
          deck.querySelectorAll('[data-st-facet]').forEach(b => b.classList.toggle('active', b === btn));
          const min = activeFacet === 'all' && !search?.value ? 0 : visibleHeight(scroll);
          if (scroll) scroll.style.minHeight = '';
          applyFilter();
          if (scroll && min > 0) scroll.style.minHeight = min + 'px';
          syncRail(facetRail, prev);
        });
      });

      // Column sorting
      let sortCol = -1, sortAsc = true;
      const ths = [...deck.querySelectorAll('th[data-st-sort]')];
      ths.forEach(th => {
        th.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); }
        });
        th.addEventListener('click', () => {
          lastLocated = null;
          const col = Number(th.dataset.stSort);
          sortAsc = sortCol === col ? !sortAsc : true;
          sortCol = col;
          ths.forEach(x => { delete x.dataset.sortDir; });
          th.dataset.sortDir = sortAsc ? 'asc' : 'desc';
          const sorted = [...allRows].sort((a, b) => {
            const av = a.children[col]?.textContent.trim() || '';
            const bv = b.children[col]?.textContent.trim() || '';
            const an = parseFloat(av), bn = parseFloat(bv);
            if (!Number.isNaN(an) && !Number.isNaN(bn) && /^\s*[-+]?\d/.test(av) && /^\s*[-+]?\d/.test(bv)) {
              if (an!==bn) return sortAsc ? an - bn : bn - an;
            }
            return sortAsc ? av.localeCompare(bv, 'zh-CN') : bv.localeCompare(av, 'zh-CN');
          });
          sorted.forEach(tr => tbody.appendChild(tr));

          if (scroll) scroll.scrollTop = 0;
        });
      });
      if (saved) {
        if (activeFacet || saved.query) applyFilter();
        if (saved.col!=null && ths[saved.col]) {
          sortCol = Number(saved.col);
          sortAsc = saved.dir === 'desc';
          ths[sortCol].click();
        }
        if (scroll && saved.open) {
          scroll.scrollTop = saved.top;
          scroll.scrollLeft = saved.left;
        }
      }
    });
  }

  function renderDualCompare(dataA, dataB, presets, idxA, idxB) {
    const picker = (slot, cur, placeholder) => `<select data-cmp-slot="${slot}" aria-label="选择命例 ${slot}">
      ${placeholder ? `<option value="-1" ${cur < 0 ? 'selected' : ''}>${placeholder}</option>` : ''}
      ${presets.map((p, i) => {
        const pi = p.input || p;
        return `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(p.name)} (${pi.year}-${String(pi.month).padStart(2, '0')}-${String(pi.day).padStart(2, '0')})</option>`;
      }).join('')}
    </select>`;

    if (!dataB) {
      return `
        <div class="lab-card">
          <div class="lab-card-head">
            <div>
              <h3>合盘 ${helpBtn('compare', '合盘说明')}</h3>
              <p class="lab-sub">五系结构并排 · 西占紧密跨盘相位（≤3°）</p>
            </div>
          </div>
          <div class="cmp-bar">
            <label class="cmp-field"><span>盘 A</span>${picker('a', idxA, '')}</label>
            <button type="button" class="pill-btn cmp-swap" data-cmp-swap disabled aria-label="对调盘 A 与盘 B" title="对调 A / B">${SVG_SWAP}</button>
            <label class="cmp-field"><span>盘 B</span>${picker('b', idxB, '请选择')}</label>
          </div>
          <div class="cmp-empty-prompt">请选择盘 B，查看合盘</div>
        </div>
      `;
    }

    const C = global.AstroLabCharts;
    const stripSec = (s) => String(s || '').replace(/(\d+°\d+['′])[\d.]+["″]?/g, '$1').trim();
    const stripEnName = (s) => String(s || '').replace(/^[A-Za-z]+\s+/, '').trim();
    const rowCmp = [
      ['印占上升 / 月宿', `${stripSec(dataA.vedic.d1Rows[0].lahFmt)} · ${C?.vdNakCn ? C.vdNakCn(dataA.vedic.astro.moonNakJh) : dataA.vedic.astro.moonNakJh}`, `${stripSec(dataB.vedic.d1Rows[0].lahFmt)} · ${C?.vdNakCn ? C.vdNakCn(dataB.vedic.astro.moonNakJh) : dataB.vedic.astro.moonNakJh}`],
      ['印占六力最强星', ...[dataA, dataB].map(d => {
        const best = Object.entries(d.vedic.shadbalaJhora).sort((a, b) => b[1].ratio - a[1].ratio)[0];
        const cn = C?.vdName ? C.vdName(best[0]) : best[0];
        return `${cn}（${best[1].rupas.toFixed(2)} 卢帕 · ${(best[1].ratio * 100).toFixed(0)}%）`;
      })],
      ['西占日 / 月 / 上升', `${stripSec(dataA.western.planetRows[0].degFmt)} / ${stripSec(dataA.western.planetRows[1].degFmt)} / ${stripSec(dataA.western.angleRows[0].degFmt)}`, `${stripSec(dataB.western.planetRows[0].degFmt)} / ${stripSec(dataB.western.planetRows[1].degFmt)} / ${stripSec(dataB.western.angleRows[0].degFmt)}`],
      ['八字四柱', dataA.bazi.pillars.slice(0, 4).map(p => p.gz).join(' '), dataB.bazi.pillars.slice(0, 4).map(p => p.gz).join(' ')],
      ['紫微命宫 / 五行局', `${String(dataA.ziwei.meta.mingGong || '').replace(/[[\]]/g, '')} · ${dataA.ziwei.meta.bureauName}`, `${String(dataB.ziwei.meta.mingGong || '').replace(/[[\]]/g, '')} · ${dataB.ziwei.meta.bureauName}`],
      ['七政立命 / 安身', `${stripSec(dataA.qizheng.meta.mingGong.split('（')[0])} · ${stripSec(dataA.qizheng.meta.shenTaiYin.split('（')[0])}`, `${stripSec(dataB.qizheng.meta.mingGong.split('（')[0])} · ${stripSec(dataB.qizheng.meta.shenTaiYin.split('（')[0])}`],
    ];

    // Cross-chart synastry major aspects (A planets vs B planets, orb <= 3°) — reuse porcelain badges & plush orb bars!
    const synAspects = [];
    const ASP = [[0, '合', 'gold', 'var(--gold)'], [60, '六合', 'blue', 'var(--blue)'], [90, '刑', 'warn', 'var(--warn)'], [120, '拱', 'good', 'var(--ok)'], [180, '冲', 'warn', 'var(--warn)']];
    const pLon = (r) => {
      const m = String(r.degFmt).match(/(\S+)\s+(\d+)°(\d+)'/);
      if (!m) return 0;
      const si = ['白羊','金牛','双子','巨蟹','狮子','处女','天秤','天蝎','射手','摩羯','水瓶','双鱼'].indexOf(m[1].replace('座',''));
      return (si >= 0 ? si * 30 : 0) + Number(m[2]) + Number(m[3]) / 60;
    };
    const aPl = dataA.western.planetRows.slice(0, 10);
    const bPl = dataB.western.planetRows.slice(0, 10);
    for (const pa of aPl) {
      for (const pb of bPl) {
        let d = Math.abs(((pLon(pa) - pLon(pb)) % 360 + 540) % 360 - 180);
        for (const [deg, name, cls, col] of ASP) {
          const orb = Math.abs(d - deg);
          if (orb <= 3.0) {
            const pct = Math.max(14, Math.round((1 - orb / 3.2) * 100));
            synAspects.push({
              type: name,
              orb,
              cells: [
                stripEnName(pa.name),
                { raw: name, html: `<span class="badge ${cls} asp-type">${name}</span>` },
                stripEnName(pb.name),
                { raw: orb.toFixed(2) + '°', html: `<span class="st-orb-cell" style="--ac:${col}"><strong>${orb.toFixed(2)}°</strong><span class="asp-meter"><i style="width:${pct}%"></i></span></span>` },
              ],
            });
            break;
          }
        }
      }
    }
    synAspects.sort((x, y) => x.orb - y.orb);

    const hardN = synAspects.filter(a => a.type === '刑' || a.type === '冲').length;
    const conjN = synAspects.filter(a => a.type === '合').length;
    const trineN = synAspects.filter(a => a.type === '拱').length;
    const sextN = synAspects.filter(a => a.type === '六合').length;

    return `
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>合盘 ${helpBtn('compare', '合盘说明')}</h3>
            <p class="lab-sub">五系结构并排 · 西占紧密跨盘相位（≤3°）</p>
          </div>
          <div class="cmp-stats">
            <span class="badge gold">合 ${conjN}</span>
            <span class="badge good">拱 ${trineN}</span>
            <span class="badge blue">六合 ${sextN}</span>
            <span class="badge warn">刑 / 冲 ${hardN}</span>
          </div>
        </div>
        <div class="cmp-bar">
          <label class="cmp-field"><span>盘 A</span>${picker('a', idxA)}</label>
          <button type="button" class="pill-btn cmp-swap" data-cmp-swap aria-label="对调盘 A 与盘 B" title="对调 A / B">${SVG_SWAP}</button>
          <label class="cmp-field"><span>盘 B</span>${picker('b', idxB, '请选择')}</label>
        </div>
        ${renderSmartTable('cmp-core', '五系核心结构', ['维度', `盘 A · ${dataA.input.name}`, `盘 B · ${dataB.input.name}`], rowCmp, { open: true })}
        ${renderSmartTable('cmp-syn', '西占紧密跨盘相位（≤3°）', [`盘 A`, '相位', `盘 B`, '容许度'], synAspects.map(x => x.cells), {
          open: true,
          facets: [{ label: '合相', pattern: '合' }, { label: '刑 / 冲', pattern: '刑|冲' }, { label: '拱 / 六合', pattern: '拱|六合' }],
        })}
      </div>
    `;
  }

  const SVG_COPY = '<svg class="icon" style="width:15px;height:15px" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const SVG_DL = '<svg class="icon" style="width:15px;height:15px" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';
  const SVG_ZIP = '<svg class="icon" style="width:15px;height:15px" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M13 7h2m0 3h2m-4 3h2"/><rect x="14" y="16" width="2" height="1" rx=".5"/></svg>';

  const exportSystems = [
    ['vedic','印度占星','vedic','#7c5ce6'],
    ['western','西方占星','west','#2b7de9'],
    ['bazi','四柱八字','bazi','#d4872c'],
    ['ziwei','紫微斗数','ziwei','#d14b6a'],
    ['qizheng','七政四余','qizheng','#229972'],
  ];

  function renderExportLab(opts) {
    const controls = (scope, label) => `
      <div class="exp-controls" role="group" data-exp-scope="${scope}" aria-label="${label}范围">
        <label><span>年度专题</span>
          <input type="checkbox" role="switch" data-exp-annual ${opts[scope].annual?'checked':''}></label>
        <label><span>日级明细</span>
          <input type="checkbox" role="switch" data-exp-daily ${opts[scope].daily?'checked':''}></label>
      </div>`;
    const westNote = [
      opts.westTargetLabel ? `推运盘 <span data-west-target>${esc(opts.westTargetLabel)}</span>` : '',
      opts.srLocLabel ? '返照地 '+esc(opts.srLocLabel) : '',
    ].filter(Boolean).join(' · ');
    return `<div class="export-lab">
      <div class="lab-card exp-docs">
        <section class="exp-row">
          <div class="lab-card-head">
            <h3>AI 精炼档案 ${helpBtn('export','导出格式说明')}</h3>
          </div>
          <p class="lab-sub">汇总五个体系的命盘和重要年份，供 AI 解读。</p>
          <div class="exp-actions">
            <button type="button" class="pill-btn primary" data-exp-copy="ai">${SVG_COPY}复制给 AI</button>
            <button type="button" class="pill-btn" data-exp-dl="ai">${SVG_DL}导出 MD</button>
          </div>
        </section>
        <section class="exp-row exp-archive">
          <div class="lab-card-head">
            <h3>完整归档</h3>
            ${controls('archive','完整归档')}
          </div>
          ${westNote?`<small class="exp-west-note">西占 · ${westNote}</small>`:''}
          <div class="exp-actions">
            <button type="button" class="pill-btn primary" data-exp-copy="archive">${SVG_COPY}复制 MD</button>
            <button type="button" class="pill-btn" data-exp-dl="archive">${SVG_DL}导出 MD</button>
            <button type="button" class="pill-btn" data-exp-zip title="按体系打包五份 Markdown 文件">${SVG_ZIP}分系 ZIP</button>
          </div>
        </section>
      </div>
      <section class="lab-card exp-systems">
        <div class="lab-card-head"><h3>单系导出</h3>${controls('single','单系导出')}</div>
        <div class="exp-sys-grid">
          ${exportSystems.map(([key,name,icon,color])=>`
            <div class="exp-sys-row" role="group" aria-label="${name}">
              <div class="exp-sys-title">
                <span class="bento-mark" style="--bc:${color}">${BENTO_ICONS[icon]||''}</span>
                <b>${name}</b>
              </div>
              <button type="button" class="pill-btn sm" data-exp-single-copy="${key}" aria-label="复制${name}">${SVG_COPY}复制</button>
              <button type="button" class="pill-btn sm" data-exp-single="${key}" aria-label="导出${name}">${SVG_DL}导出</button>
            </div>`).join('')}
        </div>
      </section>
    </div>`;
  }

  // Reserve just enough height to keep a visible switch in place when a
  // shorter group at the end of the page would otherwise clamp scrollY.
  function visibleHeight(el) {
    if(!el)return 0;
    const box=el.getBoundingClientRect();
    if(box.top<0||box.top>=innerHeight)return 0;
    return Math.max(0,Math.ceil(box.height+scrollY+innerHeight-document.documentElement.scrollHeight));
  }

  // Capture the current frame as well as the settled position, including during a second tap.
  const reduceMotion = () => global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Remove the press scale around its actual origin, including edge clicks.
  function railBox(rail, el) {
    const box=el.getBoundingClientRect(), parent=rail.getBoundingClientRect();
    const style=getComputedStyle(el), scale=parseFloat(style.scale)||1;
    const [ox,oy]=style.transformOrigin.split(' ').map(parseFloat);
    return {
      width:box.width/scale, height:box.height/scale,
      left:box.left+(scale-1)*ox-parent.left-rail.clientLeft+rail.scrollLeft,
      top:box.top+(scale-1)*oy-parent.top-rail.clientTop+rail.scrollTop,
    };
  }
  function readRail(rail) {
    if (!rail) return null;
    const el=rail.querySelector(':scope > .rail-thumb, :scope > button.active');
    return { sl:rail.scrollLeft, ...(el && railBox(rail, el)) };
  }
  function mountThumb(rail, box) {
    const cap=document.createElement('i');
    cap.className='rail-thumb';
    cap.setAttribute('aria-hidden','true');
    cap.style.top=box.top+'px';
    cap.style.height=box.height+'px';
    rail.prepend(cap);
    rail.classList.add('has-thumb');
    return cap;
  }
  const selectionRails='.h-rail.well-rail, .seg-group, .tr-bars';
  const motions=new WeakMap();
  function midpoint(rail,left,width){
    return Math.min(rail.scrollWidth-rail.clientWidth,Math.max(0,left+(width-rail.clientWidth)/2));
  }
  // One frame clock. The thumb leads the rail slightly so adjacent taps
  // remain visible even when both the old and new buttons end up centered.
  function centerSelection(rail,prev,left,r){
    const start=rail.scrollLeft, goal=midpoint(rail,left,r.width);
    const move=prev.width!=null && (Math.abs(left-prev.left)>.5||Math.abs(prev.width-r.width)>.5);
    if(reduceMotion()||(!move&&Math.abs(start-goal)<1)){rail.scrollLeft=goal;return;}
    const cap=mountThumb(rail,r);
    const from=prev.left??left+r.width/2, width=prev.width??0;
    const begin=performance.now();
    let frame;
    const finish=()=>{
      cancelAnimationFrame(frame);
      cap.remove();
      rail.classList.remove('has-thumb');
      motions.delete(rail);
      for(const type of ['wheel','touchmove'])rail.removeEventListener(type,finish);
    };
    const ease=t=>t*t*(3-2*t);
    const draw=now=>{
      if(!rail.isConnected)return finish();
      const t=Math.max(0,Math.min(1,(now-begin)/360));
      const slide=ease(Math.min(1,t*1.36)), scroll=ease(t);
      cap.style.width=(width+(r.width-width)*slide)+'px';
      cap.style.transform='translateX('+(from+(left-from)*slide)+'px)';
      rail.scrollLeft=start+(goal-start)*scroll;
      if(t<1)frame=requestAnimationFrame(draw);
      else finish();
    };
    motions.set(rail,finish);
    for(const type of ['wheel','touchmove'])rail.addEventListener(type,finish,{passive:true});
    draw(begin);
  }
  function syncRail(rail, prev) {
    if (!rail || !prev) return;
    motions.get(rail)?.();
    rail.dataset.railAnimated = '1';
    if (rail.scrollLeft !== prev.sl) rail.scrollLeft = prev.sl;
    const btn = rail.querySelector(':scope > button.active');
    const old = rail.querySelector(':scope > .rail-thumb');
    old?.remove();
    rail.classList.remove('has-thumb');
    if (!btn?.offsetWidth) return;
    const r=railBox(rail,btn), left=r.left;
    if (rail.scrollWidth > rail.clientWidth) return centerSelection(rail,prev,left,r);
    if (Math.abs(left-prev.left)<0.5 && Math.abs(r.width-prev.width)<0.5) return;
    if (reduceMotion() || !btn.animate || !prev.width) return;
    const cap=mountThumb(rail,r);
    const frame = (x,w) => ({ transform:'translateX('+x+'px)', width:w+'px' });
    const anim = cap.animate([frame(prev.left,prev.width),frame(left,r.width)],
      { duration:260, easing:'cubic-bezier(.32,.04,.23,1)', fill:'both' });
    anim.onfinish = anim.oncancel = () => {
      if (cap.parentNode !== rail) return;
      cap.remove();
      rail.classList.remove('has-thumb');
    };
  }
  function eachRail(root, fn) {
    root.querySelectorAll(selectionRails).forEach((rail,i) => {
      const scope = rail.closest('[data-smart-id]')?.dataset.smartId || '';
      fn(rail, scope+'|'+(rail.getAttribute('aria-label') || i));
    });
  }
  function captureRails(root) {
    const result = new Map();
    eachRail(root,(rail,key)=>result.set(key,readRail(rail)));
    return result;
  }
  function restoreRails(root,prev) {
    eachRail(root,(rail,key)=>syncRail(rail,prev.get(key)));
  }

  function bindSwipeDecks(container, vedicState) {
    // Sync horizontal snap decks with pagination dots + tap-any-card / tap-any-dot to glide into view!
    container.querySelectorAll('[data-swipe-deck]').forEach(deck => {
      const dots = [...(deck.parentElement?.querySelectorAll(':scope > .swipe-dots > i') || [])];
      const items = [...deck.children];
      let selected = -1;
      const stops = () => items.map(el=>Math.min(deck.scrollWidth-deck.clientWidth,el.offsetLeft-items[0].offsetLeft));
      const scrollToCard = (el, smooth = true) => {
        if (!el || deck.scrollWidth <= deck.clientWidth + 4) return;
        selected = items.indexOf(el);
        const target = stops()[selected];
        dots.forEach((d,i)=>d.classList.toggle('on',i===selected));
        deck.scrollTo({ left: target, behavior: smooth && !reduceMotion() ? 'smooth' : 'instant' });
      };
      const sync = () => {
        if (!dots.length) return;
        const max = deck.scrollWidth-deck.clientWidth;
        if (dots[0]?.parentElement) dots[0].parentElement.hidden = max<=4;
        if (max<=4) return;
        const delta = stops().map(x=>Math.abs(x-deck.scrollLeft));
        const idx = delta[selected] < 2 ? selected : (Math.abs(deck.scrollLeft-max)<2 ? dots.length-1 : delta.indexOf(Math.min(...delta)));
        dots.forEach((d, i) => d.classList.toggle('on', i === idx));
      };
      deck.addEventListener('scroll', sync, { passive: true });
      if (global.ResizeObserver) new ResizeObserver(sync).observe(deck);
      items.forEach((el) => {
        el.addEventListener('click', () => {
          if (deck.scrollWidth <= deck.clientWidth + 4) return;
          const r = el.getBoundingClientRect();
          const dr = deck.getBoundingClientRect();
          if (r.left < dr.left + 2 || r.right > dr.right - 2) scrollToCard(el, true);
        });
      });
      dots.forEach((dot, idx) => {
        dot.addEventListener('click', () => scrollToCard(items[idx], true));
      });
      // Sync dot state immediately with restored scrollLeft
      sync();
    });

    // Vedic Dual-Varga mobile swipe deck <-> segmented switcher + tap peeking chart to switch!
    const vDuo = container.querySelector('.v-duo');
    const vSwitchBtns = container.querySelectorAll('[data-vdeck-idx]');
    if (vDuo && vSwitchBtns.length) {
      const rail = vSwitchBtns[0].parentElement;
      const maxScroll = () => Math.max(0, vDuo.scrollWidth - vDuo.clientWidth);
      const selectV = i => {
        if (vedicState) vedicState.deckIdx = i;
        if (vSwitchBtns[i]?.classList.contains('active')) return;
        const prev = readRail(rail);
        vSwitchBtns.forEach((b, idx) => b.classList.toggle('active', idx === i));
        syncRail(rail,prev);
      };
      let timer;
      if (maxScroll() && vedicState?.deckIdx === 1) vDuo.scrollLeft = maxScroll();
      const gotoV = i => {
        clearTimeout(timer);
        selectV(i);
        vDuo.scrollTo({left:i*maxScroll(),behavior:reduceMotion()?'instant':'smooth'});
      };
      vSwitchBtns.forEach(btn => {
        btn.addEventListener('click', () => gotoV(Number(btn.dataset.vdeckIdx)));
      });
      [...vDuo.children].forEach((wrap, idx) => {
        wrap.addEventListener('click', (e) => {
          if (vDuo.scrollWidth <= vDuo.clientWidth + 8) return;
          const curIdx = vDuo.scrollLeft > vDuo.clientWidth * 0.42 ? 1 : 0;
          if (idx !== curIdx) {
            e.stopPropagation();
            gotoV(idx);
          }
        }, true);
      });
      vDuo.addEventListener('scroll', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (vDuo.isConnected && maxScroll()>8) selectV(vDuo.scrollLeft > maxScroll()/2 ? 1 : 0);
        }, 85);
      }, { passive: true });
    }

    // Auto-center active year on wide horizontal stages (timeline & swimlane)
    container.querySelectorAll('[data-center-pct]').forEach(stage => {
      const p = Number(stage.dataset.centerPct);
      if (!Number.isFinite(p) || stage.scrollWidth <= stage.clientWidth + 8) return;
      const target = (stage.scrollWidth * (p / 100)) - stage.clientWidth * 0.5;
      stage.scrollLeft = Math.max(0, Math.min(stage.scrollWidth - stage.clientWidth, target));
    });

    centerInitialRails(container);

    // Center wide ZiWei board on mobile so center hub + left/right columns are immediately discoverable
    const zwStage = container.querySelector('.zw-scroll-stage');
    if (zwStage && zwStage.scrollWidth > zwStage.clientWidth + 8) {
      zwStage.scrollLeft = Math.round((zwStage.scrollWidth - zwStage.clientWidth) * 0.5);
    }
  }

  function centerActive(rail) {
    if (!rail.clientWidth || rail.scrollWidth <= rail.clientWidth) return;
    const active=rail.querySelector(':scope > button.active');
    if (!active) return;
    const r=railBox(rail,active);
    rail.scrollLeft=midpoint(rail,r.left,r.width);
  }

  // A hidden table or dialog has no measurable width until it opens. Observe
  // changes in available space, without interrupting a tap or a manual swipe.
  const observedRails=new WeakSet();
  function centerInitialRails(container) {
    container.querySelectorAll(selectionRails).forEach(rail => {
      if (rail.dataset.railAnimated !== '1') centerActive(rail);
      if (!global.ResizeObserver || observedRails.has(rail)) return;
      observedRails.add(rail);
      let width=rail.clientWidth;
      new ResizeObserver(() => {
        if (width === rail.clientWidth) return;
        width=rail.clientWidth;
        motions.get(rail)?.();
        centerActive(rail);
      }).observe(rail);
    });
  }

  global.AstroLabLayout = {
    centerInitialRails,
    captureTables, captureRails, restoreRails, readRail, syncRail, visibleHeight,
    GLOSSARY,
    HELP_DOCS,
    helpBtn,
    renderHelpBody,
    termBadge,
    renderBentoStrip,
    renderSmartTable,
    bindSmartTables,
    bindSwipeDecks,
    renderDualCompare,
    renderExportLab,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
