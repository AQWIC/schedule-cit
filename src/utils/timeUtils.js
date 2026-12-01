export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DEFAULT_DAY_NORMS = [480, 480, 480, 480, 480, 0, 0];
export const FULL_DAY_MINUTES = 480;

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
  const norms =
    Array.isArray(dayNorms) && dayNorms.length === 7 ? dayNorms : DEFAULT_DAY_NORMS;

  let total = 0;
  for (let i = 0; i < DAY_KEYS.length; i += 1) {
    const key = DAY_KEYS[i];
    const parsedDay = parseDayCell(daysObj[key]);
    total += calculateDayDeltaMinutes(parsedDay, lunchRange, norms[i]);
  }
  return total;
}

function formatRemainderMinutes(remMin) {
  if (remMin <= 0) return '';
  if (remMin % 60 === 0) {
    return `${remMin / 60}ч`;
  }
  if (remMin % 15 === 0) {
    return `${Number((remMin / 60).toFixed(2))}ч`;
  }
  const h = Math.floor(remMin / 60);
  const m = remMin % 60;
  if (h > 0) {
    return `${h}ч ${m}м`;
  }
  return `${m}м`;
}

export function formatMinutesShort(minutes) {
  const total = Math.round(Number(minutes) || 0);
  if (total === 0) return '0ч';

  const sign = total < 0 ? '-' : '';
  const abs = Math.abs(total);
  const days = Math.floor(abs / FULL_DAY_MINUTES);
  const rem = abs % FULL_DAY_MINUTES;

  const parts = [];
  if (days > 0) parts.push(`${days}д`);
  if (rem > 0) parts.push(formatRemainderMinutes(rem));

  return `${sign}${parts.join(' ')}`;
}

export function formatSignedMinutesShort(minutes) {
  const total = Math.round(Number(minutes) || 0);
  if (total > 0) {
    return `+${formatMinutesShort(total)}`;
  }
  return formatMinutesShort(total);
}

export function getNextDayNorm(currentNorm) {
  const norm = Number(currentNorm);
  if (norm === 480) return 420;
  if (norm === 420) return 0;
  return 480;
}

export function getDayNormLabel(norm) {
  const val = Number(norm);
  if (val === 0) return 'вых';
  if (val === 420) return '7ч';
  if (val === 480) return '8ч';
  return `${Number((val / 60).toFixed(1))}ч`;
}
