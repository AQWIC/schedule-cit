import { pool } from '../db/pool.js';
import * as weekRepository from '../repositories/weekRepository.js';
import * as employeeRepository from '../repositories/employeeRepository.js';
import * as scheduleRepository from '../repositories/scheduleRepository.js';
import {
  DAY_KEYS,
  DEFAULT_DAY_NORMS,
  calculateDayDeltaMinutes,
  formatDayCell,
  formatLunchRange,
  isValidDbId,
  normalizeDayNorms,
  parseDayCell,
  parseLunchRange,
} from '../utils/timeUtils.js';

function createDefaultDays() {
  return {
    mon: '8.00-17.00',
    tue: '8.00-17.00',
    wed: '8.00-17.00',
    thu: '8.00-17.00',
    fri: '8.00-17.00',
    sat: 'Вых',
    sun: 'Вых',
  };
}

function buildScheduleMaps(dayRows) {
  const daysByEmployee = new Map();
  const appliedDeltaByEmployee = new Map();

  for (const row of dayRows) {
    if (!daysByEmployee.has(row.employee_id)) {
      daysByEmployee.set(row.employee_id, createDefaultDays());
      appliedDeltaByEmployee.set(row.employee_id, 0);
    }

    const dayKey = DAY_KEYS[row.day_of_week];
    if (dayKey) {
      daysByEmployee.get(row.employee_id)[dayKey] = formatDayCell({
        status: row.status,
        startMin: row.start_min,
        endMin: row.end_min,
        rawValue: row.raw_value,
      });
    }

    appliedDeltaByEmployee.set(
      row.employee_id,
      appliedDeltaByEmployee.get(row.employee_id) + (Number(row.delta_minutes) || 0)
    );
  }

  return { daysByEmployee, appliedDeltaByEmployee };
}

export async function getSchedule(weekKey) {
  const [week, allEmployees] = await Promise.all([
    weekRepository.findByKey(pool, weekKey),
    employeeRepository.findAll(pool),
  ]);

  if (week) {
    const dayRows = await scheduleRepository.findScheduleDaysByWeekId(pool, week.id);
    if (dayRows.length > 0) {
      const { daysByEmployee, appliedDeltaByEmployee } = buildScheduleMaps(dayRows);

      return {
        weekKey,
        isSaved: true,
        dayNorms: normalizeDayNorms(week.day_norms),
        employees: allEmployees.map((emp) => ({
          id: emp.id,
          name: emp.name,
          lunch: formatLunchRange(emp.lunch_start_min, emp.lunch_end_min),
          timeOffMinutes: Number(emp.time_off_minutes) || 0,
          appliedDeltaMinutes: appliedDeltaByEmployee.get(emp.id) || 0,
          days: daysByEmployee.get(emp.id) || createDefaultDays(),
        })),
      };
    }
  }

  const prevWeek = await weekRepository.findLatestBefore(pool, weekKey);
  if (prevWeek) {
    const prevDayRows = await scheduleRepository.findScheduleDaysByWeekId(pool, prevWeek.id);
    const { daysByEmployee } = buildScheduleMaps(prevDayRows);

    return {
      weekKey,
      isSaved: false,
      dayNorms: [...DEFAULT_DAY_NORMS],
      employees: allEmployees.map((emp) => ({
        id: emp.id,
        name: emp.name,
        lunch: formatLunchRange(emp.lunch_start_min, emp.lunch_end_min),
        timeOffMinutes: Number(emp.time_off_minutes) || 0,
        appliedDeltaMinutes: 0,
        days: daysByEmployee.get(emp.id) || createDefaultDays(),
      })),
    };
  }

  return {
    weekKey,
    isSaved: false,
    dayNorms: [...DEFAULT_DAY_NORMS],
    employees: allEmployees.map((emp) => ({
      id: emp.id,
      name: emp.name,
      lunch: formatLunchRange(emp.lunch_start_min, emp.lunch_end_min),
      timeOffMinutes: Number(emp.time_off_minutes) || 0,
      appliedDeltaMinutes: 0,
      days: createDefaultDays(),
    })),
  };
}

export async function saveSchedule(weekKey, payload) {
  const employeesInput = Array.isArray(payload) ? payload : payload?.employees;
  if (!Array.isArray(employeesInput)) {
    const err = new Error('Ожидается массив сотрудников');
    err.status = 400;
    throw err;
  }

  const normalizedNorms = normalizeDayNorms(Array.isArray(payload) ? null : payload?.dayNorms);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const week = await weekRepository.upsertWeek(client, weekKey, normalizedNorms);
    const existingAppliedMap = await scheduleRepository.findAppliedDeltaByEmployee(client, week.id);

    for (const emp of employeesInput) {
      const empName = (emp.name || '').trim() || 'Новый сотрудник';
      const lunchRange = parseLunchRange(emp.lunch);
      let employeeId = emp.id;
      let prevApplied = 0;

      if (!isValidDbId(employeeId)) {
        const created = await employeeRepository.create(client, {
          name: empName,
          lunchStartMin: lunchRange.startMin,
          lunchEndMin: lunchRange.endMin,
          timeOffMinutes: Number(emp.timeOffMinutes) || 0,
        });
        employeeId = created.id;
      } else {
        await employeeRepository.updateProfile(client, Number(employeeId), {
          name: empName,
          lunchStartMin: lunchRange.startMin,
          lunchEndMin: lunchRange.endMin,
        });
        prevApplied = existingAppliedMap.get(Number(employeeId)) || 0;
      }

      const daysObj = emp.days || {};
      let newDeltaMinutes = 0;

      for (let dayIndex = 0; dayIndex < DAY_KEYS.length; dayIndex += 1) {
        const key = DAY_KEYS[dayIndex];
        const parsedDay = parseDayCell(daysObj[key]);
        const dayDelta = calculateDayDeltaMinutes(parsedDay, lunchRange, normalizedNorms[dayIndex]);
        newDeltaMinutes += dayDelta;

        await scheduleRepository.upsertScheduleDay(client, {
          weekId: week.id,
          employeeId: Number(employeeId),
          dayOfWeek: dayIndex,
          status: parsedDay.status,
          startMin: parsedDay.startMin,
          endMin: parsedDay.endMin,
          rawValue: parsedDay.rawValue,
          deltaMinutes: dayDelta,
        });
      }

      const balanceDiff = newDeltaMinutes - prevApplied;
      if (balanceDiff !== 0) {
        await employeeRepository.adjustTimeOffMinutes(client, Number(employeeId), balanceDiff);
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const schedule = await getSchedule(weekKey);
  return {
    success: true,
    message: 'График успешно сохранен в базе данных',
    schedule,
  };
}
