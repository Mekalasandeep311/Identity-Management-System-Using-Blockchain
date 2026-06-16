import { pool } from '../db.js';

function buildProjectionTables(chainData) {
  const latestAdmins = new Map();
  const latestEmployees = new Map();

  for (const block of chainData) {
    const data = block?.data;
    if (!data?.type) continue;

    if (data.type === 'admin_registration' || data.type === 'admin_update') {
      latestAdmins.set(data.adminAddress, {
        adminAddress: data.adminAddress,
        adminId: data.adminId,
        companyName: data.companyName,
        registeredBy: data.registeredBy || data.updatedBy || null,
        registrationTimestamp: data.timestamp || null,
      });
    }

    if (data.type === 'admin_revocation') {
      latestAdmins.delete(data.adminAddress);
    }

    if (data.type === 'employee_record') {
      latestEmployees.set(data.employeeAddress, {
        employeeAddress: data.employeeAddress,
        companyName: data.companyName,
        employeeName: data.employeeData?.name || '',
        role: data.employeeData?.role || '',
        experience: data.employeeData?.experience || null,
        joiningDate: data.employeeData?.joiningDate || null,
        updatedBy: data.updatedBy || null,
        recordTimestamp: data.timestamp || null,
      });
    }
  }

  return {
    admins: Array.from(latestAdmins.values()),
    employees: Array.from(latestEmployees.values()),
  };
}

export async function getChainState() {
  const result = await pool.query(
    'SELECT chain_data FROM app_chain_state WHERE id = 1'
  );

  return result.rows[0]?.chain_data || null;
}

export async function saveChainState(chainData) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `
        INSERT INTO app_chain_state (id, chain_data, updated_at)
        VALUES (1, $1::jsonb, NOW())
        ON CONFLICT (id)
        DO UPDATE SET chain_data = EXCLUDED.chain_data, updated_at = NOW()
        RETURNING chain_data, updated_at;
      `,
      [JSON.stringify(chainData)]
    );

    const { admins, employees } = buildProjectionTables(chainData);

    await client.query('DELETE FROM company_admins');
    await client.query('DELETE FROM employees');

    for (const admin of admins) {
      await client.query(
        `
          INSERT INTO company_admins (
            admin_address,
            admin_id,
            company_name,
            registered_by,
            registration_timestamp,
            last_updated_at
          )
          VALUES ($1, $2, $3, $4, $5, NOW());
        `,
        [
          admin.adminAddress,
          admin.adminId,
          admin.companyName,
          admin.registeredBy,
          admin.registrationTimestamp,
        ]
      );
    }

    for (const employee of employees) {
      await client.query(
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
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW());
        `,
        [
          employee.employeeAddress,
          employee.companyName,
          employee.employeeName,
          employee.role,
          employee.experience,
          employee.joiningDate,
          employee.updatedBy,
          employee.recordTimestamp,
        ]
      );
    }

    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
