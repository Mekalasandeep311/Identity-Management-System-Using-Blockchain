import cors from 'cors';
import express from 'express';
import { serverConfig } from './config.js';
import { initializeDatabase } from './db.js';
import { getChainState, saveChainState } from './repositories/chainRepository.js';
import { employeeRouter } from './routes/employeeRoutes.js';
import { chainRouter } from './routes/chainRoutes.js';
import { walletRouter } from './routes/walletRoutes.js';

const app = express();

app.use(
  cors({
    origin: serverConfig.clientOrigin,
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/blockchain', chainRouter);
app.use('/api/wallets', walletRouter);
app.use('/api/employees', employeeRouter);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: error.message || 'Internal server error',
  });
});

initializeDatabase()
  .then(async () => {
    const existingChain = await getChainState();
    if (existingChain) {
      await saveChainState(existingChain);
    }

    app.listen(serverConfig.port, () => {
      console.log(`API server running on port ${serverConfig.port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
