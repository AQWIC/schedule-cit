import React, { useState } from 'react';
import {
  Modal,
  TextInput,
  NumberInput,
  Button,
  Group,
  Stack,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

function cleanFio(raw) {
  if (!raw) return '';
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  cleaned = cleaned.replace(/([А-ЯЁA-Z]\.)\s+([А-ЯЁA-Z]\.)/g, '$1$2');
  return cleaned;
}

export function AddEmployeeModal({ opened, onClose, onAddEmployee }) {
  const [name, setName] = useState('');
  const [timeOffHours, setTimeOffHours] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleBlur = () => {
    if (name) {
      setName(cleanFio(name));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formattedName = cleanFio(name);

    if (!formattedName) {
      setError('Пожалуйста, укажите Ф.И.О. сотрудника');
      return;
    }

    setSubmitting(true);
    try {
      const createdEmployee = await onAddEmployee({
        name: formattedName,
        timeOffMinutes: Math.round((Number(timeOffHours) || 0) * 60),
        lunch: '12.00-13.00',
      });

      notifications.show({
        color: 'teal',
        title: 'Сотрудник добавлен',
        message: `${createdEmployee?.name || formattedName} успешно внесен в график`,
      });

      setName('');
      setTimeOffHours(0);
      setError('');
      onClose();
    } catch {
      // Ошибка соединения уже показана через interceptor в api.js
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Добавить сотрудника в график"
      centered
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <TextInput
            label="Ф.И.О. сотрудника"
            placeholder="например, Иванов И.И."
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            onBlur={handleBlur}
            error={error}
          />

          <NumberInput
            label="Начальный баланс отгулов (часов)"
            min={-200}
            max={500}
            value={timeOffHours}
            onChange={setTimeOffHours}
          />

          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={onClose}>
              Отмена
            </Button>
            <Button type="submit" color="blue" loading={submitting}>
              Добавить в таблицу
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
