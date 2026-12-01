export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DEFAULT_DAY_NORMS = [480, 480, 480, 480, 480, 0, 0];
export const FULL_DAY_MINUTES = 480;

export function isValidDbId(id) {
  const num = Number(id);
  return Number.isInteger(num) && num > 0 && num <= 2147483647;
}

export function parseTimeToMinutes(str) {
  if (typeof str !== 'string') return null;
  const trimmed = str.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\d{1,2})(?:[.:](\d{1,2}))?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = match[2] !== undefined ? Number(match[2].padEnd(2, '0')) : 0;

  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 24 || minutes < 0 || minutes >= 60) return null;
  if (hours === 24 && minutes > 0) return null;

  return hours * 60 + minutes;
}

export function minutesToTimeStr(min) {
  const total = Number(min);
  if (!Number.isFinite(total)) return '';
  const clamped = Math.max(0, Math.min(1440, Math.round(total)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${hours}.${String(minutes).padStart(2, '0')}`;
}

export function parseLunchRange(lunchStr) {
  if (typeof lunchStr !== 'string') {
    return { startMin: 720, endMin: 780 };
  }
  const clean = lunchStr.trim().toLowerCase();
  if (clean === '—' || clean === '-' || clean === 'нет' || clean === 'без обеда') {
    return { startMin: 0, endMin: 0 };
  }
  if (!clean) {
    return { startMin: 720, endMin: 780 };
  }

  const parts = clean.split(/[-–—]/);
  if (parts.length === 2) {
    const startMin = parseTimeToMinutes(parts[0]);
    const endMin = parseTimeToMinutes(parts[1]);
    if (startMin !== null && endMin !== null && endMin > startMin) {
      return { startMin, endMin };
    }
  }

  return { startMin: 720, endMin: 780 };
}

export function formatLunchRange(startMin, endMin) {
  const start = Number(startMin) || 0;
  const end = Number(endMin) || 0;
  if (end <= start) return '';
  return `${minutesToTimeStr(start)}-${minutesToTimeStr(end)}`;
}

export function parseDayCell(rawStr) {
  const trimmed = typeof rawStr === 'string' ? rawStr.trim() : '';
  const clean = trimmed.toLowerCase();

  if (!clean || clean === 'вых' || clean === 'выходной' || clean === '—' || clean === '-') {
    return { status: 'off', startMin: null, endMin: null, rawValue: '' };
  }
  if (clean === 'больничный' || clean === 'бол') {
    return { status: 'sick', startMin: null, endMin: null, rawValue: '' };
  }
  if (clean === 'отгул') {
    return { status: 'time_off', startMin: null, endMin: null, rawValue: '' };
  }

  const parts = trimmed.split(/[-–—]/);
  if (parts.length === 2) {
    const startMin = parseTimeToMinutes(parts[0]);
    const endMin = parseTimeToMinutes(parts[1]);
    if (startMin !== null && endMin !== null && endMin > startMin) {
      return { status: 'work', startMin, endMin, rawValue: '' };
    }
  }

  return { status: 'work', startMin: null, endMin: null, rawValue: trimmed };
}

export function formatDayCell({ status, startMin, endMin, rawValue }) {
  if (status === 'off') return 'Вых';
  if (status === 'sick') return 'Больничный';
  if (status === 'time_off') return 'Отгул';
  if (status === 'work' && startMin !== null && startMin !== undefined && endMin !== null && endMin !== undefined) {
    return `${minutesToTimeStr(startMin)}-${minutesToTimeStr(endMin)}`;
  }
  return rawValue || 'Вых';
}

export function calculateDayDeltaMinutes(dayCell, lunchRange, dayNormMin) {
  const norm = Number(dayNormMin) || 0;
  if (!dayCell) return 0;

  if (dayCell.status === 'time_off') {
    return norm > 0 ? -norm : 0;
  }

  if (
    dayCell.status === 'work' &&
    dayCell.startMin !== null &&
    dayCell.startMin !== undefined &&
    dayCell.endMin !== null &&
    dayCell.endMin !== undefined &&
    dayCell.endMin > dayCell.startMin
  ) {
    const lunchOverlap =
      lunchRange && lunchRange.endMin > lunchRange.startMin
        ? Math.max(
            0,
            Math.min(dayCell.endMin, lunchRange.endMin) -
              Math.max(dayCell.startMin, lunchRange.startMin)
          )
        : 0;
    const workedMin = Math.max(0, dayCell.endMin - dayCell.startMin - lunchOverlap);

    if (norm === 0) {
      return workedMin;
    }
    if (workedMin > norm) {
      return workedMin - norm;
    }
  }

  return 0;
}

export function calculateWeekDeltaMinutes(daysObj, lunchStr, dayNorms = DEFAULT_DAY_NORMS) {
  if (!daysObj) return 0;
  const lunchRange = parseLunchRange(lunchStr);
  const norms = normalizeDayNorms(dayNorms);

  let total = 0;
  for (let i = 0; i < DAY_KEYS.length; i += 1) {
    const key = DAY_KEYS[i];
    const parsedDay = parseDayCell(daysObj[key]);
    total += calculateDayDeltaMinutes(parsedDay, lunchRange, norms[i]);
  }
  return total;
}

export function normalizeDayNorms(dayNorms) {
  if (!Array.isArray(dayNorms) || dayNorms.length !== 7) {
    return [...DEFAULT_DAY_NORMS];
  }
  return dayNorms.map((val, idx) => {
    const num = Number(val);
    if (Number.isInteger(num) && num >= 0 && num <= 1440) {
      return num;
    }
    return DEFAULT_DAY_NORMS[idx];
  });
}

export function getWeekDateRange(weekKey) {
  const match = typeof weekKey === 'string' && weekKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let startDateObj;

  if (match) {
    startDateObj = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  } else {
    const now = new Date();
    startDateObj = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }

  const endDateObj = new Date(startDateObj.getTime());
  endDateObj.setUTCDate(endDateObj.getUTCDate() + 6);

  return {
    startDate: startDateObj.toISOString().slice(0, 10),
    endDate: endDateObj.toISOString().slice(0, 10),
  };
}
