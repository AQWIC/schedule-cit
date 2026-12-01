import * as employeeService from '../services/employeeService.js';

export async function createEmployee(req, res, next) {
  try {
    const created = await employeeService.createEmployee(req.body || {});
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
}

export async function deleteEmployee(req, res, next) {
  try {
    const result = await employeeService.deleteEmployee(req.params.id);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
