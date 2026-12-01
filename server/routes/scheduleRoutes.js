import { Router } from 'express';
import { getSchedule, saveSchedule } from '../controllers/scheduleController.js';

const router = Router();

router.get('/:weekKey', getSchedule);
router.post('/:weekKey', saveSchedule);

export default router;
