/* OASIS 數位邏輯圖書館 — 題目產生器
 * 每題都由程式隨機產生並自動批改；每題附「這一題」的解題步驟，作為錯題知識卡。
 * 題目物件：{ zone, skill, prompt, options[4], answer, explain }
 */
(function (root) {
  'use strict';

  // ---------- 小工具 ----------
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = (arr) => arr[rnd(0, arr.length - 1)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const bin = (n, w) => (n >>> 0).toString(2).padStart(w, '0').slice(-w);
  const hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
  // 二進位分組顯示：由最低位元（右邊）起每 k 位一組，例如 11100 → 1 1100
const grp = (s, k = 4) => { const out = []; for (let i = s.length; i > 0; i -= k) out.unshift(s.slice(Math.max(0, i - k), i)); return out.join(' '); };
  const sub = (s, base) => `${s}<sub>(${base})</sub>`;
  const code = (s) => `<code>${s}</code>`;

  // 由正確答案與候選誤答組成 4 個不重複選項
  function mc(correct, distractors, fallback) {
    const opts = [String(correct)];
    for (const d of distractors) {
      const v = String(d);
      if (opts.length < 4 && !opts.includes(v)) opts.push(v);
    }
    let guard = 0;
    while (opts.length < 4 && guard++ < 200) {
      const v = String(fallback());
      if (!opts.includes(v)) opts.push(v);
    }
    const order = shuffle(opts);
    return { options: order, answer: order.indexOf(String(correct)) };
  }
  const flipBit = (n, w) => n ^ (1 << rnd(0, w - 1));

  // ---------- 第一區：密碼學徒的試煉（數目系統・編碼・補數・二進位運算） ----------
  const SKILL1 = { conv: '進制轉換', code: 'BCD 編碼', arith: '二進位運算', comp: '補數與有號數' };

  const zone1 = [
    // 1. 十進位 → 二進位
    { skill: 'conv', minLv: 1, gen(lv) {
      const w = [5, 7, 8][lv - 1];
      const n = rnd(Math.max(5, 2 ** (w - 2)), 2 ** w - 1);
      const ans = bin(n, w);
      const steps = []; let x = n;
      while (x > 0) { steps.push(`${x} ÷ 2 = ${Math.floor(x / 2)} … 餘 <b>${x % 2}</b>`); x = Math.floor(x / 2); }
      return {
        prompt: `館藏編號 ${sub(n, 10)} 要寫進紅石記憶體，請換成 ${w} 位元二進位：`,
        ...mc(grp(ans), [grp(bin(flipBit(n, w), w)), grp(ans.split('').reverse().join('')), grp(bin(n + 1, w)), grp(bin(n - 1, w))], () => grp(bin(rnd(0, 2 ** w - 1), w))),
        explain: `<b>除 2 取餘數，由下往上讀：</b><br>${steps.join('<br>')}<br>由最後一個餘數往上讀 → ${code(grp(ans))}（不足 ${w} 位前面補 0）`,
      };
    } },
    // 2. 二進位 → 十進位
    { skill: 'conv', minLv: 1, gen(lv) {
      const w = [5, 7, 8][lv - 1];
      const n = rnd(2 ** (w - 1), 2 ** w - 1);
      const b = bin(n, w);
      const terms = b.split('').map((d, i) => (d === '1' ? 2 ** (w - 1 - i) : null)).filter((v) => v !== null);
      const rev = parseInt(b.split('').reverse().join(''), 2);
      return {
        prompt: `門禁讀到二進位 ${sub(code(grp(b)), 2)}，等於十進位多少？`,
        ...mc(n, [rev, n + 2 ** rnd(0, 2), n - 2 ** rnd(0, 2), n ^ 1], () => rnd(2 ** (w - 1), 2 ** w - 1)),
        explain: `<b>位置權重相加：</b>為 1 的位元依序代表 ${terms.join('、')}<br>${terms.join(' + ')} = <b>${n}</b>`,
      };
    } },
    // 3. 二進位 ↔ 十六進位
    { skill: 'conv', minLv: 1, gen() {
      const n = rnd(16, 255);
      const b = bin(n, 8), h = hex(n, 2);
      const hi = b.slice(0, 4), lo = b.slice(4);
      const explain = `<b>每 4 個位元一組：</b>${code(hi)} = ${hex(parseInt(hi, 2), 1)}，${code(lo)} = ${hex(parseInt(lo, 2), 1)}<br>所以 ${code(grp(b))}<sub>(2)</sub> = <b>${h}</b><sub>(16)</sub>`;
      if (Math.random() < 0.5) {
        const swap = h[1] + h[0];
        return {
          prompt: `把 ${sub(code(grp(b)), 2)} 寫成十六進位：`,
          ...mc(h, [swap, hex((n + 16) & 255, 2), hex(n ^ 1, 2), String(n)], () => hex(rnd(16, 255), 2)),
          explain,
        };
      }
      return {
        prompt: `把十六進位 ${sub(h, 16)} 寫成 8 位元二進位：`,
        ...mc(grp(b), [grp(lo + hi), grp(bin(flipBit(n, 8), 8)), grp(bin(n + 16 & 255, 8))], () => grp(bin(rnd(16, 255), 8))),
        explain,
      };
    } },
    // 4. 二進位 → 八進位
    { skill: 'conv', minLv: 2, gen() {
      const n = rnd(64, 511);
      const b = bin(n, 9);
      const o = n.toString(8);
      const parts = [b.slice(0, 3), b.slice(3, 6), b.slice(6)];
      const wrong4 = parseInt(b.slice(1), 2).toString(16).toUpperCase(); // 誤用 4 位一組
      return {
        prompt: `把 ${sub(code(grp(b, 3)), 2)} 寫成八進位：`,
        ...mc(o, [o.split('').reverse().join(''), (n + 8).toString(8), (n ^ 1).toString(8), wrong4], () => rnd(64, 511).toString(8)),
        explain: `<b>每 3 個位元一組（八進位）：</b>${parts.map((p) => `${code(p)} = ${parseInt(p, 2)}`).join('，')}<br>所以答案是 <b>${o}</b><sub>(8)</sub>`,
      };
    } },
    // 5. BCD 編碼
    { skill: 'code', minLv: 1, gen() {
      const n = rnd(12, 99);
      const d1 = Math.floor(n / 10), d0 = n % 10;
      const bcd = `${bin(d1, 4)} ${bin(d0, 4)}`;
      return {
        prompt: `把十進位 ${sub(n, 10)} 編成 <b>BCD 碼</b>：`,
        ...mc(bcd, [grp(bin(n, 8)), `${bin(d0, 4)} ${bin(d1, 4)}`, `${bin(d1, 4)} ${bin(d0 ^ 1, 4)}`], () => `${bin(rnd(0, 9), 4)} ${bin(rnd(0, 9), 4)}`),
        explain: `<b>BCD 是「每一個十進位數字」各用 4 位元表示：</b>${d1} → ${code(bin(d1, 4))}，${d0} → ${code(bin(d0, 4))}<br>答案 ${code(bcd)}。<br>⚠ 常見錯誤：把整個 ${n} 直接換成二進位 ${code(grp(bin(n, 8)))}，那是純二進位，不是 BCD。`,
      };
    } },
    // 6. BCD 解碼
    { skill: 'code', minLv: 2, gen() {
      const n = rnd(12, 99);
      const d1 = Math.floor(n / 10), d0 = n % 10;
      const raw = (d1 << 4) | d0;
      const bcd = `${bin(d1, 4)} ${bin(d0, 4)}`;
      return {
        prompt: `一段 BCD 碼 ${code(bcd)} 代表十進位多少？`,
        ...mc(n, [raw, d0 * 10 + d1, n + 1], () => rnd(10, 99)),
        explain: `<b>每 4 位元各自換成一個十進位數字：</b>${code(bin(d1, 4))} = ${d1}，${code(bin(d0, 4))} = ${d0} → <b>${n}</b><br>⚠ 若把 8 個位元當成純二進位，會得到 ${raw}，這是錯的讀法。`,
      };
    } },
    // 7. 二進位加法
    { skill: 'arith', minLv: 1, gen(lv) {
      const w = lv === 1 ? 4 : 8;
      const max = 2 ** w - 1;
      const a = rnd(Math.floor(max / 4), Math.floor(max * 0.6)), b = rnd(Math.floor(max / 4), max - a);
      const s = a + b;
      return {
        prompt: `紅石加法器算 ${code(bin(a, w))} + ${code(bin(b, w))} = ?`,
        ...mc(grp(bin(s, w)), [grp(bin(a ^ b, w)), grp(bin(a | b, w)), grp(bin(s + 1, w)), grp(bin(s - 1, w))], () => grp(bin(rnd(0, max), w))),
        explain: `<b>逐位相加、逢 2 進 1：</b>0+0=0、0+1=1、1+1=10（寫 0 進 1）、1+1+1=11（寫 1 進 1）<br>十進位驗算：${a} + ${b} = ${s} → ${code(grp(bin(s, w)))}<br>⚠ 若忘了進位，會得到 ${code(grp(bin(a ^ b, w)))}（那是 XOR 的結果）。`,
      };
    } },
    // 8. 1 的補數 / 2 的補數（位數精簡：4～6 位元，限時內可心算）
    { skill: 'comp', minLv: 1, gen(lv) {
      const w = lv >= 3 ? 6 : 4;
      const max = 2 ** w - 1;
      const n = rnd(1, max - 1);
      const b = bin(n, w);
      const one = bin(~n & max, w), two = bin((~n + 1) & max, w);
      if (Math.random() < 0.5) {
        return {
          prompt: `求 ${code(b)} 的 <b>1 的補數</b>：`,
          ...mc(one, [two, b, b.split('').reverse().join('')], () => bin(rnd(0, max), w)),
          explain: `<b>1 的補數：每個位元 0↔1 互換。</b><br>${code(b)} → ${code(one)}<br>⚠ 不要再加 1，加 1 是 2 的補數。`,
        };
      }
      return {
        prompt: `求 ${code(b)} 的 <b>2 的補數</b>：`,
        ...mc(two, [one, b, bin((~n - 1) & max, w)], () => bin(rnd(0, max), w)),
        explain: `<b>2 的補數 = 1 的補數 + 1。</b><br>① 反相：${code(one)}<br>② 加 1：${code(two)}<br>💡 快速法：由右往左，保留到第一個 1（含），左邊其餘全部反相。`,
      };
    } },
    // 9. 有號數（2 的補數）解讀（4～6 位元）
    { skill: 'comp', minLv: 2, gen(lv) {
      const w = lv >= 3 ? 6 : 4;
      const max = 2 ** w - 1;
      const v = -rnd(2, 2 ** (w - 1) - 1);
      const b = bin(v & max, w);
      const unsigned = v & max;
      const signMag = -(parseInt(b.slice(1), 2));
      return {
        prompt: `${w} 位元 <b>2 的補數</b>有號數 ${code(b)} 代表十進位多少？`,
        ...mc(v, [unsigned, signMag, v + 1, -v], () => -rnd(1, 2 ** (w - 1))),
        explain: `<b>最高位元是 1 → 負數。</b>再取一次 2 的補數得到大小：<br>${code(b)} → 反相 ${code(bin(~(v & max) & max, w))} → +1 = ${code(bin(-v, w))} = ${-v}<br>所以答案是 <b>${v}</b>。<br>⚠ 當成無號數會讀成 ${unsigned}；當成「符號-大小」會讀成 ${signMag}。`,
      };
    } },
    // 10. 用 2 的補數做減法（固定 4 位元）
    { skill: 'comp', minLv: 2, gen() {
      const w = 4, max = 15;
      const a = rnd(5, 15), b = rnd(1, a - 1);
      const twoB = (~b + 1) & max;
      const sum = a + twoB;
      const res = sum & max;
      return {
        prompt: `用 2 的補數計算 ${code(bin(a, w))} − ${code(bin(b, w))}（${w} 位元）：`,
        ...mc(bin(res, w), [bin((a + (~b & max)) & max, w), bin(sum, w + 1), bin(res ^ 1, w)], () => bin(rnd(0, max), w)),
        explain: `<b>A − B = A + (B 的 2 的補數)，捨去最高位的進位。</b><br>① B 的 2 的補數：${code(bin(b, w))} → ${code(bin(twoB, w))}<br>② 相加：${code(bin(a, w))} + ${code(bin(twoB, w))} = ${code(bin(sum, w + 1))}<br>③ 捨去進位 → ${code(bin(res, w))}（十進位驗算：${a} − ${b} = ${a - b}）`,
      };
    } },
  ];

  const ZONES = {
    z1: {
      id: 'z1', name: '密碼學徒的試煉', place: '編碼室', emoji: '🔐',
      units: '數目系統・BCD 編碼・二進位加法・補數與減法',
      intro: '館藏系統被一段亂碼入侵！每本書的編號都被改寫成不同進制。學徒，請在時限內把它們一一解開。',
      skills: SKILL1, pool: zone1,
      tips: [
        '<b>進制轉換</b>：十 → 二用「除 2 取餘數、由下往上讀」；二 → 十六每 <b>4</b> 位一組、二 → 八每 <b>3</b> 位一組（都從右邊分）。',
        '<b>BCD 碼</b>：每一個十進位數字<b>各用 4 位元</b>表示，不是把整個數直接換成二進位。',
        '<b>2 的補數 = 1 的補數 + 1</b>；A − B = A + (B 的 2 的補數)，最後<b>捨去最高位的進位</b>。',
      ],
    },
  };

  // 依難度抽題，避免連續兩題同一種題型
  function nextQuestion(zoneId, lv, lastIdx) {
    const pool = ZONES[zoneId].pool;
    const ok = pool.map((q, i) => i).filter((i) => pool[i].minLv <= lv && i !== lastIdx);
    const i = pick(ok);
    const q = pool[i].gen(lv);
    return { ...q, zone: zoneId, skill: pool[i].skill, kind: i };
  }

  const api = { ZONES, nextQuestion, _util: { bin, hex, mc, rnd, pick, shuffle, code, sub } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DLQ = api;
})(typeof window !== 'undefined' ? window : globalThis);
