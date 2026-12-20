/* OASIS 數位邏輯圖書館 — 第二區「化簡雙關」：布林代數・卡諾圖・通用閘
 * 卡諾圖畫法依課堂講義：A 為 MSB；3 變數 A 在縱向、BC 在橫向；4 變數 AB 在縱向、CD 在橫向；
 * 排列順序 00, 01, 11, 10（格雷碼）；不在意項標 X；函數寫成 F = Σm(…) + Σd(…)。
 */
(function (root) {
  'use strict';
  const DLQ = typeof module !== 'undefined' && module.exports ? require('./questions.js') : root.DLQ;
  const { mc, rnd, pick, shuffle } = DLQ._util;

  const VARS = 'ABCD';
  const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
  const bits = (v, w) => v.toString(2).padStart(w, '0');
  const ov = (x) => `<span class="ov">${x}</span>`; // 補數（上橫線）

  // ---------- 卡諾圖版面 ----------
  // 回傳 { rows, cols, rowVars, colVars }，rows/cols 為格雷碼順序的數值
  function layout(n) {
    const rv = n === 4 ? 2 : 1;
    const cv = n - rv;
    return { rv, cv, rows: GRAY[rv], cols: GRAY[cv], rowVars: VARS.slice(0, rv), colVars: VARS.slice(rv, n) };
  }
  const cellM = (n, r, c) => (r << layout(n).cv) | c;

  // 卡諾圖 HTML：values = {m: '1'|'X'}；hl = Set（標示格）；groups = [{cells:Set, cls}]
  function kmap(n, o = {}) {
    const L = layout(n);
    const head = `<tr><th class="corner">${L.rowVars}<span>╲</span>${L.colVars}</th>${L.cols.map((c) => `<th>${bits(c, L.cv)}</th>`).join('')}</tr>`;
    const body = L.rows.map((r) => `<tr><th>${bits(r, L.rv)}</th>${L.cols.map((c) => {
      const m = cellM(n, r, c);
      const v = o.values ? o.values[m] || (o.zeros ? '0' : '') : '';
      const g = (o.groups || []).map((gr, k) => (gr.cells.has(m) ? `g${k}` : '')).filter(Boolean).join(' ');
      const cls = [o.hl && o.hl.has(m) ? 'hl' : '', g].filter(Boolean).join(' ');
      const label = o.mark && o.mark.has(m) ? '<b>?</b>' : o.star && o.star.has(m) ? '<b>★</b>' : v;
      const idx = o.index ? `<i>${m}</i>` : '';
      if (o.interactive) return `<td><button type="button" class="kc" data-m="${m}" aria-label="方格 ${m}">${idx}${label}</button></td>`;
      return `<td class="${cls}">${idx}${label}</td>`;
    }).join('')}</tr>`).join('');
    return `<table class="kmap${o.interactive ? ' interactive' : ''}" aria-label="${n} 變數卡諾圖">${head}${body}</table>`;
  }

  // ---------- 立方體（積項）工具 ----------
  // 積項以長度 n 的字串表示，每個字元為 '1'（原變數）、'0'（補數）、'-'（已消去）
  const covers = (cube, m, n) => cube.split('').every((ch, i) => ch === '-' || +ch === ((m >> (n - 1 - i)) & 1));
  const cellsOf = (cube, n) => { const s = []; for (let m = 0; m < 2 ** n; m++) if (covers(cube, m, n)) s.push(m); return s; };
  const lits = (cube) => cube.split('').filter((c) => c !== '-').length;
  const termHTML = (cube) => {
    const t = cube.split('').map((ch, i) => (ch === '-' ? '' : ch === '1' ? VARS[i] : ov(VARS[i]))).join('');
    return t || '1';
  };
  const sopHTML = (cubes) => (cubes.length ? cubes.map(termHTML).join(' + ') : '0');
  const evalSop = (cubes, m, n) => cubes.some((c) => covers(c, m, n));
  const allCubes = (n) => { let out = ['']; for (let i = 0; i < n; i++) out = out.flatMap((p) => [p + '0', p + '1', p + '-']); return out; };
  const sigma = (arr) => `Σm(${arr.join(',')})`;

  // 最簡 SOP（質隱項 + 最少項數、再最少文字數的完全搜尋；n ≤ 4 時很快）
  function minimize(n, ones, dcs = []) {
    const on = new Set(ones), ok = new Set([...ones, ...dcs]);
    if (!ones.length) return [];
    const valid = allCubes(n).filter((c) => { const cs = cellsOf(c, n); return cs.every((m) => ok.has(m)) && cs.some((m) => on.has(m)); });
    const primes = valid.filter((c) => { const cs = new Set(cellsOf(c, n)); return !valid.some((d) => d !== c && cellsOf(d, n).length > cs.size && [...cs].every((m) => covers(d, m, n))); });
    let best = null;
    const k0 = primes.length;
    const search = (start, chosen, need) => {
      if (best && chosen.length > best.length) return;
      if (!need.size) {
        const cost = chosen.length * 100 + chosen.reduce((s, c) => s + lits(c), 0);
        if (!best || cost < best.cost) best = Object.assign(chosen.slice(), { cost });
        return;
      }
      if (best && chosen.length >= best.length) return;
      // 選出覆蓋「第一個尚未覆蓋的 1」的所有質隱項，逐一嘗試（保證完整搜尋）
      const m = need.values().next().value;
      for (let i = 0; i < k0; i++) {
        const p = primes[i];
        if (!covers(p, m, n) || chosen.includes(p)) continue;
        const rest = new Set([...need].filter((x) => !covers(p, x, n)));
        search(0, chosen.concat(p), rest);
      }
    };
    search(0, [], new Set(ones));
    return best.slice().sort();
  }

  const randCube = (n, size) => { // 隨機產生涵蓋 2^size 格的積項
    const free = shuffle([...Array(n).keys()]).slice(0, size);
    return [...Array(n).keys()].map((i) => (free.includes(i) ? '-' : String(rnd(0, 1)))).join('');
  };

  // 由積項產生「看起來合理但錯誤」的變形
  function mutate(cube) {
    const a = cube.split('');
    const fixed = a.map((c, i) => (c !== '-' ? i : -1)).filter((i) => i >= 0);
    const freeI = a.map((c, i) => (c === '-' ? i : -1)).filter((i) => i >= 0);
    const r = rnd(0, 2);
    if (r === 0 && fixed.length) { const i = pick(fixed); a[i] = a[i] === '1' ? '0' : '1'; } // 補數寫反
    else if (r === 1 && fixed.length > 1) { a[pick(fixed)] = '-'; } // 少寫一個變數
    else if (freeI.length) { a[pick(freeI)] = String(rnd(0, 1)); } // 多寫一個變數
    else if (fixed.length) { const i = pick(fixed); a[i] = a[i] === '1' ? '0' : '1'; }
    return a.join('');
  }

  // ---------- 布林代數定理（每個選項附真值函數供自動驗算） ----------
  const LAWS = [
    { law: '吸收律', q: (X, Y) => `${X} + ${X}${Y}`, a: (X) => X, f: (x) => x, d: (X, Y) => [`${Y}`, `${X}${Y}`, `${X} + ${Y}`, '1'], fd: [(x, y) => y, (x, y) => x && y, (x, y) => x || y, () => 1] },
    { law: '吸收律', q: (X, Y) => `${X}(${X} + ${Y})`, a: (X) => X, f: (x) => x, d: (X, Y) => [`${X}${Y}`, `${X} + ${Y}`, `${Y}`, '0'], fd: [(x, y) => x && y, (x, y) => x || y, (x, y) => y, () => 0] },
    { law: '消去律', q: (X, Y) => `${X} + ${ov(X)}${Y}`, a: (X, Y) => `${X} + ${Y}`, f: (x, y) => x || y, d: (X, Y) => [`${X}`, `${X}${Y}`, '1', `${ov(X)} + ${Y}`], fd: [(x) => x, (x, y) => x && y, () => 1, (x, y) => !x || y] },
    { law: '消去律', q: (X, Y) => `${X}(${ov(X)} + ${Y})`, a: (X, Y) => `${X}${Y}`, f: (x, y) => x && y, d: (X, Y) => [`${X}`, `${X} + ${Y}`, '0', `${ov(X)}${Y}`], fd: [(x) => x, (x, y) => x || y, () => 0, (x, y) => !x && y] },
    { law: '相鄰定理', q: (X, Y) => `${X}${Y} + ${X}${ov(Y)}`, a: (X) => X, f: (x) => x, d: (X, Y) => [`${Y}`, '1', `${X}${Y}`, `${ov(Y)}`], fd: [(x, y) => y, () => 1, (x, y) => x && y, (x, y) => !y] },
    { law: '相鄰定理', q: (X, Y) => `(${X} + ${Y})(${X} + ${ov(Y)})`, a: (X) => X, f: (x) => x, d: (X, Y) => [`${Y}`, '0', `${X} + ${Y}`, `${X}${ov(Y)}`], fd: [(x, y) => y, () => 0, (x, y) => x || y, (x, y) => x && !y] },
    { law: '笛摩根定理', q: (X, Y) => `${ov(`${X}${Y}`)}`, a: (X, Y) => `${ov(X)} + ${ov(Y)}`, f: (x, y) => !x || !y, d: (X, Y) => [`${ov(X)}${ov(Y)}`, `${X} + ${Y}`, `${ov(X)}${Y}`], fd: [(x, y) => !x && !y, (x, y) => x || y, (x, y) => !x && y] },
    { law: '笛摩根定理', q: (X, Y) => `${ov(`${X} + ${Y}`)}`, a: (X, Y) => `${ov(X)}${ov(Y)}`, f: (x, y) => !x && !y, d: (X, Y) => [`${ov(X)} + ${ov(Y)}`, `${X}${Y}`, `${X} + ${ov(Y)}`], fd: [(x, y) => !x || !y, (x, y) => x && y, (x, y) => x || !y] },
    { law: '自補律', q: (X) => `${X} + ${ov(X)}`, a: () => '1', f: () => 1, d: (X) => ['0', `${X}`, `${ov(X)}`], fd: [() => 0, (x) => x, (x) => !x] },
    { law: '自補律', q: (X) => `${X}・${ov(X)}`, a: () => '0', f: () => 0, d: (X) => ['1', `${X}`, `${ov(X)}`], fd: [() => 1, (x) => x, (x) => !x] },
    { law: '邊界定律', q: (X) => `${X} + 1`, a: () => '1', f: () => 1, d: (X) => [`${X}`, '0', `${ov(X)}`], fd: [(x) => x, () => 0, (x) => !x] },
    { law: '等冪律', q: (X) => `${X} + ${X}`, a: (X) => X, f: (x) => x, d: (X) => [`2${X}`, '1', '0'], fd: [null, () => 1, () => 0] },
    { law: '交感項定理', q: (X, Y, Z) => `${X}${Y} + ${ov(X)}${Z} + ${Y}${Z}`, a: (X, Y, Z) => `${X}${Y} + ${ov(X)}${Z}`, f: (x, y, z) => (x && y) || (!x && z), d: (X, Y, Z) => [`${X}${Y} + ${Z}`, `${Y}${Z}`, `${Y} + ${Z}`], fd: [(x, y, z) => (x && y) || z, (x, y, z) => y && z, (x, y, z) => y || z] },
  ];
  const LETTERS = [['A', 'B', 'C'], ['X', 'Y', 'Z'], ['B', 'C', 'D']];

  // ---------- 通用閘 ----------
  const UNIV = [
    { q: 'A NAND A', a: ov('A'), d: ['A', '1', '0'], ex: `NAND 的兩個輸入接在一起：${ov('A・A')} = ${ov('A')}，所以 NAND 可以當作 NOT 閘。` },
    { q: '(A NAND B) NAND (A NAND B)', a: 'AB', d: ['A + B', `${ov('A')}${ov('B')}`, `${ov('A')} + ${ov('B')}`], ex: `先得 ${ov('AB')}，再把它接成 NOT（兩輸入相接）反相一次 → AB。NAND 後面接 NAND 反相器＝AND。` },
    { q: '(A NAND A) NAND (B NAND B)', a: 'A + B', d: ['AB', `${ov('A')} + ${ov('B')}`, `${ov('A')}${ov('B')}`], ex: `兩個 NAND 先各自當 NOT 得 ${ov('A')}、${ov('B')}；再 NAND：${ov(`${ov('A')}・${ov('B')}`)} = A + B（笛摩根定理）。` },
    { q: 'A NOR A', a: ov('A'), d: ['A', '0', '1'], ex: `NOR 的兩個輸入接在一起：${ov('A + A')} = ${ov('A')}，所以 NOR 可以當作 NOT 閘。` },
    { q: '(A NOR B) NOR (A NOR B)', a: 'A + B', d: ['AB', `${ov('A')}${ov('B')}`, `${ov('A')} + ${ov('B')}`], ex: `先得 ${ov('A + B')}，再用 NOR 反相一次 → A + B。NOR 後面接 NOR 反相器＝OR。` },
    { q: '(A NOR A) NOR (B NOR B)', a: 'AB', d: ['A + B', `${ov('A')}${ov('B')}`, `${ov('A')} + ${ov('B')}`], ex: `兩個 NOR 先各自當 NOT 得 ${ov('A')}、${ov('B')}；再 NOR：${ov(`${ov('A')} + ${ov('B')}`)} = AB（笛摩根定理）。` },
  ];
  const UNIV_COUNT = [
    { q: '只使用 <b>NAND 閘</b>，實現一個 <b>OR 閘</b>最少需要幾個？', a: '3 個', d: ['1 個', '2 個', '4 個'], ex: `兩個 NAND 當 NOT 得 ${ov('A')}、${ov('B')}，第三個 NAND 合成 A + B，共 <b>3 個</b>。（NAND 做 NOT 要 1 個、做 AND 要 2 個）` },
    { q: '只使用 <b>NAND 閘</b>，實現一個 <b>AND 閘</b>最少需要幾個？', a: '2 個', d: ['1 個', '3 個', '4 個'], ex: `一個 NAND 得 ${ov('AB')}，再一個 NAND 當反相器得 AB，共 <b>2 個</b>。` },
    { q: '只使用 <b>NOR 閘</b>，實現一個 <b>AND 閘</b>最少需要幾個？', a: '3 個', d: ['1 個', '2 個', '4 個'], ex: `兩個 NOR 當 NOT 得 ${ov('A')}、${ov('B')}，第三個 NOR 合成 AB，共 <b>3 個</b>。（NOR 做 NOT 要 1 個、做 OR 要 2 個）` },
    { q: '只使用 <b>NOR 閘</b>，實現一個 <b>OR 閘</b>最少需要幾個？', a: '2 個', d: ['1 個', '3 個', '4 個'], ex: `一個 NOR 得 ${ov('A + B')}，再一個 NOR 當反相器得 A + B，共 <b>2 個</b>。` },
    { q: '為什麼 NAND 與 NOR 被稱為「通用閘」？', a: '只用其中一種就能組出 NOT、AND、OR', d: ['它們的速度最快', '它們只需要一個輸入', '它們的輸出永遠是 1'], ex: '只用 NAND（或只用 NOR）就能組成 NOT、AND、OR，因此任何布林函數都能只用一種閘實現，稱為<b>通用閘</b>。' },
    { q: '「兩級 AND-OR（SOP）電路」改成只用 NAND 閘時，會變成哪一種架構？', a: '兩級 NAND-NAND', d: ['兩級 NOR-NOR', 'NAND-NOR', 'OR-AND'], ex: '把 SOP 的 AND 與 OR 都換成 NAND，中間兩次反相互相抵消（笛摩根定理），所以 <b>SOP ⇔ NAND-NAND</b>；同理 POS ⇔ NOR-NOR。' },
  ];

  // ---------- 題型 ----------
  const pool = [
    // 1. 布林代數定理化簡
    { skill: 'law', minLv: 1, gen(lv) {
      const L = pick(lv === 1 ? LAWS.slice(0, 12) : LAWS);
      const [X, Y, Z] = pick(LETTERS);
      const r = mc(L.a(X, Y, Z), L.d(X, Y, Z), () => pick(['0', '1', X, ov(Y)]));
      return {
        prompt: `用布林代數定理化簡：<span class="expr">${L.q(X, Y, Z)}</span> = ?`,
        ...r,
        explain: `這題使用 <b>${L.law}</b>：<span class="expr">${L.q(X, Y, Z)} = ${L.a(X, Y, Z)}</span>`,
        _check: { L, letters: [X, Y, Z] },
      };
    } },
    // 2. 卡諾圖方格編號
    { skill: 'map', minLv: 1, gen(lv) {
      const n = lv === 1 ? 3 : 4;
      const L = layout(n);
      const r = pick(L.rows), c = pick(L.cols);
      const m = cellM(n, r, c);
      const ri = L.rows.indexOf(r), ci = L.cols.indexOf(c);
      const natural = ri * L.cols.length + ci; // 誤把方格由左到右依序編號
      const rev = parseInt(bits(m, n).split('').reverse().join(''), 2);
      return {
        prompt: `${n} 變數卡諾圖中，標示 <b>?</b> 的方格是哪一個最小項？${kmap(n, { mark: new Set([m]) })}`,
        ...mc(`m${m}`, [`m${natural}`, `m${rev}`, `m${m ^ 1}`, `m${m ^ (1 << (n - 1))}`], () => `m${rnd(0, 2 ** n - 1)}`),
        explain: `列（縱向）${L.rowVars} = ${bits(r, L.rv)}，行（橫向）${L.colVars} = ${bits(c, L.cv)}，合起來 ${VARS.slice(0, n)} = ${bits(m, n)}<sub>(2)</sub> = <b>${m}</b>。<br>⚠ 卡諾圖的排列是 00、01、<b>11、10</b>（格雷碼），不能由左到右直接 0、1、2、3 數下去。${kmap(n, { index: true, hl: new Set([m]) })}`,
      };
    } },
    // 3. 從卡諾圖寫出 Σm
    { skill: 'map', minLv: 1, gen(lv) {
      const n = lv === 1 ? 3 : 4;
      const k = rnd(3, n === 3 ? 4 : 6);
      const ones = shuffle([...Array(2 ** n).keys()]).slice(0, k).sort((a, b) => a - b);
      const vals = Object.fromEntries(ones.map((m) => [m, '1']));
      const L = layout(n);
      const natural = ones.map((m) => { const r = m >> L.cv, c = m & (2 ** L.cv - 1); return L.rows.indexOf(r) * L.cols.length + L.cols.indexOf(c); }).sort((a, b) => a - b);
      const drop = ones.slice(1);
      const add = [...new Set([...ones, ...[...Array(2 ** n).keys()].filter((x) => !ones.includes(x)).slice(0, 1)])].sort((a, b) => a - b);
      return {
        prompt: `這張卡諾圖代表的函數 F 是？${kmap(n, { values: vals })}`,
        ...mc(sigma(ones), [sigma(natural), sigma(drop), sigma(add)], () => sigma(shuffle([...Array(2 ** n).keys()]).slice(0, k).sort((a, b) => a - b))),
        explain: `把標「1」的方格換成最小項編號（列 ${L.rowVars}、行 ${L.colVars}，格雷碼順序）：<b>F = ${sigma(ones)}</b>${kmap(n, { values: vals, index: true })}`,
      };
    } },
    // 4. 圈選區塊 → 積項
    { skill: 'simp', minLv: 1, gen(lv) {
      const n = lv === 1 ? 3 : 4;
      const size = lv === 1 ? rnd(1, 2) : rnd(1, n === 4 ? 3 : 2);
      const cube = randCube(n, size);
      const cells = new Set(cellsOf(cube, n));
      const ds = [mutate(cube), mutate(cube), mutate(cube), mutate(mutate(cube))];
      const elim = [...cube].filter((c) => c === '-').map((_, i) => i);
      return {
        prompt: `卡諾圖中被圈起來的 <b>${cells.size} 格</b>代表哪一個積項？${kmap(n, { hl: cells, index: true })}`,
        ...mc(termHTML(cube), ds.map(termHTML), () => termHTML(randCube(n, size))),
        explain: `圈 ${cells.size} 格可消去 ${elim.length} 個變數。在這 ${cells.size} 格裡<b>值有變化的變數</b>（${cube.split('').map((c, i) => (c === '-' ? VARS[i] : null)).filter(Boolean).join('、')}）消去；<b>值固定的變數</b>保留：固定為 1 寫原變數、固定為 0 寫補數 → <b>${termHTML(cube)}</b>`,
      };
    } },
    // 5. 最簡 SOP（含不在意項）
    { skill: 'simp', minLv: 1, gen(lv) {
      let n, ones, dcs, sol, guard = 0;
      do {
        n = lv === 1 ? 3 : lv === 2 ? pick([3, 4]) : 4;
        const set = new Set();
        const nc = rnd(1, n === 3 ? 2 : 3);
        for (let i = 0; i < nc; i++) cellsOf(randCube(n, rnd(1, n === 3 ? 2 : 3)), n).forEach((m) => set.add(m));
        if (Math.random() < 0.3) set.add(rnd(0, 2 ** n - 1));
        ones = [...set].sort((a, b) => a - b);
        dcs = [];
        if (lv >= 2 && Math.random() < 0.5) dcs = shuffle([...Array(2 ** n).keys()].filter((m) => !set.has(m))).slice(0, rnd(1, 3)).sort((a, b) => a - b);
        sol = minimize(n, ones, dcs);
      } while ((ones.length < 2 || ones.length > 2 ** n - 3 || sol.length > 3 || sol.length < 1 || sol.some((c) => !lits(c))) && guard++ < 200);
      const care = (m) => !dcs.includes(m);
      const F = (m) => ones.includes(m);
      const wrong = (cubes) => [...Array(2 ** n).keys()].some((m) => care(m) && evalSop(cubes, m, n) !== F(m));
      const cands = [];
      for (let t = 0; t < 40 && cands.length < 6; t++) {
        const alt = sol.slice();
        const r = rnd(0, 2);
        if (r === 2 && alt.length > 1) alt.splice(rnd(0, alt.length - 1), 1);
        else { const i = rnd(0, alt.length - 1); alt[i] = mutate(alt[i]); }
        if (wrong(alt)) cands.push(sopHTML(alt.sort()));
      }
      const vals = Object.fromEntries([...ones.map((m) => [m, '1']), ...dcs.map((m) => [m, 'X'])]);
      const fx = `F(${VARS.slice(0, n).split('').join(',')}) = ${sigma(ones)}${dcs.length ? ` + Σd(${dcs.join(',')})` : ''}`;
      const groups = sol.map((c) => ({ cells: new Set(cellsOf(c, n)) }));
      return {
        prompt: `${fx}，最簡 SOP 式是？${kmap(n, { values: vals })}`,
        ...mc(sopHTML(sol), cands, () => { // 備用選項也必須「真的錯」
          for (let t = 0; t < 50; t++) { const r = [randCube(n, rnd(1, 2)), randCube(n, rnd(1, 2))]; if (wrong(r)) return sopHTML(r.sort()); }
          return '0';
        }),
        explain: `孤立的方格先圈、區塊越大越好${dcs.length ? '（X 可以幫忙把圈加大，但不必全部圈到）' : ''}：<br>${sol.map((c, k) => `<span class="gtag g${k}">圈 ${k + 1}</span> ${cellsOf(c, n).map((m) => (dcs.includes(m) ? `X${m}` : `m${m}`)).join(', ')} → <b>${termHTML(c)}</b>`).join('<br>')}<br>最簡 SOP：<b>F = ${sopHTML(sol)}</b>${kmap(n, { values: vals, groups, index: true })}`,
        _check: { n, ones, dcs },
      };
    } },
    // 6. 點選方格：積項涵蓋哪些方格（互動）
    { skill: 'map', minLv: 2, gen(lv) {
      const n = lv >= 3 ? 4 : pick([3, 4]);
      const cube = randCube(n, rnd(1, 2));
      const cells = cellsOf(cube, n);
      return {
        type: 'cells', n,
        prompt: `請在卡諾圖上<b>點出積項 <span class="expr">${termHTML(cube)}</span> 涵蓋的所有方格</b>，再按「確認」。`,
        answerSet: cells,
        explain: `${termHTML(cube)} 表示 ${cube.split('').map((c, i) => (c === '-' ? null : `${VARS[i]} = ${c}`)).filter(Boolean).join('、')}，其餘變數任意 → 共 ${cells.length} 格：${cells.map((m) => `m${m}`).join(', ')}${kmap(n, { hl: new Set(cells), index: true })}`,
      };
    } },
    // 7. 點選方格：相鄰方格（互動）
    { skill: 'map', minLv: 2, gen(lv) {
      const n = lv >= 3 ? 4 : pick([3, 4]);
      const m = rnd(0, 2 ** n - 1);
      const adj = [...Array(n).keys()].map((i) => m ^ (1 << i)).sort((a, b) => a - b);
      return {
        type: 'cells', n, given: m,
        prompt: `請<b>點出方格 m${m} 的所有相鄰方格</b>（不含 m${m} 本身），再按「確認」。`,
        answerSet: adj,
        explain: `相鄰方格＝只有<b>一個變數</b>不同。m${m} = ${bits(m, n)}<sub>(2)</sub>，每次改變一個位元：${adj.map((x) => `${bits(x, n)} = m${x}`).join('、')}，共 ${n} 格。<br>⚠ 卡諾圖最左與最右${n === 4 ? '、最上與最下' : ''}也算相鄰；對角線不算。${kmap(n, { hl: new Set(adj), index: true, star: new Set([m]) })}`,
      };
    } },
    // 8. 通用閘：等效函數
    { skill: 'univ', minLv: 1, gen() {
      const U = pick(UNIV);
      return { prompt: `通用閘電路 <b>${U.q}</b> 的輸出等於？`, ...mc(U.a, U.d, () => pick(['0', '1'])), explain: U.ex };
    } },
    // 9. 通用閘：數量與觀念
    { skill: 'univ', minLv: 2, gen() {
      const U = pick(UNIV_COUNT);
      return { prompt: U.q, ...mc(U.a, U.d, () => '5 個'), explain: U.ex };
    } },
  ];

  DLQ.ZONES.z2 = {
    id: 'z2', name: '化簡雙關', place: '化簡工坊', emoji: '🧮',
    units: '布林代數定理・卡諾圖・最簡 SOP・通用閘',
    intro: '電路太胖、太耗電！用布林代數與卡諾圖幫它瘦身。',
    skills: { law: '布林代數定理', map: '卡諾圖基礎', simp: '卡諾圖化簡', univ: '通用閘' },
    tips: [
      '<b>卡諾圖排列是格雷碼</b> 00、01、11、10；最左與最右（4 變數時最上與最下）也算相鄰，對角線不算。',
      '<b>圈選格數必須是 2ⁿ</b>：圈 2 格消 1 個變數、圈 4 格消 2 個；孤立的先圈、圈越大越好，X 可以幫忙但不必圈到。',
      `<b>笛摩根定理</b>：${ov('AB')} = ${ov('A')} + ${ov('B')}、${ov('A + B')} = ${ov('A')}${ov('B')}；只用 NAND（或只用 NOR）就能組出任何電路，所以叫<b>通用閘</b>。`,
    ],
    pool,
  };
  Object.assign(DLQ, { kmap, _k: { minimize, cellsOf, covers, termHTML, sopHTML, evalSop, layout, cellM, LAWS } });
})(typeof window !== 'undefined' ? window : globalThis);
