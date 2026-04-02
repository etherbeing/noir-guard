import React, { FormEvent } from 'react';
import {
  Clock3,
  Copy,
  FolderClosed,
  Globe,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Share2,
  Sparkles,
  Star
} from 'lucide-react';
import { CredentialConnectionConfig, CredentialKind, Folder, VaultCredential } from '../models';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';

type CredentialPanelProps = {
  title: string;
  viewMode: 'grid' | 'identities';
  setViewMode: (mode: 'grid' | 'identities') => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  sortField: 'name' | 'updated' | 'created';
  sortOrder: 'asc' | 'desc';
  setSortField: (field: 'name' | 'updated' | 'created') => void;
  setSortOrder: (order: 'asc' | 'desc') => void;
  visibleFolders: Folder[];
  visibleCredentials: VaultCredential[];
  folders: Folder[];
  selectedFolderIds: string[];
  favoritesCount: number;
  staleCount: number;
  duplicatePasswords: { duplicates: { password: string; credentials: string[] }[]; totalDuplicates: number };
  identityStats: { identity: string; type: 'email' | 'username'; count: number }[];
  currentPathLabel: string;
  passwordStrength: { score: number; entropy: number } | null;
  highlightedCredentialId: string | null;
  syncStatus?: string;
  conflictCount?: number;
  lastSnapshotAt?: string;
  onShareRequest: () => void;
  onImportRequest: () => void;
  onGeneratePassword: () => void;
  onGeneratePasswordForComposer: () => void;
  onAddCredential: (event: FormEvent<HTMLFormElement>) => void;
  onShowComposer: () => void;
  onRotationWizardRequest: () => void;
  onSnapshotRequest: () => void;
  onHistoryRequest: (credentialId: string) => void;
  onFolderContextMenu: (folderId: string, x: number, y: number) => void;
  onCredentialContextMenu: (credentialId: string, x: number, y: number) => void;
  onCopyCredential: (credentialId: string, password: string) => void;
  onOpenFolder: (folderId: string) => void;
  onToggleFolderSelection: (folderId: string, checked: boolean) => void;
  onToggleFolderFavorite: (folderId: string) => void;
  onToggleCredentialFavorite: (credentialId: string) => void;
  onFolderPropertiesRequest: (folderId: string) => void;
  onCredentialPropertiesRequest: (credentialId: string) => void;
  selectedCredentialIds: string[];
  onToggleCredentialSelection: (credentialId: string, checked: boolean) => void;
  onBulkFavorite: () => void;
  onBulkDelete: () => void;
  onBulkShare: () => void;
  onClearSelection: () => void;
  checkPasswordStrength: (value: string) => void;
  composerPassword: string;
  setComposerPassword: (value: string) => void;
  composerCredentialKind: CredentialKind;
  setComposerCredentialKind: (value: CredentialKind) => void;
  composerConnectionConfig: CredentialConnectionConfig;
  setComposerConnectionConfig: (value: CredentialConnectionConfig) => void;
  composerAddressPlaceholder: string;
  credentialKindOptions: Array<{ value: CredentialKind; label: string; usageVariants?: Array<{ value: string; label: string }> }>;
};

const renderGlyph = (icon?: string, fallback?: React.ReactNode) =>
  icon ? <span className="icon-glyph" aria-hidden="true">{icon}</span> : fallback;

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString() : 'Never');
const getHostname = (value?: string) => {
  if (!value) return '';
  try {
    return new URL(value).hostname;
  } catch {
    return value;
  }
};

