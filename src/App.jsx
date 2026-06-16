import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Blockchain } from './blockchain/Blockchain';
import { Wallet } from './crypto/Wallet';
import { WalletLoginPage } from './pages/WalletLoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { VerifyEmployeePage } from './pages/VerifyEmployeePage';
import './App.css';

function App() {
  // New State for Wallet
  const [wallet, setWallet] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Blockchain state
  const [blockchain, setBlockchain] = useState(new Blockchain());
  const [triggerRender, setTriggerRender] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();

  const clearLegacyStorage = () => {
    localStorage.removeItem('neo_blockchain');
    localStorage.removeItem('demo_superadmin');

    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('admin_wallet_')) {
        localStorage.removeItem(key);
      }
    });
  };

  const handleChainUpdate = () => {
    // Force a re-render by cloning the chain class
    const newChain = new Blockchain();
    newChain.chain = [...blockchain.chain];
    newChain.difficulty = blockchain.difficulty;
    setBlockchain(newChain);
    setTriggerRender(prev => prev + 1);
  };

  // Load wallet and blockchain on mount
  useEffect(() => {
    const initialize = async () => {
      clearLegacyStorage();

      // 1. Load blockchain FIRST so we can check genesis claims
      let currentChain = await Blockchain.load();
      if (!currentChain) {
        currentChain = new Blockchain();
        await currentChain.save();
      }
      setBlockchain(currentChain);

      // 2. Load wallet if exists
      const loadedWallet = await Wallet.load();

      // Allow /verify even without a wallet
      if (loadedWallet) {
        setWallet(loadedWallet);
        if (location.pathname === '/') {
          navigate('/dashboard');
        }
      } else if (location.pathname !== '/' && location.pathname !== '/verify') {
        // Redirect to login if no wallet and trying to access a protected route
        navigate('/');
      }

      setIsInitializing(false);
    };

    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  // Handle blockchain validity checks
  useEffect(() => {
    if (!isInitializing) {
      blockchain.isChainValid();
    }
  }, [triggerRender, blockchain, isInitializing]);

  const handleLogin = (newWallet) => {
    setWallet(newWallet);
    handleChainUpdate(); // In case genesis block was claimed during login
    navigate('/dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('neo_wallet');
    setWallet(null);
    navigate('/');
  }

  if (isInitializing) {
    return <div style={{ color: 'white', padding: '50px', textAlign: 'center' }}>Loading Web3 Identity securely...</div>;
  }

  return (
    <>
      <Routes>
        {/* Auth Route */}
        <Route
          path="/"
          element={<WalletLoginPage onLogin={handleLogin} blockchain={blockchain} />}
        />

        {/* Role-Based Dashboard */}
        <Route
          path="/dashboard"
          element={
            <DashboardPage
              wallet={wallet}
              blockchain={blockchain}
              roleData={wallet ? blockchain.getRole(wallet.did) : 'Viewer'}
              onLogOut={handleLogout}
              onChainUpdate={handleChainUpdate}
            />
          }
        />

        {/* Public Verifier Route */}
        <Route
          path="/verify"
          element={<VerifyEmployeePage chain={blockchain.chain} />}
        />

        {/* Redirect old directory route to dashboard or login */}
        <Route path="/directory" element={<WalletLoginPage onLogin={handleLogin} blockchain={blockchain} />} />
      </Routes>
    </>
  );
}

export default App;
