// OASIS 數位邏輯圖書館 — 成績系統共用程式（Cloudflare Pages Functions + D1）
// 資料表第一次使用時自動建立；D1 綁定名稱為 DB，教師金鑰為 TEACHER_KEY。

export const ZONES = ['z1', 'z2', 'alu', 'cu', 'mem', 'tower'];
export const ZONE_NAMES = { z1: '密碼學徒的試煉', z2: '化簡雙關', alu: '運算單元', cu: '控制單元', mem: '記憶之殿', tower: '時間之塔' };
export const CARDS = ['time', 'egg', 'shield', 'hint'];
export const CARD_NAMES = { time: '時間延長卡', egg: '備用彩蛋卡', shield: '護盾卡', hint: '提示卡' };
const TITLES = [[0.95, '首席邏輯師'], [0.85, '邏輯館員'], [0.7, '紅石修復員'], [0.5, '圖書館助理'], [0, '見習學徒']];
const MIN_FOR_TOP = 8;

// 本學期修課學生學號（每學期更新這裡，dl.js 也要同步修改）
export const ROSTER_RANGES = [
  [1141080002, 1141080017],
  [1151080001, 1151080025],
];
export const inRoster = (sid) => /^\d{10}$/.test(sid) && ROSTER_RANGES.some(([a, b]) => +sid >= a && +sid <= b);

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS runs (
     run_id TEXT PRIMARY KEY, zone TEXT NOT NULL, started_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS results (
     id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, run_id TEXT UNIQUE,
     student_id TEXT NOT NULL, name TEXT NOT NULL, grp TEXT, zone TEXT NOT NULL,
     score INTEGER NOT NULL, n INTEGER NOT NULL, correct INTEGER NOT NULL, pass INTEGER NOT NULL,
     title TEXT, card TEXT, reason TEXT, play_s INTEGER, by_skill TEXT)`,
  'CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id)',
  'CREATE INDEX IF NOT EXISTS idx_results_zone ON results(zone)',
];
let schemaReady = false;
export async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  schemaReady = true;
}

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: HEADERS });
export const bad = (error, status = 400) => json({ error }, status);

export function needDB(env) {
  return env.DB ? null : bad('成績系統尚未設定（缺少 D1 資料庫綁定 DB）', 503);
}

// 教師驗證：Authorization: Bearer <TEACHER_KEY>
export function teacherCheck(request, env) {
  if (!env.TEACHER_KEY) return bad('尚未設定教師金鑰 TEACHER_KEY', 503);
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const want = env.TEACHER_KEY;
  let diff = got.length ^ want.length;
  for (let i = 0; i < Math.max(got.length, want.length); i++) diff |= (got.charCodeAt(i) || 0) ^ (want.charCodeAt(i) || 0);
  return diff === 0 ? null : bad('金鑰錯誤', 401);
}

export function titleOf(rate, n) {
  const eff = n >= MIN_FOR_TOP ? rate : Math.min(rate, 0.69);
  return TITLES.find(([min]) => eff >= min)[1];
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);

// 驗證上傳內容；回傳 { error } 或 { row }
export function validateSubmission(b, run, now) {
  if (!b || typeof b !== 'object') return { error: '格式錯誤' };
  const sid = clean(b.student_id, 20).toUpperCase();
  const name = clean(b.name, 20);
  const grp = clean(b.grp, 10);
  if (!/^\d{10}$/.test(sid)) return { error: '學號格式不正確（請輸入 10 位數字）' };
  if (!inRoster(sid)) return { error: '這個學號不在本學期的修課名單中，請確認後再輸入' };
  if (!name) return { error: '請填寫姓名' };
  if (!ZONES.includes(b.zone) || b.zone !== run.zone) return { error: '區域資料不符' };
  const { score, n, correct } = b;
  if (!isInt(n, 1, 150) || !isInt(correct, 0, n) || !isInt(score, 0, 375 * n)) return { error: '成績資料不合理' };
  if (score < 100 * correct || score > 375 * correct) return { error: '成績資料不合理' };
  const elapsed = (now - run.started_at) / 1000;
  if (elapsed < 10) return { error: '這一局開始還不到 10 秒，請稍等幾秒再按一次「上傳成績」' };
  if (elapsed > 3 * 3600) return { error: '這一局已超過 3 小時，請重新挑戰後再上傳' };
  if (correct * 0.65 > elapsed + 5) return { error: '成績資料不合理' };
  const card = b.card === null || b.card === undefined || b.card === '' ? null : b.card;
  if (card !== null && !CARDS.includes(card)) return { error: '道具卡資料不符' };
  const reason = b.reason === 'time' ? 'time' : b.reason === 'hearts' ? 'hearts' : null;
  if (!reason) return { error: '結束原因不符' };
  // 能力分析：{ skill: {n, ok} }，總數必須相符
  const bs = b.by_skill;
  if (!bs || typeof bs !== 'object' || Object.keys(bs).length > 8) return { error: '能力資料不符' };
  let sn = 0, sok = 0;
  const bySkill = {};
  for (const [k, v] of Object.entries(bs)) {
    if (!/^[a-z0-9]{1,10}$/.test(k) || !v || !isInt(v.n, 0, 150) || !isInt(v.ok, 0, v.n)) return { error: '能力資料不符' };
    sn += v.n; sok += v.ok; bySkill[k] = { n: v.n, ok: v.ok };
  }
  if (sn !== n || sok !== correct) return { error: '能力資料與總數不符' };
  const rate = correct / n;
  const pass = reason === 'time' && n >= MIN_FOR_TOP && rate >= 0.7 ? 1 : 0;
  const playS = isInt(b.play_s, 0, 3 * 3600) ? b.play_s : null;
  return {
    row: { student_id: sid, name, grp, zone: run.zone, score, n, correct, pass, title: titleOf(rate, n), card, reason, play_s: playS, by_skill: JSON.stringify(bySkill) },
  };
}

export const twTime = (ms) => new Date(ms).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false });

export function csv(rows) {
  const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'; // BOM：讓 Excel 正確顯示中文
}
