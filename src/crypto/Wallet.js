// Wallet.js — Key pair generation, signing, and verification using Web Crypto API
// Covers: Obj 1 (wallet auth), Obj 3 (user ownership), Obj 8 (anti-spoofing)

const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' };

export class Wallet {
    constructor() {
        this.publicKey = null;   // CryptoKey
        this.privateKey = null;  // CryptoKey
        this.publicKeyJWK = null;
        this.privateKeyJWK = null;
        this.did = null;
    }

    // Generate a new ECDSA P-256 key pair
    async generate() {
        const keyPair = await crypto.subtle.generateKey(
            ALGORITHM,
            true, // extractable
            ['sign', 'verify']
        );
        this.publicKey = keyPair.publicKey;
        this.privateKey = keyPair.privateKey;

        // Export as JWK for persistence
        this.publicKeyJWK = await crypto.subtle.exportKey('jwk', this.publicKey);
        this.privateKeyJWK = await crypto.subtle.exportKey('jwk', this.privateKey);

        // Generate DID from public key
        this.did = await Wallet.generateDID(this.publicKeyJWK);
        return this;
    }

    // Sign data with private key
    async sign(data) {
        const encoded = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
        const signature = await crypto.subtle.sign(SIGN_ALGORITHM, this.privateKey, encoded);
        return Wallet.bufferToHex(signature);
    }

    // Verify a signature against public key
    static async verify(data, signatureHex, publicKeyJWK) {
        try {
            const publicKey = await crypto.subtle.importKey(
                'jwk', publicKeyJWK, ALGORITHM, true, ['verify']
            );
            const encoded = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data));
            const signature = Wallet.hexToBuffer(signatureHex);
            return await crypto.subtle.verify(SIGN_ALGORITHM, publicKey, signature, encoded);
        } catch {
            return false;
        }
    }

    // Generate DID from public key JWK
    static async generateDID(publicKeyJWK) {
        const canonicalJwk = Wallet.getCanonicalPublicJWK(publicKeyJWK);
        const keyString = JSON.stringify(canonicalJwk);
        const encoded = new TextEncoder().encode(keyString);
        const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
        const hashHex = Wallet.bufferToHex(hashBuffer);
        return `did:neo:${hashHex.substring(0, 32)}`;
    }

    // Canonicalize the public JWK so DID generation is stable across storage systems.
    static getCanonicalPublicJWK(publicKeyJWK) {
        return {
            kty: publicKeyJWK.kty,
            crv: publicKeyJWK.crv,
            x: publicKeyJWK.x,
            y: publicKeyJWK.y,
        };
    }

    // Save wallet to localStorage
    save() {
        const data = {
            publicKeyJWK: this.publicKeyJWK,
            privateKeyJWK: this.privateKeyJWK,
            did: this.did,
        };
        localStorage.setItem('neo_wallet', JSON.stringify(data));
    }

    // Load wallet from localStorage
    static async load() {
        const stored = localStorage.getItem('neo_wallet');
        if (!stored) return null;

        try {
            const data = JSON.parse(stored);
            const wallet = new Wallet();
            wallet.publicKeyJWK = data.publicKeyJWK;
            wallet.privateKeyJWK = data.privateKeyJWK;
            wallet.did = data.did;

            // Re-import CryptoKey objects
            wallet.publicKey = await crypto.subtle.importKey(
                'jwk', data.publicKeyJWK, ALGORITHM, true, ['verify']
            );
            wallet.privateKey = await crypto.subtle.importKey(
                'jwk', data.privateKeyJWK, ALGORITHM, true, ['sign']
            );
            return wallet;
        } catch {
            return null;
        }
    }

    // Import wallet from JWK string
    static async importFromJWK(jwkString) {
        try {
            const data = JSON.parse(jwkString);
            const wallet = new Wallet();

            if (data.privateKeyJWK && data.publicKeyJWK) {
                wallet.publicKeyJWK = data.publicKeyJWK;
                wallet.privateKeyJWK = data.privateKeyJWK;
                wallet.did = data.did || null;
            } else {
                // Assume it's a single private key JWK
                wallet.privateKeyJWK = data;
                // Derive public key JWK from private
                const { d: _privateComponent, ...publicParts } = data;
                publicParts.key_ops = ['verify'];
                wallet.publicKeyJWK = publicParts;
            }

            wallet.publicKey = await crypto.subtle.importKey(
                'jwk', wallet.publicKeyJWK, ALGORITHM, true, ['verify']
            );
            wallet.privateKey = await crypto.subtle.importKey(
                'jwk', wallet.privateKeyJWK, ALGORITHM, true, ['sign']
            );
            if (!wallet.did) {
                wallet.did = await Wallet.generateDID(wallet.publicKeyJWK);
            }
            return wallet;
        } catch (e) {
            throw new Error('Invalid wallet data: ' + e.message);
        }
    }

    // Export wallet for backup
    exportWallet() {
        return JSON.stringify({
            publicKeyJWK: this.publicKeyJWK,
            privateKeyJWK: this.privateKeyJWK,
            did: this.did,
        }, null, 2);
    }

    // Utility: ArrayBuffer to hex string
    static bufferToHex(buffer) {
        return Array.from(new Uint8Array(buffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    // Utility: hex string to ArrayBuffer
    static hexToBuffer(hex) {
        const bytes = new Uint8Array(hex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
        return bytes.buffer;
    }
}
