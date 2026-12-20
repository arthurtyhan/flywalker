/* OASIS 數位邏輯圖書館 — 序向邏輯密殿，分成兩區：
 *   記憶之殿（單元 15、16）：S-R 栓、S-R／D／J-K／T 正反器、預設與清除、時序參數
 *   時間之塔（單元 17、18）：漣波（非同步）計數器、模數、激勵表、同步計數器設計
 * 符號依課堂講義：Q<sub>n</sub> 現態、Q<sub>n+1</sub> 次態；CLR、PR 為低態動作；
 * 計數器輸出 Q<sub>D</sub>Q<sub>C</sub>Q<sub>B</sub>Q<sub>A</sub>，A 為最低位元（第一級）。
 */
(function (root) {
  'use strict';
  const DLQ = typeof module !== 'undefined' && module.exports ? require('./questions.js') : root.DLQ;
  const { mc, rnd, pick, shuffle, bin } = DLQ._util;

  const s = (v, i) => `${v}<sub>${i}</sub>`;
  const ov = (x) => `<span class="ov">${x}</span>`;
  const code = (x) => `<code>${x}</code>`;
  const Qn = s('Q', 'n'), Qn1 = s('Q', 'n+1');
  const CLR = ov('CLR'), PR = ov('PR');
  const arrow = (arr) => arr.join(' → ');

  // ---------- 正反器行為 ----------
  const FN = { hold: `保持（${Qn1} = ${Qn}）`, reset: `重置（${Qn1} = 0）`, set: `設定（${Qn1} = 1）`, bad: '不允許（禁止使用）', tog: `反轉（${Qn1} = ${ov(Qn)}）` };
  const srFn = (S, R) => (S && R ? 'bad' : S ? 'set' : R ? 'reset' : 'hold');
  const jkFn = (J, K) => (J && K ? 'tog' : J ? 'set' : K ? 'reset' : 'hold');
  const jkNext = (J, K, q) => (J && K ? 1 - q : J ? 1 : K ? 0 : q);
  // 激勵表
  const EXC = {
    JK: { '00': 'J = 0，K = X', '01': 'J = 1，K = X', '10': 'J = X，K = 1', '11': 'J = X，K = 0' },
    SR: { '00': 'S = 0，R = X', '01': 'S = 1，R = 0', '10': 'S = 0，R = 1', '11': 'S = X，R = 0' },
  };
  const fmtHz = (hz) => (hz >= 1e6 ? `${+(hz / 1e6).toFixed(3)} MHz` : hz >= 1e3 ? `${+(hz / 1e3).toFixed(3)} kHz` : `${+hz.toFixed(3)} Hz`);

  // ===================== 記憶之殿 =====================
  const mem = [
    // 1. S-R 栓（NOR）
    { skill: 'latch', minLv: 1, gen() {
      const S = rnd(0, 1), R = Math.random() < 0.2 ? S : rnd(0, 1), q = rnd(0, 1);
      const opts = [FN.hold, FN.reset, FN.set, FN.bad];
      const f = srFn(S, R);
      return {
        prompt: `NOR 閘構成的 <b>S-R 栓</b>：目前 ${Qn} = ${q}，輸入 S = ${S}、R = ${R}，輸出會？`,
        options: opts, answer: opts.indexOf(FN[f]),
        explain: `S-R 栓：S = R = 0 <b>保持</b>；S = 1 <b>設定</b>（Q = 1）；R = 1 <b>重置</b>（Q = 0）；S = R = 1 時兩輸出不再互為反相，回到 0 時會發生<b>競逐</b>，所以<b>不允許</b>。<br>本題 S = ${S}、R = ${R} → <b>${FN[f]}</b>${f === 'hold' ? `，Q 仍為 ${q}` : ''}。`,
        _in: { k: 'sr', S, R },
      };
    } },
    // 2. 時控 S-R 正反器（高準位控制）
    { skill: 'latch', minLv: 2, gen() {
      const CK = Math.random() < 0.35 ? 0 : 1, S = rnd(0, 1), R = Math.random() < 0.2 ? S : rnd(0, 1);
      const opts = [FN.hold, FN.reset, FN.set, FN.bad];
      const f = CK ? srFn(S, R) : 'hold';
      return {
        prompt: `<b>高準位控制</b>的時控 S-R 正反器：CK = ${CK}、S = ${S}、R = ${R}，輸出會？`,
        options: opts, answer: opts.indexOf(FN[f]),
        explain: CK ? `CK = 1 時正反器像 S-R 栓一樣動作：S = ${S}、R = ${R} → <b>${FN[f]}</b>。<br>⚠ 準位控制在 CK = 1 的整段期間，輸出都會跟著輸入變，所以後來才發展出<b>邊緣觸發</b>。` : `CK = 0 時兩個輸入的及閘被關閉，不管 S、R 為何，輸出都<b>保持</b>不變。`,
        _in: { k: 'csr', CK, S, R },
      };
    } },
    // 3. D 型正反器時序
    { skill: 'dff', minLv: 1, gen(lv) {
      const n = lv === 1 ? 3 : 4;
      const D = [...Array(n)].map(() => rnd(0, 1));
      const q0 = rnd(0, 1);
      const ans = arrow(D);
      const lag = arrow([q0, ...D.slice(0, n - 1)]);
      const inv = arrow(D.map((x) => 1 - x));
      return {
        prompt: `正緣觸發 <b>D 型正反器</b>，Q 初值為 ${q0}。連續 ${n} 個正緣時 D 依序為 ${arrow(D)}，每個正緣之後的 Q 依序為？`,
        ...mc(ans, [lag, inv, arrow(D.slice().reverse())], () => arrow([...Array(n)].map(() => rnd(0, 1)))),
        explain: `D 型正反器：觸發邊緣時 <b>${Qn1} = D</b>，其他時間保持。所以每個正緣之後 Q 就等於當時的 D：<b>${ans}</b>。<br>💡 D 型正反器可以用來儲存 1 個位元；4 個並排就是 4 位元暫存器。`,
        _in: { k: 'dseq', D },
      };
    } },
    // 4. 預設與清除（低態動作）
    { skill: 'dff', minLv: 2, gen() {
      const c = pick([[0, 1], [1, 0], [1, 1], [1, 1], [0, 0]]);
      const [pr, clr] = c, D = rnd(0, 1);
      const opts = ['Q = 0', 'Q = 1', '不允許（兩者同時動作）', 'Q 保持不變'];
      const a = !pr && !clr ? 2 : !clr ? 0 : !pr ? 1 : D;
      return {
        prompt: `含預設與清除的正緣觸發 D 型正反器：${PR} = ${pr}、${CLR} = ${clr}、D = ${D}，時脈出現正緣後，輸出為？`,
        options: opts, answer: a,
        explain: `${PR}、${CLR} 是<b>低態動作</b>（等於 0 才動作），而且優先於時脈：<br>${CLR} = 0 → Q = 0；${PR} = 0 → Q = 1；兩者同時為 0 不允許；兩者都是 1 時才正常工作（正緣時 Q = D）。<br>本題 → <b>${opts[a]}</b>。`,
        _in: { k: 'prclr', pr, clr, D },
      };
    } },
    // 5. J-K 正反器單步
    { skill: 'jk', minLv: 1, gen() {
      const J = rnd(0, 1), K = rnd(0, 1), q = rnd(0, 1);
      const nq = jkNext(J, K, q);
      const label = (f) => `${FN[f]}，Q = ${f === 'hold' ? q : f === 'set' ? 1 : f === 'reset' ? 0 : 1 - q}`;
      const opts = ['hold', 'reset', 'set', 'tog'].map(label);
      return {
        prompt: `正緣觸發 <b>J-K 正反器</b>：目前 ${Qn} = ${q}，J = ${J}、K = ${K}，正緣之後？`,
        options: opts, answer: ['hold', 'reset', 'set', 'tog'].indexOf(jkFn(J, K)),
        explain: `J-K 特性表：J K = 00 保持、01 重置、10 設定、<b>11 反轉</b>（J-K 正反器把 S-R 的「不允許」改成了反轉）。<br>本題 J K = ${J}${K} → <b>${FN[jkFn(J, K)]}</b>，Q = ${nq}。`,
        _in: { k: 'jk', J, K, q },
      };
    } },
    // 6. J-K 正反器時序
    { skill: 'jk', minLv: 2, gen() {
      const n = 4, q0 = rnd(0, 1);
      const JK = [...Array(n)].map(() => [rnd(0, 1), rnd(0, 1)]);
      if (!JK.some(([j, k]) => j && k)) JK[rnd(0, n - 1)] = [1, 1];
      let q = q0; const out = JK.map(([j, k]) => (q = jkNext(j, k, q)));
      let q2 = q0; const asHold = JK.map(([j, k]) => (q2 = j && k ? q2 : jkNext(j, k, q2)));
      let q3 = q0; const asSet = JK.map(([j, k]) => (q3 = j && k ? 1 : jkNext(j, k, q3)));
      return {
        prompt: `正緣觸發 J-K 正反器，Q 初值為 ${q0}。連續 4 個正緣時 (J, K) 依序為 ${JK.map(([j, k]) => `(${j},${k})`).join('、')}，每個正緣之後的 Q 依序為？`,
        ...mc(arrow(out), [arrow(asHold), arrow(asSet), arrow(out.map((x) => 1 - x))], () => arrow([...Array(n)].map(() => rnd(0, 1)))),
        explain: `逐一套用特性表（00 保持、01 重置、10 設定、11 反轉）：<br>${JK.map(([j, k], i) => `第 ${i + 1} 個正緣 (${j},${k}) → ${FN[jkFn(j, k)].split('（')[0]} → Q = ${out[i]}`).join('<br>')}`,
        _in: { k: 'jkseq', q0, JK },
      };
    } },
    // 7. T 型正反器時序
    { skill: 'jk', minLv: 2, gen() {
      const n = 4, q0 = rnd(0, 1);
      const T = [...Array(n)].map(() => rnd(0, 1));
      if (!T.includes(1)) T[rnd(0, n - 1)] = 1;
      let q = q0; const out = T.map((t) => (q = t ? 1 - q : q));
      return {
        prompt: `正緣觸發 <b>T 型正反器</b>，Q 初值為 ${q0}。連續 4 個正緣時 T 依序為 ${arrow(T)}，每個正緣之後的 Q 依序為？`,
        ...mc(arrow(out), [arrow(T), arrow(out.map((x) => 1 - x)), arrow(T.map((x) => 1 - x))], () => arrow([...Array(n)].map(() => rnd(0, 1)))),
        explain: `T 型正反器：T = 0 <b>保持</b>、T = 1 <b>反轉</b>（${Qn1} = T ⊕ ${Qn}）。由 Q = ${q0} 開始：${T.map((t, i) => `T=${t} → ${out[i]}`).join('、')}。<br>💡 J-K 正反器的 J、K 接在一起就成了 T 型正反器。`,
        _in: { k: 'tseq', q0, T },
      };
    } },
    // 8. 特性方程式
    { skill: 'char', minLv: 1, gen() {
      const EQ = {
        D: `${Qn1} = D`, T: `${Qn1} = T ⊕ ${Qn}`,
        JK: `${Qn1} = J${ov(Qn)} + ${ov('K')}${Qn}`, SR: `${Qn1} = S + ${ov('R')}${Qn}（SR = 0）`,
      };
      const t = pick(Object.keys(EQ));
      const name = { D: 'D 型', T: 'T 型', JK: 'J-K', SR: 'S-R' }[t];
      return {
        prompt: `<b>${name}正反器</b>的特性方程式是？`,
        ...mc(EQ[t], Object.keys(EQ).filter((k) => k !== t).map((k) => EQ[k]), () => '—'),
        explain: `四種正反器的特性方程式：<br>D：${EQ.D}<br>T：${EQ.T}（T = 1 反轉）<br>J-K：${EQ.JK}<br>S-R：${EQ.SR}`,
        _in: { k: 'eq', t },
      };
    } },
    // 9. 觀念題：觸發方式、時序參數、正反器轉換
    { skill: 'char', minLv: 1, gen() {
      const C = pick([
        { q: '輸出只在時脈由 0 變 1 的瞬間才可能改變，這種正反器稱為？', a: '正緣觸發', d: ['負緣觸發', '高準位控制', '低準位控制'], ex: '時脈由 0 → 1 的瞬間為<b>正緣</b>（↑），由 1 → 0 為<b>負緣</b>（↓）；準位控制則是在整段高（或低）準位期間都會反應。' },
        { q: '輸入訊號必須在時脈觸發<b>之前</b>就保持穩定的最短時間，稱為？', a: `建立時間 ${s('t', 'S')}`, d: [`保持時間 ${s('t', 'H')}`, `傳遞延遲 ${s('t', 'p')}`, '時脈週期'], ex: `<b>建立時間 ${s('t', 'S')}</b>：觸發前輸入要先穩定；<b>保持時間 ${s('t', 'H')}</b>：觸發後輸入還要再撐一下；<b>傳遞延遲 ${s('t', 'p')}</b>：時脈改變到輸出穩定所需的時間。` },
        { q: '時脈觸發<b>之後</b>，輸入訊號仍須維持穩定的最短時間，稱為？', a: `保持時間 ${s('t', 'H')}`, d: [`建立時間 ${s('t', 'S')}`, `傳遞延遲 ${s('t', 'p')}`, '上升時間'], ex: `<b>保持時間 ${s('t', 'H')}</b>：觸發後輸入還要維持穩定；建立時間 ${s('t', 'S')} 則是觸發<b>前</b>要先穩定的時間。` },
        { q: '時脈改變後，輸出端產生穩定改變所需的延遲時間稱為？', a: `傳遞延遲 ${s('t', 'p')}`, d: [`建立時間 ${s('t', 'S')}`, `保持時間 ${s('t', 'H')}`, '時脈週期'], ex: `訊號通過邏輯閘需要時間，稱為<b>傳遞延遲 ${s('t', 'p')}</b>，約數奈秒，通常在波形 50% 處量測。` },
        { q: '把 J-K 正反器的 J、K 兩個輸入接在一起，會變成哪一種正反器？', a: 'T 型正反器', d: ['D 型正反器', 'S-R 正反器', 'S-R 栓'], ex: 'J = K = T：T = 0 時 J K = 00 保持；T = 1 時 J K = 11 反轉 → 就是 <b>T 型正反器</b>。' },
        { q: 'S-R 栓為什麼不允許 S = R = 1？', a: '兩個輸出不再互為反相，回到 0 時會發生競逐', d: ['會使輸出永遠為 1', '會燒毀邏輯閘', '輸出會保持不變'], ex: 'S = R = 1 時 Q 與 Q̄ 同時為 0，不再是雙穩態；兩輸入同時回到 0 時，最後狀態取決於誰快，稱為<b>競逐（Race Condition）</b>。' },
        { q: '要儲存 4 位元的資料，最少需要幾個 D 型正反器？', a: '4 個', d: ['2 個', '8 個', '16 個'], ex: '一個 D 型正反器儲存 1 個位元，4 位元資料就需要 <b>4 個</b>，時脈接在一起同時存入。' },
        { q: `含清除接腳的正反器，${CLR} 標示上面有一條橫線，表示？`, a: '低態動作：等於 0 時才清除', d: ['高態動作：等於 1 時才清除', '只在正緣時才清除', '清除後 Q = 1'], ex: `接腳名稱上的橫線（或小圓圈）代表<b>低態動作</b>：${CLR} = 0 時 Q = 0，${PR} = 0 時 Q = 1。` },
      ]);
      return { prompt: C.q, ...mc(C.a, C.d, () => '—'), explain: C.ex };
    } },
  ];

  // ===================== 時間之塔 =====================
  const L = 'ABCD';
  const qs = (n) => [...Array(n).keys()].reverse().map((i) => s('Q', L[i])).join(''); // Q_D Q_C Q_B Q_A
  const tower = [
    // 1. 除頻
    { skill: 'ripple', minLv: 1, gen() {
      const f = pick([1, 2, 4, 8, 16, 32, 64]) * 1000 * pick([1, 1, 10]);
      const k = rnd(1, 4);
      const ans = fmtHz(f / 2 ** k);
      return {
        prompt: `4 位元漣波計數器（J = K = 1），輸入時脈 ${s('f', 'CK')} = ${fmtHz(f)}，第 ${k} 級輸出 ${s('Q', L[k - 1])} 的頻率是？`,
        ...mc(ans, [fmtHz(f / 2 ** (k - 1)), fmtHz(f / 2 ** (k + 1)), fmtHz(f * 2 ** k), fmtHz(f / (2 * k + 1))], () => fmtHz(f / 2 ** rnd(5, 8))),
        explain: `J = K = 1 時正反器每次觸發都反轉，輸出頻率是輸入的一半（<b>除 2 除頻器</b>）。串接 ${k} 級 → 除以 2<sup>${k}</sup> = ${2 ** k}：${fmtHz(f)} ÷ ${2 ** k} = <b>${ans}</b>。`,
        _in: { k: 'div', f, kk: k },
      };
    } },
    // 2. 計數若干脈波後的狀態（上數／下數）
    { skill: 'ripple', minLv: 1, gen(lv) {
      const n = lv === 1 ? 3 : 4, M = 2 ** n;
      const down = lv >= 2 && Math.random() < 0.5;
      const st = rnd(0, M - 1), k = rnd(2, lv === 1 ? 5 : 9);
      const end = down ? ((st - k) % M + M) % M : (st + k) % M;
      const wrongDir = down ? (st + k) % M : ((st - k) % M + M) % M;
      return {
        prompt: `${n} 位元漣波<b>${down ? '下數' : '上數'}</b>計數器，目前 ${qs(n)} = ${code(bin(st, n))}，再輸入 ${k} 個時脈後，輸出為？`,
        ...mc(bin(end, n), [bin(wrongDir, n), bin((end + 1) % M, n), bin(down ? st - k + M * 2 : st + k, n + 1).slice(-n - 1), bin(end, n).split('').reverse().join('')], () => bin(rnd(0, M - 1), n)),
        explain: `${bin(st, n)} = ${st}，${down ? '下數' : '上數'} ${k} 次：${st} ${down ? '−' : '+'} ${k} = ${down ? st - k : st + k}${(down ? st - k < 0 : st + k >= M) ? `，超出範圍要<b>${down ? '加' : '減'} ${M}</b>（模數 ${M} 會循環）→ ${end}` : ''}，所以 ${qs(n)} = <b>${bin(end, n)}</b>。`,
        _in: { k: 'cnt', n, st, kk: k, down },
      };
    } },
    // 3. 模數 N 漣波計數器：NAND 接哪些輸出去清除
    { skill: 'ripple', minLv: 2, gen() {
      const N = pick([5, 6, 7, 9, 10, 11, 12, 13, 14]);
      const n = Math.ceil(Math.log2(N + 1));
      const pins = (v) => [...Array(n).keys()].reverse().filter((i) => (v >> i) & 1).map((i) => s('Q', L[i])).join('、');
      return {
        prompt: `用 T 型正反器設計計數 0～${N - 1} 的<b>模數 ${N}</b> 漣波計數器，利用 NAND 閘接到 ${CLR} 清除，NAND 的輸入應該接哪些輸出？`,
        ...mc(pins(N), [pins(N - 1), pins(N + 1), pins(2 ** n - 1)].filter((x) => x), () => pins(rnd(1, 2 ** n - 1))),
        explain: `計數到 ${N - 1} 之後的下一個狀態 <b>${N} = ${bin(N, n)}</b> 是「不想要的狀態」。一出現就讓 NAND 輸出 0 → ${CLR} = 0 → 全部清除回 0。<br>${bin(N, n)} 中為 1 的位元是 <b>${pins(N)}</b>，把它們接到 NAND。`,
        _in: { k: 'nand', N },
      };
    } },
    // 4. 漣波計數器的最高時脈頻率
    { skill: 'ripple', minLv: 2, gen() {
      const n = rnd(3, 10), td = pick([10, 20, 25, 40, 50]);
      const tot = n * td; // ns
      const f = 1e9 / tot;
      return {
        prompt: `由 ${n} 個正反器構成的漣波計數器，每個正反器延遲 ${s('t', 'd')} = ${td} ns，時脈頻率必須小於？`,
        ...mc(fmtHz(f), [fmtHz(1e9 / td), fmtHz(f * 2), fmtHz(1e9 / (tot * 2))], () => fmtHz(1e9 / (td * rnd(11, 20)))),
        explain: `漣波計數器的正反器一級一級轉態，最壞情況要等 ${n} × ${td} ns = <b>${tot} ns</b> 輸出才穩定。<br>時脈週期必須大於 ${tot} ns → 頻率 &lt; 1 ÷ ${tot} ns = <b>${fmtHz(f)}</b>。`,
        _in: { k: 'fmax', n, td },
      };
    } },
    // 5. 需要幾個正反器
    { skill: 'mod', minLv: 1, gen() {
      if (Math.random() < 0.35) {
        const n = rnd(2, 6);
        return {
          prompt: `用 ${n} 個正反器構成的二進位計數器，最大模數（可計數的狀態數）是？`,
          ...mc(String(2 ** n), [String(2 ** n - 1), String(2 * n), String(2 ** (n + 1))], () => String(n)),
          explain: `${n} 個正反器有 2<sup>${n}</sup> = <b>${2 ** n}</b> 種狀態（0～${2 ** n - 1}），所以最大模數是 ${2 ** n}。`,
          _in: { k: 'modmax', n },
        };
      }
      const N = rnd(3, 40);
      const n = Math.ceil(Math.log2(N));
      return {
        prompt: `設計一個<b>模數 ${N}</b>（計數 0～${N - 1}）的計數器，至少需要幾個正反器？`,
        ...mc(`${n} 個`, [`${n - 1} 個`, `${n + 1} 個`, `${N} 個`], () => `${n + 2} 個`),
        explain: `n 個正反器有 2<sup>n</sup> 個狀態，要找 2<sup>n</sup> ≥ ${N} 的最小 n：2<sup>${n - 1}</sup> = ${2 ** (n - 1)} 不夠，2<sup>${n}</sup> = ${2 ** n} ≥ ${N} → <b>${n} 個</b>。`,
        _in: { k: 'nff', N },
      };
    } },
    // 6. 由最大狀態值決定正反器數（同步計數器設計步驟）
    { skill: 'mod', minLv: 2, gen() {
      const len = rnd(4, 6);
      const seq = shuffle([...Array(rnd(8, 16)).keys()]).slice(0, len);
      const max = Math.max(...seq);
      const n = Math.max(1, Math.ceil(Math.log2(max + 1)));
      return {
        prompt: `同步計數器依 ${arrow(seq)} → ${seq[0]} 循環（共 ${len} 個狀態），至少需要幾個正反器？`,
        ...mc(`${n} 個`, [`${Math.ceil(Math.log2(len))} 個`, `${n + 1} 個`, `${len} 個`, `${n - 1} 個`], () => `${n + 2} 個`),
        explain: `正反器數量由<b>最大的狀態值</b>決定，不是由狀態個數決定：最大值 ${max} = ${bin(max, n)}<sub>(2)</sub>，需要 2<sup>n</sup> &gt; ${max} → n = <b>${n}</b>。${Math.ceil(Math.log2(len)) !== n ? `<br>⚠ 只看狀態個數 ${len} 會以為 ${Math.ceil(Math.log2(len))} 個就夠，但這樣寫不出 ${max}。` : ''}`,
        _in: { k: 'nffseq', max },
      };
    } },
    // 7. 激勵表
    { skill: 'exc', minLv: 1, gen() {
      const t = pick(['JK', 'JK', 'SR']);
      const a = rnd(0, 1), b = rnd(0, 1);
      const key = `${a}${b}`;
      const opts = Object.values(EXC[t]);
      return {
        prompt: `使用 <b>${t === 'JK' ? 'J-K' : 'S-R'} 正反器</b>，要讓輸出 ${Qn} → ${Qn1} 從 <b>${a} → ${b}</b>，輸入應為？（X 表示不在意）`,
        options: opts, answer: opts.indexOf(EXC[t][key]),
        explain: `激勵表是「已知現態、次態，逆推輸入」。${t === 'JK' ? 'J-K' : 'S-R'} 激勵表：<br>${Object.entries(EXC[t]).map(([k, v]) => `${k[0]} → ${k[1]}：${v}`).join('<br>')}<br>${t === 'JK' ? `例如 ${a} → ${b}：${a === b ? (a ? 'J=X（設定或反轉都行），K 必須 0' : 'J 必須 0，K=X（保持或重置都行）') : (b ? 'J 必須 1（設定或反轉都會變 1），K=X' : 'K 必須 1（重置或反轉都會變 0），J=X')}。` : ''}<br>💡 D 型：D = ${Qn1}；T 型：T = ${Qn} ⊕ ${Qn1}。`,
        _in: { k: 'exc', t, a, b },
      };
    } },
    // 8. 同步計數器：D 型正反器的輸入
    { skill: 'sync', minLv: 2, gen() {
      const seq = shuffle([...Array(8).keys()]).slice(0, rnd(4, 6));
      const i = rnd(0, seq.length - 1);
      const cur = seq[i], nxt = seq[(i + 1) % seq.length], nn = seq[(i + 2) % seq.length];
      const D = s('D', 'C') + s('D', 'B') + s('D', 'A');
      return {
        prompt: `用 <b>D 型正反器</b>設計依 ${arrow(seq)} → ${seq[0]} 循環的同步計數器。現態 ${s('Q', 'C')}${s('Q', 'B')}${s('Q', 'A')} = ${code(bin(cur, 3))} 時，${D} 應為？`,
        ...mc(bin(nxt, 3), [bin(cur, 3), bin(nn, 3), bin(nxt, 3).split('').reverse().join(''), bin((cur + 1) & 7, 3)], () => bin(rnd(0, 7), 3)),
        explain: `D 型正反器的激勵最簡單：<b>D = 次態</b>。現態 ${cur}（${bin(cur, 3)}）的下一個狀態是 ${nxt}，所以 ${D} = <b>${bin(nxt, 3)}</b>。<br>⚠ 這個計數器不是一般的 +1 上數，要照題目給的順序。`,
        _in: { k: 'dsync', cur, nxt },
      };
    } },
    // 9. 同步計數器：某一級 J-K 輸入
    { skill: 'sync', minLv: 3, gen() {
      const seq = shuffle([...Array(8).keys()]).slice(0, rnd(4, 6));
      const i = rnd(0, seq.length - 1);
      const cur = seq[i], nxt = seq[(i + 1) % seq.length];
      const bit = rnd(0, 2);
      const a = (cur >> bit) & 1, b = (nxt >> bit) & 1;
      const name = L[bit];
      const opts = Object.values(EXC.JK).map((v) => v.replace('J', s('J', name)).replace('K', s('K', name)));
      return {
        prompt: `用 <b>J-K 正反器</b>設計依 ${arrow(seq)} → ${seq[0]} 循環的同步計數器。現態 ${s('Q', 'C')}${s('Q', 'B')}${s('Q', 'A')} = ${code(bin(cur, 3))} 時，第 ${name} 級的 ${s('J', name)}、${s('K', name)} 應為？`,
        options: opts, answer: Object.keys(EXC.JK).indexOf(`${a}${b}`),
        explain: `現態 ${bin(cur, 3)} → 次態 ${bin(nxt, 3)}，只看 ${s('Q', name)}：<b>${a} → ${b}</b>。查 J-K 激勵表：${a} → ${b} 為 <b>${EXC.JK[`${a}${b}`]}</b>。<br>每一級都這樣填完激勵表，再用卡諾圖化簡，就得到各級 J、K 的布林式（所有 CK 接在一起 → 同步）。`,
        _in: { k: 'jksync', a, b },
      };
    } },
    // 10. 觀念題
    { skill: 'sync', minLv: 1, gen() {
      const C = pick([
        { q: '所有正反器的 CK 都接到同一個時脈、同時轉態的計數器稱為？', a: '同步計數器', d: ['漣波計數器', '非同步計數器', '下數計數器'], ex: '<b>同步計數器</b>：所有 CK 接在一起；<b>漣波（非同步）計數器</b>：前一級的 Q 接到下一級的 CK，一級推一級，像池塘的漣波。' },
        { q: '漣波計數器又稱為？', a: '非同步計數器', d: ['同步計數器', '環形計數器', '移位暫存器'], ex: '漣波計數器的各級並<b>不是同時</b>改變狀態，所以又稱<b>非同步計數器</b>。' },
        { q: '漣波計數器最主要的缺點是？', a: '延遲一級一級累積，限制了時脈頻率', d: ['需要的正反器比較多', '無法做下數', '無法做除頻'], ex: `各級依序轉態，n 級要等 n × ${s('t', 'd')} 才穩定，所以時脈頻率不能太高；同步計數器所有級同時轉態，沒有這個問題。` },
        { q: '「激勵表」和「真值表（特性表）」最大的差別是？', a: '激勵表由現態與次態逆推輸入', d: ['激勵表由輸入推出輸出', '激勵表只能用於 D 型正反器', '兩者完全相同'], ex: '特性表是<b>順推</b>（給輸入求次態）；激勵表是<b>逆推</b>（要從現態變成次態，輸入必須是什麼）。設計同步計數器時要用激勵表。' },
        { q: '用 J-K 正反器做<b>下數</b>漣波計數器時，下一級的時脈要接前一級的？', a: `${ov('Q')}（反相輸出）`, d: ['Q（正相輸出）', '外部時脈', 'J 輸入'], ex: `上數接前一級的 Q；<b>下數接前一級的 ${ov('Q')}</b>（以負緣觸發為例），計數值就會依序遞減。` },
        { q: `上下數計數器的控制線 Up/${ov('Down')} = 1 時，計數器會？`, a: '上數', d: ['下數', '停止計數', '清除為 0'], ex: `Up/${ov('Down')} = 1 上數、= 0 下數，內部用 2 對 1 多工器選擇接 Q 或 ${ov('Q')}。` },
        { q: '同步計數器的設計步驟中，「畫狀態圖」之後下一步是？', a: '決定正反器數量', d: ['畫電路圖', '用卡諾圖化簡', '實作驗證'], ex: '設計步驟：① 畫狀態圖 → ② <b>決定正反器數量</b> → ③ 列狀態轉移表 → ④ 用激勵表填入輸入 → ⑤ 卡諾圖化簡 → ⑥ 畫電路圖 → ⑦ 實作驗證。' },
      ]);
      return { prompt: C.q, ...mc(C.a, C.d, () => '—'), explain: C.ex };
    } },
  ];

  DLQ.ZONES.mem = {
    id: 'mem', name: '記憶之殿', place: '序向邏輯密殿', emoji: '💾',
    units: 'S-R 栓・D／J-K／T 正反器・預設與清除・時序參數',
    skills: { latch: 'S-R 栓與正反器', dff: 'D 型正反器', jk: 'J-K 與 T 型正反器', char: '特性方程式與時序' },
    tips: [
      `<b>S-R</b>：S 設定、R 重置、都 0 保持、<b>都 1 不允許</b>；<b>J-K</b> 把「都 1」改成<b>反轉</b>；J、K 接在一起就是 <b>T 型</b>（T = 1 反轉）。`,
      `<b>D 型正反器</b>：觸發邊緣時 ${Qn1} = D；<b>邊緣觸發</b>只在 ↑（正緣）或 ↓（負緣）的瞬間改變，準位控制則整段期間都會變。`,
      `${CLR}、${PR} 是<b>低態動作</b>且優先於時脈：${CLR} = 0 → Q = 0、${PR} = 0 → Q = 1；${s('t', 'S')} 觸發前、${s('t', 'H')} 觸發後輸入都要穩定。`,
    ],
    pool: mem,
  };
  DLQ.ZONES.tower = {
    id: 'tower', name: '時間之塔', place: '序向邏輯密殿', emoji: '🕰️',
    units: '漣波（非同步）計數器・模數・激勵表・同步計數器',
    skills: { ripple: '漣波計數器', mod: '模數與正反器數', exc: '激勵表', sync: '同步計數器' },
    tips: [
      `<b>漣波計數器</b>：前一級 Q 接下一級 CK，每一級<b>除 2</b>；n 級延遲累積，時脈頻率 &lt; 1 ÷ (n × ${s('t', 'd')})。`,
      '<b>正反器數量</b>：n 個有 2ⁿ 個狀態；模數 N 計數器在狀態 <b>N</b> 出現時用 NAND 清除；自訂順序看<b>最大狀態值</b>。',
      `<b>激勵表逆推輸入</b>：J-K 0→0 (0,X)、0→1 (1,X)、1→0 (X,1)、1→1 (X,0)；D = 次態；T = ${Qn} ⊕ ${Qn1}。同步計數器所有 CK 接在一起。`,
    ],
    pool: tower,
  };
})(typeof window !== 'undefined' ? window : globalThis);
