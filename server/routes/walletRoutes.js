import express from 'express';
import { getWallet, saveWallet } from '../repositories/walletRepository.js';

export const walletRouter = express.Router();

walletRouter.get('/superadmin', async (_req, res, next) => {
  try {
    const wallet = await getWallet('superadmin');
    res.json({ wallet: wallet?.wallet_data || null });
  } catch (error) {
    next(error);
  }
});

walletRouter.put('/superadmin', async (req, res, next) => {
  try {
    const { walletData } = req.body;

    if (!walletData) {
      return res.status(400).json({ error: 'walletData is required' });
    }

    const saved = await saveWallet('superadmin', 'superadmin', walletData);
    res.json({ wallet: saved.wallet_data, updatedAt: saved.updated_at });
  } catch (error) {
    next(error);
  }
});

walletRouter.get('/admin/:adminId', async (req, res, next) => {
  try {
    const wallet = await getWallet(`admin:${req.params.adminId}`);
    res.json({ wallet: wallet?.wallet_data || null });
  } catch (error) {
    next(error);
  }
});

walletRouter.put('/admin/:adminId', async (req, res, next) => {
  try {
    const { walletData } = req.body;

    if (!walletData) {
      return res.status(400).json({ error: 'walletData is required' });
    }

    const saved = await saveWallet(
      `admin:${req.params.adminId}`,
      'admin',
      walletData
    );
    res.json({ wallet: saved.wallet_data, updatedAt: saved.updated_at });
  } catch (error) {
    next(error);
  }
});
