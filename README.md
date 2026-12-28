# <img src="assets/logo.svg" width="36" height="36" alt=""> AstroLab

[中文](README_ZH.md) · **English**

Enter one birth record and compare five chart systems on a shared timeline. Pick a year to explore planetary positions, follow period changes, or export the underlying data for your own analysis.

**Download [AstroLab.html](AstroLab.html) and open it in a browser.** The file includes the interface, ephemeris and place database. Charts and reports work offline, with no account or installation. The interface and reports are in Chinese. This guide includes the labels you will see on screen.

[First chart](#first-chart) · [Export options](#export-options) · [Returns and progressions](#returns-and-progressions) · [Library and backups](#library-and-backups) · [Calculation notes](#calculation-notes) · [Local development](#local-development)

![The overview timeline at 2026. The vertical marker aligns the Vedic, Western, BaZi, Zi Wei and Qi Zheng periods for one example birth record.](docs/overview.png)

## First chart

1. **Enter birth details.** Select sex and enter the local Gregorian date and time of birth. For a Chinese lunar date, choose **农历转入**, set the year, month, day and leap-month flag, then select **换算**. The form fills in the Gregorian date and keeps the time.
2. **Check the location and UTC offset.** New records default to Beijing, UTC+08:00. Select a search result, browse **省市区县** or enter coordinates under **手填坐标**. Verify the coordinates shown below the field. **定位** uses your device’s current location. Enter the UTC offset in effect at birth, including daylight saving time where applicable.
3. **Choose whether to save.** Select **仅排盘** for a temporary chart or **保存并排盘** to keep it in the library. If the time is approximate, use **设置误差** to select ±5, ±15, ±30 or ±60 minutes. The overview shows which chart features change within that interval.
4. **Explore a year.** Drag the timeline on **总览** or enter a year in the second row of the header. When viewing another year, select **今年** to return to the current year. The button then disappears. Select a summary below the timeline to open that chart. Navigation is at the top on desktop and at the bottom on mobile. Expand **年度专题** for annual detail.

### Where to start in each system

| System | Try this first | Further detail |
| --- | --- | --- |
| 印占 · Vedic / Jyotish | Compare D-1 and D-9 under **双分盘联动**. Select a planet to trace its house placements. | 21 divisional charts, Shadbala, Bhava Bala, Ashtakavarga, nine interactive dasha systems and 14 in the full archive |
| 西占 · Western | Switch between natal, transit, solar return, lunar return, secondary progression and solar arc views. | House rulers, dignities, receptions, aspects, lots, profections, Firdaria and Zodiacal Releasing |
| 八字 · BaZi | Select an element to highlight stems and branches. Compare periods on either side of a cycle change or the Start of Spring. | Hidden stems, Ten Gods, roots, interactions, auxiliary stars and solar months |
| 紫微 · Zi Wei Dou Shu | Select a palace and trace transformations back to their natal, decadal or annual source. | Twelve palaces, 48 flying transformations, six axes of self-transformation and lunar months |
| 七政 · Qi Zheng Si Yu | Select a body to inspect its mansion and palace positions. Drag the age slider to follow the Dongwei periods. | Eleven bodies, 28 lunar mansions, motion states, annual limits and Tai Sui |

**Long tables** support keyword search and filters where available. Use **定位基准年** to see all visible records for the selected year. When they do not fit together, the first tap takes you to the first record. Tap again to advance through the others. If the button is disabled, clear the filters first. Desktop tables support sorting through their column headers. Mobile tables group fields by row.

**Compare two charts** in **合盘** at the end of the navigation bar. Select A and B to compare the five systems side by side and see cross-chart aspects between the ten Western planets within a 3° orb.

## Export options

Select **导出** next to the current record. Reports give positions, timing and calculation conventions, leaving interpretation to the reader. All sample files below use fictional records.

| Goal | Choose | Example |
| --- | --- | --- |
| Review a chart or prepare context for an AI conversation | **AI 精炼档案** → **复制给 AI** to copy, or **导出 MD** to download | [Compact Markdown](samples/compact-2026.md) |
| Study one system | In **单系导出**, use **复制** or **导出** on the relevant row | [Western report](samples/western-2026.md) |
| Search or archive all five systems | **复制 MD** or **导出 MD** for one document. **分系 ZIP** for five individual documents | [Five annual reports](samples/five-annual-2026.zip) |

**Compact reports** use the birth record and focus year. A YAML header records the inputs and time window. The body includes a five-system overview, key divisional and strength data, and selected periods spanning ten years on either side of the focus year. Check each table heading for its exact range. Archive settings do not affect this report.

**完整归档** controls the combined Markdown and five-file ZIP. **单系导出** has its own pair of switches for all five individual copy and download actions. You can keep the ZIP at annual detail and download a daily Western report without changing the archive settings. The next individual report uses the same individual settings.

| Annual sections (年度专题) | Daily detail (日级明细) | Contents |
| --- | --- | --- |
| Off | Off | Natal data and cycle tables |
| On | Off | Natal data, cycle tables and the selected year's annual sections (default) |
| On | On | All of the above plus daily detail for the year |

Enabling daily detail turns on annual sections. Turning off annual sections also turns off daily detail. These settings apply only to exports. [Mobile view](docs/export-mobile.png) · [Desktop view](docs/export-desktop.png)

The ZIP folder shares the archive’s name. With matching settings, each report uses the same filename as its individual download, `AstroLab_name_birthDate_birthTime_focusYear_system.md`. With daily detail enabled, reports end in `_日级.md` and the archive ends in `_全日级.zip`.

| System | Annual section | Daily detail adds |
| --- | --- | --- |
| Vedic | Annual chart, transit scores, mansion changes, eclipses and overlapping periods | Twelve Masaphala charts, fourth-level dashas, Sun and Mars Kaksha windows, and exact transits for six planets |
| Western | Sun and Moon return times, location-dependent return tables, progressions, solar arcs, meridian crossings, eclipses, retrogrades and slow transits | Boundary snapshots, sign and house changes for nine planets, fast triggers, annual ruler aspects, lunations, tight lunar return contacts and ZR levels 3–4 |
| BaZi | Solar months, the 24 solar terms, interactions across four layers and monthly auxiliary stars | Daily stems, branches and interactions |
| Zi Wei | Palace overlays across lunar years, annual stars, Doujun months and monthly transformations | Daily life palace and transformations from the day stem |
| Qi Zheng | Dongwei paths, motion events and contacts with moving limits | Lunar mansion and palace crossings, with daily contacts |

## Returns and progressions

**Return times and charts.** The Sun or Moon returns when its geocentric longitude matches its natal longitude. A return chart also needs a location to calculate the angles and houses. Without a return location, the Western annual section lists only the return times. See the Western file in the [five-system ZIP](samples/five-annual-2026.zip).

To include charts, open **西占 → 太阳返照** or **月亮返照** and choose **选择返照地**. Search for a city or enter coordinates and a UTC offset. Choose **采用出生地** if the return took place at the birth location. Enable **年度专题** in the relevant export section. Solar return charts are included at the standard annual level and omitted from compact reports. Loading another record clears the location.

- The **太阳与月亮返照** summary lists returns that occur within the civil year. The detailed **太阳返照盘** sections also cover birthdays associated with the active annual rulers. Look for the **birthday year** in the heading.
- Tables list twelve cusps, classical rulers, ten planets, four angles, both true nodes and house overlays in both directions. Each return-chart aspect appears once within ±3°. Aspects to natal points use ±2°. Lunar returns have a summary, with conjunctions, squares and oppositions within ±1.5° added in daily detail.
- The birth location’s fixed UTC offset sets the reporting interval and heading times. A different return location changes the local clock reading, angles and houses while preserving the instant of return.

For example, the chart for a January 1 birth has its 2026 birthday return on **December 31, 2025 at 19:17:10** in the birth time zone (UTC+08:00). Compare the [in-year return](samples/regular-part.md) and [cross-year return](samples/boundary-part.md).

**Multi-year secondary progressions.** Look for **次限多年关键节点** in either report, even with annual sections disabled. A 2026 focus year covers 2016 through 2036, starting no earlier than birth.

- [Compact section 2.7](samples/compact-2026.md) dates sign changes, natal house crossings and stations for the Sun, Moon, Mercury, Venus, Mars and four angles, plus progressed new and full moons. In this example the progressed Moon enters Sagittarius on January 4, 2029 and natal house 9 on June 11, 2030.
- The [Western report](samples/western-2026.md) covers all ten planets and four angles, adds crossings of moving progressed cusps, and gives times and longitudes.

**Snapshot for a specific date.** Set the date and time under **西占 → 次限** and enable **年度专题** in the relevant export section. Check the time next to **推运盘** under **完整归档**. The time uses the birth location’s UTC offset. By default the report omits the snapshot. Choose **清除日期** to remove a selected date while keeping annual events and multi-year milestones. Moving to another year updates the focus year across all five systems. Changing a leap-day target to a common year moves it to February 28.

- The annual snapshot lists the target, corresponding ephemeris date, ten planets, four angles and aspects. **次限 · 十二宫** gives the progressed cusps for that instant. Separate tables list exact contacts during the year.
- One ephemeris day represents 365.2422 elapsed days. The Naibod method advances the right ascension of the meridian by 0.98564736° per year. Solar arcs add the progressed Sun’s change in longitude to the natal planets and angles. Primary directions currently cover only direct meridian crossings at the MC and IC.
- In the Vedic **大运下钻** view, **次限** refers to an Antardasha, a subperiod within a major dasha.

## Library and backups

**Before moving the HTML file, switching browsers, clearing site data or merging libraries, use 命例库 → 导出 JSON.** Records live in browser storage. Changing the domain, port or local file path can make the previous library inaccessible.

- Use **命例库** to search, group and annotate records. Select the star to choose the chart that opens on startup. If there is no valid default, the first record opens.
- Saving edits updates the existing record, even after a rename. Choose **新建命例** to keep a separate version.
- **导入 JSON** accepts AstroLab and ZiweiLab v1 backups. Import merges records by ID. Matching IDs are updated directly, while unrelated local records remain.
- Legacy lunar dates are converted to Gregorian dates and checked in reverse. If latitude is missing, AstroLab tries to match the place name and longitude. **Unresolved records currently receive a latitude of 35° N.** Verify their coordinates before using those charts.

Only JSON backups can restore a library. Markdown and ZIP files contain reports. Both backups and reports can include names, birth times and coordinates. **复制给 AI** copies text to the clipboard. Review personal details before pasting or sharing.

## Calculation notes

Each annual report runs from January 1 at midnight up to, but excluding, the next January 1 in the birth time zone. The five traditions retain their own year boundaries, so one report can contain two periods from the same system.

| Topic | Conventions and limits |
| --- | --- |
| Calendars | Gregorian birth years 1800–2200. The bundled Chinese lunar table covers lunar years 1900–2115, corresponding to January 31, 1900 through February 13, 2116. Check range notices for approximations and omissions. |
| Vedic | D-1 lists Lahiri positions separately. The lunar mansion, quarter and Vimshottari balance use True Citra. Saturn transits cover 1900–2120. Some calculations use local 06:00 and 18:00 as approximate boundaries when sunrise or sunset is unavailable. |
| Western | Profections change on birthdays. The full table covers ages 0–119. Placidus falls back to Porphyry at absolute latitudes of 66.5° or higher. Invalid divisions also trigger a Porphyry check, then equal houses if necessary. |
| BaZi and Zi Wei | BaZi uses true solar time, a 23:00 day boundary and the Start of Spring for the year. Check the local transition time on cycle-change days. Zi Wei changes years on the first day of the lunar year. The 103-year annual table and the lunar calendar have separate limits. |
| Qi Zheng | The 106-year Dongwei sequence and the annual limit and Tai Sui tables have different spans. Read the dates and age convention in each table. |

AstroLab bundles [Astronomy Engine](https://github.com/cosinekitty/astronomy) and provides a local analytical fallback in the [ephemeris module](js/ephemeris.js). Timestamps display seconds. Birth-time uncertainty, coordinates and algorithm choices can shift calculated events.

The offline place index has 34 provincial entries, 391 intermediate entries and 3,203 local entries, including some historical names and development zones. Reference coordinates may differ from the actual birthplace. Additional points come from [AreaCity](https://github.com/xiangyuecn/AreaCity-JsSpider-StatsGov/releases/tag/2025.251231.260403) with approximate GCJ-02 conversion. Some Taiwan points use [2011 township boundaries](https://github.com/ronnywang/twgeojson). See [js/cn_geo.js](js/cn_geo.js) for attribution and license terms.

## Local development

Open [index.html](index.html) directly, or run the following command from the project root and visit the [local preview](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Regular builds and tests use Node.js with no npm installation. Only the optional icon refresh uses `sharp` to render PNGs. The single-file build embeds SVG, PNG and Apple touch icons.

```sh
node sync-icons.cjs       # Update the header and generate the favicon from assets/logo.svg
node build.cjs            # Rebuild the standalone AstroLab.html
node tests/run.cjs        # Core calculations and exports
node tests/run.cjs --all  # Also run 16 report cases and 2,016 natal checks
node tests/ui.cjs         # Exercise both entry points and downloads in Chrome or Chromium
```

Set `CHROME_PATH` to the browser executable if detection fails. For deployment, serve `AstroLab.html` alone or keep `index.html`, `css/` and `js/` together. Browser geolocation generally requires HTTPS and user permission. Keep personal backups and reports outside the public web root.

The public tests use sample charts. For additional local checks, `node tests/correctness.cjs` also loads `tests/private/jhora.cjs` when present. Git ignores `tests/private/`. To package only committed files, run `git archive --format=zip --prefix=AstroLab/ -o ../AstroLab.zip HEAD` from the project root.
