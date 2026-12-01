import * as scheduleService from '../services/scheduleService.js';

export async function getSchedule(req, res, next) {
  try {
    const data = await scheduleService.getSchedule(req.params.weekKey);
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function saveSchedule(req, res, next) {
  try {
    const result = await scheduleService.saveSchedule(req.params.weekKey, req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
