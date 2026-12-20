/* OASIS 數位邏輯圖書館 — 教師後台 */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const ZONES = { z1: '密碼學徒的試煉', z2: '化簡雙關', alu: '運算單元', cu: '控制單元', mem: '記憶之殿', tower: '時間之塔' };
  const CARDS = { time: '⏳ 時間延長', egg: '🥚 備用彩蛋', shield: '🛡️ 護盾', hint: '🔍 提示' };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tw = (ms) => new Date(ms).toLocaleString('zh-TW', { hour12: false });
  let key = sessionStorage.getItem('dl-teacher-key') || '';
  let rows = [], roster = [];

  // 起始日期預設為本學期開始（8/1 或 2/1），可自行改
  (function () {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    const start = m >= 8 ? `${y}-08-01` : m >= 2 ? `${y}-02-01` : `${y - 1}-08-01`;
    $('#f-from').value = start;
  })();
  Object.entries(ZONES).forEach(([id, n]) => $('#f-zone').insertAdjacentHTML('beforeend', `<option value="${id}">${n}</option>`));

  async function api(path, opts = {}) {
    const res = await fetch(path, { ...opts, headers: { ...(opts.headers || {}), authorization: `Bearer ${key}` } });
    if (res.status === 401) { logout('金鑰錯誤，請重新登入'); throw new Error('401'); }
    return res;
  }

  async function load() {
    const q = new URLSearchParams();
    if ($('#f-zone').value) q.set('zone', $('#f-zone').value);
    if ($('#f-student').value.trim()) q.set('student', $('#f-student').value.trim());
    if ($('#f-from').value) q.set('from', $('#f-from').value);
    if ($('#f-to').value) q.set('to', $('#f-to').value);
    $('#stat').textContent = '讀取中…';
    const res = await api(`/api/teacher/results?${q}`);
    const d = await res.json();
    if (!res.ok) { $('#stat').textContent = `⚠ ${d.error || '讀取失敗'}`; return false; }
    rows = d.rows; roster = d.roster || [];
    render();
    return true;
  }

  function render() {
    const students = new Map();
    for (const r of rows) {
      const s = students.get(r.student_id) || { sid: r.student_id, name: r.name, grp: r.grp, n: 0, last: 0, best: {} };
      s.n++; if (r.created_at > s.last) { s.last = r.created_at; s.name = r.name; s.grp = r.grp; }
      const b = s.best[r.zone];
      if (!b || r.score > b.score) s.best[r.zone] = { score: r.score, pass: s.best[r.zone]?.pass || r.pass, rate: r.correct / r.n };
      else if (r.pass) b.pass = 1;
      students.set(r.student_id, s);
    }
    $('#stat').textContent = `共 ${rows.length} 筆上傳、${students.size} 位學生（每區顯示最高分，✓ 表示曾過關）`;
    const list = [...students.values()].sort((a, b) => (a.grp || '').localeCompare(b.grp || '', 'zh-Hant') || a.sid.localeCompare(b.sid));
    $('#tab-students').innerHTML = list.length ? `<table class="t"><thead><tr><th>組別</th><th>學號</th><th>姓名</th><th>上傳次數</th>${Object.values(ZONES).map((z) => `<th>${z}</th>`).join('')}<th>最近上傳</th></tr></thead><tbody>${
      list.map((s) => `<tr><td>${esc(s.grp)}</td><td>${esc(s.sid)}</td><td>${esc(s.name)}</td><td class="num">${s.n}</td>${Object.keys(ZONES).map((z) => {
        const b = s.best[z];
        return `<td class="num best">${b ? `${b.score} ${b.pass ? '<span class="pass">✓</span>' : ''}<br><small>${Math.round(b.rate * 100)}%</small>` : '—'}</td>`;
      }).join('')}<td>${tw(s.last)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">目前沒有資料。</p>';
    window.DLDash?.render($('#tab-dash'), rows, roster, { zone: $('#f-zone').value, student: $('#f-student').value.trim(), from: $('#f-from').value, to: $('#f-to').value });
    $('#tab-rows').innerHTML = rows.length ? `<table class="t"><thead><tr><th>#</th><th>上傳時間</th><th>組別</th><th>學號</th><th>姓名</th><th>區域</th><th>得分</th><th>答對／作答</th><th>正確率</th><th>過關</th><th>稱號</th><th>道具卡</th><th>結束</th><th></th></tr></thead><tbody>${
      rows.map((r) => `<tr><td class="num">${r.id}</td><td>${tw(r.created_at)}</td><td>${esc(r.grp)}</td><td>${esc(r.student_id)}</td><td>${esc(r.name)}</td><td>${ZONES[r.zone] || esc(r.zone)}</td><td class="num">${r.score}</td><td class="num">${r.correct} / ${r.n}</td><td class="num">${Math.round((r.correct / r.n) * 100)}%</td><td>${r.pass ? '<span class="pass">✓</span>' : ''}</td><td>${esc(r.title)}</td><td>${r.card ? CARDS[r.card] || esc(r.card) : ''}</td><td>${r.reason === 'time' ? '時間到' : '彩蛋用完'}</td><td><button class="del" data-id="${r.id}" title="刪除這筆（例如測試資料）">🗑</button></td></tr>`).join('')}</tbody></table>` : '<p class="hint">目前沒有資料。</p>';
    document.querySelectorAll('.del').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(`確定要刪除第 #${b.dataset.id} 筆成績嗎？刪除後無法復原。`)) return;
      const res = await api(`/api/teacher/results?id=${b.dataset.id}`, { method: 'DELETE' });
      if (res.ok) load(); else alert('刪除失敗');
    }));
  }

  async function download() {
    const res = await api('/api/teacher/export');
    if (!res.ok) { const d = await res.json().catch(() => ({})); alert(d.error || '下載失敗'); return; }
    const blob = await res.blob();
    const name = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'dl-scores.csv';
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function logout(msg) {
    key = ''; sessionStorage.removeItem('dl-teacher-key');
    $('#app').hidden = true; $('#login').hidden = false; $('#login-msg').textContent = msg || '';
  }

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    key = $('#key').value.trim();
    $('#login-msg').textContent = '驗證中…';
    try {
      $('#login').hidden = true; $('#app').hidden = false;
      if (await load()) { sessionStorage.setItem('dl-teacher-key', key); $('#key').value = ''; }
    } catch { /* 401 已處理 */ }
  });
  $('#reload').addEventListener('click', () => load().catch(() => {}));
  $('#logout').addEventListener('click', () => logout());
  $('#dl-all').addEventListener('click', () => download().catch(() => {}));
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
    ['dash', 'students', 'rows'].forEach((n) => { $(`#tab-${n}`).hidden = t.dataset.tab !== n; });
  }));
  if (key) { $('#login').hidden = true; $('#app').hidden = false; load().catch(() => {}); }
})();
