import { Router } from 'express';
import { createEmployee, deleteEmployee } from '../controllers/employeeController.js';

const router = Router();

router.post('/', createEmployee);
router.delete('/:id', deleteEmployee);

export default router;
