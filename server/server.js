import express from 'express';
import cors from 'cors';
import { PORT } from './config/env.js';
import { initDatabase } from './db/initDb.js';
import scheduleRoutes from './routes/scheduleRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/schedule', scheduleRoutes);
app.use('/api/employees', employeeRoutes);

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('Ошибка сервера:', err);
  }
  res.status(status).json({
    message: err.status ? err.message : 'Внутренняя ошибка сервера при работе с базой данных',
  });
});

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Бэкенд-сервер запущен: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Не удалось запустить сервер из-за ошибки БД:', error.message);
    process.exit(1);
  }
}

startServer();
