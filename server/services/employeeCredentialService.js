import { webcrypto } from 'node:crypto';
import { pool } from '../db.js';

const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' };

function simpleHash(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash &= hash;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuffer(hex) {
  return new Uint8Array(hex.match(/.{1,2}/g).map((byte) => Number.parseInt(byte, 16))).buffer;
}

async function sha256Hex(value) {
  const encoded = new TextEncoder().encode(value);
  const digest = await webcrypto.subtle.digest('SHA-256', encoded);
  return bufferToHex(digest);
}

function buildSignedPayload(credential) {
  return JSON.stringify({
    id: credential.id,
    issuer: credential.issuer,
    subject: credential.subject,
    issuanceDate: credential.issuanceDate,
    claims: credential.claims,
  });
}

async function importPrivateKey(privateKeyJWK) {
  return webcrypto.subtle.importKey('jwk', privateKeyJWK, ALGORITHM, true, ['sign']);
}

async function importPublicKey(publicKeyJWK) {
  return webcrypto.subtle.importKey('jwk', publicKeyJWK, ALGORITHM, true, ['verify']);
}

async function signPayload(payload, privateKeyJWK) {
  const privateKey = await importPrivateKey(privateKeyJWK);
  const encoded = new TextEncoder().encode(payload);
  const signature = await webcrypto.subtle.sign(SIGN_ALGORITHM, privateKey, encoded);
  return bufferToHex(signature);
}

async function verifyPayload(payload, signatureHex, publicKeyJWK) {
  const publicKey = await importPublicKey(publicKeyJWK);
  const encoded = new TextEncoder().encode(payload);
  const signature = hexToBuffer(signatureHex);
  return webcrypto.subtle.verify(SIGN_ALGORITHM, publicKey, signature, encoded);
}

function createCredentialRecord({ employeeId, employeeData, issuerDid, issuerWallet }) {
  const issuanceDate = new Date().toISOString();
  const credential = {
    '@context': ['https://www.w3.org/2018/credentials/v1'],
    id: `vc:neo:${webcrypto.randomUUID()}`,
    type: ['VerifiableCredential', 'EmployeeCredential'],
    issuer: issuerDid,
    subject: employeeId,
    issuanceDate,
    status: 'active',
    claims: {
      employeeId,
      name: employeeData.name,
      role: employeeData.role,
      experience: employeeData.experience ?? '',
      joiningDate: employeeData.joiningDate ?? '',
      companyName: employeeData.companyName,
    },
    proof: {
      type: 'EcdsaSecp256r1Signature2019',
      created: issuanceDate,
      verificationMethod: `${issuerDid}#keys-1`,
      proofPurpose: 'assertionMethod',
      issuerPublicKey: issuerWallet.publicKeyJWK,
    },
  };

  return credential;
}

async function getAdminContext(adminId) {
  const result = await pool.query(
    `
      SELECT ca.admin_id, ca.company_name, sw.wallet_data
      FROM company_admins ca
      JOIN stored_wallets sw ON sw.wallet_key = $1
      WHERE ca.admin_id = $2
      LIMIT 1
    `,
    [`admin:${adminId}`, adminId]
  );

  if (!result.rows[0]) {
    throw new Error(`Admin '${adminId}' not found`);
  }

  return {
    adminId: result.rows[0].admin_id,
    companyName: result.rows[0].company_name,
    wallet: result.rows[0].wallet_data,
  };
}

async function appendBlocksForCredential({ employeeId, employeeData, issuerDid, credential, signature }) {
  const chainResult = await pool.query('SELECT chain_data FROM app_chain_state WHERE id = 1');
  const chain = chainResult.rows[0]?.chain_data;

  if (!Array.isArray(chain)) {
    return;
  }

  const now = Date.now();
  const employeeBlock = {
    timestamp: now,
    previousHash: chain.at(-1)?.hash ?? '0',
    nonce: 0,
    hash: '',
    signature: null,
    data: {
      type: 'employee_record',
      employeeAddress: employeeId,
      companyName: employeeData.companyName,
      employeeData: {
        name: employeeData.name,
        role: employeeData.role,
        experience: employeeData.experience ?? '',
        joiningDate: employeeData.joiningDate ?? '',
      },
      updatedBy: issuerDid,
      timestamp: new Date(now).toISOString(),
    },
  };

  const credentialBlock = {
    timestamp: now + 1,
    previousHash: employeeBlock.hash,
    nonce: 0,
    hash: '',
    signature: signature,
    data: {
      type: 'credential',
      credential,
    },
  };

  const dataString = JSON.stringify(employeeBlock.data);
  employeeBlock.hash = simpleHash(
    `${employeeBlock.timestamp}${dataString}${employeeBlock.previousHash}${employeeBlock.nonce}`
  );

  credentialBlock.previousHash = employeeBlock.hash;
  credentialBlock.hash = simpleHash(
    `${credentialBlock.timestamp}${JSON.stringify(credentialBlock.data)}${credentialBlock.previousHash}${credentialBlock.nonce}`
  );

  const nextChain = [...chain, employeeBlock, credentialBlock];
  await pool.query(
    'UPDATE app_chain_state SET chain_data = $1::jsonb, updated_at = NOW() WHERE id = 1',
    [JSON.stringify(nextChain)]
  );
}

export async function ensureEmployeeCredentialTable() {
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

export async function registerEmployeeCredential({
  adminId,
  employeeId,
  name,
  role,
  experience,
  joiningDate,
}) {
  const existing = await pool.query(
    `
      SELECT employee_id AS existing_id
      FROM employee_credentials
      WHERE employee_id = $1
      UNION
      SELECT employee_address AS existing_id
      FROM employees
      WHERE employee_address = $1
      LIMIT 1
    `,
    [employeeId]
  );

  if (existing.rows[0]) {
    const error = new Error(`Employee ID '${employeeId}' already exists`);
    error.statusCode = 409;
    throw error;
  }

  const adminContext = await getAdminContext(adminId);
  const employeeData = {
    name,
    role,
    experience: experience ?? '',
    joiningDate: joiningDate ?? '',
    companyName: adminContext.companyName,
  };

  const credential = createCredentialRecord({
    employeeId,
    employeeData,
    issuerDid: adminContext.wallet.did,
    issuerWallet: adminContext.wallet,
  });
  const signedPayload = buildSignedPayload(credential);
  const signature = await signPayload(signedPayload, adminContext.wallet.privateKeyJWK);
  credential.proof.signature = signature;
  const anchoredHash = await sha256Hex(JSON.stringify(credential));

  try {
    await pool.query(
      `
        INSERT INTO employee_credentials (
          employee_id,
          credential_id,
          company_name,
          employee_name,
          role,
          experience,
          joining_date,
          issuer_did,
          credential_hash,
          verifiable_key,
          status,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'active', NOW(), NOW());
      `,
      [
        employeeId,
        credential.id,
        adminContext.companyName,
        name,
        role,
        experience ?? '',
        joiningDate ?? '',
        adminContext.wallet.did,
        anchoredHash,
        JSON.stringify(credential),
      ]
    );
  } catch (error) {
    if (error.code === '23505') {
      const conflict = new Error(`Employee ID '${employeeId}' already exists`);
      conflict.statusCode = 409;
      throw conflict;
    }
    throw error;
  }

  await pool.query(
    `
      INSERT INTO employees (
        employee_address,
        company_name,
        employee_name,
        role,
        experience,
        joining_date,
        updated_by,
        record_timestamp,
        last_updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      ON CONFLICT (employee_address)
      DO UPDATE SET
        company_name = EXCLUDED.company_name,
        employee_name = EXCLUDED.employee_name,
        role = EXCLUDED.role,
        experience = EXCLUDED.experience,
        joining_date = EXCLUDED.joining_date,
        updated_by = EXCLUDED.updated_by,
        record_timestamp = NOW(),
        last_updated_at = NOW();
    `,
    [
      employeeId,
      adminContext.companyName,
      name,
      role,
      experience ?? '',
      joiningDate ?? '',
      adminContext.wallet.did,
    ]
  );

  await appendBlocksForCredential({
    employeeId,
    employeeData,
    issuerDid: adminContext.wallet.did,
    credential,
    signature,
  });

  return {
    employeeId,
    credentialId: credential.id,
    anchoredHash,
    verifiableKey: credential,
    companyName: adminContext.companyName,
  };
}

export async function verifyEmployeeCredential(verifiableKey) {
  let credential;

  try {
    credential = typeof verifiableKey === 'string' ? JSON.parse(verifiableKey) : verifiableKey;
  } catch {
    return { valid: false, status: 'invalid', reason: 'Malformed verifiable key' };
  }

  if (!credential?.id || !credential?.proof?.signature || !credential?.proof?.issuerPublicKey) {
    return { valid: false, status: 'invalid', reason: 'Malformed verifiable key' };
  }

  const storedResult = await pool.query(
    `
      SELECT employee_id, credential_id, credential_hash, verifiable_key, status, revoked_at, revocation_reason
      FROM employee_credentials
      WHERE credential_id = $1
      LIMIT 1
    `,
    [credential.id]
  );

  if (!storedResult.rows[0]) {
    return { valid: false, status: 'invalid', reason: 'Credential not found' };
  }

  const signedPayload = buildSignedPayload(credential);
  const signatureValid = await verifyPayload(
    signedPayload,
    credential.proof.signature,
    credential.proof.issuerPublicKey
  );

  if (!signatureValid) {
    return { valid: false, status: 'invalid', reason: 'Invalid signature' };
  }

  const incomingHash = await sha256Hex(JSON.stringify(credential));
  if (incomingHash !== storedResult.rows[0].credential_hash) {
    return { valid: false, status: 'invalid', reason: 'Credential hash mismatch' };
  }

  if (storedResult.rows[0].status === 'revoked') {
    return {
      valid: false,
      status: 'revoked',
      reason: storedResult.rows[0].revocation_reason || 'Credential revoked',
      revokedAt: storedResult.rows[0].revoked_at,
    };
  }

  return {
    valid: true,
    status: 'valid',
    employeeId: storedResult.rows[0].employee_id,
    credentialId: storedResult.rows[0].credential_id,
    reason: 'Credential verified successfully',
  };
}

export async function revokeEmployeeCredential({ employeeId, reason = 'Revoked by admin' }) {
  const result = await pool.query(
    `
      UPDATE employee_credentials
      SET status = 'revoked',
          revoked_at = NOW(),
          revocation_reason = $2,
          updated_at = NOW()
      WHERE employee_id = $1
      RETURNING employee_id, credential_id, revoked_at, revocation_reason;
    `,
    [employeeId, reason]
  );

  if (!result.rows[0]) {
    const error = new Error(`Employee ID '${employeeId}' not found`);
    error.statusCode = 404;
    throw error;
  }

  return result.rows[0];
}

export async function listEmployeeCredentials() {
  const result = await pool.query(
    `
      SELECT employee_id, credential_id, company_name, employee_name, role, status, revoked_at, created_at
      FROM employee_credentials
      ORDER BY created_at ASC
    `
  );

  return result.rows;
}
