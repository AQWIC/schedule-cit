import { pool } from './pool.js';
import { FULL_DAY_MINUTES, parseLunchRange } from '../utils/timeUtils.js';

async function migrateLegacySchema(client) {
  const empColsRes = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'employees'
  `);
  const empCols = new Set(empColsRes.rows.map((r) => r.column_name));

  if (empCols.size > 0 && !empCols.has('time_off_minutes')) {
    await client.query(`
      ALTER TABLE employees
        ADD COLUMN IF NOT EXISTS lunch_start_min INT NOT NULL DEFAULT 720,
        ADD COLUMN IF NOT EXISTS lunch_end_min INT NOT NULL DEFAULT 780,
        ADD COLUMN IF NOT EXISTS time_off_minutes INT NOT NULL DEFAULT 0;
    `);

    if (empCols.has('time_off_balance')) {
      await client.query(
        'UPDATE employees SET time_off_minutes = COALESCE(time_off_balance, 0) * $1',
        [FULL_DAY_MINUTES]
      );
      await client.query('ALTER TABLE employees DROP COLUMN IF EXISTS time_off_balance');
    }

    if (empCols.has('lunch')) {
      const legacyEmployees = await client.query('SELECT id, lunch FROM employees');
      for (const row of legacyEmployees.rows) {
        const range = parseLunchRange(row.lunch);
        await client.query(
          'UPDATE employees SET lunch_start_min = $1, lunch_end_min = $2 WHERE id = $3',
          [range.startMin, range.endMin, row.id]
        );
      }
      await client.query('ALTER TABLE employees DROP COLUMN IF EXISTS lunch');
    }
  }

  const wsColsRes = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'weekly_schedules'
  `);
  const wsCols = new Set(wsColsRes.rows.map((r) => r.column_name));

  if (wsCols.has('mon') || wsCols.has('week_employee_id')) {
    await client.query('DROP TABLE IF EXISTS weekly_schedules CASCADE');
    await client.query('DROP TABLE IF EXISTS week_employees CASCADE');
  }
}

export async function initDatabase() {
  const client = await pool.connect();
  try {
    await migrateLegacySchema(client);

    await client.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        lunch_start_min INT NOT NULL DEFAULT 720,
        lunch_end_min INT NOT NULL DEFAULT 780,
        time_off_minutes INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS weeks (
        id SERIAL PRIMARY KEY,
        week_key VARCHAR(20) NOT NULL UNIQUE,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        day_norms JSONB NOT NULL DEFAULT '[480, 480, 480, 480, 480, 0, 0]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS weekly_schedules (
        id SERIAL PRIMARY KEY,
        week_id INT NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
        employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        day_of_week SMALLINT NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
        status VARCHAR(20) NOT NULL DEFAULT 'work',
        start_min INT,
        end_min INT,
        raw_value VARCHAR(50) NOT NULL DEFAULT '',
        delta_minutes INT NOT NULL DEFAULT 0,
        CONSTRAINT unique_week_emp_day UNIQUE (week_id, employee_id, day_of_week)
      );
    `);

    const checkRes = await client.query('SELECT COUNT(*) FROM employees');
    const count = parseInt(checkRes.rows[0].count, 10);

    if (count === 0) {
      const initialSeed = [
        { name: 'Ерусалимов В.В.', lunchStartMin: 720, lunchEndMin: 780, timeOffMinutes: 0 },
        { name: 'Юрченко Н.В.', lunchStartMin: 720, lunchEndMin: 780, timeOffMinutes: 0 },
        { name: 'Зуева В.Н.', lunchStartMin: 960, lunchEndMin: 1020, timeOffMinutes: 0 },
        { name: 'Шарпалёв М.В.', lunchStartMin: 720, lunchEndMin: 780, timeOffMinutes: 0 },
        { name: 'Шлепоченко М.А.', lunchStartMin: 720, lunchEndMin: 780, timeOffMinutes: 0 },
      ];

      for (const emp of initialSeed) {
        await client.query(
          'INSERT INTO employees (name, lunch_start_min, lunch_end_min, time_off_minutes) VALUES ($1, $2, $3, $4)',
          [emp.name, emp.lunchStartMin, emp.lunchEndMin, emp.timeOffMinutes]
        );
      }
    }
  } catch (error) {
    console.error('Ошибка инициализации базы данных:', error.message);
    throw error;
  } finally {
    client.release();
  }
}
