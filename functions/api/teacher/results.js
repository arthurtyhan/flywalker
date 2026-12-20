// GET /api/teacher/results?zone=&student=&from=&to=   （需教師金鑰）
// DELETE /api/teacher/results?id=                       刪除一筆（例如測試資料）
import { ensureSchema, json, bad, needDB, teacherCheck, ROSTER_RANGES } from '../../../lib/dl-api.js';

export async function onRequestGet({ request, env }) {
  const no = needDB(env) || teacherCheck(request, env); if (no) return no;
  await ensureSchema(env.DB);
  const u = new URL(request.url);
  const where = [], args = [];
  const zone = u.searchParams.get('zone'), student = u.searchParams.get('student');
  const from = Date.parse(u.searchParams.get('from') || ''), to = Date.parse(u.searchParams.get('to') || '');
  if (zone) { where.push('zone = ?'); args.push(zone); }
  if (student) { where.push('(student_id LIKE ? OR name LIKE ?)'); args.push(`%${student.toUpperCase()}%`, `%${student}%`); }
  if (!Number.isNaN(from)) { where.push('created_at >= ?'); args.push(from); }
  if (!Number.isNaN(to)) { where.push('created_at < ?'); args.push(to + 86400000); }
  const sql = `SELECT id, created_at, student_id, name, grp, zone, score, n, correct, pass, title, card, reason, play_s, by_skill
               FROM results ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 5000`;
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  return json({ rows: results, roster: ROSTER_RANGES }); // roster：給學習儀表板列出未參與學生
}

export async function onRequestDelete({ request, env }) {
  const no = needDB(env) || teacherCheck(request, env); if (no) return no;
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id < 1) return bad('id 錯誤');
  const r = await env.DB.prepare('DELETE FROM results WHERE id = ?').bind(id).run();
  return json({ deleted: r.meta.changes });
}
