/* OASIS 數位邏輯圖書館 — 中央處理單元（組合邏輯電路），分成兩區：
 *   運算單元：加法器、減法器、比較器、同位元
 *   控制單元：編碼器、解碼器（含七段顯示器）、多工器、解多工器
 * 符號依課堂講義：全加器 S、C<sub>o</sub>；全減器 D、B<sub>o</sub>；同位元 P、偵錯輸出 E；
 * 編碼器 X→Y；多工器 I、S、Y；74138 為低態輸出（G1=1、G2A=G2B=0 時工作）。
 */
(function (root) {
  'use strict';
  const DLQ = typeof module !== 'undefined' && module.exports ? require('./questions.js') : root.DLQ;
  const { mc, rnd, pick, shuffle, bin } = DLQ._util;

  const s = (v, i) => `${v}<sub>${i}</sub>`;
  const code = (x) => `<code>${x}</code>`;
  const ov = (x) => `<span class="ov">${x}</span>`;
  const ones = (n) => n.toString(2).split('').filter((c) => c === '1').length;
  const sigma = (arr) => `Σm(${arr.join(',')})`;
  const list = (arr) => arr.join('、');

  // ---------- 七段顯示器（共陰極：1 = 亮） ----------
  // 只出各版本教科書寫法一致的數字（6、7、9 在不同教材有兩種寫法，故不出題）
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 8: 'abcdefg' };
  function seg7(o = {}) {
    const lit = new Set((o.lit || '').split(''));
    const part = (k) => (o.interactive
      ? `<button type="button" class="sg sg-${k}" data-m="${k}" aria-label="${k} 段">${k}</button>`
      : `<span class="sg sg-${k}${lit.has(k) ? ' on' : ''}">${k}</span>`);
    return `<div class="seg7${o.interactive ? ' interactive' : ''}" aria-label="七段顯示器">${'abcdefg'.split('').map(part).join('')}</div>`;
  }

  // 兩個輸出的 4 種組合當選項（例：S、Co）
  const pairOpts = (n1, n2, v1, v2) => {
    const fmt = (a, b) => `${n1} = ${a}，${n2} = ${b}`;
    return mc(fmt(v1, v2), [fmt(v1 ^ 1, v2), fmt(v1, v2 ^ 1), fmt(v1 ^ 1, v2 ^ 1)], () => fmt(0, 0));
  };

  const pool = [
    // 1. 半加器
    { skill: 'add', minLv: 1, gen() {
      const A = rnd(0, 1), B = rnd(0, 1);
      const S = A ^ B, C = A & B;
      return {
        prompt: `<b>半加器</b>輸入 A = ${A}、B = ${B}，輸出是？`,
        ...pairOpts('S', 'C', S, C),
        explain: `半加器：<b>S = A ⊕ B</b>（兩數不同時為 1）、<b>C = AB</b>（兩數都是 1 才進位）。<br>A ⊕ B = ${A} ⊕ ${B} = ${S}，AB = ${A}・${B} = ${C}。<br>驗算：${A} + ${B} = ${A + B} = ${code(`${C}${S}`)}<sub>(2)</sub>（C 是高位、S 是低位）`,
        _in: { k: 'ha', A, B },
      };
    } },
    // 2. 全加器
    { skill: 'add', minLv: 1, gen() {
      const A = rnd(0, 1), B = rnd(0, 1), Ci = rnd(0, 1);
      const sum = A + B + Ci, S = sum & 1, Co = sum >> 1;
      return {
        prompt: `<b>全加器</b>輸入 A = ${A}、B = ${B}、${s('C', 'i')} = ${Ci}，輸出是？`,
        ...pairOpts('S', s('C', 'o'), S, Co),
        explain: `全加器：<b>S = A ⊕ B ⊕ ${s('C', 'i')}</b>（三個輸入中 1 的個數為奇數時 S = 1）；<b>${s('C', 'o')} = AB + ${s('C', 'i')}(A ⊕ B)</b>（至少兩個 1 時進位）。<br>${A} + ${B} + ${Ci} = ${sum} = ${code(`${Co}${S}`)}<sub>(2)</sub> → S = ${S}，${s('C', 'o')} = ${Co}`,
        _in: { k: 'fa', A, B, Ci },
      };
    } },
    // 3. 全減器
    { skill: 'add', minLv: 2, gen() {
      const X = rnd(0, 1), Y = rnd(0, 1), Bi = rnd(0, 1);
      const r = X - Y - Bi;
      const Bo = r < 0 ? 1 : 0, D = r + 2 * Bo;
      return {
        prompt: `<b>全減器</b>計算 X − Y − ${s('B', 'in')}，其中 X = ${X}、Y = ${Y}、${s('B', 'in')} = ${Bi}，輸出是？`,
        ...pairOpts('D', s('B', 'o'), D, Bo),
        explain: `${X} − ${Y} − ${Bi} = ${r}。${Bo ? `不夠減，向上一位<b>借 1</b>（${s('B', 'o')} = 1），借來的 1 等於 2：${r} + 2 = ${D}，所以 D = ${D}。` : `夠減，不必借位（${s('B', 'o')} = 0），D = ${D}。`}<br>💡 D = X ⊕ Y ⊕ ${s('B', 'in')}，和全加器的 S 完全相同。`,
        _in: { k: 'fs', X, Y, Bi },
      };
    } },
    // 4. 4 位元並列加法器（7483）
    { skill: 'add', minLv: 2, gen(lv) {
      const A = rnd(3, 15), B = rnd(3, 15), Ci = lv >= 3 ? rnd(0, 1) : 0;
      const sum = A + B + Ci, C4 = sum >> 4, S = sum & 15;
      const fmt = (c, v) => `${s('C', 4)} = ${c}，S = ${bin(v, 4)}`;
      const noCi = A + B;
      return {
        prompt: `4 位元並列加法器（7483）：A = ${code(bin(A, 4))}、B = ${code(bin(B, 4))}、${s('C', 'i')} = ${Ci}，輸出是？`,
        ...mc(fmt(C4, S), [fmt(C4 ^ 1, S), fmt(0, (A ^ B) & 15), fmt(noCi >> 4, (noCi + (Ci ? -1 : 1)) & 15), fmt(C4, (S + 1) & 15)], () => fmt(rnd(0, 1), rnd(0, 15))),
        explain: `十進位驗算：${A} + ${B}${Ci ? ' + 1（' + s('C', 'i') + '）' : ''} = ${sum} = ${code(bin(sum, 5))}<sub>(2)</sub><br>最高位是進位輸出 <b>${s('C', 4)} = ${C4}</b>，後 4 位是和 <b>S = ${bin(S, 4)}</b>。${C4 ? '<br>⚠ 結果超過 15，4 位元裝不下，所以 ' + s('C', 4) + ' = 1。' : ''}`,
        _in: { k: 'rca', A, B, Ci },
      };
    } },
    // 5. 多位元比較器
    { skill: 'cmp', minLv: 1, gen(lv) {
      const w = lv === 1 ? 2 : 4;
      const A = rnd(0, 2 ** w - 1);
      let B = Math.random() < 0.25 ? A : A ^ (1 << rnd(0, w - 1)) ^ (Math.random() < 0.5 ? 0 : (1 << rnd(0, w - 1)));
      B &= 2 ** w - 1;
      const ans = A > B ? 'A > B' : A < B ? 'A < B' : 'A = B';
      const opts = ['A > B', 'A = B', 'A < B', 'A > B 與 A < B 同時為 1'];
      const first = [...Array(w).keys()].reverse().find((i) => ((A >> i) & 1) !== ((B >> i) & 1));
      return {
        prompt: `${w} 位元比較器：A = ${code(bin(A, w))}、B = ${code(bin(B, w))}，哪一個輸出為 1？`,
        options: opts, answer: opts.indexOf(ans),
        explain: first === undefined
          ? `每一個位元都相同 → <b>A = B</b> 輸出 1（相等比較用 XNOR 閘逐位比對）。`
          : `<b>從最高位元往低位元比</b>，第一個不同的位元決定大小：第 ${first} 位元 ${s('A', first)} = ${(A >> first) & 1}、${s('B', first)} = ${(B >> first) & 1} → <b>${ans}</b>（十進位：${A} 與 ${B}）。<br>三個輸出同一時間只會有一個為 1。`,
        _in: { k: 'cmp', A, B },
      };
    } },
    // 6. 1 位元比較器的布林式
    { skill: 'cmp', minLv: 1, gen() {
      const T = pick([
        { q: 'A = B', a: 'A ⊙ B（XNOR）', d: ['A ⊕ B（XOR）', `A${ov('B')}`, `${ov('A')}B`] },
        { q: 'A > B', a: `A${ov('B')}`, d: [`${ov('A')}B`, 'A ⊕ B（XOR）', 'A ⊙ B（XNOR）'] },
        { q: 'A < B', a: `${ov('A')}B`, d: [`A${ov('B')}`, 'A ⊙ B（XNOR）', `${ov('A')}${ov('B')}`] },
      ]);
      return {
        prompt: `1 位元比較器中，輸出 <b>${T.q}</b> 的布林式是？`,
        ...mc(T.a, T.d, () => 'AB'),
        explain: `1 位元比較器（目視真值表即可）：<br>A > B 只有 A=1、B=0 → <b>A${ov('B')}</b>；A < B 只有 A=0、B=1 → <b>${ov('A')}B</b>；A = B 在兩數相同時為 1 → <b>XNOR（A ⊙ B）</b>。`,
      };
    } },
    // 7. 同位元產生器
    { skill: 'cmp', minLv: 1, gen(lv) {
      const w = lv === 1 ? 4 : pick([4, 7]);
      const data = rnd(1, 2 ** w - 1);
      const even = Math.random() < 0.6;
      const k = ones(data);
      const P = even ? k % 2 : 1 - (k % 2);
      const word = (p, d) => `${p}${bin(d, w)}`;
      return {
        prompt: `約定使用<b>${even ? '偶' : '奇'}同位</b>，原始資料 ${code(bin(data, w))}，加上同位元後傳送的 P${w === 4 ? 'X<sub>3</sub>X<sub>2</sub>X<sub>1</sub>X<sub>0</sub>' : ' + 資料'} 是？`,
        ...mc(word(P, data), [word(1 - P, data), word(P, data ^ 1), word(1 - P, data ^ (1 << (w - 1)))], () => word(rnd(0, 1), rnd(0, 2 ** w - 1))),
        explain: `資料裡有 <b>${k} 個 1</b>。${even ? '偶同位要讓「含 P 在內」1 的總數為偶數' : '奇同位要讓「含 P 在內」1 的總數為奇數'}，所以 <b>P = ${P}</b>，傳送 ${code(word(P, data))}（共 ${k + P} 個 1）。`,
        _in: { k: 'par', data, w, even },
      };
    } },
    // 8. 同位元偵錯器
    { skill: 'cmp', minLv: 2, gen() {
      if (Math.random() < 0.25) {
        return {
          prompt: '約定偶同位，傳送過程中<b>剛好有 2 個位元</b>同時出錯，接收端的偵錯器會？',
          ...mc('E = 0，偵測不到錯誤', ['E = 1，偵測到錯誤', 'E = 1，而且能指出錯誤的位元', '偵錯器會輸出 E = 2'], () => '無法運作'),
          explain: '2 個位元同時翻轉，1 的個數奇偶性<b>不變</b>，偵錯器仍判定 E = 0。<br>單一同位元只能偵測<b>奇數個</b>錯誤，也無法指出錯在哪一位；需要漢明碼、CRC 等方法。',
        };
      }
      const sent = rnd(0, 15);
      const P = ones(sent) % 2;
      let rx = (P << 4) | sent;
      const err = Math.random() < 0.6;
      if (err) rx ^= 1 << rnd(0, 4);
      const E = ones(rx) % 2;
      const r = bin(rx, 5);
      return {
        prompt: `約定<b>偶同位</b>，接收端收到 P${s('X', 3)}${s('X', 2)}${s('X', 1)}${s('X', 0)} = ${code(r)}，偵錯器輸出 E 為？`,
        ...mc(E ? 'E = 1，資料有錯' : 'E = 0，資料無誤', [E ? 'E = 0，資料無誤' : 'E = 1，資料有錯', 'E = 1，並自動更正錯誤', '無法判斷'], () => '—'),
        explain: `收到的 5 個位元裡共有 <b>${ones(rx)} 個 1</b>，${ones(rx) % 2 ? '是<b>奇數</b>，不符合偶同位 → E = 1（偵測到錯誤）' : '是<b>偶數</b>，符合偶同位 → E = 0'}。<br>偵錯器 E = P ⊕ ${s('X', 3)} ⊕ ${s('X', 2)} ⊕ ${s('X', 1)} ⊕ ${s('X', 0)}；它只能發現錯誤，不能指出錯在哪一位。`,
        _in: { k: 'chk', rx },
      };
    } },
    // 9. 8 對 3 編碼器
    { skill: 'code', minLv: 1, gen() {
      const k = rnd(1, 7);
      const y = bin(k, 3);
      return {
        prompt: `8 對 3 編碼器只有 ${s('X', k)} = 1（其餘為 0），輸出 ${s('Y', 2)}${s('Y', 1)}${s('Y', 0)} 是？`,
        ...mc(y, [y.split('').reverse().join(''), bin((k + 1) & 7, 3), bin(k ^ 4, 3), bin(k - 1, 3)], () => bin(rnd(0, 7), 3)),
        explain: `編碼器把「第幾條線為 1」轉成二進位：${s('X', k)} → ${k} = <b>${y}</b>。<br>布林式：${s('Y', 0)} = ${s('X', 1)} + ${s('X', 3)} + ${s('X', 5)} + ${s('X', 7)}、${s('Y', 1)} = ${s('X', 2)} + ${s('X', 3)} + ${s('X', 6)} + ${s('X', 7)}、${s('Y', 2)} = ${s('X', 4)} + ${s('X', 5)} + ${s('X', 6)} + ${s('X', 7)}`,
        _in: { k: 'enc', x: k },
      };
    } },
    // 10. 3 對 8 解碼器（含致能）／ 74138（低態輸出）
    { skill: 'code', minLv: 1, gen(lv) {
      const x = rnd(0, 7), xs = bin(x, 3);
      if (lv === 1 || Math.random() < 0.5) {
        const EN = Math.random() < 0.8 ? 1 : 0;
        const right = EN ? `${s('Y', x)} = 1，其餘為 0` : '全部輸出為 0';
        return {
          prompt: `具致能的 3 對 8 解碼器：EN = ${EN}，輸入 ${s('X', 2)}${s('X', 1)}${s('X', 0)} = ${code(xs)}，輸出為？`,
          ...mc(right, [EN ? '全部輸出為 0' : `${s('Y', x)} = 1，其餘為 0`, `${s('Y', parseInt(xs.split('').reverse().join(''), 2))} = 1，其餘為 0`, `${s('Y', x)} = 0，其餘為 1`, `${s('Y', (x + 1) & 7)} = 1，其餘為 0`], () => `${s('Y', rnd(0, 7))} = 1，其餘為 0`),
          explain: EN ? `EN = 1 時正常工作：輸入 ${xs}<sub>(2)</sub> = ${x}，所以只有 <b>${s('Y', x)} = 1</b>。` : 'EN = 0 時所有及閘都被關閉，<b>輸出全部為 0</b>，與輸入無關。',
          _in: { k: 'dec', EN, x },
        };
      }
      const ok = Math.random() < 0.8;
      const G = ok ? [1, 0, 0] : pick([[0, 0, 0], [1, 1, 0], [1, 0, 1]]);
      const right = ok ? `${s('Y', x)} = 0，其餘為 1` : '全部輸出為 1';
      return {
        prompt: `74138（3×8 解碼器，<b>低態輸出</b>）：G1 = ${G[0]}、G2A = ${G[1]}、G2B = ${G[2]}，輸入 ${s('X', 2)}${s('X', 1)}${s('X', 0)} = ${code(xs)}，輸出為？`,
        ...mc(right, [ok ? '全部輸出為 1' : `${s('Y', x)} = 0，其餘為 1`, `${s('Y', x)} = 1，其餘為 0`, ok ? '全部輸出為 0' : `${s('Y', x)} = 1，其餘為 0`, `${s('Y', (x + 1) & 7)} = 0，其餘為 1`], () => `${s('Y', rnd(0, 7))} = 0，其餘為 1`),
        explain: ok ? `G1 = 1、G2A = G2B = 0 → 正常工作。74138 是<b>低態輸出</b>：被選到的那一條輸出 <b>0</b>，其餘為 1 → ${s('Y', x)} = 0。` : `74138 必須 G1 = 1 且 G2A = G2B = 0 才工作；條件不成立時<b>輸出全部為 1</b>（低態輸出的「不動作」狀態）。`,
        _in: { k: '138', G, x },
      };
    } },
    // 11. 解碼器擴充：兩個 3×8 組成 4×16
    { skill: 'code', minLv: 3, gen() {
      const v = rnd(0, 15), b = bin(v, 4);
      const which = v >> 3, out = v & 7;
      const fmt = (d, y) => `第 ${d} 個解碼器的 ${s('Y', y)}`;
      return {
        prompt: `兩個 3×8 解碼器組成 4×16 解碼器：${s('X', 3)} 經反相接第 1 個的 EN、直接接第 2 個的 EN，${s('X', 2)}${s('X', 1)}${s('X', 0)} 同時接兩個解碼器。輸入 ${s('X', 3)}${s('X', 2)}${s('X', 1)}${s('X', 0)} = ${code(b)} 時，哪一個輸出為 1？`,
        ...mc(fmt(which + 1, out), [fmt(2 - which, out), fmt(which + 1, v), fmt(which + 1, (out + 1) & 7), fmt(2 - which, (v + 1) & 7)].filter((t) => !/Y<sub>(?:[89]|1\d)<\/sub>/.test(t)), () => fmt(rnd(1, 2), rnd(0, 7))),
        explain: `${s('X', 3)} = ${which}，所以${which ? '第 2 個解碼器（負責 8～15）' : '第 1 個解碼器（負責 0～7）'}被致能；${s('X', 2)}${s('X', 1)}${s('X', 0)} = ${bin(out, 3)} = ${out} → <b>${fmt(which + 1, out)}</b>，代表十進位 ${v}。`,
        _in: { k: 'x16', v },
      };
    } },
    // 12. 解碼器 + OR 閘實現函數
    { skill: 'code', minLv: 2, gen() {
      const F = pick([
        { n: '全加器的 S', m: [1, 2, 4, 7], o: '全加器的 ' + s('C', 'o'), om: [3, 5, 6, 7], v: `A、B、${s('C', 'i')}` },
        { n: '全加器的 ' + s('C', 'o'), m: [3, 5, 6, 7], o: '全加器的 S', om: [1, 2, 4, 7], v: `A、B、${s('C', 'i')}` },
        { n: '全減器的 D', m: [1, 2, 4, 7], o: '全減器的 ' + s('B', 'o'), om: [1, 2, 3, 7], v: `X、Y、${s('B', 'in')}` },
        { n: '全減器的 ' + s('B', 'o'), m: [1, 2, 3, 7], o: '全減器的 D', om: [1, 2, 4, 7], v: `X、Y、${s('B', 'in')}` },
      ]);
      const Y = (arr) => arr.map((i) => s('Y', i)).join('、');
      const comp = [...Array(8).keys()].filter((i) => !F.m.includes(i));
      const rev = F.m.map((i) => parseInt(bin(i, 3).split('').reverse().join(''), 2)).sort((a, b) => a - b);
      return {
        prompt: `用 3×8 解碼器（輸入依序為 ${F.v}，第一個為 MSB）加一個 OR 閘實現 <b>${F.n}</b>，OR 閘要接哪些輸出？`,
        ...mc(Y(F.m), [Y(F.om), Y(comp), Y(rev)], () => Y(shuffle([...Array(8).keys()]).slice(0, 4).sort())),
        explain: `解碼器的每一條輸出 ${s('Y', 'k')} 就是最小項 m<sub>k</sub>。${F.n} 的真值表輸出為 1 的列是 ${sigma(F.m)}，所以把 <b>${Y(F.m)}</b> 接到 OR 閘。`,
        _in: { k: 'decf', m: F.m },
      };
    } },
    // 13. BCD 對七段解碼器（點選）
    { skill: 'code', minLv: 1, gen() {
      const d = pick(Object.keys(SEG));
      return {
        type: 'seg',
        prompt: `共陰極七段顯示器要顯示數字 <b class="big">${d}</b>，請<b>點出要亮（輸出 1）的所有段</b>，再按「確認」。`,
        answerSet: SEG[d].split(''),
        explain: `數字 ${d} 需要點亮 <b>${list(SEG[d].split(''))}</b> 段（共陰極：輸出 1 → LED 亮）。${seg7({ lit: SEG[d] })}`,
        _in: { k: 'seg', d },
      };
    } },
    // 14. 多工器：哪一個輸入被送出
    { skill: 'mux', minLv: 1, gen(lv) {
      const n = lv === 1 ? 2 : pick([2, 3]);
      const N = 2 ** n, sel = rnd(0, N - 1);
      const data = rnd(0, 2 ** N - 1);
      const I = (i) => s('I', i);
      const sels = [...Array(n).keys()].reverse().map((i) => s('S', i)).join('');
      const others = shuffle([...Array(N).keys()].filter((i) => i !== sel));
      const rev = parseInt(bin(sel, n).split('').reverse().join(''), 2);
      const ds = [rev, ...others].filter((v, i, a) => v !== sel && a.indexOf(v) === i).slice(0, 3);
      const iv = (i) => (data >> i) & 1;
      return {
        prompt: `${N} 對 1 多工器：選擇線 ${sels} = ${code(bin(sel, n))}，輸入 ${[...Array(N).keys()].reverse().map(I).join('')} = ${code(bin(data, N))}。輸出 Y 送出的是哪一個輸入？`,
        ...mc(`${I(sel)}（Y = ${iv(sel)}）`, ds.map((k) => `${I(k)}（Y = ${iv(k)}）`), () => '—'),
        explain: `選擇線 ${bin(sel, n)}<sub>(2)</sub> = ${sel}，所以 Y = ${I(sel)}。<br>輸入的寫法 ${[...Array(N).keys()].reverse().map(I).join('')} 是<b>由高到低</b>，${I(sel)} 是從右邊數第 ${sel + 1} 個位元 = ${iv(sel)}。`,
        _in: { k: 'mux', n, sel, data },
      };
    } },
    // 15. 8 對 1 多工器實現的函數
    { skill: 'mux', minLv: 2, gen() {
      let data; do { data = rnd(1, 254); } while (ones(data) < 2 || ones(data) > 6);
      const m = [...Array(8).keys()].filter((i) => (data >> i) & 1);
      const rev = [...Array(8).keys()].filter((i) => (data >> (7 - i)) & 1);
      const comp = [...Array(8).keys()].filter((i) => !m.includes(i));
      return {
        prompt: `8 對 1 多工器的選擇線 ${s('S', 2)}${s('S', 1)}${s('S', 0)} 接 A、B、C，輸入 ${[7, 6, 5, 4, 3, 2, 1, 0].map((i) => s('I', i)).join('')} = ${code(bin(data, 8))}。輸出 Y(A,B,C) 是？`,
        ...mc(sigma(m), [sigma(rev), sigma(comp), sigma(m.slice(1))], () => sigma(shuffle([...Array(8).keys()]).slice(0, 4).sort())),
        explain: `ABC = k 時，Y 送出 ${s('I', 'k')}。所以 ${s('I', 'k')} = 1 的那些 k 就是最小項：<b>Y = ${sigma(m)}</b>。<br>⚠ ${code(bin(data, 8))} 的最左邊是 ${s('I', 7)}，不是 ${s('I', 0)}。`,
        _in: { k: 'muxf', data },
      };
    } },
    // 16. 4 對 1 多工器實現 3 變數函數（輸入接 0、1、C、C̄）
    { skill: 'mux', minLv: 3, gen() {
      let m; do { m = [...Array(8).keys()].filter(() => Math.random() < 0.5); } while (m.length < 2 || m.length > 6);
      const v = (ab) => { const c0 = m.includes(ab * 2), c1 = m.includes(ab * 2 + 1); return c0 && c1 ? '1' : !c0 && !c1 ? '0' : c1 ? 'C' : ov('C'); };
      const conn = [0, 1, 2, 3].map(v);
      const fmt = (arr) => arr.map((x, i) => `${s('I', i)} = ${x}`).join('、');
      const swapC = conn.map((x) => (x === 'C' ? ov('C') : x === ov('C') ? 'C' : x));
      const revOrd = conn.slice().reverse();
      const swapAB = [conn[0], conn[2], conn[1], conn[3]];
      return {
        prompt: `用 4 對 1 多工器實現 F(A,B,C) = ${sigma(m)}：A、B 接選擇線 ${s('S', 1)}${s('S', 0)}，輸入 ${s('I', 0)}～${s('I', 3)} 應該接？`,
        ...mc(fmt(conn), [fmt(swapC), fmt(revOrd), fmt(swapAB)], () => fmt(shuffle(['0', '1', 'C', ov('C')]))),
        explain: `把 8 個最小項依 AB 分成 4 組，看每組 C = 0、C = 1 時 F 的值：<br>${[0, 1, 2, 3].map((ab) => `AB = ${bin(ab, 2)}（m${ab * 2}、m${ab * 2 + 1}）：F = ${+m.includes(ab * 2)}、${+m.includes(ab * 2 + 1)} → ${s('I', ab)} = <b>${conn[ab]}</b>`).join('<br>')}<br>規則：兩個都 1 → 1；兩個都 0 → 0；只有 C=1 時為 1 → C；只有 C=0 時為 1 → ${ov('C')}。`,
        _in: { k: 'mux4f', m },
      };
    } },
    // 17. 解多工器
    { skill: 'mux', minLv: 1, gen(lv) {
      const n = lv === 1 ? 2 : pick([2, 3]);
      const N = 2 ** n, sel = rnd(0, N - 1);
      const sels = [...Array(n).keys()].reverse().map((i) => s('S', i)).join('');
      const rev = parseInt(bin(sel, n).split('').reverse().join(''), 2);
      const fmt = (k) => `${s('Y', k)} = 1，其餘為 0`;
      return {
        prompt: `1 對 ${N} 解多工器：輸入 D = 1，選擇線 ${sels} = ${code(bin(sel, n))}，輸出為？`,
        ...mc(fmt(sel), [fmt(rev), fmt((sel + 1) % N), '全部輸出為 1', fmt((sel + N - 1) % N)], () => fmt(rnd(0, N - 1))),
        explain: `解多工器由選擇線決定 D 從哪一條輸出：${bin(sel, n)}<sub>(2)</sub> = ${sel} → D 送到 <b>${s('Y', sel)}</b>，其餘輸出為 0。<br>💡 具致能的解碼器就是解多工器（74138 標示為 Decoder/Demux）。`,
        _in: { k: 'demux', n, sel },
      };
    } },
  ];

  // 每一題型所屬能力（依上方題型順序）
  const SKILLMAP = ['add', 'add', 'sub', 'add', 'cmp', 'cmp', 'par', 'par', 'enc', 'dec', 'dec', 'dec', 'dec', 'mux', 'mux', 'mux', 'demux'];
  pool.forEach((q, i) => { q.skill = SKILLMAP[i]; });

  // 追加題型：半減器
  pool.push({ skill: 'sub', minLv: 1, gen() {
    const X = rnd(0, 1), Y = rnd(0, 1);
    const D = X ^ Y, Bo = !X && Y ? 1 : 0;
    return {
      prompt: `<b>半減器</b>計算 X − Y，其中 X = ${X}、Y = ${Y}，輸出是？`,
      ...pairOpts('D', s('B', 'o'), D, Bo),
      explain: `半減器：<b>D = X ⊕ Y</b>、<b>${s('B', 'o')} = ${ov('X')}Y</b>（只有 0 − 1 時不夠減，要借位）。<br>${X} − ${Y}：${Bo ? '不夠減，借 1 當 2 → 2 − 1 = 1，所以 D = 1、' + s('B', 'o') + ' = 1' : `D = ${D}、${s('B', 'o')} = 0`}。`,
      _in: { k: 'hs', X, Y },
    };
  } });
  // 追加題型：編碼器輸出的布林式
  pool.push({ skill: 'enc', minLv: 2, gen() {
    const j = rnd(0, 2);
    const terms = (b) => [...Array(8).keys()].filter((k) => (k >> b) & 1).map((k) => s('X', k)).join(' + ');
    const wrong = [0, 1, 2].filter((b) => b !== j).map(terms);
    const lowHalf = [0, 1, 2, 3].map((k) => s('X', k)).join(' + ');
    return {
      prompt: `8 對 3 編碼器的輸出 <b>${s('Y', j)}</b> 的布林式是？`,
      ...mc(terms(j), [...wrong, lowHalf], () => '—'),
      explain: `${s('Y', j)} 是輸出二進位碼的第 ${j} 位元：哪些 ${s('X', 'k')} 的編號 k 在第 ${j} 位元是 1，就把它們 OR 起來。<br>${[0, 1, 2].map((b) => `${s('Y', b)} = ${terms(b)}`).join('<br>')}`,
      _in: { k: 'encx', j },
    };
  } });

  const ALU = ['add', 'sub', 'cmp', 'par'], CU = ['enc', 'dec', 'mux', 'demux'];
  DLQ.ZONES.alu = {
    id: 'alu', name: '運算單元', place: '中央處理單元', emoji: '➕',
    units: '加法器・減法器・比較器・同位元',
    skills: { add: '加法器', sub: '減法器', cmp: '比較器', par: '同位元' },
    tips: [
      `<b>加法器</b>：半加器 S = A ⊕ B、C = AB；全加器 S = A ⊕ B ⊕ ${s('C', 'i')}，三個輸入中<b>至少兩個 1</b> 才進位。`,
      `<b>減法器</b>：差 D 和全加器的 S 一樣是 XOR；<b>不夠減就借位</b>（${s('B', 'o')} = 1），借來的 1 當 2 用。`,
      '<b>比較器與同位元</b>：比大小從<b>最高位元</b>比起，相等用 XNOR；偶同位是「含 P 在內 1 的個數為偶數」，只能偵測<b>奇數個</b>錯誤。',
    ],
    pool: pool.filter((q) => ALU.includes(q.skill)),
  };
  DLQ.ZONES.cu = {
    id: 'cu', name: '控制單元', place: '中央處理單元', emoji: '🎛️',
    units: '編碼器・解碼器（七段顯示器）・多工器・解多工器',
    skills: { enc: '編碼器', dec: '解碼器', mux: '多工器', demux: '解多工器' },
    tips: [
      '<b>編碼器多變少</b>（2ⁿ → n），<b>解碼器少變多</b>（n → 2ⁿ）；解碼器的每一條輸出就是一個最小項。',
      '<b>74138 是低態輸出</b>：G1 = 1、G2A = G2B = 0 才工作，被選到的那條輸出 <b>0</b>，其餘為 1。',
      '<b>多工器</b>由選擇線決定哪個輸入送到 Y；<b>解多工器</b>把一個輸入送到選定的輸出。I<sub>3</sub>I<sub>2</sub>I<sub>1</sub>I<sub>0</sub> 由左到右是由高到低。',
    ],
    pool: pool.filter((q) => CU.includes(q.skill)),
  };
  DLQ.seg7 = seg7;
  DLQ._z4 = { SEG };
})(typeof window !== 'undefined' ? window : globalThis);
