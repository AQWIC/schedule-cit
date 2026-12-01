export async function findScheduleDaysByWeekId(client, weekId) {
  const res = await client.query(
    `SELECT employee_id, day_of_week, status, start_min, end_min, raw_value, delta_minutes
     FROM weekly_schedules
     WHERE week_id = $1
     ORDER BY employee_id ASC, day_of_week ASC`,
    [weekId]
  );
  return res.rows;
}

export async function findAppliedDeltaByEmployee(client, weekId) {
  const res = await client.query(
    `SELECT employee_id, COALESCE(SUM(delta_minutes), 0)::int AS applied_delta_minutes
     FROM weekly_schedules
     WHERE week_id = $1
     GROUP BY employee_id`,
    [weekId]
  );
  const map = new Map();
  for (const row of res.rows) {
    map.set(row.employee_id, Number(row.applied_delta_minutes) || 0);
  }
  return map;
}

export async function upsertScheduleDay(
  client,
  { weekId, employeeId, dayOfWeek, status, startMin, endMin, rawValue, deltaMinutes }
) {
  await client.query(
    `INSERT INTO weekly_schedules (
       week_id, employee_id, day_of_week, status, start_min, end_min, raw_value, delta_minutes
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (week_id, employee_id, day_of_week)
     DO UPDATE SET
       status = EXCLUDED.status,
       start_min = EXCLUDED.start_min,
       end_min = EXCLUDED.end_min,
       raw_value = EXCLUDED.raw_value,
       delta_minutes = EXCLUDED.delta_minutes`,
    [weekId, employeeId, dayOfWeek, status, startMin, endMin, rawValue, deltaMinutes]
  );
}
