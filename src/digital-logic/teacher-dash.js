/* OASIS 數位邏輯圖書館 — 教師後台・學習儀表板
   讀取教師後台已載入的成績資料（依上方查詢條件），計算：
   全班概況、各區表現、題型弱點熱圖、小組比較、個人進度矩陣、待關懷名單。 */
(function () {
  'use strict';
  const ZONES = {
    z1: { name: '密碼學徒的試煉', skills: { conv: '進制轉換', code: 'BCD 編碼', arith: '二進位運算', comp: '補數與有號數' } },
    z2: { name: '化簡雙關', skills: { law: '布林代數定理', map: '卡諾圖基礎', simp: '卡諾圖化簡', univ: '通用閘' } },
    alu: { name: '運算單元', skills: { add: '加法器', sub: '減法器', cmp: '比較器', par: '同位元' } },
    cu: { name: '控制單元', skills: { enc: '編碼器', dec: '解碼器', mux: '多工器', demux: '解多工器' } },
    mem: { name: '記憶之殿', skills: { latch: 'S-R 栓與正反器', dff: 'D 型正反器', jk: 'J-K 與 T 型正反器', char: '觸發方式與時序參數' } },
    tower: { name: '時間之塔', skills: { ripple: '漣波計數器', mod: '模數與正反器數', exc: '激勵表', sync: '同步計數器' } },
  };
  // 判斷門檻（可依需要調整）
  const LOW_RATE = 0.6;      // 正確率低於此值視為偏低
  const MIN_N_PERSON = 10;   // 個人至少作答幾題才判斷正確率
  const MIN_N_SKILL = 3;     // 個人某題型至少作答幾題才列為「最弱題型」
  const MIN_N_CELL = 5;      // 熱圖格子至少幾題才著色（否則標示樣本少）

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const fmtPct = (a, b) => (b ? `${pct(a, b)}%` : '—');
  const day = (ms) => new Date(ms).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' });
  const parseSkill = (s) => { try { return JSON.parse(s || '{}') || {}; } catch { return {}; } };

  function expandRoster(ranges) {
    const ids = [];
    for (const [a, b] of ranges || []) {
      if (!(b >= a) || b - a > 500) continue;
      for (let x = a; x <= b; x++) ids.push(String(x));
    }
    return ids;
  }

  // 熱圖色階：單一色相（青綠），由淺到深 = 正確率由低到高
  const RAMP = [
    [0.4, '#eaf5f1', 'var(--ink)'],
    [0.55, '#c8e6dc', 'var(--ink)'],
    [0.7, '#93cbb9', 'var(--ink)'],
    [0.85, '#2f7f6d', '#fff'],
    [1.01, '#1d5a4c', '#fff'],
  ];
  const rampOf = (r) => RAMP.find(([max]) => r < max) || RAMP[RAMP.length - 1];

  function compute(rows, rosterIds) {
    const rosterSet = new Set(rosterIds);
    const st = new Map(); // sid -> student
    const zone = {};      // zone -> stats
    const cell = {};      // zone.skill -> {n, ok, who:Set}
    for (const z of Object.keys(ZONES)) zone[z] = { runs: 0, n: 0, ok: 0, who: new Set(), passWho: new Set() };
    for (const r of rows) {
      const s = st.get(r.student_id) || { sid: r.student_id, name: r.name, grp: r.grp, last: 0, runs: 0, n: 0, ok: 0, zones: {}, skill: {} };
      s.runs++; s.n += r.n; s.ok += r.correct;
      if (r.created_at > s.last) { s.last = r.created_at; s.name = r.name; s.grp = r.grp; }
      const zs = s.zones[r.zone] || (s.zones[r.zone] = { runs: 0, n: 0, ok: 0, pass: 0, best: 0 });
      zs.runs++; zs.n += r.n; zs.ok += r.correct; zs.pass ||= r.pass; zs.best = Math.max(zs.best, r.score);
      st.set(r.student_id, s);
      const Z = zone[r.zone];
      if (Z) { Z.runs++; Z.n += r.n; Z.ok += r.correct; Z.who.add(r.student_id); if (r.pass) Z.passWho.add(r.student_id); }
      for (const [k, v] of Object.entries(parseSkill(r.by_skill))) {
        const key = `${r.zone}.${k}`;
        const c = cell[key] || (cell[key] = { n: 0, ok: 0, who: new Set() });
        c.n += v.n; c.ok += v.ok; if (v.n) c.who.add(r.student_id);
        const ps = s.skill[key] || (s.skill[key] = { n: 0, ok: 0 });
        ps.n += v.n; ps.ok += v.ok;
      }
    }
    for (const s of st.values()) {
      s.passed = Object.values(s.zones).filter((z) => z.pass).length;
      let weak = null;
      for (const [key, v] of Object.entries(s.skill)) {
        if (v.n < MIN_N_SKILL) continue;
        const r = v.ok / v.n;
        if (!weak || r < weak.r) weak = { key, r };
      }
      s.weak = weak;
      s.inRoster = rosterSet.has(s.sid);
    }
    return { st, zone, cell };
  }

  const skillName = (key) => { const [z, k] = key.split('.'); return `${ZONES[z]?.name || z}・${ZONES[z]?.skills[k] || k}`; };
  const bar = (v, max, tip, cls = '') => `<span class="db-bar ${cls}" data-tip="${esc(tip)}"><span style="width:${max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0}%"></span></span>`;

  function render(el, rows, rosterRanges, f) {
    const rosterIds = expandRoster(rosterRanges);
    const { st, zone, cell } = compute(rows, rosterIds);
    const totN = rows.reduce((a, r) => a + r.n, 0), totOk = rows.reduce((a, r) => a + r.correct, 0);
    const active = rosterIds.filter((id) => st.has(id));
    const outside = [...st.keys()].filter((id) => !rosterIds.includes(id));
    const passCount = [...st.values()].reduce((a, s) => a + s.passed, 0);
    const scope = [f.from || f.to ? `${f.from || '最早'} ～ ${f.to || '今天'}` : '全部日期', f.zone ? `只看「${ZONES[f.zone]?.name}」` : '', f.student ? `只看「${f.student}」` : ''].filter(Boolean).join('，');

    // ── 全班概況 ──
    const kpi = (label, value, sub) => `<div class="db-kpi"><div class="db-kpi-l">${label}</div><div class="db-kpi-v">${value}</div><div class="db-kpi-s">${sub}</div></div>`;
    const kpis = `<div class="db-kpis">
      ${kpi('參與人數', `${active.length}<small> / ${rosterIds.length}</small>`, `名單參與率 ${fmtPct(active.length, rosterIds.length)}${outside.length ? `；名單外 ${outside.length} 人` : ''}`)}
      ${kpi('上傳局數', rows.length, active.length ? `平均每人 ${(rows.length / st.size).toFixed(1)} 局` : '—')}
      ${kpi('整體正確率', fmtPct(totOk, totN), `共作答 ${totN} 題`)}
      ${kpi('過關人次', passCount, `以「人 × 區」計，最多 ${rosterIds.length * 6}`)}
    </div>`;

    // ── 各區表現 ──
    const zoneRows = Object.entries(ZONES).map(([z, Z]) => {
      const s = zone[z], tried = s.who.size, passed = s.passWho.size;
      return `<tr><th>${Z.name}</th><td class="num">${tried}</td><td class="num">${s.runs}</td>
        <td>${bar(passed, tried || 1, `${Z.name}：${passed} / ${tried} 人曾過關`, 'pass')}<span class="db-v">${tried ? `${passed} 人（${pct(passed, tried)}%）` : '—'}</span></td>
        <td>${bar(s.ok, s.n || 1, `${Z.name}：答對 ${s.ok} / ${s.n} 題`)}<span class="db-v">${fmtPct(s.ok, s.n)}</span></td></tr>`;
    }).join('');
    const zoneTable = `<table class="t db-zone"><thead><tr><th>區域</th><th>參與人數</th><th>局數</th><th>過關人數（占參與者）</th><th>正確率</th></tr></thead><tbody>${zoneRows}</tbody></table>`;

    // ── 題型弱點熱圖 ──
    const weakList = [];
    const heat = Object.entries(ZONES).map(([z, Z]) => `<tr><th>${Z.name}</th>${Object.entries(Z.skills).map(([k, name]) => {
      const c = cell[`${z}.${k}`];
      if (!c || !c.n) return `<td class="db-cell none" data-tip="${esc(`${name}：尚無作答`)}"><b>${name}</b><span>—</span></td>`;
      const r = c.ok / c.n, tip = `${Z.name}・${name}：答對 ${c.ok} / ${c.n} 題，${c.who.size} 人作答`;
      if (c.n < MIN_N_CELL) return `<td class="db-cell few" data-tip="${esc(tip)}（樣本少）"><b>${name}</b><span>${pct(c.ok, c.n)}%<small>樣本少</small></span></td>`;
      if (r < LOW_RATE) weakList.push({ name: `${Z.name}・${name}`, r, c });
      const [, bg, fg] = rampOf(r);
      return `<td class="db-cell" style="background:${bg};color:${fg}" data-tip="${esc(tip)}"><b>${name}</b><span>${r < LOW_RATE ? '⚠ ' : ''}${pct(c.ok, c.n)}%<small>${c.n} 題</small></span></td>`;
    }).join('')}</tr>`).join('');
    weakList.sort((a, b) => a.r - b.r);
    const legend = `<div class="db-legend"><span>正確率</span>${RAMP.map(([max, bg], i) => `<i style="background:${bg}"></i><span>${i === 0 ? '<40%' : i === RAMP.length - 1 ? '≥85%' : `${Math.round(RAMP[i - 1][0] * 100)}–${Math.round(max * 100)}%`}</span>`).join('')}<span>　⚠ 低於 ${LOW_RATE * 100}%　未滿 ${MIN_N_CELL} 題標示「樣本少」</span></div>`;
    const weakNote = weakList.length
      ? `<p class="db-note">📌 建議再加強：${weakList.slice(0, 5).map((w) => `<b>${w.name}</b>（${pct(w.c.ok, w.c.n)}%）`).join('、')}</p>`
      : `<p class="db-note">目前沒有全班正確率低於 ${LOW_RATE * 100}% 的題型（以作答 ${MIN_N_CELL} 題以上計）。</p>`;

    // ── 小組比較 ──
    const groups = new Map();
    for (const s of st.values()) {
      const g = s.grp || '未填';
      const G = groups.get(g) || { g, members: 0, runs: 0, n: 0, ok: 0, passed: 0 };
      G.members++; G.runs += s.runs; G.n += s.n; G.ok += s.ok; G.passed += s.passed;
      groups.set(g, G);
    }
    const gl = [...groups.values()].sort((a, b) => (a.g === '未填') - (b.g === '未填') || a.g.localeCompare(b.g, 'zh-Hant', { numeric: true }));
    const maxPassAvg = Math.max(1, ...gl.map((G) => G.passed / G.members));
    const groupTable = gl.length ? `<table class="t"><thead><tr><th>組別</th><th>有上傳人數</th><th>局數</th><th>人均局數</th><th>人均過關區數</th><th>正確率</th></tr></thead><tbody>${gl.map((G) => `<tr><th>${esc(G.g)}</th><td class="num">${G.members}</td><td class="num">${G.runs}</td><td class="num">${(G.runs / G.members).toFixed(1)}</td>
      <td>${bar(G.passed / G.members, maxPassAvg, `第 ${G.g} 組：人均過關 ${(G.passed / G.members).toFixed(1)} 區`, 'pass')}<span class="db-v">${(G.passed / G.members).toFixed(1)}</span></td>
      <td>${bar(G.ok, G.n || 1, `第 ${G.g} 組：答對 ${G.ok} / ${G.n} 題`)}<span class="db-v">${fmtPct(G.ok, G.n)}</span></td></tr>`).join('')}</tbody></table>` : '<p class="hint">目前沒有資料。</p>';

    // ── 待關懷名單 ──
    const care = [];
    for (const id of rosterIds) {
      const s = st.get(id);
      if (!s) { care.push({ sid: id, name: '', grp: '', why: ['尚未參與'], weak: '' }); continue; }
      const why = [];
      if (s.n >= MIN_N_PERSON && s.ok / s.n < LOW_RATE) why.push(`正確率偏低（${pct(s.ok, s.n)}%）`);
      if (!s.passed) why.push('尚未過關任何一區');
      if (why.length) care.push({ sid: id, name: s.name, grp: s.grp, why, weak: s.weak ? `${skillName(s.weak.key)}（${Math.round(s.weak.r * 100)}%）` : '' });
    }
    const careTable = care.length ? `<table class="t"><thead><tr><th>學號</th><th>姓名</th><th>組別</th><th>原因</th><th>最弱題型</th></tr></thead><tbody>${care.map((c) => `<tr><td>${c.sid}</td><td>${esc(c.name) || '<span class="muted">—</span>'}</td><td>${esc(c.grp)}</td><td>${c.why.map((w) => `<span class="db-chip ${w === '尚未參與' ? 'none' : 'warn'}">${w}</span>`).join(' ')}</td><td>${esc(c.weak)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">名單內學生目前都沒有需要特別留意的情況。</p>';

    // ── 個人進度矩陣 ──
    const people = [...rosterIds.map((id) => st.get(id) || { sid: id, name: '', grp: '', runs: 0, n: 0, ok: 0, zones: {}, passed: 0, last: 0 }), ...outside.map((id) => st.get(id))]
      .sort((a, b) => (!a.grp) - (!b.grp) || (a.grp || '').localeCompare(b.grp || '', 'zh-Hant', { numeric: true }) || a.sid.localeCompare(b.sid));
    const matrix = `<table class="t db-matrix"><thead><tr><th>組別</th><th>學號</th><th>姓名</th>${Object.values(ZONES).map((Z) => `<th>${Z.name}</th>`).join('')}<th>過關區數</th><th>局數</th><th>正確率</th><th>最近上傳</th></tr></thead><tbody>${people.map((s) => `<tr${s.inRoster === false ? ' class="outside"' : ''}><td>${esc(s.grp)}</td><td>${s.sid}${s.inRoster === false ? ' <small>名單外</small>' : ''}</td><td>${esc(s.name)}</td>${Object.entries(ZONES).map(([z, Z]) => {
      const v = s.zones[z];
      if (!v) return '<td class="db-st none">—</td>';
      const tip = `${s.name || s.sid}・${Z.name}：${v.runs} 局，答對 ${v.ok} / ${v.n}，最高 ${v.best} 分${v.pass ? '，已過關' : ''}`;
      return v.pass ? `<td class="db-st pass" data-tip="${esc(tip)}">✓ ${pct(v.ok, v.n)}%</td>` : `<td class="db-st try" data-tip="${esc(tip)}">● ${pct(v.ok, v.n)}%</td>`;
    }).join('')}<td class="num">${s.passed}</td><td class="num">${s.runs}</td><td class="num">${fmtPct(s.ok, s.n)}</td><td>${s.last ? day(s.last) : ''}</td></tr>`).join('')}</tbody></table>
      <p class="db-legend"><span class="db-st pass">✓ 已過關</span><span class="db-st try">● 挑戰中</span><span class="db-st none">— 未挑戰</span>　百分比為該區累計正確率</p>`;

    el.innerHTML = `
      <p class="hint db-scope">統計範圍：${esc(scope)}（依上方查詢條件，更改後按「🔄 查詢」）</p>
      <section class="tcard"><h2>全班概況</h2>${kpis}</section>
      <section class="tcard scroll"><h2>各區表現</h2>${zoneTable}</section>
      <section class="tcard scroll"><h2>題型弱點熱圖</h2><table class="db-heat"><tbody>${heat}</tbody></table>${legend}${weakNote}</section>
      <section class="tcard scroll"><h2>小組比較</h2>${groupTable}</section>
      <section class="tcard scroll"><h2>待關懷名單 <small>${care.length} 人</small></h2><p class="hint">條件：尚未參與；或作答 ${MIN_N_PERSON} 題以上而整體正確率低於 ${LOW_RATE * 100}%；或已參與但尚未過關任何一區。「最弱題型」取作答 ${MIN_N_SKILL} 題以上的題型中正確率最低者。</p>${careTable}</section>
      <section class="tcard scroll"><h2>個人進度</h2>${matrix}</section>`;
  }

  // 滑鼠提示
  let tipEl;
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest?.('[data-tip]');
    if (!t) { if (tipEl) tipEl.hidden = true; return; }
    if (!tipEl) { tipEl = Object.assign(document.createElement('div'), { className: 'db-tip', role: 'tooltip' }); document.body.append(tipEl); }
    tipEl.textContent = t.dataset.tip; tipEl.hidden = false;
    const r = t.getBoundingClientRect();
    tipEl.style.left = `${Math.min(window.innerWidth - tipEl.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tipEl.offsetWidth / 2)) + window.scrollX}px`;
    tipEl.style.top = `${r.top + window.scrollY - tipEl.offsetHeight - 8}px`;
  });

  window.DLDash = { render };
})();
