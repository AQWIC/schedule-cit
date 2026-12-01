export async function findAll(client) {
  const res = await client.query(
    `SELECT id, name, lunch_start_min, lunch_end_min, time_off_minutes
     FROM employees
     ORDER BY id ASC`
  );
  return res.rows;
}

export async function create(client, { name, lunchStartMin, lunchEndMin, timeOffMinutes = 0 }) {
  const res = await client.query(
    `INSERT INTO employees (name, lunch_start_min, lunch_end_min, time_off_minutes)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, lunch_start_min, lunch_end_min, time_off_minutes`,
    [name, lunchStartMin, lunchEndMin, timeOffMinutes]
  );
  return res.rows[0];
}

export async function updateProfile(client, id, { name, lunchStartMin, lunchEndMin }) {
  await client.query(
    `UPDATE employees
     SET name = $1, lunch_start_min = $2, lunch_end_min = $3
     WHERE id = $4`,
    [name, lunchStartMin, lunchEndMin, id]
  );
}

export async function adjustTimeOffMinutes(client, id, deltaMinutes) {
  await client.query(
    `UPDATE employees
     SET time_off_minutes = time_off_minutes + $1
     WHERE id = $2`,
    [deltaMinutes, id]
  );
}

export async function remove(client, id) {
  const res = await client.query('DELETE FROM employees WHERE id = $1 RETURNING id', [id]);
  return res.rowCount > 0;
}
