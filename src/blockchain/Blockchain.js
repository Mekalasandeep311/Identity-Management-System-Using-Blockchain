// Blockchain.js — Enhanced with credential tracking, revocation, and localStorage persistence
// Covers: Obj 5 (issue/revoke), Obj 7 (persistence/decentralized trust)

import { Block } from './Block.js';
import { apiClient } from '../api/client.js';

export class Blockchain {
    constructor() {
        this.chain = [this.createGenesisBlock()];
        this.difficulty = 2;
    }

    createGenesisBlock() {
        return new Block(Date.now(), {
            type: 'genesis',
            message: 'NeoLedger Genesis Block',
            // The very first wallet generated will become the Super Admin
            superAdminClaimable: true
        }, '0');
    }

    getLatestBlock() {
        return this.chain[this.chain.length - 1];
    }

    async addBlockAsync(newBlock, wallet) {
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty);
        await newBlock.signBlock(wallet);
        this.chain.push(newBlock);
        await this.save();
        return newBlock;
    }

    async addBlock(newBlock) {
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty);
        this.chain.push(newBlock);
        await this.save();
    }

    // Issue a credential — wraps VC data into a block
    async issueCredential(credential, wallet) {
        const blockData = {
            type: 'credential',
            credential: credential,
        };
        const newBlock = new Block(Date.now(), blockData);
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty);
        await newBlock.signBlock(wallet);
        this.chain.push(newBlock);
        await this.save();
        return newBlock;
    }

    // Revoke a credential
    async revokeCredential(credentialId, revokerDID, wallet, reason = 'Revoked by admin') {
        const blockData = {
            type: 'revocation',
            credentialId: credentialId,
            revokedBy: revokerDID,
            reason: reason,
            revokedAt: new Date().toISOString(),
        };
        const newBlock = new Block(Date.now(), blockData);
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty);
        await newBlock.signBlock(wallet);
        this.chain.push(newBlock);
        await this.save();
        return newBlock;
    }

    // Get credential status (active or revoked)
    getCredentialStatus(credentialId) {
        // Check if there's a revocation block for this credential
        for (let i = this.chain.length - 1; i >= 0; i--) {
            const block = this.chain[i];
            if (block.data && block.data.type === 'revocation' && block.data.credentialId === credentialId) {
                return {
                    status: 'revoked',
                    revokedAt: block.data.revokedAt,
                    revokedBy: block.data.revokedBy,
                    reason: block.data.reason,
                };
            }
        }
        return { status: 'active' };
    }

    // Get all credentials (with their current status)
    getAllCredentials() {
        const credentials = [];
        for (const block of this.chain) {
            if (block.data && block.data.type === 'credential' && block.data.credential) {
                const cred = block.data.credential;
                const status = this.getCredentialStatus(cred.id);
                credentials.push({
                    ...cred,
                    currentStatus: status.status,
                    revokedAt: status.revokedAt || null,
                    revokedBy: status.revokedBy || null,
                    revocationReason: status.reason || null,
                    blockHash: block.hash,
                    blockTimestamp: block.timestamp,
                });
            }
        }
        return credentials;
    }

    // Get credentials for a specific DID
    getCredentialsForDID(did) {
        return this.getAllCredentials().filter(c => c.subject === did);
    }

    // Find a specific credential by ID
    findCredential(credentialId) {
        for (const block of this.chain) {
            if (block.data && block.data.type === 'credential' && block.data.credential) {
                if (block.data.credential.id === credentialId) {
                    const status = this.getCredentialStatus(credentialId);
                    return {
                        ...block.data.credential,
                        currentStatus: status.status,
                    };
                }
            }
        }
        return null;
    }

    // Get chain stats
    getStats() {
        const allCreds = this.getAllCredentials();
        const activeCreds = allCreds.filter(c => c.currentStatus === 'active');
        const revokedCreds = allCreds.filter(c => c.currentStatus === 'revoked');
        const departments = new Set(allCreds.map(c => c.claims?.department).filter(Boolean));

        return {
            totalBlocks: this.chain.length,
            totalCredentials: allCreds.length,
            activeCredentials: activeCreds.length,
            revokedCredentials: revokedCreds.length,
            departments: departments.size,
        };
    }

    // --- ROLE MANAGEMENT & SMART CONTRACT SIMULATION ---

    // 1. Claim Super Admin (Only works once, on the genesis block, or if no super admin exists)
    async claimSuperAdmin(wallet) {
        // Find existing claim block (if any)
        const claimBlock = this.chain.find(block => block.data && block.data.type === 'super_admin_claim');

        if (claimBlock) {
            // Re-assign the Super Admin role to this authenticated wallet.
            claimBlock.data.superAdminAddress = wallet.did;
            await this.save();
            return claimBlock;
        }

        const blockData = {
            type: 'super_admin_claim',
            superAdminAddress: wallet.did,
            timestamp: new Date().toISOString()
        };
        const newBlock = new Block(Date.now(), blockData);

        // Mark genesis as claimed (for completeness)
        if (this.chain[0] && this.chain[0].data) {
            this.chain[0].data.superAdminClaimable = false;
        }

        return await this.addBlockAsync(newBlock, wallet);
    }

    // 2. Register new Admin (Only Super Admin can do this)
    async registerAdmin(adminWalletAddress, companyName, adminId, superAdminWallet) {
        if (this.getRole(superAdminWallet.did) !== 'SuperAdmin') {
            throw new Error("Unauthorized: Only Super Admin can register Admins");
        }

        const blockData = {
            type: 'admin_registration',
            adminAddress: adminWalletAddress,
            companyName: companyName,
            adminId: adminId,
            registeredBy: superAdminWallet.did,
            timestamp: new Date().toISOString()
        };

        const newBlock = new Block(Date.now(), blockData);
        return await this.addBlockAsync(newBlock, superAdminWallet);
    }

    // Update Company Admin details
    async updateAdmin(adminWalletAddress, newCompanyName, newAdminId, superAdminWallet) {
        if (this.getRole(superAdminWallet.did) !== 'SuperAdmin') {
            throw new Error("Unauthorized: Only Super Admin can update Admins");
        }

        const blockData = {
            type: 'admin_update',
            adminAddress: adminWalletAddress,
            companyName: newCompanyName,
            adminId: newAdminId,
            updatedBy: superAdminWallet.did,
            timestamp: new Date().toISOString()
        };

        const newBlock = new Block(Date.now(), blockData);
        return await this.addBlockAsync(newBlock, superAdminWallet);
    }

    // Revoke Company Admin
    async revokeAdmin(adminWalletAddress, superAdminWallet) {
        if (this.getRole(superAdminWallet.did) !== 'SuperAdmin') {
            throw new Error("Unauthorized: Only Super Admin can revoke Admins");
        }

        const blockData = {
            type: 'admin_revocation',
            adminAddress: adminWalletAddress,
            revokedBy: superAdminWallet.did,
            timestamp: new Date().toISOString()
        };

        const newBlock = new Block(Date.now(), blockData);
        return await this.addBlockAsync(newBlock, superAdminWallet);
    }

    // 3. Get Role of a Wallet DID (Parses chain to find role)
    // Returns: 'SuperAdmin', 'Admin', or 'Viewer'
    getRole(walletDid) {
        if (!walletDid) return 'Viewer';

        let role = 'Viewer';
        let company = null;

        for (const block of this.chain) {
            if (!block.data) continue;

            if (block.data.type === 'super_admin_claim' && block.data.superAdminAddress === walletDid) {
                return 'SuperAdmin';
            }

            if (block.data.type === 'admin_registration' || block.data.type === 'admin_update') {
                if (block.data.adminAddress === walletDid) {
                    role = 'Admin';
                    company = block.data.companyName;
                }
            } else if (block.data.type === 'admin_revocation') {
                if (block.data.adminAddress === walletDid) {
                    role = 'Viewer';
                    company = null;
                }
            }
        }

        return role === 'Admin' ? { role, company } : role;
    }

    // Get all registered Admins/Companies
    getAllAdmins() {
        // Map to keep track of the *latest* update for each admin
        const latestAdmins = new Map();

        for (const block of this.chain) {
            if (!block.data) continue;

            if (block.data.type === 'admin_registration' || block.data.type === 'admin_update') {
                latestAdmins.set(block.data.adminAddress, {
                    ...block.data,
                    // If this was an update, track the last updated timestamp
                    lastUpdated: block.data.timestamp
                });
            } else if (block.data.type === 'admin_revocation') {
                latestAdmins.delete(block.data.adminAddress);
            }
        }

        return Array.from(latestAdmins.values());
    }

    // --- IMMUTABLE EMPLOYEE HISTORY TRACKING ---

    // Add or Update an employee record (creates a new block, appending to history)
    async addEmployeeRecord(employeeAddress, employeeData, adminWallet) {
        const adminRole = this.getRole(adminWallet.did);
        if (adminRole.role !== 'Admin') {
            throw new Error("Unauthorized: Only Admins can add/update employee records");
        }

        const blockData = {
            type: 'employee_record',
            employeeAddress: employeeAddress,
            companyName: adminRole.company, // Auto-inject company from Admin's mapping
            employeeData: employeeData,     // { name, role, experience, joiningDate, etc. }
            updatedBy: adminWallet.did,
            timestamp: new Date().toISOString()
        };

        const newBlock = new Block(Date.now(), blockData);
        return await this.addBlockAsync(newBlock, adminWallet);
    }

    // Retrieve the full immutable history for a specific employee address
    getEmployeeHistory(employeeAddress) {
        const history = [];
        for (const block of this.chain) {
            if (block.data && block.data.type === 'employee_record' && block.data.employeeAddress === employeeAddress) {
                history.push({
                    ...block.data.employeeData,
                    companyName: block.data.companyName,
                    updatedBy: block.data.updatedBy,
                    timestamp: block.data.timestamp,
                    blockHash: block.hash // Crucial for verifier to see exactly which block holds this state
                });
            }
        }

        // Sort chronologically (oldest first)
        return history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }

    // Get the *current* state of all employees for a specific company
    getEmployeesByCompany(companyName) {
        // Map to keep track of the *latest* update for each employee
        const latestRecords = new Map();

        for (const block of this.chain) {
            if (block.data && block.data.type === 'employee_record' && block.data.companyName === companyName) {
                latestRecords.set(block.data.employeeAddress, {
                    address: block.data.employeeAddress,
                    ...block.data.employeeData,
                    lastUpdated: block.data.timestamp
                });
            }
        }

        return Array.from(latestRecords.values());
    }

    // --- VALIDATION & STORAGE ---

    isChainValid() {
        for (let i = 1; i < this.chain.length; i++) {
            const currentBlock = this.chain[i];
            const previousBlock = this.chain[i - 1];

            if (currentBlock.hash !== currentBlock.calculateHash()) {
                return false;
            }

            if (currentBlock.previousHash !== previousBlock.hash) {
                return false;
            }
        }
        return true;
    }

    // Save chain to PostgreSQL via API
    async save() {
        try {
            const data = this.chain.map(block => block.toJSON());
            await apiClient.saveBlockchain(data);
        } catch (e) {
            console.error('Failed to save blockchain:', e);
            throw e;
        }
    }

    // Load chain from PostgreSQL via API
    static async load() {
        try {
            const { chain } = await apiClient.getBlockchain();
            if (!chain) return null;

            const blockchain = new Blockchain();
            blockchain.chain = chain.map(blockData => Block.fromJSON(blockData));
            return blockchain;
        } catch (e) {
            console.error('Failed to load blockchain:', e);
            return null;
        }
    }
}
