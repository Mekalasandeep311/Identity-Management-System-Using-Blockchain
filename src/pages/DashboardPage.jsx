import React, { useState } from 'react';
import './DashboardPage.css';

export function DashboardPage({ wallet, blockchain, roleData, onLogOut, onChainUpdate }) {
    const role = typeof roleData === 'string' ? roleData : roleData.role;
    const company = typeof roleData === 'object' ? roleData.company : null;

    // Form states
    const [adminId, setAdminId] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [editingAdminAddress, setEditingAdminAddress] = useState(null);
    const [empName, setEmpName] = useState('');
    const [empRole, setEmpRole] = useState('');
    const [empExp, setEmpExp] = useState('');
    const [empJoining, setEmpJoining] = useState('');
    const [empAddress, setEmpAddress] = useState('');

    const [isMining, setIsMining] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const handleRegisterAdmin = async (e) => {
        e.preventDefault();
        setError(''); setSuccess(''); setIsMining(true);
        try {
            if (editingAdminAddress) {
                // UPDATE
                await blockchain.updateAdmin(editingAdminAddress, companyName, adminId, wallet);
                setSuccess(`Successfully updated Admin for ${companyName}`);
            } else {
                // CREATE
                const { Wallet } = await import('../crypto/Wallet');
                const newAdminWallet = new Wallet();
                await newAdminWallet.generate();

                // Save it so the Admin can log in with this ID later
                localStorage.setItem('admin_wallet_' + adminId, newAdminWallet.exportWallet());

                // Register their DID on the blockchain mapping to the company
                await blockchain.registerAdmin(newAdminWallet.did, companyName, adminId, wallet);

                setSuccess(`Successfully registered ${companyName} Admin. Their Login ID is: ${adminId}`);
            }

            setAdminId(''); setCompanyName(''); setEditingAdminAddress(null);
            onChainUpdate();
        } catch (err) {
            setError(err.message);
        } finally {
            setIsMining(false);
        }
    };

    const handleEditClick = (admin) => {
        setAdminId(admin.adminId || '');
        setCompanyName(admin.companyName);
        setEditingAdminAddress(admin.adminAddress);
    };

    const handleCancelEdit = () => {
        setAdminId('');
        setCompanyName('');
        setEditingAdminAddress(null);
    };

    const handleRevokeAdmin = async (adminAddress) => {
        if (!window.confirm('Are you sure you want to revoke this Admin? They will permanently lose access.')) return;
        setError(''); setSuccess(''); setIsMining(true);
        try {
            await blockchain.revokeAdmin(adminAddress, wallet);
            setSuccess('Successfully revoked Admin access.');
            onChainUpdate();
        } catch (err) {
            setError(err.message);
        } finally {
            setIsMining(false);
        }
    };

    const handleAddUpdateEmployee = async (e) => {
        e.preventDefault();
        setError(''); setSuccess(''); setIsMining(true);
        try {
            // Generate a random DID representing the employee address if not provided
            const addressToUse = empAddress || `did:emp:${Math.random().toString(36).substring(2, 10)}`;

            const employeeData = {
                name: empName,
                role: empRole,
                experience: empExp,
                joiningDate: empJoining
            };

            await blockchain.addEmployeeRecord(addressToUse, employeeData, wallet);
            setSuccess(`Successfully added/updated record for ${empName} (${addressToUse}).`);

            // Clear but leave address empty to encourage new addition, or keep to encourage update flow
            setEmpName(''); setEmpRole(''); setEmpExp(''); setEmpJoining(''); setEmpAddress('');
            onChainUpdate();
        } catch (err) {
            setError(err.message);
        } finally {
            setIsMining(false);
        }
    };

    return (
        <div className="dashboard-page">
            <header className="dashboard-header">
                <div>
                    <h1><span className="gradient-text">Neo</span>Ledger Portal</h1>
                    <div className="wallet-badge" style={{ marginTop: '8px', color: '#94a3b8' }}>
                        DID: <span style={{ fontFamily: 'monospace', color: '#e2e8f0' }}>{wallet.did}</span>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div className={`role-badge role-${role}`}>
                        {role === 'SuperAdmin' ? '👑' : role === 'Admin' ? '🏢' : '👁️'}
                        {role === 'Admin' ? `Admin: ${company}` : role}
                    </div>
                    <button onClick={onLogOut} className="btn-secondary" style={{ padding: '8px 16px' }}>
                        Disconnect Wallet
                    </button>
                </div>
            </header>

            {error && <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', padding: '16px', borderRadius: '8px', marginBottom: '24px', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</div>}
            {success && <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#34d399', padding: '16px', borderRadius: '8px', marginBottom: '24px', border: '1px solid rgba(16,185,129,0.2)' }}>{success}</div>}

            {/* --- SUPER ADMIN VIEW --- */}
            {role === 'SuperAdmin' && (
                <div className="dashboard-grid">
                    <div className="dashboard-card">
                        <h3>{editingAdminAddress ? 'Update Company Admin' : 'Register Company Admin'}</h3>
                        <form onSubmit={handleRegisterAdmin}>
                            <div className="form-group">
                                <label>Company Name</label>
                                <input value={companyName} onChange={e => setCompanyName(e.target.value)} required placeholder="e.g. Acme Corp" />
                            </div>
                            <div className="form-group">
                                <label>Admin ID (used for login)</label>
                                <input value={adminId} onChange={e => setAdminId(e.target.value)} required placeholder="e.g. admin_john" disabled={!!editingAdminAddress} title={editingAdminAddress ? "Admin ID cannot be changed" : ""} />
                            </div>
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <button type="submit" disabled={isMining} className="btn-primary">
                                    {isMining ? 'Mining Block...' : (editingAdminAddress ? 'Update Admin' : 'Register Admin & Map to Company')}
                                </button>
                                {editingAdminAddress && (
                                    <button type="button" onClick={handleCancelEdit} disabled={isMining} className="btn-secondary" style={{ padding: '12px 24px' }}>
                                        Cancel Edit
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    <div className="dashboard-card">
                        <h3>Registered Companies mapping</h3>
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Admin ID</th>
                                    <th>Company</th>
                                    <th>Wallet / DID</th>
                                    <th>Registration Time</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {blockchain.getAllAdmins().map((admin, idx) => (
                                    <tr key={idx}>
                                        <td style={{ fontWeight: 'bold', color: '#fde047' }}>{admin.adminId || 'N/A'}</td>
                                        <td style={{ fontWeight: 'bold' }}>{admin.companyName}</td>
                                        <td style={{ fontFamily: 'monospace', fontSize: '0.85em', color: '#94a3b8' }}>{admin.adminAddress}</td>
                                        <td>{new Date(admin.timestamp).toLocaleString()}</td>
                                        <td>
                                            <button onClick={() => handleEditClick(admin)} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8em', marginRight: '8px' }}>Edit</button>
                                            <button onClick={() => handleRevokeAdmin(admin.adminAddress)} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8em', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', borderColor: 'rgba(239, 68, 68, 0.4)' }}>Revoke</button>
                                        </td>
                                    </tr>
                                ))}
                                {blockchain.getAllAdmins().length === 0 && (
                                    <tr><td colSpan="5" className="empty-state">No companies registered yet.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* --- COMPANY ADMIN VIEW --- */}
            {role === 'Admin' && (
                <div className="dashboard-grid">
                    <div className="dashboard-card">
                        <h3>Add or Update Employee</h3>
                        <p style={{ color: '#94a3b8', fontSize: '0.85em', marginBottom: '16px' }}>Provide an existing Employee Address to append a new update block, or leave empty to generate a new employee address.</p>
                        <form onSubmit={handleAddUpdateEmployee}>
                            <div className="form-group">
                                <label>Employee Blockchain Address (Leave blank for new)</label>
                                <input value={empAddress} onChange={e => setEmpAddress(e.target.value)} placeholder="did:emp:xxxx (Optional for new)" />
                            </div>
                            <div className="form-group">
                                <label>Employee Name</label>
                                <input value={empName} onChange={e => setEmpName(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Role / Position</label>
                                <input value={empRole} onChange={e => setEmpRole(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Experience</label>
                                <input value={empExp} onChange={e => setEmpExp(e.target.value)} required placeholder="e.g. 5 Years" />
                            </div>
                            <div className="form-group">
                                <label>Joining Date</label>
                                <input type="date" value={empJoining} onChange={e => setEmpJoining(e.target.value)} required />
                            </div>
                            <button type="submit" disabled={isMining} className="btn-primary">
                                {isMining ? 'Mining Block...' : (empAddress ? 'Submit Update to Chain' : 'Add New Employee')}
                            </button>
                        </form>
                    </div>

                    <div className="dashboard-card">
                        <h3>Current Employees ({company})</h3>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Address / ID</th>
                                        <th>Name</th>
                                        <th>Current Role</th>
                                        <th>Experience</th>
                                        <th>Last Updated</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {blockchain.getEmployeesByCompany(company).map((emp, idx) => (
                                        <tr key={idx}>
                                            <td style={{ fontFamily: 'monospace', fontSize: '0.8em', color: '#3b82f6' }}>{emp.address}</td>
                                            <td>{emp.name}</td>
                                            <td>{emp.role}</td>
                                            <td>{emp.experience}</td>
                                            <td>{new Date(emp.lastUpdated).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                    {blockchain.getEmployeesByCompany(company).length === 0 && (
                                        <tr><td colSpan="5" className="empty-state">No employees added yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* VIEWER INSTRUCTIONS */}
            {role === 'Viewer' && (
                <div className="dashboard-card" style={{ maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
                    <h3>Viewer Mode</h3>
                    <p>Your wallet is not mapped to any Admin or SuperAdmin roles.</p>
                    <p>To verify employee histories, please use the Public Verifier.</p>
                </div>
            )}
        </div>
    );
}
