import { pool } from '../db/pool.js';
import * as employeeRepository from '../repositories/employeeRepository.js';
import { formatLunchRange, isValidDbId, parseLunchRange } from '../utils/timeUtils.js';

export async function createEmployee({ name, lunch = '12.00-13.00', timeOffMinutes = 0 }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName) {
    const err = new Error('Ф.И.О. обязательно для заполнения');
    err.status = 400;
    throw err;
  }

  const lunchRange = parseLunchRange(lunch);
  const initialMinutes = Math.round(Number(timeOffMinutes) || 0);

  const created = await employeeRepository.create(pool, {
    name: cleanName,
    lunchStartMin: lunchRange.startMin,
    lunchEndMin: lunchRange.endMin,
    timeOffMinutes: initialMinutes,
  });

  return {
    id: created.id,
    name: created.name,
    lunch: formatLunchRange(created.lunch_start_min, created.lunch_end_min),
    timeOffMinutes: Number(created.time_off_minutes) || 0,
    appliedDeltaMinutes: 0,
    days: {
      mon: '8.00-17.00',
      tue: '8.00-17.00',
      wed: '8.00-17.00',
      thu: '8.00-17.00',
      fri: '8.00-17.00',
      sat: 'Вых',
      sun: 'Вых',
    },
  };
}

export async function deleteEmployee(id) {
  if (!isValidDbId(id)) {
    const err = new Error('Некорректный ID сотрудника');
    err.status = 400;
    throw err;
  }

  await employeeRepository.remove(pool, Number(id));
  return { success: true, message: 'Сотрудник успешно удален из базы данных' };
}
