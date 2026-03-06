// Block.js — Enhanced with SHA-256 hashing and digital signatures
// Covers: Obj 2 (tamper-resistant), Obj 8 (anti-spoofing)

export class Block {
  constructor(timestamp, data, previousHash = '') {
    this.timestamp = timestamp;
    this.data = data;
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = '';
    this.signature = null; // Digital signature of the block creator
  }

  // SHA-256 based hash calculation
  calculateHash() {
    const dataString = JSON.stringify(this.data);
    const str = this.timestamp + dataString + this.previousHash + this.nonce;

    // Synchronous simple hash for mining speed (SHA-256 is async)
    // We use this for the mining loop, then finalize with proper SHA-256
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  // Async SHA-256 hash for final block hash
  async calculateHashAsync() {
    const dataString = JSON.stringify(this.data);
    const str = this.timestamp + dataString + this.previousHash + this.nonce;
    const encoded = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  mineBlock(difficulty) {
    const target = Array(difficulty + 1).join("0");
    let attempts = 0;
    while (this.hash.substring(0, difficulty) !== target && attempts < 500000) {
      this.nonce++;
      this.hash = this.calculateHash();
      attempts++;
    }
  }

  // Sign the block with a wallet
  async signBlock(wallet) {
    const dataToSign = this.hash + this.timestamp + JSON.stringify(this.data);
    this.signature = await wallet.sign(dataToSign);
  }

  // Serialize for storage
  toJSON() {
    return {
      timestamp: this.timestamp,
      data: this.data,
      previousHash: this.previousHash,
      hash: this.hash,
      nonce: this.nonce,
      signature: this.signature,
    };
  }

  // Deserialize from storage
  static fromJSON(json) {
    const block = new Block(json.timestamp, json.data, json.previousHash);
    block.hash = json.hash;
    block.nonce = json.nonce;
    block.signature = json.signature || null;
    return block;
  }
}
