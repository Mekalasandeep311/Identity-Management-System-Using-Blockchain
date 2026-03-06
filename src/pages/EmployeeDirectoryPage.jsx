import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import './EmployeeDirectoryPage.css';

export function EmployeeDirectoryPage({ chain }) {
    const [searchQuery, setSearchQuery] = useState('');

    // Extract employees, skipping genesis block
    const employees = useMemo(() => {
        return chain.slice(1).map(block => block.data);
    }, [chain]);

    // Filter employees by search query
    const filteredEmployees = useMemo(() => {
        if (!searchQuery.trim()) return employees;
        const q = searchQuery.toLowerCase();
        return employees.filter(emp =>
            (emp.name && emp.name.toLowerCase().includes(q)) ||
            (emp.id && emp.id.toLowerCase().includes(q)) ||
            (emp.role && emp.role.toLowerCase().includes(q)) ||
            (emp.department && emp.department.toLowerCase().includes(q)) ||
            (emp.address && emp.address.toLowerCase().includes(q))
        );
    }, [employees, searchQuery]);

    // Get unique departments count
    const uniqueDepts = useMemo(() => {
        const depts = new Set(employees.map(e => e.department).filter(Boolean));
        return depts.size;
    }, [employees]);

    return (
        <div className="directory-page">
            {/* Background Elements */}
            <div className="bg-shape shape-1"></div>
            <div className="bg-shape shape-2"></div>
            <div className="bg-shape shape-3"></div>

            {/* Navigation Bar */}
            <nav className="directory-nav">
                <Link to="/dashboard" className="back-link">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Back to Dashboard
                </Link>
                <span className="nav-title">
                    <span className="gradient-text">Neo</span>Ledger
                </span>
            </nav>

            {/* Page Content */}
            <div className="directory-content fade-in">
                <div className="directory-header">
                    <h1>Employee Directory</h1>
                    <p>All employee records stored on the blockchain</p>
                </div>

                {/* Stats */}
                <div className="directory-stats">
                    <div className="stat-card accent-blue">
                        <div className="stat-value">{employees.length}</div>
                        <div className="stat-label">Total Employees</div>
                    </div>
                    <div className="stat-card accent-purple">
                        <div className="stat-value">{uniqueDepts}</div>
                        <div className="stat-label">Departments</div>
                    </div>
                    <div className="stat-card accent-emerald">
                        <div className="stat-value">{chain.length}</div>
                        <div className="stat-label">Total Blocks</div>
                    </div>
                </div>

                {/* Search */}
                <div className="directory-search">
                    <svg className="search-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input
                        type="text"
                        className="search-input"
                        placeholder="Search by name, ID, role, department, or address..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                {/* Table */}
                <div className="directory-table-card">
                    {filteredEmployees.length === 0 ? (
                        <div className="empty-state">
                            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                <circle cx="9" cy="7" r="4"></circle>
                                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                            </svg>
                            <h3>{searchQuery ? 'No matches found' : 'No employees yet'}</h3>
                            <p>
                                {searchQuery
                                    ? 'Try adjusting your search query.'
                                    : 'Add employees from the dashboard to see them appear here.'}
                            </p>
                        </div>
                    ) : (
                        <table className="directory-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Address</th>
                                    <th>Name</th>
                                    <th>Role</th>
                                    <th>Department</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredEmployees.map((emp, index) => (
                                    <tr key={emp.id || index}>
                                        <td className="cell-id">{emp.id}</td>
                                        <td className="cell-address" title={emp.address}>{emp.address}</td>
                                        <td className="cell-name">{emp.name}</td>
                                        <td className="cell-role">{emp.role}</td>
                                        <td>
                                            <span className="dept-badge">{emp.department}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
