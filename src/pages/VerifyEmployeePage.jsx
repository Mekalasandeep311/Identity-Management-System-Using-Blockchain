import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Blockchain } from '../blockchain/Blockchain';
import './VerifyEmployeePage.css';

export function VerifyEmployeePage({ chain }) {
    // Need an active instance to use class methods, despite taking raw chain prop
    const blockchainInstance = new Blockchain();
    blockchainInstance.chain = chain;

    const [searchAddress, setSearchAddress] = useState('');
    const [history, setHistory] = useState(null);
    const [searched, setSearched] = useState(false);

    const handleSearch = (e) => {
        e.preventDefault();
        const address = searchAddress.trim();
        if (!address) return;

        const results = blockchainInstance.getEmployeeHistory(address);
        setHistory(results);
        setSearched(true);
    };

    return (
        <div className="public-verifier">
            <div className="bg-shape shape-1" style={{ top: '10%' }}></div>
            <div className="bg-shape shape-2" style={{ bottom: '20%' }}></div>

            <nav style={{ marginBottom: '20px' }}>
                <Link to="/" className="btn-secondary" style={{ display: 'inline-flex', padding: '8px 16px' }}>
                    &larr; Back to Login / Dashboard
                </Link>
            </nav>

            <header className="verifier-header">
                <h1>Public Ledger Verifier</h1>
                <p>Verify immutable employee history directly from the blockchain</p>
            </header>

            <form className="search-box" onSubmit={handleSearch}>
                <input
                    type="text"
                    placeholder="Enter Employee Blockchain Address (e.g. did:emp:xxxx...)"
                    value={searchAddress}
                    onChange={(e) => setSearchAddress(e.target.value)}
                />
                <button type="submit" className="btn-primary">Verify History</button>
            </form>

            {searched && history && history.length > 0 && (
                <div className="timeline-container">
                    <h2 style={{ color: '#fff', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '12px' }}>
                        Verified History Timeline
                    </h2>

                    <div className="timeline">
                        {history.map((record, index) => {
                            const isGenesisAction = index === 0;

                            return (
                                <div key={record.blockHash} className={`timeline-item ${isGenesisAction ? 'genesis-node' : ''}`}>
                                    <div className="timeline-card">

                                        <div className="timeline-header">
                                            <span className={`timeline-badge ${isGenesisAction ? '' : 'update'}`}>
                                                {isGenesisAction ? 'Initial Record Added' : 'Record Update'}
                                            </span>

                                            <div className="timeline-meta">
                                                <div>{new Date(record.timestamp).toLocaleString()}</div>
                                                <div className="timeline-admin" title="Admin Wallet Address">
                                                    By: {record.updatedBy.substring(0, 16)}...
                                                </div>
                                            </div>
                                        </div>

                                        <div className="timeline-data">
                                            <div className="data-group">
                                                <label>Employee Name</label>
                                                <div className="val">{record.name}</div>
                                            </div>
                                            <div className="data-group">
                                                <label>Company</label>
                                                <div className="val">{record.companyName}</div>
                                            </div>
                                            <div className="data-group">
                                                <label>Role</label>
                                                <div className="val">{record.role}</div>
                                            </div>
                                            <div className="data-group">
                                                <label>Experience</label>
                                                <div className="val">{record.experience || 'N/A'}</div>
                                            </div>
                                            <div className="data-group">
                                                <label>Joining Date</label>
                                                <div className="val">{record.joiningDate || 'N/A'}</div>
                                            </div>
                                        </div>

                                        <div className="block-hash">
                                            <span style={{ color: '#64748b' }}>Secured in Block: </span>
                                            {record.blockHash}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {searched && (!history || history.length === 0) && (
                <div className="no-results">
                    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '16px', color: '#475569' }}><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <h3>No Records Found</h3>
                    <p>No verifiable records exist on the blockchain for address: {searchAddress}</p>
                </div>
            )}
        </div>
    );
}

