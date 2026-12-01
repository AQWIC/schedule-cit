-- Сотрудники ЦИТ (обед и баланс отгулов в минутах хранятся на уровне сотрудника)
CREATE TABLE IF NOT EXISTS employees (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    lunch_start_min INT NOT NULL DEFAULT 720,
    lunch_end_min INT NOT NULL DEFAULT 780,
    time_off_minutes INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Календарные недели и индивидуальные нормы рабочего времени по дням (Пн–Вс в минутах)
CREATE TABLE IF NOT EXISTS weeks (
    id SERIAL PRIMARY KEY,
    week_key VARCHAR(20) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    day_norms JSONB NOT NULL DEFAULT '[480, 480, 480, 480, 480, 0, 0]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Нормализованный график по дням недели (0 = Пн ... 6 = Вс, время в минутах от 00:00)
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
