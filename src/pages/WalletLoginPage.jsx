import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet } from '../crypto/Wallet';
import { apiClient } from '../api/client.js';
import './WalletLoginPage.css';

export function WalletLoginPage({ onLogin, blockchain }) {
    const navigate = useNavigate();
    const [loginMode, setLoginMode] = useState('menu'); // 'menu', 'superadmin', 'admin'
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    // Super Admin Form State
    const [saFirstName, setSaFirstName] = useState('');
    const [saSecret, setSaSecret] = useState('');

    // Admin Form State
    const [adminId, setAdminId] = useState('');

    const handleSuperAdminSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const envFirstName = import.meta.env.VITE_SUPER_ADMIN_FIRST_NAME;
        const envSecret = import.meta.env.VITE_SUPER_ADMIN_SECRET_ADDRESS;

        if (saFirstName !== envFirstName || saSecret !== envSecret) {
            setError('Invalid Super Admin credentials.');
            return;
        }

        setIsLoading(true);
        try {
            const { wallet: storedData } = await apiClient.getSuperAdminWallet();
            let wallet;

            if (storedData) {
                wallet = await Wallet.importFromJWK(JSON.stringify(storedData));
            } else {
                wallet = new Wallet();
                await wallet.generate();
                await apiClient.saveSuperAdminWallet(JSON.parse(wallet.exportWallet()));
            }

            wallet.save(); // Set as active wallet

            if (blockchain) {
                try {
                    await blockchain.claimSuperAdmin(wallet);
                } catch (err) {
                    console.log("Super Admin status:", err.message);
                }
            }

            onLogin(wallet);
        } catch (err) {
            console.error(err);
            setError("Error logging in: " + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAdminSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!adminId.trim()) {
            setError('Please enter a valid Admin ID.');
            return;
        }

        setIsLoading(true);
        try {
            const { wallet: storedData } = await apiClient.getAdminWallet(adminId);

            if (!storedData) {
                setError(`Admin ID '${adminId}' not found. Please contact the Super Admin to generate your credentials.`);
                setIsLoading(false);
                return;
            }

            const wallet = await Wallet.importFromJWK(JSON.stringify(storedData));
            wallet.save(); // Set as active wallet
            onLogin(wallet);
        } catch (err) {
            console.error(err);
            setError("Error logging in: " + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="bg-shape shape-1"></div>
            <div className="bg-shape shape-2"></div>
            <div className="bg-shape shape-3"></div>

            <div className="login-card" style={{ maxWidth: '400px', margin: '40px auto', textAlign: 'center' }}>
                <div className="login-brand" style={{ marginBottom: '32px' }}>
                    <h1><span className="gradient-text">Neo</span>Ledger</h1>
                    <p style={{ color: '#94a3b8' }}>Secure Role-Based Authentication</p>
                </div>

                <div className="login-body">
                    {isLoading ? (
                        <div className="login-loading">
                            <div className="login-spinner"></div>
                            <span>Authenticating secure wallet...</span>
                        </div>
                    ) : (
                        <>
                            {loginMode === 'menu' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    <button
                                        className="login-btn login-btn-primary"
                                        onClick={() => { setLoginMode('superadmin'); setError(''); }}
                                    >
                                        <span style={{ fontSize: '1.2rem', marginRight: '8px' }}>👑</span>
                                        Login as Super Admin
                                    </button>

                                    <button
                                        className="login-btn login-btn-secondary"
                                        onClick={() => { setLoginMode('admin'); setError(''); }}
                                        style={{ background: 'rgba(59, 130, 246, 0.15)', borderColor: 'rgba(59, 130, 246, 0.3)', color: '#93c5fd' }}
                                    >
                                        <span style={{ fontSize: '1.2rem', marginRight: '8px' }}>🏢</span>
                                        Login as Company Admin
                                    </button>

                                    <div className="login-divider" style={{ margin: '8px 0' }}>OR</div>

                                    <button
                                        className="login-btn"
                                        style={{ background: 'transparent', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)' }}
                                        onClick={() => navigate('/verify')}
                                    >
                                        <span style={{ fontSize: '1.2rem', marginRight: '8px' }}>👁️</span>
                                        Public Verifier
                                    </button>
                                </div>
                            )}

                            {loginMode === 'superadmin' && (
                                <form onSubmit={handleSuperAdminSubmit} style={{ textAlign: 'left' }}>
                                    <h3 style={{ marginBottom: '20px', color: '#fde047', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        👑 Super Admin Login
                                    </h3>
                                    <div className="form-group" style={{ marginBottom: '16px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', color: '#94a3b8', fontSize: '0.9rem' }}>First Name</label>
                                        <input
                                            type="text"
                                            value={saFirstName}
                                            onChange={e => setSaFirstName(e.target.value)}
                                            required
                                            style={{ width: '100%', padding: '12px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }}
                                        />
                                    </div>
                                    <div className="form-group" style={{ marginBottom: '24px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', color: '#94a3b8', fontSize: '0.9rem' }}>Secret Address</label>
                                        <input
                                            type="password"
                                            value={saSecret}
                                            onChange={e => setSaSecret(e.target.value)}
                                            required
                                            style={{ width: '100%', padding: '12px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }}
                                        />
                                    </div>
                                    <button type="submit" className="login-btn login-btn-primary" style={{ width: '100%', marginBottom: '12px' }}>
                                        Authenticate
                                    </button>
                                    <button type="button" onClick={() => setLoginMode('menu')} style={{ width: '100%', padding: '12px', background: 'transparent', color: '#94a3b8', border: 'none', cursor: 'pointer' }}>
                                        ← Back
                                    </button>
                                </form>
                            )}

                            {loginMode === 'admin' && (
                                <form onSubmit={handleAdminSubmit} style={{ textAlign: 'left' }}>
                                    <h3 style={{ marginBottom: '20px', color: '#93c5fd', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        🏢 Company Admin Login
                                    </h3>
                                    <div className="form-group" style={{ marginBottom: '24px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', color: '#94a3b8', fontSize: '0.9rem' }}>Admin ID</label>
                                        <input
                                            type="text"
                                            value={adminId}
                                            onChange={e => setAdminId(e.target.value)}
                                            placeholder="e.g. admin_john"
                                            required
                                            style={{ width: '100%', padding: '12px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }}
                                        />
                                    </div>
                                    <button type="submit" className="login-btn login-btn-secondary" style={{ width: '100%', marginBottom: '12px', background: 'rgba(59, 130, 246, 0.15)', borderColor: 'rgba(59, 130, 246, 0.3)', color: '#93c5fd' }}>
                                        Login
                                    </button>
                                    <button type="button" onClick={() => setLoginMode('menu')} style={{ width: '100%', padding: '12px', background: 'transparent', color: '#94a3b8', border: 'none', cursor: 'pointer' }}>
                                        ← Back
                                    </button>
                                </form>
                            )}
                        </>
                    )}

                    {error && <div className="login-error" style={{ marginTop: '20px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#fca5a5', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>{error}</div>}
                </div>
            </div>
        </div>
    );
}
