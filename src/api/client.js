const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.error || 'Request failed');
  }

  return payload;
}

export const apiClient = {
  getBlockchain() {
    return request('/blockchain');
  },
  saveBlockchain(chain) {
    return request('/blockchain', {
      method: 'PUT',
      body: JSON.stringify({ chain }),
    });
  },
  getSuperAdminWallet() {
    return request('/wallets/superadmin');
  },
  saveSuperAdminWallet(walletData) {
    return request('/wallets/superadmin', {
      method: 'PUT',
      body: JSON.stringify({ walletData }),
    });
  },
  getAdminWallet(adminId) {
    return request(`/wallets/admin/${encodeURIComponent(adminId)}`);
  },
  saveAdminWallet(adminId, walletData) {
    return request(`/wallets/admin/${encodeURIComponent(adminId)}`, {
      method: 'PUT',
      body: JSON.stringify({ walletData }),
    });
  },
};
