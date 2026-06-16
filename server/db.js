import pg from 'pg';
import { serverConfig } from './config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: serverConfig.databaseUrl,
});

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_chain_state (
      id INTEGER PRIMARY KEY DEFAULT 1,
      chain_data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT single_chain_state CHECK (id = 1)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS stored_wallets (
      wallet_key TEXT PRIMARY KEY,
      wallet_type TEXT NOT NULL,
      wallet_data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_admins (
      admin_address TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      company_name TEXT NOT NULL,
      registered_by TEXT,
      registration_timestamp TIMESTAMPTZ,
      last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS employees (
      employee_address TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      role TEXT NOT NULL,
      experience TEXT,
      joining_date TEXT,
      updated_by TEXT,
      record_timestamp TIMESTAMPTZ,
      last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_credentials (
      employee_id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      role TEXT NOT NULL,
      experience TEXT,
      joining_date TEXT,
      issuer_did TEXT NOT NULL,
      credential_hash TEXT NOT NULL,
      verifiable_key JSONB NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      revoked_at TIMESTAMPTZ,
      revocation_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}
