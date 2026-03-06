// VerifiableCredential.js — W3C VC-like structure with issuer signatures
// Covers: Obj 1 (VCs), Obj 4 (selective disclosure), Obj 5 (issue credentials)

import { Wallet } from './Wallet.js';

export class VerifiableCredential {
    // Create a new verifiable credential
    static async create({ issuerDID, issuerWallet, subjectDID, claims }) {
        const credential = {
            '@context': ['https://www.w3.org/2018/credentials/v1'],
            id: `vc:neo:${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).substring(2)}`,
            type: ['VerifiableCredential', 'EmployeeCredential'],
            issuer: issuerDID,
            subject: subjectDID,
            issuanceDate: new Date().toISOString(),
            status: 'active',
            claims: { ...claims }, // name, role, department, address, etc.
        };

        // Sign the credential with issuer's private key
        const dataToSign = JSON.stringify({
            id: credential.id,
            issuer: credential.issuer,
            subject: credential.subject,
            issuanceDate: credential.issuanceDate,
            claims: credential.claims,
        });

        const signature = await issuerWallet.sign(dataToSign);

        credential.proof = {
            type: 'EcdsaSecp256r1Signature2019',
            created: new Date().toISOString(),
            verificationMethod: `${issuerDID}#keys-1`,
            proofPurpose: 'assertionMethod',
            signature: signature,
            issuerPublicKey: issuerWallet.publicKeyJWK,
        };

        return credential;
    }

    // Verify a credential's signature
    static async verify(credential) {
        if (!credential || !credential.proof || !credential.proof.signature) {
            return { valid: false, reason: 'Missing proof or signature' };
        }

        const dataToVerify = JSON.stringify({
            id: credential.id,
            issuer: credential.issuer,
            subject: credential.subject,
            issuanceDate: credential.issuanceDate,
            claims: credential.claims,
        });

        const isValid = await Wallet.verify(
            dataToVerify,
            credential.proof.signature,
            credential.proof.issuerPublicKey
        );

        return {
            valid: isValid,
            reason: isValid ? 'Signature verified' : 'Invalid signature — credential may be tampered',
        };
    }

    // Selective disclosure: return only requested claim fields
    static selectiveDisclose(credential, fieldsToReveal) {
        if (!credential || !credential.claims) return null;

        const disclosed = {
            id: credential.id,
            type: credential.type,
            issuer: credential.issuer,
            subject: credential.subject,
            issuanceDate: credential.issuanceDate,
            status: credential.status,
            claims: {},
            proof: credential.proof,
            disclosedFields: fieldsToReveal,
        };

        for (const field of fieldsToReveal) {
            if (credential.claims[field] !== undefined) {
                disclosed.claims[field] = credential.claims[field];
            }
        }

        return disclosed;
    }

    // Get all available claim fields from a credential
    static getClaimFields(credential) {
        if (!credential || !credential.claims) return [];
        return Object.keys(credential.claims);
    }
}
