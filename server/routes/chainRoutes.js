import express from 'express';
import { getChainState, saveChainState } from '../repositories/chainRepository.js';

export const chainRouter = express.Router();

chainRouter.get('/', async (_req, res, next) => {
  try {
    const chainData = await getChainState();
    res.json({ chain: chainData });
  } catch (error) {
    next(error);
  }
});

chainRouter.put('/', async (req, res, next) => {
  try {
    const { chain } = req.body;

    if (!Array.isArray(chain)) {
      return res.status(400).json({ error: 'chain must be an array' });
    }

    const saved = await saveChainState(chain);
    res.json({ chain: saved.chain_data, updatedAt: saved.updated_at });
  } catch (error) {
    next(error);
  }
});
