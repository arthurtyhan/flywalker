/* OASIS 數位邏輯圖書館 — 遊戲流程 */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const Z = window.DLQ.ZONES;

  // ---------- 設定 ----------
  const CFG = { time: 120, hearts: 3, patience: 30, streakAt: 3, streakMul: 1.5, minForTop: 8 };
  const TITLES = [ // 依正確率與題數給稱號
    { min: 0, t: '見習學徒', d: '剛踏進圖書館，先回頭複習講義，再來挑戰！' },
    { min: 0.5, t: '圖書館助理', d: '基本觀念有了，錯題卡看一遍會更穩。' },
    { min: 0.7, t: '紅石修復員', d: '大部分題目難不倒你，挑戰更高分吧！' },
    { min: 0.85, t: '邏輯館員', d: '又快又準，Ada 對你刮目相看。' },
    { min: 0.95, t: '首席邏輯師', d: '完美的解碼者！可以去幫同學了。' },
  ];
  const ADA_OK = ['做得好！', '漂亮，繼續！', '系統恢復一格。', '你看懂了！', '節奏很好。'];
  const ADA_ZONE = { z1: '亂碼是有規律的，找出進制就能解開。', z2: '圈越大，消去的變數越多，電路就越精簡。', alu: '運算單元負責算：加、減、比大小，都從真值表出發。', cu: '控制單元負責指揮：選哪一條線、送到哪裡，都由選擇線決定。', mem: '記憶之殿保存著每一個 0 與 1，看清楚時脈何時觸發。', tower: '時間之塔的鐘一格一格走，先找出下一個狀態。' };
  const LOCKED = [
    { emoji: '🔊', name: '回聲密室', units: '八大邏輯閘・真值表', note: '即將開放' },
  ];

  // ---------- 道具卡 ----------
  const CARDS = {
    time: { icon: '⏳', name: '時間延長卡', desc: '本區時間 +20 秒' },
    egg: { icon: '🥚', name: '備用彩蛋卡', desc: '多 1 顆彩蛋（共 4 顆）' },
    shield: { icon: '🛡️', name: '護盾卡', desc: '第一次答錯或逾時不會失去彩蛋' },
    hint: { icon: '🔍', name: '提示卡', desc: '可用 2 次：選擇題刪去 2 個錯誤選項；點選題標出 1 個正確位置' },
  };
  const MAX_CARDS = 3;
  const PASS_RATE = 0.7; // 過關：撐到時間結束，且正確率 ≥ 70%（至少作答 minForTop 題）
  let picked = -1; // 呼吸畫面中選擇攜帶的道具卡（持有清單的索引）

  // ---------- 狀態 ----------
  let S = null; // 本局狀態
  let tick = null;
  let lastZone = 'z1';

  const show = (id) => {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
    window.scrollTo(0, 0);
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- 大廳 ----------
  function renderZones() {
    const best = loadBest();
    const open = Object.values(Z).map((z) => `
      <button class="zone" data-zone="${z.id}">
        <span class="z-emoji" aria-hidden="true">${z.emoji}</span>
        <b>${z.name}</b><small>${z.place}｜${z.units}</small>
        <span class="z-best">${best[z.id] ? `最佳：${best[z.id].score} 分・${best[z.id].title}` : '尚未挑戰'}</span>
        <span class="z-go">開始挑戰 ▶</span>
      </button>`).join('');
    const locked = LOCKED.map((z) => `
      <div class="zone locked" aria-disabled="true">
        <span class="z-emoji" aria-hidden="true">${z.emoji}</span>
        <b>${z.name}</b><small>${z.units}</small>
        <span class="z-best">🔒 ${z.note}</span>
      </div>`).join('');
    $('#zones').innerHTML = open + locked;
    const inv = loadCards();
    $('#inv').innerHTML = inv.length
      ? `🎴 持有道具卡（${inv.length}/${MAX_CARDS}）：${inv.map((id) => `<span class="chip">${CARDS[id].icon} ${CARDS[id].name}</span>`).join(' ')}　開始挑戰前可以選擇攜帶一張。`
      : '🎴 目前沒有道具卡。過關（時間結束時仍有彩蛋，且正確率達 70%）就能挑一張！';
    document.querySelectorAll('button.zone').forEach((b) => b.addEventListener('click', () => startBreath(b.dataset.zone)));
  }

  // ---------- 開場呼吸（正念） ----------
  let breathTimer = null;
  function startBreath(zoneId) {
    lastZone = zoneId;
    show('v-breath');
    const steps = ['吸氣…', '吐氣…'];
    let i = 0;
    const el = $('#breath'), tx = $('#breath-text');
    $('#skip-breath').textContent = '略過，直接開始 ↵';
    $('#skip-breath').className = 'btn ghost';
    const z = Z[zoneId];
    $('#tips').innerHTML = `<h3>${z.emoji} ${z.name}・本區重點</h3><ol>${(z.tips || []).map((t) => `<li>${t}</li>`).join('')}</ol>`;
    renderCardPick();
    el.classList.remove('in'); void el.offsetWidth;
    const step = () => {
      if (i >= 6) { // 呼吸完成：停在重點提要，等學生按「開始挑戰」
        tx.textContent = '準備好了，就開始吧！';
        el.classList.remove('in');
        $('#skip-breath').textContent = '開始挑戰 ▶';
        $('#skip-breath').className = 'btn primary';
        return;
      }
      tx.textContent = `${steps[i % 2]}（${Math.floor(i / 2) + 1}/3）`;
      el.classList.toggle('in', i % 2 === 0);
      i++;
      breathTimer = setTimeout(step, 2000);
    };
    step();
    $('#skip-breath').focus();
  }
  $('#skip-breath').addEventListener('click', () => begin(lastZone));

  // ---------- 開始 ----------
  function begin(zoneId) {
    clearTimeout(breathTimer);
    const z = Z[zoneId];
    S = { zone: zoneId, time: CFG.time, maxTime: CFG.time, hearts: CFG.hearts, maxHearts: CFG.hearts, score: 0, streak: 0, n: 0, correct: 0,
      bySkill: {}, wrong: [], q: null, lastKind: -1, patience: CFG.patience, paused: false, started: Date.now(),
      card: null, shield: false, hints: 0 };
    // 使用攜帶的道具卡（開始後即消耗）
    const inv = loadCards();
    if (picked >= 0 && inv[picked]) {
      const id = inv.splice(picked, 1)[0];
      saveCards(inv);
      S.card = id;
      if (id === 'time') S.time = S.maxTime = CFG.time + 20;
      if (id === 'egg') S.hearts = S.maxHearts = CFG.hearts + 1;
      if (id === 'shield') S.shield = true;
      if (id === 'hint') S.hints = 2;
    }
    picked = -1;
    // 向成績系統領取這一局的局號（離線或系統未設定時略過，不影響遊玩）
    S.run = null;
    const thisRun = S;
    fetch('/api/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ zone: zoneId }) })
      .then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.run_id && S === thisRun) S.run = d.run_id; }).catch(() => {});
    Object.keys(z.skills).forEach((k) => (S.bySkill[k] = { n: 0, ok: 0 }));
    $('#t-zone').textContent = `${z.emoji} ${z.name}`;
    $('#npc-line').textContent = `Ada：「${ADA_ZONE[zoneId] || '準備好了嗎？'}」`;
    show('v-play');
    nextQ();
    clearInterval(tick);
    tick = setInterval(onTick, 100);
  }

  const level = () => (S.n < 4 ? 1 : S.n < 9 ? 2 : 3); // 題數越多難度越高

  function nextQ() {
    const q = window.DLQ.nextQuestion(S.zone, level(), S.lastKind);
    S.q = q; S.lastKind = q.kind; S.patience = CFG.patience; S.paused = false;
    $('#q-text').innerHTML = q.prompt;
    const opts = $('#opts');
    if (q.type === 'cells' || q.type === 'seg') { // 點選題：卡諾圖方格／七段顯示器
      S.sel = new Set();
      const unit = q.type === 'seg' ? '段' : '格';
      opts.className = `opts cells ${q.type}`;
      const board = q.type === 'seg' ? window.DLQ.seg7({ interactive: true }) : window.DLQ.kmap(q.n, { interactive: true, index: true });
      opts.innerHTML = `${board}<div class="cells-bar"><span id="sel-n">已選 0 ${unit}</span><button class="btn primary" id="confirm">確認 ↵</button></div>`;
      opts.querySelectorAll('.kc, .sg').forEach((b) => {
        const m = b.dataset.m;
        if (q.given !== undefined && String(q.given) === m) { b.classList.add('given'); b.disabled = true; b.insertAdjacentHTML('beforeend', '<b>★</b>'); return; }
        b.addEventListener('click', () => {
          if (S.paused) return;
          S.sel.has(m) ? S.sel.delete(m) : S.sel.add(m);
          b.classList.toggle('on', S.sel.has(m));
          b.setAttribute('aria-pressed', S.sel.has(m));
          $('#sel-n').textContent = `已選 ${S.sel.size} ${unit}`;
        });
      });
      $('#confirm').addEventListener('click', () => answer('cells'));
    } else {
      opts.className = 'opts';
      opts.innerHTML = q.options.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd><span>${o}</span></button>`).join('');
      opts.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.i)));
    }
    $('#feedback').hidden = true;
    hud();
  }

  function onTick() {
    if (!S || S.paused) return;
    S.time -= 0.1; S.patience -= 0.1;
    if (S.time <= 0) { S.time = 0; hud(); return finish('time'); }
    if (S.patience <= 0) answer(-1); // 逾時
    hud();
  }

  function hud() {
    $('#hearts').innerHTML = [...Array(S.maxHearts).keys()].map((k) => `<span class="egg${k < S.hearts ? '' : ' lost'}">🥚</span>`).join('');
    const c = S.card && CARDS[S.card];
    $('#card-hud').innerHTML = !c ? '' : S.card === 'hint'
      ? `<button class="btn mini" id="use-hint" ${S.hints && !S.paused && !S.q.hinted ? '' : 'disabled'} title="快捷鍵 H">🔍 提示（剩 ${S.hints} 次）</button>`
      : S.card === 'shield' ? `<span class="chip${S.shield ? '' : ' used'}">🛡️ 護盾${S.shield ? '' : '已用'}</span>` : `<span class="chip">${c.icon} ${c.name}</span>`;
    const hb = $('#use-hint'); if (hb) hb.onclick = useHint;
    $('#hearts').setAttribute('aria-label', `剩餘彩蛋 ${S.hearts} 顆`);
    $('#time').textContent = `⏱️ ${Math.ceil(S.time)}s`;
    $('#score').textContent = Math.round(S.score);
    $('#streak').textContent = S.streak >= CFG.streakAt ? `🔥 ${S.streak} 連擊 ×${CFG.streakMul}` : '';
    $('#timebar').style.width = `${(S.time / S.maxTime) * 100}%`;
    const p = Math.max(0, S.patience / CFG.patience);
    const bar = $('#patience');
    bar.style.width = `${p * 100}%`;
    bar.classList.toggle('low', p < 0.3);
  }

  function answer(i) {
    if (!S || S.paused) return;
    const q = S.q;
    let ok, yours, right;
    if (q.type === 'cells' || q.type === 'seg') {
      const want = new Set(q.answerSet.map(String));
      const got = i === 'cells' ? S.sel : new Set();
      ok = i === 'cells' && got.size === want.size && [...got].every((m) => want.has(m));
      const list = (set) => (q.type === 'seg'
        ? [...set].sort().join('、')
        : [...set].map(Number).sort((a, b) => a - b).map((m) => `m${m}`).join(', '));
      yours = i === -1 ? '（逾時未作答）' : got.size ? list(got) : '（未選任何一項）';
      right = list(want);
      document.querySelectorAll('.kc, .sg').forEach((b) => {
        const m = b.dataset.m; b.disabled = true;
        if (want.has(m)) b.classList.add('right');
        else if (got.has(m)) b.classList.add('wrong');
      });
      const c = $('#confirm'); if (c) c.disabled = true;
    } else {
      ok = i === q.answer;
      yours = i >= 0 ? q.options[i] : '（逾時未作答）';
      right = q.options[q.answer];
      document.querySelectorAll('.opt').forEach((b, k) => {
        b.disabled = true;
        if (k === q.answer) b.classList.add('right');
        else if (k === i) b.classList.add('wrong');
      });
    }
    S.n++;
    S.bySkill[q.skill].n++;
    if (ok) {
      S.correct++; S.bySkill[q.skill].ok++; S.streak++;
      const gain = (100 + Math.round(Math.max(0, S.patience) * 5)) * (S.streak >= CFG.streakAt ? CFG.streakMul : 1);
      S.score += gain;
      $('#npc-line').textContent = `Ada：「${ADA_OK[Math.floor(Math.random() * ADA_OK.length)]}」`;
      flash(`✅ +${Math.round(gain)}`, 'ok');
      S.paused = true;
      setTimeout(() => { if (S && S.hearts > 0) nextQ(); }, 650);
    } else {
      S.streak = 0;
      let shieldMsg = '';
      if (S.shield) { S.shield = false; shieldMsg = '<p class="shield-msg">🛡️ 護盾擋下了這次失誤，彩蛋沒有減少！</p>'; } else S.hearts--;
      S.wrong.push({ prompt: q.prompt, yours, right, explain: q.explain, skill: q.skill });
      S.paused = true;
      $('#npc-line').textContent = 'Ada：「先深呼吸3次，並再嘗試。」';
      const fb = $('#feedback');
      fb.className = 'feedback bad';
      fb.innerHTML = `<b>${i === -1 ? '⌛ 時間到' : '❌ 答錯了'}</b>　正確答案：<span class="ans">${right}</span>${shieldMsg}<div class="ex">${q.explain}</div><button class="btn primary" id="cont">${S.hearts > 0 ? '繼續 ↵' : '看結算 ↵'}</button>`;
      fb.hidden = false;
      $('#cont').addEventListener('click', cont);
      $('#cont').focus();
      hud();
    }
  }
  function cont() {
    if (!S) return;
    if (S.hearts <= 0) return finish('hearts');
    $('#npc-line').textContent = 'Ada：「調整好呼吸，下一題。」';
    nextQ();
  }
  function flash(text, cls) {
    const fb = $('#feedback');
    fb.className = `feedback ${cls}`;
    fb.textContent = text;
    fb.hidden = false;
  }

  // ---------- 結算 ----------
  function finish(reason) {
    clearInterval(tick);
    const z = Z[S.zone];
    const rate = S.n ? S.correct / S.n : 0;
    // 至少答 8 題才能拿高階稱號，避免只答 1 題就 100%
    const effRate = S.n >= CFG.minForTop ? rate : Math.min(rate, 0.69);
    const title = TITLES.filter((t) => effRate >= t.min).pop();
    const pass = reason === 'time' && effRate >= PASS_RATE;
    const playS = Math.round((Date.now() - S.started) / 1000);
    S.result = { zone: S.zone, zoneName: z.name, reason, score: Math.round(S.score), n: S.n, correct: S.correct,
      rate, title: title.t, titleDesc: title.d, bySkill: S.bySkill, wrong: S.wrong, at: new Date(), pass, card: S.card, run: S.run, playS, uploaded: null };
    saveBest(S.result);

    $('#r-zone').textContent = `${z.emoji} ${z.name}　${reason === 'time' ? '時間到！' : '彩蛋全部失去了'}${pass ? '　🎉 過關！' : ''}`;
    renderReward(pass);
    renderUpload();
    $('#t-result').innerHTML = `${esc(title.t)}<small>${esc(title.d)}</small>`;
    $('#r-score').textContent = S.result.score;
    $('#r-correct').textContent = `${S.correct} / ${S.n}`;
    $('#r-rate').textContent = `${Math.round(rate * 100)}%`;
    $('#r-skills').innerHTML = skillBars(S.result);
    $('#r-wrong-n').textContent = S.wrong.length ? `（${S.wrong.length} 張）` : '';
    $('#r-cards').innerHTML = S.wrong.length ? S.wrong.map(cardHTML).join('') : '<p class="hint">全部答對，沒有錯題卡！🎉</p>';
    show('v-result');
    $('#again').focus();
  }
  const skillBars = (r) => Object.entries(r.bySkill).map(([k, v]) => {
    const p = v.n ? Math.round((v.ok / v.n) * 100) : null;
    return `<div class="skill"><span>${Z[r.zone].skills[k]}</span><div class="bar"><i style="width:${p ?? 0}%"></i></div><b>${p === null ? '未出題' : `${p}%（${v.ok}/${v.n}）`}</b></div>`;
  }).join('');
  const cardHTML = (w, i) => `<article class="kcard"><header>#${i + 1}　${Z[S.result.zone].skills[w.skill]}</header><p class="kq">${w.prompt}</p><p>你的答案：<span class="yours">${w.yours}</span>　正確：<span class="right">${w.right}</span></p><div class="ex">${w.explain}</div></article>`;

  // ---------- 學習報告 ----------
  function report() {
    const r = S.result;
    $('#rp-date').textContent = r.at.toLocaleString('zh-TW', { hour12: false });
    const me = loadMe();
    if (!$('#rp-name').value) $('#rp-name').value = me.name || '';
    if (!$('#rp-id').value) $('#rp-id').value = me.sid || '';
    if (!$('#rp-group').value) $('#rp-group').value = me.grp || '';
    $('#rp-body').innerHTML = `
      <table class="rp-table"><tbody>
        <tr><th>區域</th><td>${Z[r.zone].emoji} ${esc(r.zoneName)}（${esc(Z[r.zone].units)}）</td></tr>
        <tr><th>稱號</th><td>${esc(r.title)}</td></tr>
        <tr><th>得分</th><td>${r.score}</td></tr>
        <tr><th>答對／作答</th><td>${r.correct} / ${r.n}（${Math.round(r.rate * 100)}%）</td></tr>
        <tr><th>過關</th><td>${r.pass ? '是' : '否'}</td></tr>
        <tr><th>使用道具卡</th><td>${r.card ? `${CARDS[r.card].icon} ${CARDS[r.card].name}` : '未使用'}</td></tr>
        <tr><th>成績上傳</th><td>${r.uploaded ? `已上傳（收據編號 #${r.uploaded.id}，${new Date(r.uploaded.at).toLocaleString('zh-TW', { hour12: false })}）` : '未上傳'}</td></tr>
      </tbody></table>
      <h3 class="h3">能力分析</h3><div class="skills">${skillBars(r)}</div>
      <h3 class="h3">錯題知識卡（${r.wrong.length} 張）</h3>
      <div class="cards">${r.wrong.map(cardHTML).join('') || '<p>全部答對！</p>'}</div>
      <h3 class="h3">我的反思</h3><div class="reflect">這次最需要加強的是：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿</div>`;
    show('v-report');
  }

  // ---------- 道具卡：持有、選擇、提示 ----------
  function loadCards() { try { const a = JSON.parse(localStorage.getItem('dl-cards') || '[]'); return Array.isArray(a) ? a.filter((x) => CARDS[x]) : []; } catch { return []; } }
  function saveCards(a) { try { localStorage.setItem('dl-cards', JSON.stringify(a.slice(0, MAX_CARDS))); } catch { /* 略過 */ } }

  function renderCardPick() {
    const inv = loadCards();
    picked = -1;
    const box = $('#card-pick');
    if (!inv.length) { box.innerHTML = '<p class="hint">🎴 目前沒有道具卡。過關後可以挑一張，下次挑戰時帶進來使用。</p>'; return; }
    box.innerHTML = `<p class="cp-title">🎴 要攜帶一張道具卡嗎？（可不選；開始後就會用掉）</p><div class="cp-list">${inv.map((id, k) => `<button type="button" class="pcard" data-k="${k}" aria-pressed="false"><b>${CARDS[id].icon} ${CARDS[id].name}</b><small>${CARDS[id].desc}</small></button>`).join('')}</div>`;
    box.querySelectorAll('.pcard').forEach((b) => b.addEventListener('click', () => {
      const k = +b.dataset.k;
      picked = picked === k ? -1 : k;
      box.querySelectorAll('.pcard').forEach((x) => { const on = +x.dataset.k === picked; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    }));
  }

  function renderReward(pass) {
    const box = $('#r-reward');
    if (!pass) {
      box.innerHTML = `<p class="hint">🎴 過關條件：撐到時間結束（彩蛋沒有全部失去），而且正確率達 ${PASS_RATE * 100}%（至少作答 ${CFG.minForTop} 題）。過關就能挑一張道具卡！</p>`;
      return;
    }
    const inv = loadCards();
    if (inv.length >= MAX_CARDS) {
      box.innerHTML = `<p class="hint">🎴 你已經持有 ${MAX_CARDS} 張道具卡（上限），先在下一次挑戰用掉一張，再來領新的吧！</p>`;
      return;
    }
    const offer = Object.keys(CARDS).sort(() => Math.random() - 0.5).slice(0, 3);
    box.innerHTML = `<div class="reward"><p class="cp-title">🎉 過關獎勵：選一張道具卡帶到下一次挑戰（目前持有 ${inv.length}/${MAX_CARDS} 張）</p><div class="cp-list">${offer.map((id) => `<button type="button" class="pcard" data-id="${id}"><b>${CARDS[id].icon} ${CARDS[id].name}</b><small>${CARDS[id].desc}</small></button>`).join('')}</div></div>`;
    box.querySelectorAll('.pcard').forEach((b) => b.addEventListener('click', () => {
      const a = loadCards(); a.push(b.dataset.id); saveCards(a);
      const c = CARDS[b.dataset.id];
      box.innerHTML = `<div class="reward"><p class="cp-title">✅ 已收下 ${c.icon} ${c.name}（目前持有 ${a.length}/${MAX_CARDS} 張），下次挑戰開始前可以選擇攜帶。</p></div>`;
    }));
  }

  function useHint() {
    if (!S || S.paused || !S.hints || S.q.hinted) return;
    const q = S.q;
    if (q.type === 'cells' || q.type === 'seg') {
      const want = q.answerSet.map(String).filter((m) => !S.sel.has(m));
      const el = want.length && document.querySelector(`#opts [data-m="${want[Math.floor(Math.random() * want.length)]}"]`);
      if (!el) return;
      el.classList.add('hinted');
    } else {
      const wrong = [0, 1, 2, 3].filter((k) => k !== q.answer).sort(() => Math.random() - 0.5).slice(0, 2);
      wrong.forEach((k) => { const b = document.querySelector(`.opt[data-i="${k}"]`); b.disabled = true; b.classList.add('elim'); });
    }
    S.hints--; q.hinted = true;
    hud();
  }

  // ---------- 成績上傳 ----------
  // 本學期修課學生學號（每學期更新這裡，lib/dl-api.js 也要同步修改）
  const ROSTER_RANGES = [
    [1141080003, 1141080017],
    [1151080001, 1151080025],
  ];
  const inRoster = (sid) => /^\d{10}$/.test(sid) && ROSTER_RANGES.some(([a, b]) => +sid >= a && +sid <= b);
  function loadMe() { try { return JSON.parse(localStorage.getItem('dl-me') || '{}'); } catch { return {}; } }
  function saveMe(me) { try { localStorage.setItem('dl-me', JSON.stringify(me)); } catch { /* 略過 */ } }

  function renderUpload() {
    const r = S.result, box = $('#r-upload');
    if (!r.run) {
      box.innerHTML = '<div class="upload off"><b>☁️ 成績上傳</b><p class="hint">目前無法連線到成績系統（可能網路中斷，或系統尚未開放）。請改用下方「學習報告」存成 PDF 繳交。</p></div>';
      return;
    }
    const me = loadMe();
    box.innerHTML = `<form class="upload" id="up-form" novalidate>
      <b>☁️ 上傳這一局的成績給老師</b>
      <div class="up-fields">
        <label>學號 <input id="up-id" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="10 位數字" value="${esc(me.sid || '')}" required></label>
        <label>姓名 <input id="up-name" autocomplete="name" maxlength="20" value="${esc(me.name || '')}" required></label>
        <label>組別 <input id="up-grp" maxlength="10" value="${esc(me.grp || '')}"></label>
      </div>
      <div class="up-bar"><button class="btn primary" id="up-btn" type="submit">上傳成績</button><span id="up-msg" role="status" aria-live="polite"></span></div>
      <p class="hint small">每一局只能上傳一次；同一台裝置下次會自動帶入學號與姓名。</p>
    </form>`;
    $('#up-form').addEventListener('submit', (e) => { e.preventDefault(); upload(); });
  }

  async function upload() {
    const r = S.result, msg = $('#up-msg'), btn = $('#up-btn');
    const sid = $('#up-id').value.replace(/\s/g, ''), name = $('#up-name').value.trim(), grp = $('#up-grp').value.trim();
    if (!/^\d{10}$/.test(sid)) { msg.textContent = '⚠ 學號請填 10 位數字'; $('#up-id').focus(); return; }
    if (!inRoster(sid)) { msg.textContent = '⚠ 這個學號不在本學期的修課名單中，請確認後再輸入'; $('#up-id').focus(); return; }
    if (!name) { msg.textContent = '⚠ 請填寫姓名'; $('#up-name').focus(); return; }
    saveMe({ sid, name, grp });
    btn.disabled = true; msg.textContent = '上傳中…';
    const body = { run_id: r.run, zone: r.zone, student_id: sid, name, grp, score: r.score, n: r.n, correct: r.correct,
      reason: r.reason, card: r.card, play_s: r.playS, by_skill: r.bySkill };
    try {
      const res = await fetch('/api/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { msg.textContent = `⚠ ${d.error || '上傳失敗，請稍後再試'}`; btn.disabled = res.status === 409; return; }
      r.uploaded = { id: d.id, at: d.created_at };
      $('#r-upload').innerHTML = `<div class="upload done"><b>✅ 已上傳給老師</b><p>收據編號 <b>#${d.id}</b>｜${esc(sid)} ${esc(name)}｜${new Date(d.created_at).toLocaleString('zh-TW', { hour12: false })}</p><p class="hint small">可以截圖保存收據編號；學習報告上也會註明已上傳。</p></div>`;
    } catch {
      msg.textContent = '⚠ 網路連線失敗，請確認網路後再按一次「上傳成績」';
      btn.disabled = false;
    }
  }

  // ---------- 最佳紀錄（只存在本機瀏覽器） ----------
  function loadBest() { try { return JSON.parse(localStorage.getItem('dl-best') || '{}'); } catch { return {}; } }
  function saveBest(r) {
    try {
      const b = loadBest();
      if (!b[r.zone] || r.score > b[r.zone].score) b[r.zone] = { score: r.score, title: r.title };
      localStorage.setItem('dl-best', JSON.stringify(b));
    } catch { /* 無痕模式等情況略過 */ }
  }

  // ---------- 事件 ----------
  $('#again').addEventListener('click', () => startBreath(S.zone));
  $('#to-report').addEventListener('click', report);
  $('#to-home').addEventListener('click', () => { renderZones(); show('v-home'); });
  $('#back-result').addEventListener('click', () => show('v-result'));
  $('#print').addEventListener('click', () => window.print());

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'Enter' && e.target.closest && e.target.closest('.pcard')) return; // 讓 Enter 選卡，不要直接開始
    if ((e.key === 'h' || e.key === 'H') && $('#v-play').classList.contains('active')) { useHint(); return; }
    const play = $('#v-play').classList.contains('active');
    const pickType = S && S.q && (S.q.type === 'cells' || S.q.type === 'seg');
    if (play && /^[1-4]$/.test(e.key) && S && !S.paused && !pickType) {
      e.preventDefault();
      const b = document.querySelector(`.opt[data-i="${+e.key - 1}"]`);
      if (b && !b.disabled) answer(+e.key - 1);
    }
    else if (play && e.key === 'Enter' && S && !S.paused && pickType && $('#feedback').hidden) { e.preventDefault(); answer('cells'); }
    else if (e.key === 'Enter') {
      if (play && !$('#feedback').hidden && $('#cont')) { e.preventDefault(); cont(); }
      else if ($('#v-breath').classList.contains('active')) { e.preventDefault(); begin(lastZone); }
    }
  });

  renderZones();
})();
