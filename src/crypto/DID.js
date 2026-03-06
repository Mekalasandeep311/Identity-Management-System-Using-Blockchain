// DID.js — Decentralized Identifier generation and DID Document structure
// Covers: Obj 2 (DIDs), Obj 6 (cross-app identity)

export class DIDDocument {
    // Create a DID Document from a wallet
    static create(did, publicKeyJWK) {
        return {
            '@context': ['https://www.w3.org/ns/did/v1'],
            id: did,
            created: new Date().toISOString(),
            authenticationMethod: 'ECDSA-P256',
            verificationMethod: [
                {
                    id: `${did}#keys-1`,
                    type: 'EcdsaSecp256r1VerificationKey2019',
                    controller: did,
                    publicKeyJwk: {
                        kty: publicKeyJWK.kty,
                        crv: publicKeyJWK.crv,
                        x: publicKeyJWK.x,
                        y: publicKeyJWK.y,
                    }
                }
            ],
            authentication: [`${did}#keys-1`],
            service: [
                {
                    id: `${did}#neoledger`,
                    type: 'NeoLedgerIdentity',
                    serviceEndpoint: 'https://neoledger.local'
                }
            ]
        };
    }

    // Export DID Document as JSON string
    static export(didDocument) {
        return JSON.stringify(didDocument, null, 2);
    }

    // Resolve DID from blockchain (find credentials associated with a DID)
    static resolveFromChain(did, chain) {
        const credentials = [];
        for (const block of chain) {
            if (block.data && block.data.type === 'credential' && block.data.credential) {
                if (block.data.credential.subject === did) {
                    credentials.push({
                        credential: block.data.credential,
                        blockHash: block.hash,
                        timestamp: block.timestamp
                    });
                }
            }
        }
        return credentials;
    }
}
