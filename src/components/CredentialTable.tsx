import React from 'react';
import { VaultCredential, Folder } from '../models';

type CredentialTableProps = {
  credentials: VaultCredential[];
  sortedCredentials: VaultCredential[];
  filteredCredentials: VaultCredential[];
  viewMode: 'list' | 'identities';
  searchQuery: string;
  onSearch: (query: string) => void;
  sortField: 'name' | 'username' | 'created' | 'updated';
  sortOrder: 'asc' | 'desc';
  onSort: (field: 'name' | 'username' | 'created' | 'updated') => void;
  identityStats: { identity: string; type: 'email' | 'username'; count: number }[];
  duplicates: { password: string; credentials: string[] }[];
  totalDuplicates: number;
  folders: Folder[];
  getFolderPath: (folderId: string) => Folder[];
  copySecret: (password: string) => void;
  moveCredential: (credentialId: string, folderId: string) => void;
  deleteCredential: (credentialId: string) => void;
};

const CredentialTable: React.FC<CredentialTableProps> = ({
  sortedCredentials,
  filteredCredentials,
  viewMode,
  searchQuery,
  onSearch,
  sortField,
  sortOrder,
  onSort,
  identityStats,
  duplicates,
  totalDuplicates,
  folders,
  getFolderPath,
  copySecret,
  moveCredential,
  deleteCredential
}) => {
  if (viewMode === 'identities') {
    return (
      <div className="identities-view">
        {identityStats.length === 0 ? (
          <p className="small-note">No identities in this folder.</p>
        ) : (
          <>
            <div className="identity-section">
              <h4>Identity Usage</h4>
              <ul className="identity-list">
                {identityStats.map((item) => (
                  <li key={item.identity} className="identity-item">
                    <span className="identity-name">{item.identity}</span>
                    <span className="identity-type">{item.type}</span>
                    <span className="identity-count">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            {totalDuplicates > 0 && (
              <div className="identity-section">
                <h4>Duplicate Passwords ({totalDuplicates} total)</h4>
                <div className="duplicate-list">
                  {duplicates.map((dup, idx) => (
                    <div key={idx} className="duplicate-item">
                      <div className="duplicate-password">Password: <code>{dup.password}</code></div>
                      <div className="duplicate-credentials">Used by: {dup.credentials.join(', ')}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <input
        type="text"
        className="search-input"
        placeholder="Search by name, username, or URL..."
        value={searchQuery}
        onChange={(e) => onSearch(e.target.value)}
      />

      {filteredCredentials.length === 0 ? (
        <p className="small-note">
          {searchQuery ? 'No credentials match your search.' : 'No credentials in this folder.'}
        </p>
      ) : (
        <table className="credential-table">
          <thead>
            <tr>
              <th onClick={() => onSort('name')}>
                Name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th onClick={() => onSort('username')}>
                User {sortField === 'username' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th onClick={() => onSort('updated')}>
                Updated {sortField === 'updated' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedCredentials.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.username}</td>
                <td className="date-cell">{new Date(item.updatedAt).toLocaleDateString()}</td>
                <td>
                  <button onClick={() => copySecret(item.password)}>Copy</button>
                  <select onChange={(e) => {
                      if (e.target.value) moveCredential(item.id, e.target.value);
                      e.target.value = '';
                    }}
                    className="move-select"
                  >
                    <option value="">Move...</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>{getFolderPath(f.id).map((p) => p.name).join('/')}</option>
                    ))}
                  </select>
                  <button onClick={() => deleteCredential(item.id)} className="delete-btn">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};

export default CredentialTable;
