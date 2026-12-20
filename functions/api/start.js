// POST /api/start  { zone } → { run_id }：每一局開始時領一個局號，上傳時用來驗證
import { ensureSchema, json, bad, needDB, ZONES } from '../../lib/dl-api.js';

export async function onRequestPost({ request, env }) {
  const no = needDB(env); if (no) return no;
  let b; try { b = await request.json(); } catch { return bad('格式錯誤'); }
  if (!b || !ZONES.includes(b.zone)) return bad('區域錯誤');
  await ensureSchema(env.DB);
  const id = crypto.randomUUID();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO runs (run_id, zone, started_at) VALUES (?, ?, ?)').bind(id, b.zone, now),
    env.DB.prepare('DELETE FROM runs WHERE used = 0 AND started_at < ?').bind(now - 2 * 86400000), // 清掉兩天前未上傳的局號
  ]);
  return json({ run_id: id });
}
