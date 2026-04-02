export type CredentialHistoryEntry = {
  id: string;
  timestamp: string;
  action: 'created' | 'updated' | 'rotated' | 'imported' | 'moved' | 'restored';
  name: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  folderId: string;
};

export type SyncConflict = {
  id: string;
  existingCredentialId: string;
  incomingCredentialId: string;
  username: string;
  hostname: string;
  existingName: string;
  incomingName: string;
  existingUpdatedAt: string;
  incomingUpdatedAt: string;
};

export type VaultCredential = {
  id: string;
  name: string;
  icon?: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  favorite?: boolean;
  folderId: string;
  kind?: CredentialKind;
  config?: CredentialConnectionConfig;
  history?: CredentialHistoryEntry[];
};

export type CredentialKind =
  | 'generic'
  | 'ssh'
  | 'http-basic'
  | 'postgres'
  | 'mysql'
  | 'redis'
  | 'mongodb'
  | 'ftp'
  | 'smtp'
  | 'telnet';

export type CredentialConnectionConfig = {
  host?: string;
  port?: string;
  database?: string;
  path?: string;
  protocol?: string;
  usageVariant?: string;
  tls?: boolean;
  sshKeyPath?: string;
};

export type Folder = {
  id: string;
  name: string;
  icon?: string;
  parentId: string | null;
  favorite?: boolean;
};

export type Vault = {
  folders: Folder[];
  credentials: VaultCredential[];
  sync?: {
    lastSyncAt?: string;
    lastSnapshotAt?: string;
    syncStatus?: 'idle' | 'local-only' | 'snapshot-exported' | 'snapshot-restored' | 'snapshot-merged';
    syncProvider?: 'manual-snapshot' | 'browser-storage';
    conflictCount?: number;
    conflicts?: SyncConflict[];
  };
};
