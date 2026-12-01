import axios from 'axios';
import { notifications } from '@mantine/notifications';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Ошибка сети';
    notifications.show({
      color: 'red',
      title: 'Ошибка соединения с сервером',
      message,
      autoClose: 4000,
    });
    return Promise.reject(error);
  }
);

export const api = {
  async getSchedule(weekKey) {
    const response = await apiClient.get(`/schedule/${weekKey}`);
    return response.data;
  },

  async saveSchedule(weekKey, { employees, dayNorms }) {
    const response = await apiClient.post(`/schedule/${weekKey}`, {
      employees,
      dayNorms,
    });
    notifications.show({
      color: 'teal',
      title: 'Успешно',
      message: `График на неделю ${weekKey} сохранён в базе данных PostgreSQL`,
      autoClose: 3000,
    });
    return response.data;
  },

  async addEmployee({ name, lunch = '12.00-13.00', timeOffMinutes = 0 }) {
    const response = await apiClient.post('/employees', {
      name,
      lunch,
      timeOffMinutes,
    });
    return response.data;
  },

  async deleteEmployee(id) {
    const response = await apiClient.delete(`/employees/${id}`);
    return response.data;
  },

  client: apiClient,
};
