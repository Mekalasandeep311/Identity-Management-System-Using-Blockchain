import { pool } from '../db.js';

export async function getWallet(walletKey) {
  const result = await pool.query(
    'SELECT wallet_key, wallet_type, wallet_data, updated_at FROM stored_wallets WHERE wallet_key = $1',
    [walletKey]
  );

  return result.rows[0] || null;
}

export async function saveWallet(walletKey, walletType, walletData) {
  const result = await pool.query(
    `
      INSERT INTO stored_wallets (wallet_key, wallet_type, wallet_data, updated_at)
      VALUES ($1, $2, $3::jsonb, NOW())
      ON CONFLICT (wallet_key)
      DO UPDATE SET wallet_type = EXCLUDED.wallet_type, wallet_data = EXCLUDED.wallet_data, updated_at = NOW()
      RETURNING wallet_key, wallet_type, wallet_data, updated_at;
    `,
    [walletKey, walletType, JSON.stringify(walletData)]
  );

  return result.rows[0];
}
