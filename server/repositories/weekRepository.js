import { getWeekDateRange, normalizeDayNorms } from '../utils/timeUtils.js';

export async function findByKey(client, weekKey) {
  const res = await client.query(
    'SELECT id, week_key, start_date, end_date, day_norms FROM weeks WHERE week_key = $1',
    [weekKey]
  );
  return res.rows[0] || null;
}

export async function findLatestBefore(client, weekKey) {
  const res = await client.query(
    `SELECT w.id, w.week_key, w.start_date, w.end_date, w.day_norms
     FROM weeks w
     WHERE w.week_key < $1
       AND EXISTS (SELECT 1 FROM weekly_schedules ws WHERE ws.week_id = w.id)
     ORDER BY w.week_key DESC
     LIMIT 1`,
    [weekKey]
  );
  return res.rows[0] || null;
}

export async function upsertWeek(client, weekKey, dayNorms) {
  const { startDate, endDate } = getWeekDateRange(weekKey);
  const normalized = normalizeDayNorms(dayNorms);

  const res = await client.query(
    `INSERT INTO weeks (week_key, start_date, end_date, day_norms)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (week_key)
     DO UPDATE SET
       start_date = EXCLUDED.start_date,
       end_date = EXCLUDED.end_date,
       day_norms = EXCLUDED.day_norms
     RETURNING id, week_key, start_date, end_date, day_norms`,
    [weekKey, startDate, endDate, JSON.stringify(normalized)]
  );
  return res.rows[0];
}
