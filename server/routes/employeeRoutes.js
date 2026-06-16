import express from 'express';
import {
  ensureEmployeeCredentialTable,
  listEmployeeCredentials,
  registerEmployeeCredential,
  revokeEmployeeCredential,
  verifyEmployeeCredential,
} from '../services/employeeCredentialService.js';

export const employeeRouter = express.Router();

employeeRouter.use(async (_req, _res, next) => {
  try {
    await ensureEmployeeCredentialTable();
    next();
  } catch (error) {
    next(error);
  }
});

employeeRouter.get('/', async (_req, res, next) => {
  try {
    const employees = await listEmployeeCredentials();
    res.json({ employees });
  } catch (error) {
    next(error);
  }
});

employeeRouter.post('/register', async (req, res, next) => {
  try {
    const { adminId, employeeId, name, role, experience, joiningDate } = req.body;

    if (!adminId || !employeeId || !name || !role) {
      return res.status(400).json({
        error: 'adminId, employeeId, name, and role are required',
      });
    }

    const result = await registerEmployeeCredential({
      adminId,
      employeeId,
      name,
      role,
      experience,
      joiningDate,
    });

    res.status(201).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    next(error);
  }
});

employeeRouter.post('/verify', async (req, res, next) => {
  try {
    const { verifiableKey } = req.body;

    if (!verifiableKey) {
      return res.status(400).json({ error: 'verifiableKey is required' });
    }

    const result = await verifyEmployeeCredential(verifiableKey);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

employeeRouter.post('/revoke', async (req, res, next) => {
  try {
    const { employeeId, reason } = req.body;

    if (!employeeId) {
      return res.status(400).json({ error: 'employeeId is required' });
    }

    const result = await revokeEmployeeCredential({ employeeId, reason });
    res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    next(error);
  }
});
