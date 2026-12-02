import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Container,
  Title,
  Text,
  Button,
  Paper,
  Group,
  Stack,
  ActionIcon,
  Box,
  Tooltip,
  TextInput,
  Modal,
  Alert,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconDeviceFloppy,
  IconPrinter,
  IconChevronsLeft,
  IconChevronsRight,
  IconUserPlus,
  IconSearch,
  IconAlertCircle,
  IconRefresh,
} from '@tabler/icons-react';

import './styles/print.css';
import { api } from './services/api';
import { ScheduleTable } from './components/ScheduleTable';
import { AddEmployeeModal } from './components/AddEmployeeModal';
import { PrintSchedule } from './components/PrintSchedule';
import {
  getMonday,
  getSunday,
  formatDateRu,
  formatWeekKey,
  addWeeks,
} from './utils/dateUtils';
import { DAY_KEYS, DEFAULT_DAY_NORMS } from './utils/timeUtils';

function App() {
  const [currentMonday, setCurrentMonday] = useState(() => getMonday(new Date()));

  const currentSunday = getSunday(currentMonday);
  const weekKey = formatWeekKey(currentMonday);

  const [employees, setEmployees] = useState([]);
  const [dayNorms, setDayNorms] = useState([...DEFAULT_DAY_NORMS]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure(false);
  const [printModalOpened, { open: openPrintModal, close: closePrintModal }] = useDisclosure(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [signDate, setSignDate] = useState(() => formatDateRu(new Date()));
  const daySnapshotRef = useRef({});

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    daySnapshotRef.current = {};
    try {
      const data = await api.getSchedule(weekKey);
      setEmployees(Array.isArray(data?.employees) ? data.employees : []);
      setDayNorms(
        Array.isArray(data?.dayNorms) && data.dayNorms.length === 7
          ? data.dayNorms
          : [...DEFAULT_DAY_NORMS]
      );
    } catch (error) {
      const message =
        error.response?.data?.message ||
        'Не удалось загрузить график с сервера. Проверьте подключение и повторите попытку.';
      setLoadError(message);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [weekKey]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const handlePrevWeek = () => setCurrentMonday((prev) => addWeeks(prev, -1));
  const handleNextWeek = () => setCurrentMonday((prev) => addWeeks(prev, 1));
  const handleTodayWeek = () => setCurrentMonday(getMonday(new Date()));

  const handleChangeDayNorm = (dayIndex, nextNorm) => {
    const prevNorm = Number(dayNorms[dayIndex]);
    const next = Number(nextNorm);
    const dayKey = DAY_KEYS[dayIndex];

    if (prevNorm === next || !dayKey) return;

    setDayNorms((prev) =>
      prev.map((norm, idx) => (idx === dayIndex ? next : norm))
    );

    if (prevNorm !== 0 && next === 0) {
      const snapshot = {};
      for (const emp of employees) {
        snapshot[emp.id] = emp.days?.[dayKey] ?? '';
      }
      daySnapshotRef.current[dayKey] = snapshot;

      setEmployees((prev) =>
        prev.map((emp) => ({
          ...emp,
          days: {
            ...emp.days,
            [dayKey]: 'Вых',
          },
        }))
      );
    } else if (prevNorm === 0 && next !== 0) {
      const snapshot = daySnapshotRef.current[dayKey];
      delete daySnapshotRef.current[dayKey];

      if (snapshot) {
        setEmployees((prev) =>
          prev.map((emp) => ({
            ...emp,
            days: {
              ...emp.days,
              [dayKey]: snapshot[emp.id] !== undefined ? snapshot[emp.id] : '8.00-17.00',
            },
          }))
        );
      } else {
        setEmployees((prev) =>
          prev.map((emp) => {
            const cur = (emp.days?.[dayKey] || '').trim().toLowerCase();
            if (!cur || cur === 'вых' || cur === 'выходной') {
              return {
                ...emp,
                days: {
                  ...emp.days,
                  [dayKey]: '8.00-17.00',
                },
              };
            }
            return emp;
          })
        );
      }
    }
  };

  const handleAddEmployee = async (employeeData) => {
    const created = await api.addEmployee(employeeData);
    setEmployees((prev) => [...prev, created]);
    return created;
  };

  const handleUpdateEmployee = (id, updaterFn) => {
    setEmployees((prev) =>
      prev.map((emp) => (emp.id === id ? updaterFn(emp) : emp))
    );
  };

  const handleBatchUpdateDays = (updatesByEmpId) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        const patch = updatesByEmpId[emp.id];
        if (!patch) return emp;
        return {
          ...emp,
          days: {
            ...emp.days,
            ...patch,
          },
        };
      })
    );
  };

  const handleDeleteEmployee = async (id) => {
    try {
      await api.deleteEmployee(id);
      setEmployees((prev) => prev.filter((emp) => emp.id !== id));
    } catch {
      // Ошибка уже отображена через Axios interceptor
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await api.saveSchedule(weekKey, { employees, dayNorms });
      if (result?.schedule) {
        daySnapshotRef.current = {};
        setEmployees(result.schedule.employees || []);
        setDayNorms(result.schedule.dayNorms || [...DEFAULT_DAY_NORMS]);
      }
    } catch {
      // Ошибка уже отображена через Axios interceptor
    } finally {
      setSaving(false);
    }
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredEmployees = trimmedQuery
    ? employees.filter((emp) => (emp.name || '').toLowerCase().includes(trimmedQuery))
    : employees;

  const handleConfirmPrint = (e) => {
    if (e) e.preventDefault();
    closePrintModal();
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <>
      <div className="screen-only">
        <Container size="xl" py="xl">
          <Stack gap="lg">
            <Paper shadow="xs" p="md" withBorder>
              <Group justify="space-between" wrap="wrap" gap="md">
                <div>
                  <Title order={2}>График работы сотрудников ЦИТ</Title>
                  <Text c="dimmed" size="sm">
                    УО «ВГТУ» • Информационно-вычислительный центр
                  </Text>
                </div>

                <Group gap={6} align="center">
                  <Tooltip label="Предыдущая неделя">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="md"
                      onClick={handlePrevWeek}
                    >
                      <IconChevronsLeft size={18} stroke={1.5} />
                    </ActionIcon>
                  </Tooltip>

                  <Tooltip label="Нажмите, чтобы вернуться к текущей неделе">
                    <Box
                      onClick={handleTodayWeek}
                      style={{
                        border: '1px solid #ced4da',
                        borderRadius: '6px',
                        padding: '3px 10px',
                        fontSize: '13px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        userSelect: 'none',
                        backgroundColor: '#ffffff',
                        transition: 'border-color 0.2s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#228be6')}
                      onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#ced4da')}
                    >
                      {formatDateRu(currentMonday)} - {formatDateRu(currentSunday)}
                    </Box>
                  </Tooltip>

                  <Tooltip label="Следующая неделя">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="md"
                      onClick={handleNextWeek}
                    >
                      <IconChevronsRight size={18} stroke={1.5} />
                    </ActionIcon>
                  </Tooltip>
                </Group>

                <Group gap="xs">
                  <Button
                    leftSection={<IconUserPlus size={18} />}
                    variant="light"
                    color="blue"
                    onClick={openModal}
                    disabled={Boolean(loadError) || loading}
                  >
                    Добавить сотрудника
                  </Button>

                  <Button
                    leftSection={<IconDeviceFloppy size={18} />}
                    color="teal"
                    onClick={handleSave}
                    loading={saving}
                    disabled={Boolean(loadError) || loading}
                  >
                    Сохранить в БД
                  </Button>

                  <Button
                    leftSection={<IconPrinter size={18} />}
                    color="blue"
                    onClick={openPrintModal}
                    disabled={Boolean(loadError) || loading || employees.length === 0}
                  >
                    Печать
                  </Button>
                </Group>
              </Group>
            </Paper>

            <Paper shadow="xs" p="md" withBorder>
              <TextInput
                placeholder="Поиск по Ф.И.О."
                leftSection={<IconSearch size={16} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                size="sm"
                style={{ maxWidth: 320 }}
                mb="sm"
                disabled={Boolean(loadError)}
              />

              {loading ? (
                <Text c="dimmed" ta="center" py="xl">
                  Загрузка графика недели...
                </Text>
              ) : loadError ? (
                <Alert
                  color="red"
                  variant="light"
                  title="Ошибка подключения к серверу"
                  icon={<IconAlertCircle size={18} />}
                >
                  <Stack gap="sm" align="flex-start">
                    <Text size="sm">{loadError}</Text>
                    <Button
                      size="xs"
                      color="red"
                      variant="outline"
                      leftSection={<IconRefresh size={14} />}
                      onClick={fetchSchedule}
                    >
                      Повторить попытку
                    </Button>
                  </Stack>
                </Alert>
              ) : (
                <ScheduleTable
                  employees={filteredEmployees}
                  dayNorms={dayNorms}
                  onChangeDayNorm={handleChangeDayNorm}
                  onUpdateEmployee={handleUpdateEmployee}
                  onBatchUpdateDays={handleBatchUpdateDays}
                  onDeleteEmployee={handleDeleteEmployee}
                />
              )}
            </Paper>
          </Stack>

          <AddEmployeeModal
            opened={modalOpened}
            onClose={closeModal}
            onAddEmployee={handleAddEmployee}
          />

          <Modal
            opened={printModalOpened}
            onClose={closePrintModal}
            title="Параметры печати"
            centered
            size="sm"
          >
            <form onSubmit={handleConfirmPrint}>
              <Stack gap="md">
                <TextInput
                  label="Дата подписания"
                  placeholder="ДД.ММ.ГГГГ"
                  value={signDate}
                  onChange={(e) => setSignDate(e.target.value)}
                />
                <Group justify="flex-end" gap="xs">
                  <Button variant="default" onClick={closePrintModal}>
                    Отмена
                  </Button>
                  <Button type="submit" leftSection={<IconPrinter size={16} />} color="blue">
                    Сформировать печать
                  </Button>
                </Group>
              </Stack>
            </form>
          </Modal>
        </Container>
      </div>

      <PrintSchedule
        employees={employees}
        currentMonday={currentMonday}
        currentSunday={currentSunday}
        signDate={signDate}
      />
    </>
  );
}

export default App;
