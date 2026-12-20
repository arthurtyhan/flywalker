// POST /api/submit：上傳一局的成績（每個局號只能上傳一次）
import { ensureSchema, json, bad, needDB, validateSubmission } from '../../lib/dl-api.js';

export async function onRequestPost({ request, env }) {
  const no = needDB(env); if (no) return no;
  let b; try { b = await request.json(); } catch { return bad('格式錯誤'); }
  await ensureSchema(env.DB);
  const runId = typeof b?.run_id === 'string' ? b.run_id : '';
  const run = await env.DB.prepare('SELECT run_id, zone, started_at, used FROM runs WHERE run_id = ?').bind(runId).first();
  if (!run) return bad('找不到這一局的紀錄，請重新挑戰後再上傳', 404);
  if (run.used) return bad('這一局已經上傳過了', 409);
  const now = Date.now();
  const v = validateSubmission(b, run, now);
  if (v.error) return bad(v.error);
  const r = v.row;
  const res = await env.DB.batch([
    env.DB.prepare('UPDATE runs SET used = 1 WHERE run_id = ? AND used = 0').bind(runId),
    env.DB.prepare(`INSERT INTO results (created_at, run_id, student_id, name, grp, zone, score, n, correct, pass, title, card, reason, play_s, by_skill, consent)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(now, runId, r.student_id, r.name, r.grp, r.zone, r.score, r.n, r.correct, r.pass, r.title, r.card, r.reason, r.play_s, r.by_skill, r.consent),
  ]);
  return json({ id: res[1].meta.last_row_id, created_at: now, title: r.title, pass: r.pass });
}