const CredentialPanel: React.FC<CredentialPanelProps> = ({
  title,
  viewMode,
  setViewMode,
  searchQuery,
  setSearchQuery,
  sortField,
  sortOrder,
  setSortField,
  setSortOrder,
  visibleFolders,
  visibleCredentials,
  folders,
  selectedFolderIds,
  favoritesCount,
  staleCount,
  duplicatePasswords,
  identityStats,
  currentPathLabel,
  passwordStrength,
  highlightedCredentialId,
  syncStatus,
  conflictCount,
  lastSnapshotAt,
  onShareRequest,
  onImportRequest,
  onGeneratePassword,
  onGeneratePasswordForComposer,
  onAddCredential,
  onShowComposer,
  onRotationWizardRequest,
  onSnapshotRequest,
  onHistoryRequest,
  onFolderContextMenu,
  onCredentialContextMenu,
  onCopyCredential,
  onOpenFolder,
  onToggleFolderSelection,
  onToggleFolderFavorite,
  onToggleCredentialFavorite,
  onFolderPropertiesRequest,
  onCredentialPropertiesRequest,
  selectedCredentialIds,
  onToggleCredentialSelection,
  onBulkFavorite,
  onBulkDelete,
  onBulkShare,
  onClearSelection,
  checkPasswordStrength,
  composerPassword,
  setComposerPassword,
  composerCredentialKind,
  setComposerCredentialKind,
  composerConnectionConfig,
  setComposerConnectionConfig,
  composerAddressPlaceholder,
  credentialKindOptions
}) => {
  const handleSortChange = (value: string) => {
    if (value === sortField) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
      return;
    }

    setSortField(value as 'name' | 'updated' | 'created');
    setSortOrder('asc');
  };

  return (
    <div className="panel-shell">
      <div className="panel-hero glow-card">
        <div>
          <p className="eyebrow">
            <Sparkles size={12} aria-hidden="true" />
            Secure explorer
          </p>
          <h1>{title}</h1>
          <p className="panel-subtitle">{currentPathLabel}</p>
        </div>
        <div className="status-strip">
          <span className="status-pill">
            <Star size={14} aria-hidden="true" />
            {favoritesCount} favorites
          </span>
          <span className={`status-pill ${staleCount ? 'status-pill-warning' : ''}`}>
            <ShieldAlert size={14} aria-hidden="true" />
            {staleCount} stale
          </span>
          <span className="status-pill">
            <RefreshCw size={14} aria-hidden="true" />
            {syncStatus ?? 'local-only'}
          </span>
          {conflictCount ? (
            <span className="status-pill status-pill-warning">
              <History size={14} aria-hidden="true" />
              {conflictCount} conflicts
            </span>
          ) : null}
        </div>
      </div>

      <div className="toolbar glow-card">
        <label className="search-shell">
          <Search size={16} aria-hidden="true" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search folders, credentials, usernames, or URLs"
            aria-label="Search credentials"
          />
        </label>

        <div className="toolbar-actions">
          <div className="segmented-control" role="tablist" aria-label="Explorer views">
            <button
              type="button"
              className={viewMode === 'grid' ? 'is-active' : ''}
              onClick={() => setViewMode('grid')}
            >
              Grid
            </button>
            <button
              type="button"
              className={viewMode === 'identities' ? 'is-active' : ''}
              onClick={() => setViewMode('identities')}
            >
              Identities
            </button>
          </div>

          <select
            className="glass-select"
            value={sortField}
            onChange={(event) => handleSortChange(event.target.value)}
            aria-label="Sort explorer items"
          >
            <option value="name">Sort: Name</option>
            <option value="updated">Sort: Updated</option>
            <option value="created">Sort: Created</option>
          </select>

          <Button className="glass-button" onClick={onShowComposer}>
            <Plus size={16} aria-hidden="true" />
            New credential
          </Button>
          <Button className="glass-button" variant="outline" onClick={onGeneratePassword}>
            <KeyRound size={16} aria-hidden="true" />
            Generator
          </Button>
          <Button className="glass-button" variant="outline" onClick={onShareRequest}>
            <Share2 size={16} aria-hidden="true" />
            Share
          </Button>
          <Button className="glass-button" variant="outline" onClick={onImportRequest}>
            <Plus size={16} aria-hidden="true" />
            Import
          </Button>
          <Button className="glass-button" variant="outline" onClick={onRotationWizardRequest}>
            <ShieldAlert size={16} aria-hidden="true" />
            Rotation plan
          </Button>
          <Button className="glass-button" variant="outline" onClick={onSnapshotRequest}>
            <FolderClosed size={16} aria-hidden="true" />
            Backup
          </Button>
        </div>
      </div>

      {(selectedCredentialIds.length || selectedFolderIds.length) ? (
        <div className="bulk-actions glow-card">
          <span>{selectedCredentialIds.length + selectedFolderIds.length} selected</span>
          <div className="bulk-actions-row">
            <Button size="sm" variant="outline" onClick={onBulkShare}>
              Share selected
            </Button>
            <Button size="sm" variant="outline" onClick={onBulkFavorite}>
              Favorite selected
            </Button>
            <Button size="sm" variant="destructive" onClick={onBulkDelete}>
              Delete selected
            </Button>
            <Button size="sm" variant="outline" onClick={onClearSelection}>
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      {viewMode === 'grid' ? (
        <>
          {!visibleFolders.length && !visibleCredentials.length ? (
            <div className="empty-state glow-card">
              <h3>Nothing is here yet</h3>
              <p>Create a folder or add a credential from the explorer context menu or the quick composer below.</p>
              <div className="shortcut-list">
                <span className="shortcut-pill">/ search</span>
                <span className="shortcut-pill">n composer</span>
                <span className="shortcut-pill">g generator</span>
                <span className="shortcut-pill">r rotation</span>
                <span className="shortcut-pill">b backup</span>
              </div>
              {lastSnapshotAt ? <p className="muted-copy">Last snapshot: {formatDate(lastSnapshotAt)}</p> : null}
            </div>
          ) : (
            <div className="magic-bento-grid" aria-label="Explorer items">
              {visibleFolders.map((folder) => (
                <article
                  key={folder.id}
                  className={`explorer-tile explorer-folder glow-card ${selectedFolderIds.includes(folder.id) ? 'is-selected' : ''}`}
                  onClick={() => onToggleFolderSelection(folder.id, !selectedFolderIds.includes(folder.id))}
                  onDoubleClick={() => onOpenFolder(folder.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onFolderContextMenu(folder.id, event.clientX, event.clientY);
                  }}
                >
                  <div className="tile-topline">
                    <span className={`glass-icon ${folder.favorite ? 'is-favorite' : ''}`} aria-hidden="true">
                      {renderGlyph(folder.icon, <FolderClosed size={22} />)}
                    </span>
                    <button
                      type="button"
                      className={`favorite-toggle ${folder.favorite ? 'is-active' : ''}`}
                      aria-label={`${folder.favorite ? 'Remove' : 'Add'} ${folder.name} ${folder.favorite ? 'from' : 'to'} favorites`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleFolderFavorite(folder.id);
                      }}
                    >
                      <Star size={14} fill={folder.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="tile-copy">
                    <h3>{folder.name}</h3>
                    <p>{folders.filter((item) => item.parentId === folder.id).length} subfolders</p>
                  </div>
                  <div className="tile-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="tile-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenFolder(folder.id);
                      }}
                    >
                      Open
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="tile-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        onFolderPropertiesRequest(folder.id);
                      }}
                    >
                      Properties
                    </Button>
                  </div>
                </article>
              ))}

              {visibleCredentials.map((credential) => (
                <article
                  key={credential.id}
                  className={`explorer-tile explorer-credential glow-card ${highlightedCredentialId === credential.id ? 'is-highlighted' : ''}`}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('text/plain', credential.id)}
                  onDoubleClick={() => onCredentialPropertiesRequest(credential.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onCredentialContextMenu(credential.id, event.clientX, event.clientY);
                  }}
                >
                  <div className="tile-topline">
                    <div className="tile-topline-left">
                      <Checkbox
                        checked={selectedCredentialIds.includes(credential.id)}
                        onCheckedChange={(checked) => onToggleCredentialSelection(credential.id, Boolean(checked))}
                        aria-label={`Select ${credential.name}`}
                      />
                      <span className={`glass-icon glass-icon-accent ${credential.favorite ? 'is-favorite' : ''}`} aria-hidden="true">
                        {renderGlyph(credential.icon, <Lock size={20} />)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`favorite-toggle ${credential.favorite ? 'is-active' : ''}`}
                      aria-label={`${credential.favorite ? 'Remove' : 'Add'} ${credential.name} ${credential.favorite ? 'from' : 'to'} favorites`}
                      onClick={() => onToggleCredentialFavorite(credential.id)}
                    >
                      <Star size={14} fill={credential.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="tile-copy">
                    <h3>{credential.name}</h3>
                    <p>{credential.username}</p>
                  </div>
                  <div className="tile-meta">
                    <span>
                      <Clock3 size={13} aria-hidden="true" />
                      {formatDate(credential.lastUsedAt ?? credential.updatedAt)}
                    </span>
                    {credential.url ? (
                      <span>
                        <Globe size={13} aria-hidden="true" />
                        {getHostname(credential.url)}
                      </span>
                    ) : null}
                    <span className={`meta-chip ${(credential.history?.length ?? 0) > 0 ? '' : 'is-muted'}`}>
                      <History size={13} aria-hidden="true" />
                      {credential.history?.length ?? 0} versions
                    </span>
                    {credential.lastUsedAt ? (
                      <span className="meta-chip">
                        <RefreshCw size={13} aria-hidden="true" />
                        Used
                      </span>
                    ) : null}
                    {!credential.lastUsedAt ? (
                      <span className="meta-chip meta-chip-warning">
                        <ShieldAlert size={13} aria-hidden="true" />
                        Review
                      </span>
                    ) : null}
                  </div>
                  <div className="tile-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="tile-action"
                      onClick={() => onCopyCredential(credential.id, credential.password)}
                    >
                      <Copy size={14} aria-hidden="true" />
                      Copy password
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="tile-action"
                      onClick={() => onHistoryRequest(credential.id)}
                    >
                      <History size={14} aria-hidden="true" />
                      History
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="tile-action"
                      onClick={() => onCredentialPropertiesRequest(credential.id)}
                    >
                      Properties
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="identity-layout">
          <section className="glow-card identity-card">
            <h3>Identity usage</h3>
            {identityStats.length ? (
              <div className="identity-list">
                {identityStats.map((item) => (
                  <div key={item.identity} className="identity-row">
                    <div>
                      <strong>{item.identity}</strong>
                      <p>{item.type}</p>
                    </div>
                    <span>{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-copy">No identities in this folder yet.</p>
            )}
          </section>

          <section className="glow-card identity-card">
            <h3>Password duplicates</h3>
            {duplicatePasswords.totalDuplicates ? (
              <div className="duplicate-list">
                {duplicatePasswords.duplicates.map((item, index) => (
                  <div key={`${item.password}-${index}`} className="duplicate-row">
                    <code>{item.password}</code>
                    <p>{item.credentials.join(', ')}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-copy">No duplicate passwords detected in the current folder.</p>
            )}
          </section>
        </div>
      )}

      <form onSubmit={onAddCredential} className="composer-card glow-card" autoComplete="off" data-lpignore="true">
        <div className="composer-header">
          <div>
            <p className="eyebrow">
              <Plus size={12} aria-hidden="true" />
              Quick composer
            </p>
            <h3>Add credential</h3>
          </div>
          <p className="muted-copy">Right click the explorer for the same actions in a desktop-style flow.</p>
        </div>
        <div className="composer-grid">
          <select
            name="kind"
            className="glass-select"
            value={composerCredentialKind}
            onChange={(event) => setComposerCredentialKind(event.target.value as CredentialKind)}
            aria-label="Credential kind"
          >
            {credentialKindOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <Input name="name" placeholder="Credential name" required autoComplete="off" />
          <Input name="username" placeholder="Username or email" required autoComplete="off" />
          <div className="password-stack">
            <div className="input-action-row">
              <Input
                name="password"
                type="password"
                value={composerPassword}
                placeholder="Password"
                required
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                onChange={(event) => {
                  setComposerPassword(event.target.value);
                  checkPasswordStrength(event.target.value);
                }}
              />
              <Button type="button" variant="outline" className="glass-button" onClick={onGeneratePasswordForComposer}>
                <KeyRound size={16} aria-hidden="true" />
                Generate
              </Button>
            </div>
            {passwordStrength ? (
              <div className="strength-card">
                <div className="strength-track">
                  <div className={`strength-fill strength-fill-${passwordStrength.score}`} />
                </div>
                <div className="strength-copy">
                  <span>{['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength.score]}</span>
                  <span>{passwordStrength.entropy} bits</span>
                </div>
              </div>
            ) : null}
          </div>
          <Input name="url" placeholder={composerAddressPlaceholder} autoComplete="off" />
        </div>
        {composerCredentialKind !== 'generic' ? (
          <div className="composer-grid composer-grid-connection">
            <Input
              name="config_host"
              placeholder="Host"
              autoComplete="off"
              value={composerConnectionConfig.host ?? ''}
              onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, host: event.target.value })}
            />
            <Input
              name="config_port"
              placeholder="Port"
              autoComplete="off"
              value={composerConnectionConfig.port ?? ''}
              onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, port: event.target.value })}
            />
            {['postgres', 'mysql', 'mongodb'].includes(composerCredentialKind) ? (
              <Input
                name="config_database"
                placeholder="Database"
                autoComplete="off"
                value={composerConnectionConfig.database ?? ''}
                onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, database: event.target.value })}
              />
            ) : null}
            {['ssh', 'ftp', 'http-basic'].includes(composerCredentialKind) ? (
              <Input
                name="config_path"
                placeholder="Remote path or endpoint"
                autoComplete="off"
                value={composerConnectionConfig.path ?? ''}
                onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, path: event.target.value })}
              />
            ) : null}
            {composerCredentialKind === 'ssh' ? (
              <Input
                name="config_sshKeyPath"
                placeholder="SSH key path"
                autoComplete="off"
                value={composerConnectionConfig.sshKeyPath ?? ''}
                onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, sshKeyPath: event.target.value })}
              />
            ) : null}
            {composerCredentialKind === 'http-basic' ? (
              <Input
                name="config_protocol"
                placeholder="Protocol (https)"
                autoComplete="off"
                value={composerConnectionConfig.protocol ?? ''}
                onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, protocol: event.target.value })}
              />
            ) : null}
            {credentialKindOptions.find((option) => option.value === composerCredentialKind)?.usageVariants?.length ? (
              <select
                name="config_usageVariant"
                className="glass-select"
                value={composerConnectionConfig.usageVariant ?? ''}
                onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, usageVariant: event.target.value })}
                aria-label="Usage example format"
              >
                {credentialKindOptions.find((option) => option.value === composerCredentialKind)?.usageVariants?.map((variant) => (
                  <option key={variant.value} value={variant.value}>{variant.label}</option>
                ))}
              </select>
            ) : null}
            {['postgres', 'mysql', 'mongodb', 'smtp', 'http-basic'].includes(composerCredentialKind) ? (
              <label className="composer-checkbox">
                <input
                  type="checkbox"
                  name="config_tls"
                  checked={composerConnectionConfig.tls ?? false}
                  onChange={(event) => setComposerConnectionConfig({ ...composerConnectionConfig, tls: event.target.checked })}
                />
                TLS
              </label>
            ) : null}
          </div>
        ) : null}
        <textarea
          name="notes"
          placeholder="Notes, hints, recovery codes, or change plan"
          rows={4}
          className="glass-textarea"
          autoComplete="off"
        />
        <Button type="submit" className="glass-button">
          <Plus size={16} aria-hidden="true" />
          Save credential
        </Button>
      </form>
    </div>
  );
};

export default CredentialPanel;
