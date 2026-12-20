// GET /api/teacher/export?type=all|research   （需教師金鑰）下載 CSV
// research：只含「同意研究使用」的資料，學號換成代碼、不含姓名
import { ensureSchema, bad, needDB, teacherCheck, csv, twTime, sha256hex, ZONE_NAMES, CARD_NAMES } from '../../../lib/dl-api.js';

export async function onRequestGet({ request, env }) {
  const no = needDB(env) || teacherCheck(request, env); if (no) return no;
  await ensureSchema(env.DB);
  const type = new URL(request.url).searchParams.get('type') === 'research' ? 'research' : 'all';
  if (type === 'research' && !env.RESEARCH_SALT) return bad('尚未設定研究代碼用的 RESEARCH_SALT', 503);
  const { results } = await env.DB.prepare(
    `SELECT * FROM results ${type === 'research' ? 'WHERE consent = 1' : ''} ORDER BY created_at`).all();
  const skillCols = ['by_skill'];
  let rows;
  if (type === 'all') {
    rows = [['編號', '上傳時間', '學號', '姓名', '組別', '區域', '得分', '答對', '作答', '正確率', '過關', '稱號', '道具卡', '結束原因', '遊戲秒數', '同意研究', '能力分析(JSON)']];
    for (const r of results) rows.push([r.id, twTime(r.created_at), r.student_id, r.name, r.grp, ZONE_NAMES[r.zone] || r.zone, r.score, r.correct, r.n,
      (r.correct / r.n).toFixed(3), r.pass ? '是' : '否', r.title, r.card ? CARD_NAMES[r.card] : '', r.reason === 'time' ? '時間到' : '彩蛋用完', r.play_s, r.consent ? '是' : '否', r[skillCols[0]]]);
  } else {
    rows = [['代碼', '上傳時間', '區域', '得分', '答對', '作答', '正確率', '過關', '道具卡', '結束原因', '遊戲秒數', '能力分析(JSON)']];
    for (const r of results) {
      const code = (await sha256hex(`${env.RESEARCH_SALT}:${r.student_id}`)).slice(0, 12);
      rows.push([code, twTime(r.created_at), ZONE_NAMES[r.zone] || r.zone, r.score, r.correct, r.n, (r.correct / r.n).toFixed(3), r.pass ? 1 : 0, r.card || '', r.reason, r.play_s, r.by_skill]);
    }
  }
  const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  return new Response(csv(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store',
      'content-disposition': `attachment; filename="dl-scores-${type}-${day}.csv"`,
    },
  });
}
