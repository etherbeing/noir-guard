import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AsymmetricVaultSession,
  createAsymmetricVault,
  decryptSharedCredentials,
  decryptVault,
  deriveKey,
  encryptCredentialsForSharing,
  exportPublicKey,
  generateRSAKeypair,
  importPublicKey,
  isAsymmetricVaultPayload,
  persistAsymmetricVault,
  SupportedAsymmetricVaultAlgorithm,
  unlockAsymmetricVault
} from './crypto';
import {
  CredentialConnectionConfig,
  CredentialHistoryEntry,
  CredentialKind,
  Folder,
  SyncConflict,
  Vault,
  VaultCredential
} from './models';
import {
  evaluatePassword,
  findDuplicatePasswords,
  generatePassword,
  PasswordOptions,
  PasswordStrength
} from './password';
import CredentialPanel from './components/CredentialPanel';
import FolderTree from './components/FolderTree';
import ImportModal from './components/ImportModal';
import LoginRestoreModal, { RestoreSourceInput } from './components/LoginRestoreModal';
import PasswordGeneratorModal from './components/PasswordGeneratorModal';
import RotationWizardModal from './components/RotationWizardModal';
import ShareModal from './components/ShareModal';
import VaultSnapshotModal from './components/VaultSnapshotModal';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from './components/ui/dialog';
import {
  ChevronRight,
  Cloud,
  Clock3,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  FolderClosed,
  Globe,
  History,
  Lock,
  Languages,
  LaptopMinimal,
  MoonStar,
  Palette,
  RefreshCw,
  Shield,
  TriangleAlert,
  Star,
  SunMedium
} from 'lucide-react';

const STORAGE_KEY = 'noir-guard:vault';
const THEME_KEY = 'noir-guard:theme';
const LANGUAGE_KEY = 'noir-guard:language';
const AUTH_GUARD_KEY = 'noir-guard:auth-guard';
const ROOT_ID = 'root';
const STALE_PASSWORD_DAYS = 120;
const AUTO_LOCK_ON_BLUR = true;
const INITIAL_AUTH_BACKOFF_MS = 1000;
const MAX_AUTH_BACKOFF_MS = 30000;

type SortField = 'name' | 'created' | 'updated';
type SortOrder = 'asc' | 'desc';
type ViewMode = 'grid' | 'identities';
type ThemeMode = 'system' | 'light' | 'dark';
type Language = 'en' | 'es';
type ContextMenuState =
  | { type: 'workspace'; folderId: string; x: number; y: number }
  | { type: 'folder'; folderId: string; x: number; y: number }
  | { type: 'credential'; credentialId: string; x: number; y: number };

type FolderDialogState = {
  open: boolean;
  mode: 'create' | 'rename';
  parentId?: string;
  folderId?: string;
  value: string;
};

type HistoryDialogState = {
  open: boolean;
  credentialId?: string;
  versionId?: string;
};

type PropertiesDialogState =
  | { open: false }
  | { open: true; type: 'folder'; folderId: string }
  | { open: true; type: 'credential'; credentialId: string };

type CredentialRenameDialogState = {
  open: boolean;
  credentialId?: string;
  value: string;
};

type VaultResetDialogState = {
  open: boolean;
  step: 1 | 2 | 3;
  phrase: string;
};

type RestoreOverwriteDialogState = {
  open: boolean;
  step: 1 | 2 | 3;
  phrase: string;
};

type RestoreSourceState = RestoreSourceInput & {
  payload: string;
  requiresKeyParams: boolean;
  algorithm: SupportedAsymmetricVaultAlgorithm | 'dsa';
  keySize: number;
};

type PasswordGeneratorTarget = 'clipboard' | 'composer';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

type StoredAuthGuard = {
  failedUnlockAttempts: number;
  authBackoffUntil: number | null;
};

type Translations = {
  appName: string;
  slogan: string;
  loginTitle: string;
  loginBody: string;
  createTitle: string;
  passphrasePlaceholder: string;
  unlock: string;
  createVault: string;
  lockVault: string;
  autoLocked: string;
  authBackoff: string;
  securityLine: string;
  promoLead: string;
  promoBody: string;
  copyright: string;
  mit: string;
  unlocked: string;
  favorites: string;
  root: string;
  resetVault: string;
  resetVaultTitle: string;
  resetVaultMessages: [string, string, string];
  resetVaultPhraseLabel: string;
  resetVaultPhrasePlaceholder: string;
  resetVaultCancel: string;
  resetVaultContinue: string;
  resetVaultConfirm: string;
  resetVaultTypingHint: string;
};

const messages: Record<Language, Translations> = {
  en: {
    appName: 'Noir Guard',
    slogan: 'A vault that feels like a flagship explorer, not a form.',
    loginTitle: 'Unlock your private vault',
    loginBody: 'Everything stays encrypted in the browser and only opens in memory after unlock.',
    createTitle: 'Create your encrypted vault',
    passphrasePlaceholder: 'Enter passphrase',
    unlock: 'Unlock vault',
    createVault: 'Create vault',
    lockVault: 'Lock vault',
    autoLocked: 'Vault auto-locked because the page lost focus.',
    authBackoff: 'Too many failed unlock attempts. Wait before trying again.',
    securityLine: 'Offline-first vault, local crypto, clipboard auto-clear, and extension-safe autofill.',
    promoLead: 'Designed for people who want strong security without sacrificing a refined desktop workflow.',
    promoBody: 'Folders, favorites, quick rotation signals, encrypted sharing, and explorer-grade context actions all in one place.',
    copyright: 'Copyright',
    mit: 'MIT licensed for transparent security review and community iteration.',
    unlocked: 'Vault unlocked',
    favorites: 'Favorites',
    root: 'Root',
    resetVault: 'Reset vault',
    resetVaultTitle: 'Reset local vault',
    resetVaultMessages: [
      'This will permanently erase the current local vault from this browser. This action cannot be undone.',
      'A second confirmation is required because this will destroy every stored credential on this device. This action cannot be undone.',
      'Final confirmation: type the exact confirmation phrase shown below to permanently delete the current vault and start fresh. This action cannot be undone.'
    ],
    resetVaultPhraseLabel: 'Type the confirmation phrase',
    resetVaultPhrasePlaceholder: 'Type the phrase exactly',
    resetVaultCancel: 'Cancel',
    resetVaultContinue: 'Continue',
    resetVaultConfirm: 'Delete vault',
    resetVaultTypingHint: 'Typing is required. Copy, selection, and paste are blocked for this phrase.'
  },
  es: {
    appName: 'Noir Guard',
    slogan: 'Una bóveda que se siente como un explorador insignia, no como un formulario.',
    loginTitle: 'Desbloquea tu bóveda privada',
    loginBody: 'Todo permanece cifrado en el navegador y solo se abre en memoria después del acceso.',
    createTitle: 'Crea tu bóveda cifrada',
    passphrasePlaceholder: 'Ingresa la frase secreta',
    unlock: 'Desbloquear bóveda',
    createVault: 'Crear bóveda',
    lockVault: 'Bloquear bóveda',
    autoLocked: 'La bóveda se bloqueó automáticamente porque la página perdió el foco.',
    authBackoff: 'Demasiados intentos fallidos de desbloqueo. Espera antes de volver a intentarlo.',
    securityLine: 'Bóveda offline-first, criptografía local, limpieza automática del portapapeles y autofill seguro.',
    promoLead: 'Diseñado para quienes quieren seguridad fuerte sin sacrificar un flujo de trabajo refinado tipo escritorio.',
    promoBody: 'Carpetas, favoritos, señales rápidas de rotación, compartición cifrada y acciones contextuales estilo explorador en un solo lugar.',
    copyright: 'Copyright',
    mit: 'Licencia MIT para revisión transparente de seguridad e iteración comunitaria.',
    unlocked: 'Bóveda desbloqueada',
    favorites: 'Favoritos',
    root: 'Raíz',
    resetVault: 'Restablecer bóveda',
    resetVaultTitle: 'Restablecer bóveda local',
    resetVaultMessages: [
      'Esto borrará permanentemente la bóveda local actual de este navegador. Esta acción no se puede deshacer.',
      'Se requiere una segunda confirmación porque esto destruirá todas las credenciales guardadas en este dispositivo. Esta acción no se puede deshacer.',
      'Confirmación final: escribe la frase exacta que aparece abajo para eliminar permanentemente la bóveda actual y comenzar de nuevo. Esta acción no se puede deshacer.'
    ],
    resetVaultPhraseLabel: 'Escribe la frase de confirmación',
    resetVaultPhrasePlaceholder: 'Escribe la frase exacta',
    resetVaultCancel: 'Cancelar',
    resetVaultContinue: 'Continuar',
    resetVaultConfirm: 'Eliminar bóveda',
    resetVaultTypingHint: 'Es obligatorio escribirla. La copia, selección y pegado están bloqueados para esta frase.'
  }
};

const emptyVault: Vault = {
  folders: [{ id: ROOT_ID, name: 'Root', icon: '🗂️', parentId: null, favorite: true }],
  credentials: [],
  sync: {
    syncStatus: 'local-only',
    syncProvider: 'manual-snapshot',
    conflictCount: 0,
    conflicts: []
  }
};

const makeId = () =>
  typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const detectLanguage = (): Language => {
  if (typeof navigator === 'undefined') {
    return 'en';
  }

  return navigator.languages.some((item) => item.toLowerCase().startsWith('es')) ? 'es' : 'en';
};

const normalizeVault = (value: Vault): Vault => {
  const folders = value.folders.length
    ? value.folders.map((folder) => ({
        ...folder,
        icon: folder.icon ?? '📁',
        favorite: folder.id === ROOT_ID ? true : folder.favorite ?? false
      }))
    : emptyVault.folders;

  if (!folders.some((folder) => folder.id === ROOT_ID)) {
    folders.unshift({ id: ROOT_ID, name: 'Root', icon: '🗂️', parentId: null, favorite: true });
  }

  return {
    folders,
    credentials: value.credentials.map((credential) => ({
      ...credential,
      icon: credential.icon ?? suggestIconFromUrl(credential.url),
      kind: credential.kind ?? 'generic',
      config: { ...getDefaultCredentialConfig(credential.kind ?? 'generic'), ...(credential.config ?? {}) },
      favorite: credential.favorite ?? false,
      history: credential.history ?? []
    })),
    sync: {
      syncStatus: value.sync?.syncStatus ?? 'local-only',
      syncProvider: value.sync?.syncProvider ?? 'manual-snapshot',
      conflictCount: value.sync?.conflictCount ?? 0,
      conflicts: value.sync?.conflicts ?? [],
      lastSnapshotAt: value.sync?.lastSnapshotAt,
      lastSyncAt: value.sync?.lastSyncAt
    }
  };
};

const isCredentialStale = (credential: VaultCredential) => {
  const pivot = credential.lastUsedAt ?? credential.updatedAt ?? credential.createdAt;
  const age = Date.now() - new Date(pivot).getTime();
  return age / (1000 * 60 * 60 * 24) >= STALE_PASSWORD_DAYS;
};

const getHostname = (value?: string) => {
  if (!value) return '';
  try {
    return new URL(value).hostname;
  } catch {
    return value;
  }
};

const suggestIconFromUrl = (value?: string) => {
  const host = getHostname(value).toLowerCase();
  if (!host) return '🌐';
  if (host.includes('github')) return '🐙';
  if (host.includes('google') || host.includes('gmail')) return '🔎';
  if (host.includes('microsoft') || host.includes('outlook')) return '🪟';
  if (host.includes('amazon')) return '📦';
  if (host.includes('stripe') || host.includes('paypal') || host.includes('bank')) return '💳';
  if (host.includes('slack') || host.includes('discord')) return '💬';
  if (host.includes('cloud') || host.includes('drive') || host.includes('dropbox')) return '☁️';
  if (host.includes('figma') || host.includes('adobe')) return '🎨';
  return '🌐';
};

const DEFAULT_ICON_CHOICES = ['📁', '🔐', '🌐', '💳', '📧', '🧾', '☁️', '💼', '💬', '🎨'];
const CREATION_ALGORITHM_OPTIONS: Array<{
  value: SupportedAsymmetricVaultAlgorithm | 'dsa';
  label: string;
  description: string;
  sizes: number[];
  disabled?: boolean;
}> = [
  { value: 'rsa-oaep', label: 'RSA-OAEP', description: 'Asymmetric encryption with OAEP padding for wrapping the vault key.', sizes: [2048, 3072, 4096] },
  { value: 'ecdh-p256', label: 'ECDH P-256', description: 'Elliptic-curve key agreement with a derived AES-GCM wrapping key.', sizes: [256] },
  { value: 'ecdh-p384', label: 'ECDH P-384', description: 'Higher-strength elliptic-curve key agreement with AES-GCM wrapping.', sizes: [384] },
  { value: 'ecdh-p521', label: 'ECDH P-521', description: 'Largest bundled curve option for hybrid vault key wrapping.', sizes: [521] },
  { value: 'dsa', label: 'DSA', description: 'Shown for reference only. DSA is a signing algorithm and is not safe for vault encryption.', sizes: [2048, 3072], disabled: true }
] as const;

const CREDENTIAL_KIND_OPTIONS: Array<{
  value: CredentialKind;
  label: string;
  addressPlaceholder: string;
  usageVariants?: Array<{ value: string; label: string }>;
}> = [
  { value: 'generic', label: 'Generic', addressPlaceholder: 'Identifier, account URL, or hostname' },
  { value: 'ssh', label: 'SSH', addressPlaceholder: 'ssh://host.example.com', usageVariants: [{ value: 'ssh', label: 'ssh' }, { value: 'scp', label: 'scp' }] },
  { value: 'http-basic', label: 'HTTP Basic', addressPlaceholder: 'https://api.example.com', usageVariants: [{ value: 'curl', label: 'curl' }, { value: 'wget', label: 'wget' }, { value: 'httpie', label: 'httpie' }] },
  { value: 'postgres', label: 'PostgreSQL', addressPlaceholder: 'postgres://db.example.com:5432/app', usageVariants: [{ value: 'psql', label: 'psql' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'mysql', label: 'MySQL', addressPlaceholder: 'mysql://db.example.com:3306/app', usageVariants: [{ value: 'mysql', label: 'mysql' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'redis', label: 'Redis', addressPlaceholder: 'redis://cache.example.com:6379', usageVariants: [{ value: 'redis-cli', label: 'redis-cli' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'mongodb', label: 'MongoDB', addressPlaceholder: 'mongodb://db.example.com:27017/app', usageVariants: [{ value: 'mongosh', label: 'mongosh' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'ftp', label: 'FTP', addressPlaceholder: 'ftp://files.example.com', usageVariants: [{ value: 'curl', label: 'curl' }, { value: 'lftp', label: 'lftp' }] },
  { value: 'smtp', label: 'SMTP', addressPlaceholder: 'smtp://mail.example.com:587', usageVariants: [{ value: 'openssl', label: 'openssl s_client' }, { value: 'swaks', label: 'swaks' }] },
  { value: 'telnet', label: 'Telnet', addressPlaceholder: 'telnet://legacy.example.com:23', usageVariants: [{ value: 'telnet', label: 'telnet' }, { value: 'nc', label: 'netcat' }] }
];

const getKindMeta = (kind: CredentialKind) =>
  CREDENTIAL_KIND_OPTIONS.find((option) => option.value === kind) ?? CREDENTIAL_KIND_OPTIONS[0];

const getDefaultCredentialConfig = (kind: CredentialKind): CredentialConnectionConfig => ({
  port:
    kind === 'ssh' ? '22' :
    kind === 'postgres' ? '5432' :
    kind === 'mysql' ? '3306' :
    kind === 'redis' ? '6379' :
    kind === 'mongodb' ? '27017' :
    kind === 'ftp' ? '21' :
    kind === 'smtp' ? '587' :
    kind === 'telnet' ? '23' :
    '',
  usageVariant: getKindMeta(kind).usageVariants?.[0]?.value ?? '',
  tls: ['postgres', 'mysql', 'mongodb', 'smtp', 'http-basic'].includes(kind),
  protocol: kind === 'http-basic' ? 'https' : kind === 'ftp' ? 'ftp' : ''
});

const makeHistoryEntry = (
  credential: Pick<VaultCredential, 'name' | 'username' | 'password' | 'url' | 'notes' | 'folderId'>,
  action: CredentialHistoryEntry['action'],
  timestamp = new Date().toISOString()
): CredentialHistoryEntry => ({
  id: makeId(),
  timestamp,
  action,
  name: credential.name,
  username: credential.username,
  password: credential.password,
  url: credential.url,
  notes: credential.notes,
  folderId: credential.folderId
});

const buildUsageExample = (credential: VaultCredential) => {
  const kind = credential.kind ?? 'generic';
  const config = credential.config ?? {};
  const host = config.host ?? getHostname(credential.url) ?? 'host.example.com';
  const port = config.port ? ` -p ${config.port}` : '';
  const rawPort = config.port ? `:${config.port}` : '';
  const path = config.path ?? '/';
  const database = config.database ?? 'app';
  const variant = config.usageVariant ?? getKindMeta(kind).usageVariants?.[0]?.value ?? '';

  switch (kind) {
    case 'ssh':
      return variant === 'scp'
        ? `scp${port} ./file ${credential.username}@${host}:${path}`
        : `ssh${port} ${credential.username}@${host}`;
    case 'http-basic':
      return variant === 'wget'
        ? `wget --user='${credential.username}' --password='${credential.password}' '${credential.url ?? `${config.protocol || 'https'}://${host}${path}`}'`
        : variant === 'httpie'
          ? `http -a ${credential.username}:${credential.password} GET '${credential.url ?? `${config.protocol || 'https'}://${host}${path}`}'`
          : `curl -u '${credential.username}:${credential.password}' '${credential.url ?? `${config.protocol || 'https'}://${host}${path}`}'`;
    case 'postgres':
      return variant === 'uri'
        ? `postgresql://${credential.username}:${credential.password}@${host}${rawPort}/${database}${config.tls ? '?sslmode=require' : ''}`
        : `PGPASSWORD='${credential.password}' psql -h ${host}${config.port ? ` -p ${config.port}` : ''} -U ${credential.username} -d ${database}`;
    case 'mysql':
      return variant === 'uri'
        ? `mysql://${credential.username}:${credential.password}@${host}${rawPort}/${database}`
        : `mysql -h ${host}${config.port ? ` -P ${config.port}` : ''} -u ${credential.username} -p'${credential.password}' ${database}`;
    case 'redis':
      return variant === 'uri'
        ? `redis://:${credential.password}@${host}${rawPort}`
        : `redis-cli -h ${host}${config.port ? ` -p ${config.port}` : ''} -a '${credential.password}'`;
    case 'mongodb':
      return variant === 'uri'
        ? `mongodb://${credential.username}:${credential.password}@${host}${rawPort}/${database}`
        : `mongosh "mongodb://${credential.username}:${credential.password}@${host}${rawPort}/${database}"`;
    case 'ftp':
      return variant === 'lftp'
        ? `lftp -u '${credential.username}','${credential.password}' ${host}`
        : `curl --user '${credential.username}:${credential.password}' '${credential.url ?? `ftp://${host}${path}`}'`;
    case 'smtp':
      return variant === 'swaks'
        ? `swaks --server ${host}${config.port ? ` --port ${config.port}` : ''} --auth LOGIN --auth-user '${credential.username}' --auth-password '${credential.password}'`
        : `openssl s_client -starttls smtp -connect ${host}${rawPort || ':587'}`;
    case 'telnet':
      return variant === 'nc'
        ? `nc ${host}${config.port ? ` ${config.port}` : ''}`
        : `telnet ${host}${config.port ? ` ${config.port}` : ''}`;
    default:
      return '';
  }
};

export default function App() {
  const [passphrase, setPassphrase] = useState('');
  const [vaultSession, setVaultSession] = useState<AsymmetricVaultSession | null>(null);
  const [vault, setVault] = useState<Vault>(emptyVault);
  const [hasStoredVault, setHasStoredVault] = useState(() => Boolean(localStorage.getItem(STORAGE_KEY)));
  const [authenticated, setAuthenticated] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState(ROOT_ID);
  const [error, setError] = useState<string | null>(null);
  const [copyHint, setCopyHint] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showPasswordGenerator, setShowPasswordGenerator] = useState(false);
  const [generatorOptions, setGeneratorOptions] = useState<PasswordOptions>({
    length: 16,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: true,
    excludeSimilar: false,
    excludeAmbiguous: false
  });
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [passwordStrength, setPasswordStrength] = useState<PasswordStrength | null>(null);
  const [vaultAlgorithm, setVaultAlgorithm] = useState<SupportedAsymmetricVaultAlgorithm | 'dsa'>('rsa-oaep');
  const [vaultKeySize, setVaultKeySize] = useState(3072);
  const [showSharingModal, setShowSharingModal] = useState(false);
  const [selectedCredentialsForSharing, setSelectedCredentialsForSharing] = useState<string[]>([]);
  const [recipientPublicKey, setRecipientPublicKey] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPayload, setImportPayload] = useState('');
  const [showRotationWizard, setShowRotationWizard] = useState(false);
  const [rotationCredentialId, setRotationCredentialId] = useState('');
  const [rotationPassword, setRotationPassword] = useState('');
  const [showVaultSnapshotModal, setShowVaultSnapshotModal] = useState(false);
  const [vaultSnapshotPayload, setVaultSnapshotPayload] = useState('');
  const [vaultSnapshotMode, setVaultSnapshotMode] = useState<'replace' | 'merge'>('replace');
  const [vaultSnapshotIncludeKeyParams, setVaultSnapshotIncludeKeyParams] = useState(true);
  const [vaultSnapshotImportAlgorithm, setVaultSnapshotImportAlgorithm] = useState<SupportedAsymmetricVaultAlgorithm | 'dsa'>('rsa-oaep');
  const [vaultSnapshotImportKeySize, setVaultSnapshotImportKeySize] = useState(3072);
  const [rsaKeypair, setRsaKeypair] = useState<{ publicKey: CryptoKey; privateKey: CryptoKey } | null>(null);
  const [publicKeyString, setPublicKeyString] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => (localStorage.getItem(THEME_KEY) as ThemeMode) || 'system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(LANGUAGE_KEY) as Language) || detectLanguage());
  const [folderDialog, setFolderDialog] = useState<FolderDialogState>({ open: false, mode: 'create', value: '' });
  const [historyDialog, setHistoryDialog] = useState<HistoryDialogState>({ open: false });
  const [propertiesDialog, setPropertiesDialog] = useState<PropertiesDialogState>({ open: false });
  const [credentialRenameDialog, setCredentialRenameDialog] = useState<CredentialRenameDialogState>({ open: false, value: '' });
  const [vaultResetDialog, setVaultResetDialog] = useState<VaultResetDialogState>({ open: false, step: 1, phrase: '' });
  const [edgeBounce, setEdgeBounce] = useState<'top' | 'bottom' | null>(null);
  const [selectedFolderCardIds, setSelectedFolderCardIds] = useState<string[]>([]);
  const [selectedCredentialIds, setSelectedCredentialIds] = useState<string[]>([]);
  const [highlightedCredentialId, setHighlightedCredentialId] = useState<string | null>(null);
  const [showSyncCenter, setShowSyncCenter] = useState(false);
  const [showConflictCenter, setShowConflictCenter] = useState(false);
  const [composerPassword, setComposerPassword] = useState('');
  const [composerCredentialKind, setComposerCredentialKind] = useState<CredentialKind>('generic');
  const [composerConnectionConfig, setComposerConnectionConfig] = useState<CredentialConnectionConfig>(getDefaultCredentialConfig('generic'));
  const [passwordGeneratorTarget, setPasswordGeneratorTarget] = useState<PasswordGeneratorTarget>('clipboard');
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [showExtensionInstall, setShowExtensionInstall] = useState(false);
  const [showPropertiesPassword, setShowPropertiesPassword] = useState(false);
  const [showLoginPassphrase, setShowLoginPassphrase] = useState(false);
  const [showLoginRestoreModal, setShowLoginRestoreModal] = useState(false);
  const [restoreSources, setRestoreSources] = useState<RestoreSourceState[]>([]);
  const [restoreMergeWithCurrentVault, setRestoreMergeWithCurrentVault] = useState(true);
  const [restoreMergeStrategy, setRestoreMergeStrategy] = useState<'manual' | 'keep-current' | 'use-incoming'>('manual');
  const [restoreCurrentVaultPassphrase, setRestoreCurrentVaultPassphrase] = useState('');
  const [restoreKeepSourceProtection, setRestoreKeepSourceProtection] = useState(false);
  const [restoreOutputPassphrase, setRestoreOutputPassphrase] = useState('');
  const [restoreOutputAlgorithm, setRestoreOutputAlgorithm] = useState<SupportedAsymmetricVaultAlgorithm | 'dsa'>('rsa-oaep');
  const [restoreOutputKeySize, setRestoreOutputKeySize] = useState(3072);
  const [restoreOverwriteDialog, setRestoreOverwriteDialog] = useState<RestoreOverwriteDialogState>({ open: false, step: 1, phrase: '' });
  const [failedUnlockAttempts, setFailedUnlockAttempts] = useState(() => {
    try {
      const stored = localStorage.getItem(AUTH_GUARD_KEY);
      if (!stored) return 0;
      const parsed = JSON.parse(stored) as StoredAuthGuard;
      return Number.isFinite(parsed.failedUnlockAttempts) ? parsed.failedUnlockAttempts : 0;
    } catch {
      return 0;
    }
  });
  const [authBackoffUntil, setAuthBackoffUntil] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem(AUTH_GUARD_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as StoredAuthGuard;
      return typeof parsed.authBackoffUntil === 'number' ? parsed.authBackoffUntil : null;
    } catch {
      return null;
    }
  });
  const [authBackoffRemainingMs, setAuthBackoffRemainingMs] = useState(0);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const t = messages[language];
  const authActionLabel = hasStoredVault ? t.unlock : t.createVault;
  const selectedAlgorithmOption = CREATION_ALGORITHM_OPTIONS.find((option) => option.value === vaultAlgorithm) ?? CREATION_ALGORITHM_OPTIONS[0];
  const availableVaultKeySizes = selectedAlgorithmOption.sizes;
  const selectedSnapshotImportAlgorithmOption = CREATION_ALGORITHM_OPTIONS.find((option) => option.value === vaultSnapshotImportAlgorithm) ?? CREATION_ALGORITHM_OPTIONS[0];
  const availableSnapshotImportKeySizes = selectedSnapshotImportAlgorithmOption.sizes;
  const availableRestoreKeySizes = (CREATION_ALGORITHM_OPTIONS.find((option) => option.value === restoreOutputAlgorithm) ?? CREATION_ALGORITHM_OPTIONS[0]).sizes;

  const resetRestoreState = useCallback(() => {
    setShowLoginRestoreModal(false);
    setRestoreSources([]);
    setRestoreMergeWithCurrentVault(true);
    setRestoreMergeStrategy('manual');
    setRestoreCurrentVaultPassphrase('');
    setRestoreKeepSourceProtection(false);
    setRestoreOutputPassphrase('');
    setRestoreOutputAlgorithm('rsa-oaep');
    setRestoreOutputKeySize(3072);
    setRestoreOverwriteDialog({ open: false, step: 1, phrase: '' });
  }, []);

  const bootstrapSharingKeypair = useCallback(async () => {
    const keypair = await generateRSAKeypair();
    setRsaKeypair(keypair);
    setPublicKeyString(await exportPublicKey(keypair.publicKey));
  }, []);

  const unlockStoredVaultPayload = useCallback(async (
    payload: string,
    unlockPassphrase: string,
    fallbackConfig?: { algorithm: SupportedAsymmetricVaultAlgorithm; keySize: number }
  ) => {
    if (isAsymmetricVaultPayload(payload)) {
      const unlocked = await unlockAsymmetricVault(payload, unlockPassphrase, fallbackConfig);
      return {
        vault: normalizeVault(unlocked.vault),
        session: unlocked.session
      };
    }

    const derived = await deriveKey(unlockPassphrase);
    const decrypted = await decryptVault(payload, derived);
    const normalized = normalizeVault(decrypted);
    const migrated = await createAsymmetricVault(
      normalized,
      unlockPassphrase,
      { algorithm: 'rsa-oaep', keySize: 3072 }
    );

    return {
      vault: normalized,
      session: migrated.session
    };
  }, []);

  const mergeVaultCollections = useCallback((
    baseVault: Vault,
    incomingVaults: Vault[],
    strategy: 'manual' | 'keep-current' | 'use-incoming'
  ) => {
    let nextVault = normalizeVault(baseVault);
    const conflicts: SyncConflict[] = [];
    const now = new Date().toISOString();

    incomingVaults.forEach((incomingVault) => {
      const normalizedIncoming = normalizeVault(incomingVault);
      const folderIdMap = new Map<string, string>([[ROOT_ID, ROOT_ID]]);
      const remappedFolders = normalizedIncoming.folders
        .filter((folder) => folder.id !== ROOT_ID)
        .map((folder) => {
          const nextId = makeId();
          folderIdMap.set(folder.id, nextId);
          return { ...folder, id: nextId };
        })
        .map((folder) => ({
          ...folder,
          parentId: folder.parentId ? folderIdMap.get(folder.parentId) ?? ROOT_ID : ROOT_ID
        }));

      nextVault = {
        ...nextVault,
        folders: [...nextVault.folders, ...remappedFolders]
      };

      normalizedIncoming.credentials.forEach((credential) => {
        const incomingCredential: VaultCredential = {
          ...credential,
          id: makeId(),
          folderId: folderIdMap.get(credential.folderId) ?? ROOT_ID,
          history: credential.history ?? []
        };

        const existing = nextVault.credentials.find((item) =>
          item.username === incomingCredential.username &&
          getHostname(item.url) === getHostname(incomingCredential.url)
        );

        if (!existing) {
          nextVault = {
            ...nextVault,
            credentials: [...nextVault.credentials, incomingCredential]
          };
          return;
        }

        if (strategy === 'keep-current') {
          return;
        }

        if (strategy === 'use-incoming') {
          nextVault = {
            ...nextVault,
            credentials: [
              ...nextVault.credentials.filter((item) => item.id !== existing.id),
              {
                ...incomingCredential,
                updatedAt: now
              }
            ]
          };
          return;
        }

        conflicts.push({
          id: makeId(),
          existingCredentialId: existing.id,
          incomingCredentialId: incomingCredential.id,
          username: incomingCredential.username,
          hostname: getHostname(incomingCredential.url),
          existingName: existing.name,
          incomingName: incomingCredential.name,
          existingUpdatedAt: existing.updatedAt,
          incomingUpdatedAt: incomingCredential.updatedAt
        });
        nextVault = {
          ...nextVault,
          credentials: [...nextVault.credentials, incomingCredential]
        };
      });
    });

    return normalizeVault({
      ...nextVault,
      sync: {
        ...nextVault.sync,
        syncStatus: incomingVaults.length ? 'snapshot-merged' : nextVault.sync?.syncStatus ?? 'local-only',
        syncProvider: 'manual-snapshot',
        conflictCount: conflicts.length,
        conflicts,
        lastSyncAt: now,
        lastSnapshotAt: nextVault.sync?.lastSnapshotAt ?? now
      }
    });
  }, []);

  const touchCredential = useCallback((credentialId: string) => {
    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === credentialId
          ? { ...credential, lastUsedAt: now, updatedAt: now }
          : credential
      )
    }));
  }, []);

  const credentialCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    vault.credentials.forEach((credential) => {
      counts[credential.folderId] = (counts[credential.folderId] ?? 0) + 1;
    });
    return counts;
  }, [vault.credentials]);

  const currentFolder = useMemo(
    () => vault.folders.find((folder) => folder.id === selectedFolderId) ?? vault.folders[0],
    [selectedFolderId, vault.folders]
  );

  const childFolders = useMemo(
    () => vault.folders.filter((folder) => folder.parentId === selectedFolderId),
    [selectedFolderId, vault.folders]
  );

  const credentialsInFolder = useMemo(
    () => vault.credentials.filter((credential) => credential.folderId === selectedFolderId),
    [selectedFolderId, vault.credentials]
  );

  const getFolderPath = useCallback((folderId: string) => {
    const path: Folder[] = [];
    let currentId: string | null = folderId;
    while (currentId) {
      const folder = vault.folders.find((item) => item.id === currentId);
      if (!folder) break;
      path.unshift(folder);
      currentId = folder.parentId;
    }
    return path;
  }, [vault.folders]);

  const visibleFolders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const folders = query
      ? childFolders.filter((folder) => folder.name.toLowerCase().includes(query))
      : childFolders;
    return [...folders].sort((left, right) => left.name.localeCompare(right.name));
  }, [childFolders, searchQuery]);

  const visibleCredentials = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? credentialsInFolder.filter((credential) =>
          [credential.name, credential.username, credential.url ?? '']
            .join(' ')
            .toLowerCase()
            .includes(query)
        )
      : credentialsInFolder;

    return [...filtered].sort((left, right) => {
      const multiplier = sortOrder === 'asc' ? 1 : -1;
      const leftValue =
        sortField === 'name'
          ? left.name.toLowerCase()
          : new Date(sortField === 'created' ? left.createdAt : left.updatedAt).getTime();
      const rightValue =
        sortField === 'name'
          ? right.name.toLowerCase()
          : new Date(sortField === 'created' ? right.createdAt : right.updatedAt).getTime();
      if (leftValue < rightValue) return -1 * multiplier;
      if (leftValue > rightValue) return 1 * multiplier;
      return 0;
    });
  }, [credentialsInFolder, searchQuery, sortField, sortOrder]);

  const identityStats = useMemo(() => {
    const stats: Record<string, { type: 'email' | 'username'; count: number }> = {};
    credentialsInFolder.forEach((credential) => {
      const keyName = credential.username;
      if (!stats[keyName]) {
        stats[keyName] = {
          type: keyName.includes('@') ? 'email' : 'username',
          count: 0
        };
      }
      stats[keyName].count += 1;
    });

    return Object.entries(stats)
      .map(([identity, value]) => ({ identity, ...value }))
      .sort((left, right) => right.count - left.count);
  }, [credentialsInFolder]);

  const duplicatePasswords = useMemo(() => findDuplicatePasswords(credentialsInFolder), [credentialsInFolder]);
  const favoriteFolders = useMemo(
    () => vault.folders.filter((folder) => folder.favorite && folder.id !== ROOT_ID),
    [vault.folders]
  );
  const favoriteCredentials = useMemo(
    () => vault.credentials.filter((credential) => credential.favorite),
    [vault.credentials]
  );
  const favoritesCount = useMemo(
    () =>
      vault.folders.filter((folder) => folder.favorite).length +
      vault.credentials.filter((credential) => credential.favorite).length,
    [vault.credentials, vault.folders]
  );
  const staleCount = useMemo(
    () => vault.credentials.filter((credential) => isCredentialStale(credential)).length,
    [vault.credentials]
  );
  const rotationCandidates = useMemo(
    () => vault.credentials.filter((credential) => credential.url || credential.name),
    [vault.credentials]
  );
  const activeHistoryCredential = useMemo(
    () => vault.credentials.find((credential) => credential.id === historyDialog.credentialId) ?? null,
    [historyDialog.credentialId, vault.credentials]
  );
  const activePropertiesFolder = useMemo(
    () => propertiesDialog.open && propertiesDialog.type === 'folder'
      ? vault.folders.find((folder) => folder.id === propertiesDialog.folderId) ?? null
      : null,
    [propertiesDialog, vault.folders]
  );
  const activePropertiesCredential = useMemo(
    () => propertiesDialog.open && propertiesDialog.type === 'credential'
      ? vault.credentials.find((credential) => credential.id === propertiesDialog.credentialId) ?? null
      : null,
    [propertiesDialog, vault.credentials]
  );
  const activeRenameCredential = useMemo(
    () => vault.credentials.find((credential) => credential.id === credentialRenameDialog.credentialId) ?? null,
    [credentialRenameDialog.credentialId, vault.credentials]
  );
  const selectedHistoryVersion = useMemo(
    () => activeHistoryCredential?.history?.find((entry) => entry.id === historyDialog.versionId) ?? activeHistoryCredential?.history?.[0] ?? null,
    [activeHistoryCredential, historyDialog.versionId]
  );
  const syncConflicts = useMemo(() => vault.sync?.conflicts ?? [], [vault.sync?.conflicts]);
  const composerKindMeta = useMemo(() => getKindMeta(composerCredentialKind), [composerCredentialKind]);
  const folderPropertyStats = useMemo(() => {
    if (!activePropertiesFolder) return null;
    return {
      childFolderCount: vault.folders.filter((folder) => folder.parentId === activePropertiesFolder.id).length,
      credentialCount: vault.credentials.filter((credential) => credential.folderId === activePropertiesFolder.id).length
    };
  }, [activePropertiesFolder, vault.credentials, vault.folders]);
  const iconChoices = useMemo(
    () => Array.from(new Set([
      ...DEFAULT_ICON_CHOICES,
      ...vault.credentials.map((credential) => suggestIconFromUrl(credential.url))
    ])),
    [vault.credentials]
  );
  const activePropertiesKindMeta = useMemo(
    () => getKindMeta(activePropertiesCredential?.kind ?? 'generic'),
    [activePropertiesCredential?.kind]
  );
  const activeUsageExample = useMemo(
    () => activePropertiesCredential ? buildUsageExample(activePropertiesCredential) : '',
    [activePropertiesCredential]
  );
  const activeRotationCredential = useMemo(
    () => rotationCandidates.find((credential) => credential.id === rotationCredentialId) ?? rotationCandidates[0] ?? null,
    [rotationCandidates, rotationCredentialId]
  );
  const rotationSteps = useMemo(() => {
    if (!activeRotationCredential) return [];
    const hostname = getHostname(activeRotationCredential.url);
    let pathHint = 'the account security or password settings page';
    if (activeRotationCredential.url) {
      try {
        const parsed = new URL(activeRotationCredential.url);
        pathHint = parsed.pathname && parsed.pathname !== '/' ? `${hostname}${parsed.pathname}` : hostname;
      } catch {
        pathHint = hostname;
      }
    }

    return [
      `Open ${hostname} and sign in as ${activeRotationCredential.username}.`,
      `Navigate to ${pathHint} and locate the password or security section.`,
      'Generate a new strong password and update any recovery or MFA prompts while you are there.',
      'Save the new password back into Noir Guard and verify the account works before closing the session.'
];

const CREDENTIAL_KIND_OPTIONS: Array<{
  value: CredentialKind;
  label: string;
  addressPlaceholder: string;
  usageVariants?: Array<{ value: string; label: string }>;
}> = [
  { value: 'generic', label: 'Generic', addressPlaceholder: 'Identifier, account URL, or hostname' },
  { value: 'ssh', label: 'SSH', addressPlaceholder: 'ssh://host.example.com', usageVariants: [{ value: 'ssh', label: 'ssh' }, { value: 'scp', label: 'scp' }] },
  { value: 'http-basic', label: 'HTTP Basic', addressPlaceholder: 'https://api.example.com', usageVariants: [{ value: 'curl', label: 'curl' }, { value: 'wget', label: 'wget' }, { value: 'httpie', label: 'httpie' }] },
  { value: 'postgres', label: 'PostgreSQL', addressPlaceholder: 'postgres://db.example.com:5432/app', usageVariants: [{ value: 'psql', label: 'psql' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'mysql', label: 'MySQL', addressPlaceholder: 'mysql://db.example.com:3306/app', usageVariants: [{ value: 'mysql', label: 'mysql' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'redis', label: 'Redis', addressPlaceholder: 'redis://cache.example.com:6379', usageVariants: [{ value: 'redis-cli', label: 'redis-cli' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'mongodb', label: 'MongoDB', addressPlaceholder: 'mongodb://db.example.com:27017/app', usageVariants: [{ value: 'mongosh', label: 'mongosh' }, { value: 'uri', label: 'Connection URI' }] },
  { value: 'ftp', label: 'FTP', addressPlaceholder: 'ftp://files.example.com', usageVariants: [{ value: 'curl', label: 'curl' }, { value: 'lftp', label: 'lftp' }] },
  { value: 'smtp', label: 'SMTP', addressPlaceholder: 'smtp://mail.example.com:587', usageVariants: [{ value: 'openssl', label: 'openssl s_client' }, { value: 'swaks', label: 'swaks' }] },
  { value: 'telnet', label: 'Telnet', addressPlaceholder: 'telnet://legacy.example.com:23', usageVariants: [{ value: 'telnet', label: 'telnet' }, { value: 'nc', label: 'netcat' }] }
];

const getKindMeta = (kind: CredentialKind) =>
  CREDENTIAL_KIND_OPTIONS.find((option) => option.value === kind) ?? CREDENTIAL_KIND_OPTIONS[0];

const getDefaultCredentialConfig = (kind: CredentialKind): CredentialConnectionConfig => ({
  port:
    kind === 'ssh' ? '22' :
    kind === 'postgres' ? '5432' :
    kind === 'mysql' ? '3306' :
    kind === 'redis' ? '6379' :
    kind === 'mongodb' ? '27017' :
    kind === 'ftp' ? '21' :
    kind === 'smtp' ? '587' :
    kind === 'telnet' ? '23' :
    '',
  usageVariant: getKindMeta(kind).usageVariants?.[0]?.value ?? '',
  tls: ['postgres', 'mysql', 'mongodb', 'smtp', 'http-basic'].includes(kind),
  protocol: kind === 'http-basic' ? 'https' : kind === 'ftp' ? 'ftp' : ''
});
  }, [activeRotationCredential]);

  useEffect(() => {
    if (!rotationCredentialId && rotationCandidates[0]) {
      setRotationCredentialId(rotationCandidates[0].id);
    }
  }, [rotationCandidates, rotationCredentialId]);

  useEffect(() => {
    if (!historyDialog.open) return;
    if (activeHistoryCredential?.history?.[0] && !historyDialog.versionId) {
      setHistoryDialog((current) => ({ ...current, versionId: activeHistoryCredential.history?.[0]?.id }));
    }
  }, [activeHistoryCredential, historyDialog.open, historyDialog.versionId]);

  useEffect(() => {
    if (!vault.folders.some((folder) => folder.id === selectedFolderId)) {
      setSelectedFolderId(ROOT_ID);
    }
  }, [selectedFolderId, vault.folders]);

  useEffect(() => {
    setComposerConnectionConfig((current) => ({
      ...getDefaultCredentialConfig(composerCredentialKind),
      ...current,
      usageVariant: getDefaultCredentialConfig(composerCredentialKind).usageVariant
    }));
  }, [composerCredentialKind]);

  useEffect(() => {
    setSelectedFolderCardIds([]);
    setSelectedCredentialIds([]);
  }, [selectedFolderId]);

  useEffect(() => {
    if (!highlightedCredentialId) return;
    const timeoutId = window.setTimeout(() => setHighlightedCredentialId(null), 2200);
    return () => window.clearTimeout(timeoutId);
  }, [highlightedCredentialId]);

  useEffect(() => {
    if (!propertiesDialog.open) {
      setShowPropertiesPassword(false);
    }
  }, [propertiesDialog.open]);

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const updateInstalledState = () => {
      setIsAppInstalled(Boolean(media?.matches) || window.matchMedia?.('(display-mode: fullscreen)').matches === true);
    };
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };
    updateInstalledState();
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', updateInstalledState);
    media?.addEventListener?.('change', updateInstalledState);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', updateInstalledState);
      media?.removeEventListener?.('change', updateInstalledState);
    };
  }, []);

  useEffect(() => {
    if (showPasswordGenerator) {
      const nextPassword = generatePassword(generatorOptions);
      setGeneratedPassword(nextPassword);
      setPasswordStrength(evaluatePassword(nextPassword));
    }
  }, [showPasswordGenerator]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      setResolvedTheme(themeMode === 'dark' ? 'dark' : 'light');
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = () => setResolvedTheme(themeMode === 'system' ? getSystemTheme() : themeMode);
    updateTheme();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', updateTheme);
      return () => media.removeEventListener('change', updateTheme);
    }

    media.addListener(updateTheme);
    return () => media.removeListener(updateTheme);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    document.documentElement.dataset.themeMode = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    const payload: StoredAuthGuard = {
      failedUnlockAttempts,
      authBackoffUntil
    };
    localStorage.setItem(AUTH_GUARD_KEY, JSON.stringify(payload));
  }, [failedUnlockAttempts, authBackoffUntil]);

  useEffect(() => {
    if (!authBackoffUntil) {
      setAuthBackoffRemainingMs(0);
      return;
    }

    const updateRemaining = () => {
      const remaining = Math.max(0, authBackoffUntil - Date.now());
      setAuthBackoffRemainingMs(remaining);
      if (remaining === 0) {
        setAuthBackoffUntil(null);
      }
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(intervalId);
  }, [authBackoffUntil]);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setContextMenu(null);
    };
    const handleScroll = () => {
      setContextMenu(null);
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }

      const scrollTop = window.scrollY;
      const viewportHeight = window.innerHeight;
      const scrollHeight = document.documentElement.scrollHeight;
      const atTop = scrollTop <= 4;
      const atBottom = scrollTop + viewportHeight >= scrollHeight - 4;

      if (atTop) {
        setEdgeBounce('top');
      } else if (atBottom) {
        setEdgeBounce('bottom');
      }

      scrollTimerRef.current = window.setTimeout(() => setEdgeBounce(null), 450);
    };

    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const lockVault = useCallback((message?: string) => {
    setAuthenticated(false);
    setVault(emptyVault);
    setVaultSession(null);
    setRsaKeypair(null);
    setPublicKeyString('');
    setPassphrase('');
    setSelectedFolderId(ROOT_ID);
    setSearchQuery('');
    setSelectedFolderCardIds([]);
    setSelectedCredentialIds([]);
    setHighlightedCredentialId(null);
    setContextMenu(null);
    setShowSharingModal(false);
    setShowImportModal(false);
    setShowRotationWizard(false);
    setShowVaultSnapshotModal(false);
    setShowSyncCenter(false);
    setShowConflictCenter(false);
    setShowExtensionInstall(false);
    setShowPasswordGenerator(false);
    setPropertiesDialog({ open: false });
    setHistoryDialog({ open: false });
    setFolderDialog({ open: false, mode: 'create', value: '' });
    setCredentialRenameDialog({ open: false, value: '' });
    setShowPropertiesPassword(false);
    setError(message ?? null);
    setHasStoredVault(Boolean(localStorage.getItem(STORAGE_KEY)));
  }, []);

  useEffect(() => {
    if (!authenticated || !AUTO_LOCK_ON_BLUR) return;

    const autoLock = () => lockVault(t.autoLocked);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        autoLock();
      }
    };

    window.addEventListener('blur', autoLock);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', autoLock);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authenticated, lockVault, t.autoLocked]);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      if (!authenticated) return;
      const target = event.target as HTMLElement | null;
      const isTypingTarget = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (isTypingTarget || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '/') {
        event.preventDefault();
        (document.querySelector('[aria-label="Search credentials"]') as HTMLInputElement | null)?.focus();
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (event.key.toLowerCase() === 'g') {
        event.preventDefault();
        setPasswordGeneratorTarget('clipboard');
        setShowPasswordGenerator(true);
      } else if (event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setShowVaultSnapshotModal(true);
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        setShowRotationWizard(true);
      }
    };

    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [authenticated]);

  useEffect(() => {
    if (!availableVaultKeySizes.some((size) => size === vaultKeySize)) {
      setVaultKeySize(availableVaultKeySizes[0]);
    }
  }, [availableVaultKeySizes, vaultKeySize]);

  useEffect(() => {
    if (!availableRestoreKeySizes.some((size) => size === restoreOutputKeySize)) {
      setRestoreOutputKeySize(availableRestoreKeySizes[0]);
    }
  }, [availableRestoreKeySizes, restoreOutputKeySize]);

  useEffect(() => {
    if (!availableSnapshotImportKeySizes.some((size) => size === vaultSnapshotImportKeySize)) {
      setVaultSnapshotImportKeySize(availableSnapshotImportKeySizes[0]);
    }
  }, [availableSnapshotImportKeySizes, vaultSnapshotImportKeySize]);

  const persistVault = useCallback(
    async (nextVault: Vault) => {
      if (!vaultSession) return;
      try {
        const payload = await persistAsymmetricVault(nextVault, vaultSession);
        localStorage.setItem(STORAGE_KEY, payload);
        setHasStoredVault(true);
      } catch (persistError) {
        console.error(persistError);
        setError('Unable to persist vault.');
      }
    },
    [vaultSession]
  );

  useEffect(() => {
    if (authenticated && vaultSession) {
      persistVault(vault);
    }
  }, [authenticated, vaultSession, persistVault, vault]);

  const handleExtensionRequest = useCallback(async (request: { action: string; requestId: string; domain?: string; credentialId?: string }) => {
    if (!authenticated || !vaultSession?.vaultKey) {
      window.postMessage(
        {
          type: 'EXTENSION_RESPONSE',
          requestId: request.requestId,
          error: 'Vault not unlocked'
        },
        window.location.origin
      );
      return;
    }

    try {
      if (request.action === 'getCredentialsForDomain') {
        const credentials = vault.credentials.filter((credential) => credential.url && getHostname(credential.url) === request.domain);
        window.postMessage(
          {
            type: 'EXTENSION_RESPONSE',
            requestId: request.requestId,
            credentials: credentials.map((credential) => ({
              id: credential.id,
              name: credential.name,
              username: credential.username,
              url: credential.url
            }))
          },
          window.location.origin
        );
        return;
      }

      if (request.action === 'getCredential') {
        const credential = vault.credentials.find((item) => item.id === request.credentialId);
        if (!credential) {
          window.postMessage(
            { type: 'EXTENSION_RESPONSE', requestId: request.requestId, error: 'Credential not found' },
            window.location.origin
          );
          return;
        }

        touchCredential(credential.id);
        window.postMessage(
          {
            type: 'EXTENSION_RESPONSE',
            requestId: request.requestId,
            credential: {
              username: credential.username,
              password: credential.password
            }
          },
          window.location.origin
        );
        return;
      }

      window.postMessage(
        {
          type: 'EXTENSION_RESPONSE',
          requestId: request.requestId,
          error: 'Unknown action'
        },
        window.location.origin
      );
    } catch (extensionError) {
      window.postMessage(
        {
          type: 'EXTENSION_RESPONSE',
          requestId: request.requestId,
          error: extensionError instanceof Error ? extensionError.message : 'Unknown error'
        },
        window.location.origin
      );
    }
  }, [authenticated, touchCredential, vault.credentials, vaultSession?.vaultKey]);

  useEffect(() => {
    const handleExtensionMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data.type === 'EXTENSION_REQUEST') handleExtensionRequest(event.data);
    };

    window.addEventListener('message', handleExtensionMessage);
    return () => window.removeEventListener('message', handleExtensionMessage);
  }, [handleExtensionRequest]);

  const handleAuth = async () => {
    if (hasStoredVault && authBackoffUntil && authBackoffUntil > Date.now()) {
      setError(t.authBackoff);
      return;
    }

    setError(null);

    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        if (vaultAlgorithm === 'dsa') {
          setError('DSA is not available for vault encryption. Choose RSA-OAEP or ECDH.');
          return;
        }
        const created = await createAsymmetricVault(
          emptyVault,
          passphrase,
          { algorithm: vaultAlgorithm, keySize: vaultKeySize }
        );
        localStorage.setItem(STORAGE_KEY, created.payload);
        setHasStoredVault(true);
        setVault(emptyVault);
        setVaultSession(created.session);
        setAuthenticated(true);
        setFailedUnlockAttempts(0);
        setAuthBackoffUntil(null);
      } else {
        const unlocked = await unlockStoredVaultPayload(stored, passphrase);
        if (!isAsymmetricVaultPayload(stored)) {
          const migrated = await createAsymmetricVault(
            unlocked.vault,
            passphrase,
            { algorithm: 'rsa-oaep', keySize: 3072 }
          );
          localStorage.setItem(STORAGE_KEY, migrated.payload);
          setHasStoredVault(true);
          setVault(unlocked.vault);
          setVaultSession(migrated.session);
        } else {
          setVault(unlocked.vault);
          setVaultSession(unlocked.session);
        }
        setAuthenticated(true);
        setFailedUnlockAttempts(0);
        setAuthBackoffUntil(null);
      }

      await bootstrapSharingKeypair();
    } catch (authError) {
      console.error(authError);
      if (hasStoredVault) {
        const nextAttemptCount = failedUnlockAttempts + 1;
        const attemptsBeforeBackoff = Math.max(0, 3 - nextAttemptCount);
        setFailedUnlockAttempts(nextAttemptCount);
        if (nextAttemptCount > 3) {
          const delay = Math.min(MAX_AUTH_BACKOFF_MS, INITIAL_AUTH_BACKOFF_MS * (2 ** (nextAttemptCount - 4)));
          setAuthBackoffUntil(Date.now() + delay);
        }
        setError(
          attemptsBeforeBackoff > 0
            ? `Unable to unlock vault. Check passphrase and try again. ${attemptsBeforeBackoff} attempt${attemptsBeforeBackoff === 1 ? '' : 's'} remain before exponential backoff starts.`
            : 'Unable to unlock vault. Check passphrase and try again. Exponential backoff protection is now active.'
        );
        return;
      }
      setError(`Unable to ${hasStoredVault ? 'unlock vault' : 'create vault'}. Check passphrase and try again.`);
    }
  };

  const closeVaultResetDialog = () => {
    setVaultResetDialog({ open: false, step: 1, phrase: '' });
  };

  const closeRestoreOverwriteDialog = () => {
    setRestoreOverwriteDialog({ open: false, step: 1, phrase: '' });
  };

  const advanceVaultResetDialog = () => {
    setError(null);
    setVaultResetDialog((current) => ({
      ...current,
      open: true,
      step: current.step === 1 ? 2 : 3
    }));
  };

  const resetVaultFromLogin = () => {
    if (vaultResetDialog.step < 3) {
      advanceVaultResetDialog();
      return;
    }

    if (vaultResetDialog.phrase.trim() !== 'the matrix has you') {
      setError('Type "the matrix has you" exactly to delete the vault.');
      return;
    }

    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(AUTH_GUARD_KEY);
    setVault(emptyVault);
    setVaultSession(null);
    setFailedUnlockAttempts(0);
    setAuthBackoffUntil(null);
    setHasStoredVault(false);
    setAuthenticated(false);
    setPassphrase('');
    setSelectedFolderId(ROOT_ID);
    setSearchQuery('');
    setSelectedCredentialIds([]);
    setHighlightedCredentialId(null);
    setContextMenu(null);
    setHistoryDialog({ open: false });
    setCredentialRenameDialog({ open: false, value: '' });
    setFolderDialog({ open: false, mode: 'create', value: '' });
    setVaultSnapshotPayload('');
    setVaultSnapshotMode('replace');
    setRotationCredentialId('');
    setRotationPassword('');
    setRsaKeypair(null);
    setPublicKeyString('');
    setCopyHint('');
    setError(null);
    closeVaultResetDialog();
  };

  const handleRestoreFilesImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    const loadedSources = await Promise.all(
      files.map(
        (file) =>
          new Promise<RestoreSourceState>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (loadEvent) => resolve({
              ...(() => {
                const payload = String(loadEvent.target?.result ?? '');
                let algorithm: SupportedAsymmetricVaultAlgorithm | 'dsa' = 'rsa-oaep';
                let keySize = 3072;
                let requiresKeyParams = false;
                try {
                  const parsed = JSON.parse(payload) as { algorithm?: SupportedAsymmetricVaultAlgorithm; keySize?: number; type?: string };
                  if (parsed.type === 'asymmetric-vault') {
                    if (parsed.algorithm) algorithm = parsed.algorithm;
                    if (parsed.keySize) keySize = parsed.keySize;
                    requiresKeyParams = !parsed.algorithm || !parsed.keySize;
                  }
                } catch {
                  requiresKeyParams = false;
                }
                return { payload, algorithm, keySize, requiresKeyParams };
              })(),
              id: makeId(),
              name: file.name,
              passphrase: ''
            });
            reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
            reader.readAsText(file);
          })
      )
    );

    setRestoreSources((current) => [...current, ...loadedSources]);
    event.target.value = '';
  };

  const executeLoginRestore = async () => {
    if (!restoreSources.length) {
      setError('Upload at least one vault backup file.');
      return;
    }
    if (restoreSources.some((source) => !source.passphrase.trim())) {
      setError('Unlock every uploaded backup with its passphrase before restoring.');
      return;
    }
    if (restoreSources.some((source) => source.requiresKeyParams && source.algorithm !== 'rsa-oaep' && source.algorithm !== 'ecdh-p256' && source.algorithm !== 'ecdh-p384' && source.algorithm !== 'ecdh-p521')) {
      setError('Choose valid key parameters for every backup that omitted them.');
      return;
    }

    if (hasStoredVault && restoreMergeWithCurrentVault && !restoreCurrentVaultPassphrase.trim()) {
      setError('Unlock the current vault to merge the restored backups into it.');
      return;
    }

    const canKeepSourceProtection = (!hasStoredVault || !restoreMergeWithCurrentVault) && restoreSources.length === 1;

    if ((!hasStoredVault || !restoreMergeWithCurrentVault) && !restoreKeepSourceProtection && !restoreOutputPassphrase.trim()) {
      setError('Choose the passphrase that will protect the restored vault.');
      return;
    }

    try {
      const unlockedSources = await Promise.all(
        restoreSources.map(async (source) => ({
          ...source,
          isAsymmetric: isAsymmetricVaultPayload(source.payload),
          unlocked: await unlockStoredVaultPayload(
            source.payload,
            source.passphrase,
            source.requiresKeyParams
              ? { algorithm: source.algorithm as SupportedAsymmetricVaultAlgorithm, keySize: source.keySize }
              : undefined
          )
        }))
      );
      const restoredVaults = unlockedSources.map((source) => source.unlocked.vault);

      let targetVault = emptyVault;
      let targetSession: AsymmetricVaultSession | null = null;

      if (hasStoredVault && restoreMergeWithCurrentVault) {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) {
          setError('No current vault was found to merge into.');
          return;
        }
        const unlockedCurrent = await unlockStoredVaultPayload(stored, restoreCurrentVaultPassphrase);
        targetVault = unlockedCurrent.vault;
        targetSession = unlockedCurrent.session;
      }

      const mergedVault = mergeVaultCollections(targetVault, restoredVaults, restoreMergeStrategy);

      if (targetSession) {
        const payload = await persistAsymmetricVault(mergedVault, targetSession);
        localStorage.setItem(STORAGE_KEY, payload);
        setVaultSession(targetSession);
      } else if (restoreKeepSourceProtection && canKeepSourceProtection) {
        const source = unlockedSources[0];
        const payload = await persistAsymmetricVault(mergedVault, source.unlocked.session);
        localStorage.setItem(STORAGE_KEY, payload);
        setVaultSession(source.unlocked.session);
      } else {
        const restored = await createAsymmetricVault(
          mergedVault,
          restoreOutputPassphrase,
          { algorithm: restoreOutputAlgorithm === 'dsa' ? 'rsa-oaep' : restoreOutputAlgorithm, keySize: restoreOutputKeySize }
        );
        localStorage.setItem(STORAGE_KEY, restored.payload);
        setVaultSession(restored.session);
      }

      setVault(mergedVault);
      setHasStoredVault(true);
      setAuthenticated(true);
      setFailedUnlockAttempts(0);
      setAuthBackoffUntil(null);
      setSelectedFolderId(ROOT_ID);
      setSelectedCredentialIds([]);
      setSelectedFolderCardIds([]);
      setHighlightedCredentialId(null);
      setShowConflictCenter(Boolean(mergedVault.sync?.conflicts?.length));
      setShowSyncCenter(false);
      setError(null);
      setCopyHint(`Vault backup${restoreSources.length > 1 ? 's' : ''} restored.`);
      window.setTimeout(() => setCopyHint(''), 2000);
      await bootstrapSharingKeypair();
      resetRestoreState();
    } catch (restoreError) {
      console.error(restoreError);
      setError('Failed to restore vault backups. Verify each file and passphrase, then try again.');
    }
  };

  const requestLoginRestore = () => {
    if (hasStoredVault && !restoreMergeWithCurrentVault) {
      setRestoreOverwriteDialog({ open: true, step: 1, phrase: '' });
      return;
    }

    void executeLoginRestore();
  };

  const confirmLoginRestoreOverwrite = () => {
    if (restoreOverwriteDialog.step < 3) {
      setRestoreOverwriteDialog((current) => ({
        ...current,
        open: true,
        step: current.step === 1 ? 2 : 3
      }));
      return;
    }

    if (restoreOverwriteDialog.phrase.trim() !== 'the matrix has you') {
      setError('Type "the matrix has you" exactly to overwrite the current vault.');
      return;
    }

    closeRestoreOverwriteDialog();
    void executeLoginRestore();
  };

  const updateSyncProvider = (provider: NonNullable<Vault['sync']>['syncProvider']) => {
    setVault((current) => ({
      ...current,
      sync: {
        ...current.sync,
        syncProvider: provider,
        syncStatus: provider === 'browser-storage' ? 'idle' : current.sync?.syncStatus ?? 'local-only',
        lastSyncAt: new Date().toISOString()
      }
    }));
  };

  const resolveSyncConflict = (conflictId: string, resolution: 'keep-local' | 'use-imported' | 'keep-both') => {
    const conflict = syncConflicts.find((item) => item.id === conflictId);
    if (!conflict) return;

    const now = new Date().toISOString();
    setVault((current) => {
      const existing = current.credentials.find((credential) => credential.id === conflict.existingCredentialId);
      const incoming = current.credentials.find((credential) => credential.id === conflict.incomingCredentialId);

      let nextCredentials = current.credentials;
      if (resolution === 'keep-local') {
        nextCredentials = current.credentials.filter((credential) => credential.id !== conflict.incomingCredentialId);
      } else if (resolution === 'use-imported' && existing && incoming) {
        nextCredentials = current.credentials
          .map((credential) =>
            credential.id === existing.id
              ? {
                  ...credential,
                  name: incoming.name,
                  username: incoming.username,
                  password: incoming.password,
                  url: incoming.url,
                  notes: incoming.notes,
                  folderId: incoming.folderId,
                  updatedAt: now,
                  history: [
                    makeHistoryEntry(
                      {
                        name: incoming.name,
                        username: incoming.username,
                        password: incoming.password,
                        url: incoming.url,
                        notes: incoming.notes,
                        folderId: incoming.folderId
                      },
                      'updated',
                      now
                    ),
                    ...(credential.history ?? [])
                  ]
                }
              : credential
          )
          .filter((credential) => credential.id !== conflict.incomingCredentialId);
      }

      const nextConflicts = (current.sync?.conflicts ?? []).filter((item) => item.id !== conflictId);
      return {
        ...current,
        credentials: nextCredentials,
        sync: {
          ...current.sync,
          conflicts: nextConflicts,
          conflictCount: nextConflicts.length,
          syncStatus: nextConflicts.length ? 'snapshot-merged' : 'local-only',
          lastSyncAt: now
        }
      };
    });

    setHighlightedCredentialId(resolution === 'keep-both' ? conflict.incomingCredentialId : conflict.existingCredentialId);
    if (syncConflicts.length <= 1) {
      setShowConflictCenter(false);
    }
  };

  const clearResolvedConflictState = () => {
    setVault((current) => ({
      ...current,
      sync: {
        ...current.sync,
        conflicts: [],
        conflictCount: 0,
        syncStatus: 'local-only',
        lastSyncAt: new Date().toISOString()
      }
    }));
    setShowConflictCenter(false);
  };

  const promptInstallApp = async () => {
    if (!installPromptEvent) {
      setCopyHint(isAppInstalled ? 'Noir Guard is already installed.' : 'Installation is not available in this browser yet.');
      window.setTimeout(() => setCopyHint(''), 1800);
      return;
    }

    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setIsAppInstalled(true);
      setInstallPromptEvent(null);
      setCopyHint('Noir Guard installation started.');
    }
    window.setTimeout(() => setCopyHint(''), 1800);
  };

  const toggleFolderCardSelection = (folderId: string, selected: boolean) => {
    setSelectedFolderCardIds((current) =>
      selected ? [...new Set([...current, folderId])] : current.filter((id) => id !== folderId)
    );
  };

  const openFolderDialog = (mode: 'create' | 'rename', config: { parentId?: string; folderId?: string; value?: string }) => {
    setFolderDialog({
      open: true,
      mode,
      parentId: config.parentId,
      folderId: config.folderId,
      value: config.value ?? ''
    });
    setContextMenu(null);
  };

  const submitFolderDialog = () => {
    const name = folderDialog.value.trim();
    if (!name) {
      setError('Folder name is required.');
      return;
    }

    if (folderDialog.mode === 'create') {
      const folder: Folder = {
        id: makeId(),
        name,
        icon: '📁',
        parentId: folderDialog.parentId ?? selectedFolderId,
        favorite: false
      };
      setVault((current) => ({ ...current, folders: [...current.folders, folder] }));
    }

    if (folderDialog.mode === 'rename' && folderDialog.folderId) {
      setVault((current) => ({
        ...current,
        folders: current.folders.map((folder) =>
          folder.id === folderDialog.folderId ? { ...folder, name } : folder
        )
      }));
    }

    setFolderDialog({ open: false, mode: 'create', value: '' });
    setError(null);
  };

  const deleteFolder = (folderId: string) => {
    if (folderId === ROOT_ID) {
      setError('Cannot delete the root folder.');
      return;
    }

    const hasChildren = vault.folders.some((folder) => folder.parentId === folderId);
    const hasCredentials = vault.credentials.some((credential) => credential.folderId === folderId);
    if (hasChildren || hasCredentials) {
      setError('Folder must be empty before deletion.');
      return;
    }

    setVault((current) => ({
      ...current,
      folders: current.folders.filter((folder) => folder.id !== folderId)
    }));
    setContextMenu(null);
  };

  const toggleFolderFavorite = (folderId: string) => {
    if (folderId === ROOT_ID) return;
    setVault((current) => ({
      ...current,
      folders: current.folders.map((folder) =>
        folder.id === folderId ? { ...folder, favorite: !folder.favorite } : folder
      )
    }));
    setContextMenu(null);
  };

  const toggleCredentialFavorite = (credentialId: string) => {
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === credentialId ? { ...credential, favorite: !credential.favorite } : credential
      )
    }));
    setContextMenu(null);
  };

  const addCredential = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const username = String(data.get('username') ?? '').trim();
    const password = String(data.get('password') ?? '').trim();
    const url = String(data.get('url') ?? '').trim();
    const notes = String(data.get('notes') ?? '').trim();
    const kind = String(data.get('kind') ?? 'generic').trim() as CredentialKind;
    const config: CredentialConnectionConfig = {
      ...getDefaultCredentialConfig(kind),
      host: String(data.get('config_host') ?? '').trim() || undefined,
      port: String(data.get('config_port') ?? '').trim() || undefined,
      database: String(data.get('config_database') ?? '').trim() || undefined,
      path: String(data.get('config_path') ?? '').trim() || undefined,
      protocol: String(data.get('config_protocol') ?? '').trim() || undefined,
      usageVariant: String(data.get('config_usageVariant') ?? '').trim() || getDefaultCredentialConfig(kind).usageVariant,
      sshKeyPath: String(data.get('config_sshKeyPath') ?? '').trim() || undefined,
      tls: String(data.get('config_tls') ?? '') === 'on'
    };

    if (!name || !username || !password) {
      setError('Name, username, and password are required.');
      return;
    }

    const now = new Date().toISOString();
    const nextCredential: VaultCredential = {
      id: makeId(),
      name,
      icon: suggestIconFromUrl(url || undefined),
      kind,
      config,
      username,
      password,
      url: url || undefined,
      notes: notes || undefined,
      createdAt: now,
      updatedAt: now,
      folderId: selectedFolderId,
      favorite: false,
      history: [
        makeHistoryEntry(
          {
            name,
            username,
            password,
            url: url || undefined,
            notes: notes || undefined,
            folderId: selectedFolderId
          },
          'created',
          now
        )
      ]
    };

    setVault((current) => ({
      ...current,
      credentials: [...current.credentials, nextCredential],
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
    form.reset();
    setComposerPassword('');
    setComposerCredentialKind('generic');
    setComposerConnectionConfig(getDefaultCredentialConfig('generic'));
    setPasswordStrength(null);
    setError(null);
  };

  const deleteCredential = (credentialId: string) => {
    setVault((current) => ({
      ...current,
      credentials: current.credentials.filter((credential) => credential.id !== credentialId),
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
    setSelectedCredentialIds((current) => current.filter((id) => id !== credentialId));
    setContextMenu(null);
  };

  const duplicateCredential = (credentialId: string) => {
    const source = vault.credentials.find((credential) => credential.id === credentialId);
    if (!source) return;
    const now = new Date().toISOString();
    const duplicate: VaultCredential = {
      ...source,
      id: makeId(),
      name: `${source.name} copy`,
      createdAt: now,
      updatedAt: now,
      config: source.config ? { ...source.config } : undefined,
      history: [
        makeHistoryEntry(
          {
            name: `${source.name} copy`,
            username: source.username,
            password: source.password,
            url: source.url,
            notes: source.notes,
            folderId: source.folderId
          },
          'created',
          now
        )
      ]
    };
    setVault((current) => ({
      ...current,
      credentials: [...current.credentials, duplicate]
    }));
    setHighlightedCredentialId(duplicate.id);
    setContextMenu(null);
  };

  const moveCredential = (credentialId: string, folderId: string) => {
    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === credentialId
          ? { ...credential, folderId, updatedAt: now }
          : credential
      ).map((credential) =>
        credential.id === credentialId
          ? {
              ...credential,
              history: [
                makeHistoryEntry(credential, 'moved', now),
                ...(credential.history ?? [])
              ]
            }
          : credential
      )
    }));
    setCopyHint('Credential moved.');
    window.setTimeout(() => setCopyHint(''), 1500);
  };

  const copyCredential = async (credentialId: string, password: string) => {
    try {
      await navigator.clipboard.writeText(password);
      touchCredential(credentialId);
      setCopyHint('Password copied. Clipboard clears in 5 seconds.');
      window.setTimeout(async () => {
        await navigator.clipboard.writeText('');
        setCopyHint('Clipboard cleared.');
        window.setTimeout(() => setCopyHint(''), 1500);
      }, 5000);
    } catch {
      setError('Unable to write to clipboard.');
    }
  };

  const generateNewPassword = () => {
    const nextPassword = generatePassword(generatorOptions);
    setGeneratedPassword(nextPassword);
    setPasswordStrength(evaluatePassword(nextPassword));
  };

  const useGeneratedPassword = async () => {
    if (!generatedPassword) return;
    if (passwordGeneratorTarget === 'composer') {
      setComposerPassword(generatedPassword);
      setPasswordStrength(evaluatePassword(generatedPassword));
      setShowPasswordGenerator(false);
      setCopyHint('Generated password placed in the composer.');
      window.setTimeout(() => setCopyHint(''), 2500);
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedPassword);
      setCopyHint('Generated password copied. Paste it into the composer.');
      setShowPasswordGenerator(false);
      window.setTimeout(() => setCopyHint(''), 2500);
    } catch {
      setError('Unable to copy the generated password.');
    }
  };

  const checkPasswordStrength = (value: string) => {
    setPasswordStrength(value ? evaluatePassword(value) : null);
  };

  const shareCredentials = async () => {
    if (!rsaKeypair || !selectedCredentialsForSharing.length || !recipientPublicKey.trim()) {
      setError('Select credentials and provide a recipient public key.');
      return;
    }

    try {
      const recipientKey = await importPublicKey(recipientPublicKey.trim());
      const credentials = vault.credentials.filter((credential) => selectedCredentialsForSharing.includes(credential.id));
      const encryptedPayload = await encryptCredentialsForSharing(credentials, recipientKey);
      const blob = new Blob([encryptedPayload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `shared-credentials-${new Date().toISOString().slice(0, 10)}.noir`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setShowSharingModal(false);
      setSelectedCredentialsForSharing([]);
      setRecipientPublicKey('');
      setError(null);
    } catch (shareError) {
      console.error(shareError);
      setError('Failed to share credentials. Check the public key format.');
    }
  };

  const importCredentials = async () => {
    if (!rsaKeypair || !importPayload.trim()) {
      setError('Please provide an encrypted payload.');
      return;
    }

    try {
      const imported = await decryptSharedCredentials(importPayload.trim(), rsaKeypair.privateKey);
      const now = new Date().toISOString();
      setVault((current) => ({
        ...current,
        credentials: [
          ...current.credentials,
          ...imported.map((credential: VaultCredential) => ({
            ...credential,
            id: makeId(),
            folderId: selectedFolderId,
            createdAt: now,
            updatedAt: now,
            favorite: false,
            history: [
              makeHistoryEntry(
                {
                  name: credential.name,
                  username: credential.username,
                  password: credential.password,
                  url: credential.url,
                  notes: credential.notes,
                  folderId: selectedFolderId
                },
                'imported',
                now
              ),
              ...(credential.history ?? [])
            ]
          }))
        ],
        sync: {
          ...current.sync,
          syncStatus: 'local-only',
          syncProvider: 'manual-snapshot'
        }
      }));
      setShowImportModal(false);
      setImportPayload('');
      setError(null);
    } catch (importError) {
      console.error(importError);
      setError('Failed to import credentials. Verify the .noir content and your keypair.');
    }
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => setImportPayload(String(loadEvent.target?.result ?? ''));
    reader.readAsText(file);
  };

  const handleVaultSnapshotFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => setVaultSnapshotPayload(String(loadEvent.target?.result ?? ''));
    reader.readAsText(file);
  };

  const exportVaultSnapshot = async () => {
    if (!vaultSession?.vaultKey) return;
    try {
      const payload = await persistAsymmetricVault(vault, vaultSession, { includeKeyParams: vaultSnapshotIncludeKeyParams });
      const blob = new Blob([payload], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `noir-guard-vault-${new Date().toISOString().slice(0, 10)}.noirvault`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setVault((current) => ({
        ...current,
        sync: {
          ...current.sync,
          syncStatus: 'snapshot-exported',
          syncProvider: 'manual-snapshot',
          lastSnapshotAt: new Date().toISOString(),
          lastSyncAt: new Date().toISOString()
        }
      }));
      setCopyHint(
        vaultSnapshotIncludeKeyParams
          ? 'Encrypted snapshot exported.'
          : `Encrypted snapshot exported without key params. Save these manually: ${vaultSession.algorithm} / ${vaultSession.keySize}.`
      );
      window.setTimeout(() => setCopyHint(''), 1800);
    } catch (snapshotError) {
      console.error(snapshotError);
      setError('Failed to export the encrypted vault snapshot.');
    }
  };

  const importVaultSnapshot = async () => {
    if (!vaultSession?.vaultKey || !vaultSnapshotPayload.trim()) {
      setError('Provide an encrypted snapshot payload.');
      return;
    }

    try {
      const snapshotPayload = vaultSnapshotPayload.trim();
      const decrypted = isAsymmetricVaultPayload(snapshotPayload)
        ? (await unlockStoredVaultPayload(
            snapshotPayload,
            passphrase,
            { algorithm: vaultSnapshotImportAlgorithm === 'dsa' ? 'rsa-oaep' : vaultSnapshotImportAlgorithm, keySize: vaultSnapshotImportKeySize }
          )).vault
        : normalizeVault(await decryptVault(snapshotPayload, vaultSession.vaultKey));
      const nextVault: Vault = vaultSnapshotMode === 'replace'
        ? {
            ...decrypted,
            sync: {
              ...decrypted.sync,
              syncStatus: 'snapshot-restored',
              syncProvider: 'manual-snapshot',
              conflictCount: 0,
              conflicts: [],
              lastSyncAt: new Date().toISOString(),
              lastSnapshotAt: vault.sync?.lastSnapshotAt ?? new Date().toISOString()
            }
          }
        : (() => {
            const folderIdMap = new Map<string, string>([[ROOT_ID, ROOT_ID]]);
            const mergedFolders = decrypted.folders
              .filter((folder) => folder.id !== ROOT_ID)
              .map((folder) => {
                const nextId = makeId();
                folderIdMap.set(folder.id, nextId);
                return { ...folder, id: nextId };
              })
              .map((folder) => ({
                ...folder,
                parentId: folder.parentId ? folderIdMap.get(folder.parentId) ?? ROOT_ID : ROOT_ID
              }));

            const conflicts: SyncConflict[] = [];
            const importedCredentials = decrypted.credentials.map((credential) => {
              const importedId = makeId();
              const existing = vault.credentials.find((item) =>
                item.username === credential.username &&
                getHostname(item.url) === getHostname(credential.url)
              );

              if (existing) {
                conflicts.push({
                  id: makeId(),
                  existingCredentialId: existing.id,
                  incomingCredentialId: importedId,
                  username: credential.username,
                  hostname: getHostname(credential.url),
                  existingName: existing.name,
                  incomingName: credential.name,
                  existingUpdatedAt: existing.updatedAt,
                  incomingUpdatedAt: credential.updatedAt
                });
              }

              return {
                ...credential,
                id: importedId,
                folderId: folderIdMap.get(credential.folderId) ?? selectedFolderId,
                history: credential.history ?? []
              };
            });

            return {
              folders: [...vault.folders, ...mergedFolders],
              credentials: [
                ...vault.credentials,
                ...importedCredentials
              ],
              sync: {
                ...vault.sync,
                syncStatus: 'snapshot-merged' as const,
                syncProvider: 'manual-snapshot' as const,
                conflictCount: conflicts.length,
                conflicts,
                lastSyncAt: new Date().toISOString(),
                lastSnapshotAt: vault.sync?.lastSnapshotAt
              }
            };
          })();

      setVault(normalizeVault(nextVault));
      setShowVaultSnapshotModal(false);
      setShowConflictCenter(Boolean(nextVault.sync?.conflicts?.length));
      setVaultSnapshotPayload('');
      setSelectedCredentialIds([]);
      setCopyHint(`Vault snapshot ${vaultSnapshotMode === 'replace' ? 'restored' : 'merged'}.`);
      window.setTimeout(() => setCopyHint(''), 1800);
    } catch (snapshotError) {
      console.error(snapshotError);
      setError('Failed to import vault snapshot. Make sure it was created with the same passphrase.');
    }
  };

  const applyRotationPlan = () => {
    if (!activeRotationCredential || !rotationPassword.trim()) {
      setError('Select a credential and provide the rotated password.');
      return;
    }

    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === activeRotationCredential.id
          ? {
              ...credential,
              password: rotationPassword.trim(),
              updatedAt: now,
              lastUsedAt: now,
              history: [
                makeHistoryEntry(
                  {
                    name: credential.name,
                    username: credential.username,
                    password: rotationPassword.trim(),
                    url: credential.url,
                    notes: credential.notes,
                    folderId: credential.folderId
                  },
                  'rotated',
                  now
                ),
                ...(credential.history ?? [])
              ]
            }
          : credential
      ),
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
    setShowRotationWizard(false);
    setRotationPassword('');
    setCopyHint('Credential rotation applied.');
    window.setTimeout(() => setCopyHint(''), 1800);
  };

  const toggleCredentialSelection = (credentialId: string, checked: boolean) => {
    setSelectedCredentialIds((current) =>
      checked ? [...new Set([...current, credentialId])] : current.filter((id) => id !== credentialId)
    );
  };

  const bulkFavoriteSelected = () => {
    if (!selectedCredentialIds.length && !selectedFolderCardIds.length) return;
    setVault((current) => ({
      ...current,
      folders: current.folders.map((folder) =>
        selectedFolderCardIds.includes(folder.id) ? { ...folder, favorite: true } : folder
      ),
      credentials: current.credentials.map((credential) =>
        selectedCredentialIds.includes(credential.id) ? { ...credential, favorite: true } : credential
      ),
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
  };

  const bulkDeleteSelected = () => {
    if (!selectedCredentialIds.length && !selectedFolderCardIds.length) return;
    const blockedFolderIds = selectedFolderCardIds.filter((folderId) =>
      vault.folders.some((folder) => folder.parentId === folderId) ||
      vault.credentials.some((credential) => credential.folderId === folderId)
    );
    const deletableFolderIds = selectedFolderCardIds.filter((folderId) => !blockedFolderIds.includes(folderId));
    setVault((current) => ({
      ...current,
      folders: current.folders.filter((folder) => folder.id === ROOT_ID || !deletableFolderIds.includes(folder.id)),
      credentials: current.credentials.filter((credential) => !selectedCredentialIds.includes(credential.id)),
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
    setSelectedCredentialIds([]);
    setSelectedFolderCardIds([]);
    if (blockedFolderIds.length) {
      setError('Only empty folders can be deleted from bulk actions.');
    }
  };

  const bulkShareSelected = () => {
    if (!selectedCredentialIds.length) return;
    setSelectedCredentialsForSharing(selectedCredentialIds);
    setShowSharingModal(true);
  };

  const openHistoryDialog = (credentialId: string) => {
    const credential = vault.credentials.find((item) => item.id === credentialId);
    setHistoryDialog({
      open: true,
      credentialId,
      versionId: credential?.history?.[0]?.id
    });
    setContextMenu(null);
  };

  const openCredentialRenameDialog = (credentialId: string) => {
    const credential = vault.credentials.find((item) => item.id === credentialId);
    if (!credential) return;
    setCredentialRenameDialog({
      open: true,
      credentialId,
      value: credential.name
    });
    setContextMenu(null);
  };

  const submitCredentialRename = () => {
    const name = credentialRenameDialog.value.trim();
    if (!credentialRenameDialog.credentialId || !name) {
      setError('Credential name is required.');
      return;
    }

    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === credentialRenameDialog.credentialId
          ? {
              ...credential,
              name,
              updatedAt: now,
              history: [
                makeHistoryEntry(
                  {
                    name,
                    username: credential.username,
                    password: credential.password,
                    url: credential.url,
                    notes: credential.notes,
                    folderId: credential.folderId
                  },
                  'updated',
                  now
                ),
                ...(credential.history ?? [])
              ]
            }
          : credential
      )
    }));
    setCredentialRenameDialog({ open: false, value: '' });
    setError(null);
  };

  const openPropertiesDialog = (target: Extract<PropertiesDialogState, { open: true }>) => {
    setPropertiesDialog(target);
    setContextMenu(null);
  };

  const updatePropertiesIcon = (icon: string) => {
    const nextIcon = icon.trim().slice(0, 2);
    if (!propertiesDialog.open) return;

    if (propertiesDialog.type === 'folder') {
      setVault((current) => ({
        ...current,
        folders: current.folders.map((folder) =>
          folder.id === propertiesDialog.folderId ? { ...folder, icon: nextIcon || undefined } : folder
        )
      }));
      return;
    }

    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === propertiesDialog.credentialId ? { ...credential, icon: nextIcon || undefined } : credential
      )
    }));
  };

  const updateCredentialProperties = (changes: Partial<VaultCredential>) => {
    if (!propertiesDialog.open || propertiesDialog.type !== 'credential') return;
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === propertiesDialog.credentialId
          ? { ...credential, ...changes, updatedAt: new Date().toISOString() }
          : credential
      )
    }));
  };

  const updateCredentialConfig = (changes: Partial<CredentialConnectionConfig>) => {
    if (!activePropertiesCredential) return;
    updateCredentialProperties({
      config: {
        ...getDefaultCredentialConfig(activePropertiesCredential.kind ?? 'generic'),
        ...(activePropertiesCredential.config ?? {}),
        ...changes
      }
    });
  };

  const restoreHistoryVersion = () => {
    if (!activeHistoryCredential || !selectedHistoryVersion) return;
    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === activeHistoryCredential.id
          ? {
              ...credential,
              name: selectedHistoryVersion.name,
              username: selectedHistoryVersion.username,
              password: selectedHistoryVersion.password,
              url: selectedHistoryVersion.url,
              notes: selectedHistoryVersion.notes,
              folderId: selectedHistoryVersion.folderId,
              updatedAt: now,
              history: [
                makeHistoryEntry(
                  {
                    name: selectedHistoryVersion.name,
                    username: selectedHistoryVersion.username,
                    password: selectedHistoryVersion.password,
                    url: selectedHistoryVersion.url,
                    notes: selectedHistoryVersion.notes,
                    folderId: selectedHistoryVersion.folderId
                  },
                  'restored',
                  now
                ),
                ...(credential.history ?? [])
              ]
            }
          : credential
      ),
      sync: {
        ...current.sync,
        syncStatus: 'local-only',
        syncProvider: 'manual-snapshot'
      }
    }));
    setSelectedFolderId(selectedHistoryVersion.folderId);
    setHighlightedCredentialId(activeHistoryCredential.id);
    setHistoryDialog({ open: false });
    setCopyHint('Credential version restored.');
    window.setTimeout(() => setCopyHint(''), 1800);
  };

  const jumpToFavoriteCredential = (credentialId: string) => {
    const credential = vault.credentials.find((item) => item.id === credentialId);
    if (!credential) return;
    setSelectedFolderId(credential.folderId);
    setHighlightedCredentialId(credential.id);
    setCopyHint(`Opened ${credential.name}.`);
    window.setTimeout(() => setCopyHint(''), 1200);
  };

  const openWorkspaceMenu = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    setContextMenu({ type: 'workspace', folderId: selectedFolderId, x: event.clientX, y: event.clientY });
  };

  const currentPath = getFolderPath(selectedFolderId);
  const currentPathLabel = currentPath.map((folder) => folder.name === 'Root' ? t.root : folder.name).join(' / ');

  const folderMenuTarget = contextMenu?.type === 'folder'
    ? vault.folders.find((folder) => folder.id === contextMenu.folderId)
    : null;
  const credentialMenuTarget = contextMenu?.type === 'credential'
    ? vault.credentials.find((credential) => credential.id === contextMenu.credentialId)
    : null;

  const contextActions = contextMenu
    ? contextMenu.type === 'workspace'
      ? [
          { label: 'New folder', action: () => openFolderDialog('create', { parentId: contextMenu.folderId }) },
          { label: 'New credential', action: () => composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
          { label: 'Generate password', action: () => { setPasswordGeneratorTarget('clipboard'); setShowPasswordGenerator(true); } },
          { label: 'Import credentials', action: () => setShowImportModal(true) },
          { label: 'Vault backup', action: () => setShowVaultSnapshotModal(true) }
        ]
      : contextMenu.type === 'folder' && folderMenuTarget
        ? [
            { label: 'Open folder', action: () => setSelectedFolderId(folderMenuTarget.id) },
            { label: 'New subfolder', action: () => openFolderDialog('create', { parentId: folderMenuTarget.id }) },
            { label: folderMenuTarget.favorite ? 'Remove from favorites' : 'Add to favorites', action: () => toggleFolderFavorite(folderMenuTarget.id) },
            { label: 'Rename', action: () => openFolderDialog('rename', { folderId: folderMenuTarget.id, value: folderMenuTarget.name }) },
            { label: 'Properties', action: () => openPropertiesDialog({ open: true, type: 'folder', folderId: folderMenuTarget.id }) },
            ...(folderMenuTarget.id !== ROOT_ID
              ? [{ label: 'Delete', action: () => deleteFolder(folderMenuTarget.id), destructive: true }]
              : [])
          ]
        : contextMenu.type === 'credential' && credentialMenuTarget
          ? [
              { label: 'Copy password', action: () => copyCredential(credentialMenuTarget.id, credentialMenuTarget.password) },
              { label: 'Duplicate', action: () => duplicateCredential(credentialMenuTarget.id) },
              { label: credentialMenuTarget.favorite ? 'Remove from favorites' : 'Add to favorites', action: () => toggleCredentialFavorite(credentialMenuTarget.id) },
              { label: 'Rename', action: () => openCredentialRenameDialog(credentialMenuTarget.id) },
              { label: 'Plan rotation', action: () => { setRotationCredentialId(credentialMenuTarget.id); setShowRotationWizard(true); } },
              { label: 'View history', action: () => openHistoryDialog(credentialMenuTarget.id) },
              { label: 'Properties', action: () => openPropertiesDialog({ open: true, type: 'credential', credentialId: credentialMenuTarget.id }) },
              { label: 'Delete', action: () => deleteCredential(credentialMenuTarget.id), destructive: true }
            ]
          : []
    : [];

  if (!authenticated) {
    return (
      <main className={`app-shell ${edgeBounce ? `edge-bounce-${edgeBounce}` : ''}`}>
        <div className="floating-lines" aria-hidden="true" />
        <div className="edge-blur edge-top" aria-hidden="true" />

        <section className="login-layout">
          <div className="promo-panel glow-card">
            <p className="eyebrow">
              <Shield size={12} aria-hidden="true" />
              {t.appName}
            </p>
            <h1>{t.slogan}</h1>
            <p>{t.promoLead}</p>
            <p className="muted-copy">{t.promoBody}</p>
            <div className="promo-badges">
              <span className="status-pill">
                <FolderClosed size={14} aria-hidden="true" />
                Explorer-native UX
              </span>
              <span className="status-pill">
                <Globe size={14} aria-hidden="true" />
                Offline-first
              </span>
              <span className="status-pill">
                <Star size={14} aria-hidden="true" />
                Local-only encryption
              </span>
            </div>
          </div>

          <div className="login-card-wrap">
            <div className="login-toolbar glow-card">
              <div className="switch-group" aria-label="Theme switcher">
                <button type="button" className={themeMode === 'system' ? 'is-active' : ''} onClick={() => setThemeMode('system')}>
                  <LaptopMinimal size={15} aria-hidden="true" />
                </button>
                <button type="button" className={themeMode === 'light' ? 'is-active' : ''} onClick={() => setThemeMode('light')}>
                  <SunMedium size={15} aria-hidden="true" />
                </button>
                <button type="button" className={themeMode === 'dark' ? 'is-active' : ''} onClick={() => setThemeMode('dark')}>
                  <MoonStar size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="switch-group" aria-label="Language switcher">
                <button type="button" className={language === 'en' ? 'is-active' : ''} onClick={() => setLanguage('en')}>
                  <span aria-hidden="true">🇺🇸</span>
                </button>
                <button type="button" className={language === 'es' ? 'is-active' : ''} onClick={() => setLanguage('es')}>
                  <span aria-hidden="true">🇪🇸</span>
                </button>
              </div>
              {!isAppInstalled ? (
                <Button size="sm" variant="outline" onClick={promptInstallApp} disabled={!installPromptEvent}>
                  <Download size={14} aria-hidden="true" />
                  Install app
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => setShowExtensionInstall(true)}>
                <ExternalLink size={14} aria-hidden="true" />
                Extension
              </Button>
            </div>

            <form
              className="login-card glow-card"
              onSubmit={(event) => {
                event.preventDefault();
                void handleAuth();
              }}
              autoComplete="on"
            >
              <p className="eyebrow">
                <Shield size={12} aria-hidden="true" />
                {t.appName}
              </p>
              <h2>{hasStoredVault ? t.loginTitle : t.createTitle}</h2>
              <p>{t.loginBody}</p>
              {!hasStoredVault ? (
                <>
                  <label className="rotation-field">
                    <span>Asymmetric algorithm</span>
                    <select
                      className="glass-select"
                      value={vaultAlgorithm}
                      onChange={(event) => setVaultAlgorithm(event.target.value as SupportedAsymmetricVaultAlgorithm | 'dsa')}
                      aria-label="Vault algorithm"
                    >
                      {CREATION_ALGORITHM_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled}>
                          {option.label}{option.disabled ? ' (Unavailable for encryption)' : ''}
                        </option>
                      ))}
                    </select>
                    <p className="muted-copy">{selectedAlgorithmOption.description}</p>
                  </label>
                  <label className="rotation-field">
                    <span>Key size</span>
                    <select
                      className="glass-select"
                      value={vaultKeySize}
                      onChange={(event) => setVaultKeySize(Number(event.target.value))}
                      aria-label="Vault key size"
                    >
                      {availableVaultKeySizes.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : null}
              <div className="input-action-row">
                <Input
                  type={showLoginPassphrase ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  placeholder={t.passphrasePlaceholder}
                  aria-label="passphrase"
                  autoComplete="current-password"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="glass-button"
                  aria-label={showLoginPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                  onClick={() => setShowLoginPassphrase((current) => !current)}
                >
                  {showLoginPassphrase ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </Button>
              </div>
              <Button type="submit" className="glass-button" disabled={hasStoredVault && authBackoffRemainingMs > 0}>
                {authActionLabel}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="glass-button"
                onClick={() => {
                  setError(null);
                  setShowLoginRestoreModal(true);
                }}
              >
                Restore vault
              </Button>
              {hasStoredVault && authBackoffRemainingMs > 0 ? (
                <p className="muted-copy">
                  {t.authBackoff} {Math.ceil(authBackoffRemainingMs / 1000)}s
                </p>
              ) : null}
              <Button
                type="button"
                variant="destructive"
                className="glass-button"
                onClick={() => {
                  setError(null);
                  setVaultResetDialog({ open: true, step: 1, phrase: '' });
                }}
              >
                {t.resetVault}
              </Button>
              <p className="muted-copy">{t.securityLine}</p>
            </form>
          </div>
        </section>

        <footer className="login-footer">
          <span>
            Created by{' '}
            <a href="https://etherbeing.github.io" target="_blank" rel="noreferrer">
              Esteban Chacon Martin (etherbeing)
            </a>{' '}
            © {t.copyright} {new Date().getFullYear()} {t.appName}
          </span>
          <span>{t.mit}</span>
        </footer>
        <div className="edge-blur edge-bottom" aria-hidden="true" />

        {error ? <div className="floating-toast error-toast">{error}</div> : null}

        <LoginRestoreModal
          visible={showLoginRestoreModal}
          sources={restoreSources.map(({ id, name, passphrase, requiresKeyParams, algorithm, keySize }) => ({
            id,
            name,
            passphrase,
            requiresKeyParams,
            algorithm,
            keySize
          }))}
          hasStoredVault={hasStoredVault}
          mergeWithCurrentVault={restoreMergeWithCurrentVault}
          mergeStrategy={restoreMergeStrategy}
          currentVaultPassphrase={restoreCurrentVaultPassphrase}
          keepSourceProtection={restoreKeepSourceProtection}
          outputPassphrase={restoreOutputPassphrase}
          outputAlgorithm={restoreOutputAlgorithm}
          outputKeySize={restoreOutputKeySize}
          outputAlgorithmOptions={CREATION_ALGORITHM_OPTIONS}
          availableOutputKeySizes={availableRestoreKeySizes}
          onClose={resetRestoreState}
          onFileImport={(event) => {
            void handleRestoreFilesImport(event);
          }}
          onSourcePassphraseChange={(sourceId, value) => {
            setRestoreSources((current) =>
              current.map((source) => (source.id === sourceId ? { ...source, passphrase: value } : source))
            );
          }}
          onSourceAlgorithmChange={(sourceId, value) => {
            setRestoreSources((current) =>
              current.map((source) => (source.id === sourceId ? { ...source, algorithm: value as SupportedAsymmetricVaultAlgorithm | 'dsa' } : source))
            );
          }}
          onSourceKeySizeChange={(sourceId, value) => {
            setRestoreSources((current) =>
              current.map((source) => (source.id === sourceId ? { ...source, keySize: value } : source))
            );
          }}
          onRemoveSource={(sourceId) => {
            setRestoreSources((current) => current.filter((source) => source.id !== sourceId));
          }}
          onMergeWithCurrentVaultChange={setRestoreMergeWithCurrentVault}
          onMergeStrategyChange={setRestoreMergeStrategy}
          onCurrentVaultPassphraseChange={setRestoreCurrentVaultPassphrase}
          onKeepSourceProtectionChange={setRestoreKeepSourceProtection}
          onOutputPassphraseChange={setRestoreOutputPassphrase}
          onOutputAlgorithmChange={(value) => setRestoreOutputAlgorithm(value as SupportedAsymmetricVaultAlgorithm | 'dsa')}
          onOutputKeySizeChange={setRestoreOutputKeySize}
          onImport={requestLoginRestore}
        />

        <Dialog open={restoreOverwriteDialog.open} onOpenChange={(open) => (open ? setRestoreOverwriteDialog({ open: true, step: 1, phrase: '' }) : closeRestoreOverwriteDialog())}>
          <DialogContent className="dialog-glass">
            <DialogHeader>
              <DialogTitle>Overwrite current vault</DialogTitle>
              <DialogDescription>
                {restoreOverwriteDialog.step === 1
                  ? 'This will replace the current local vault with the restored backup result. This action cannot be undone.'
                  : restoreOverwriteDialog.step === 2
                    ? 'A second confirmation is required because skipping the current vault unlock means the restored backup will overwrite everything currently stored here. This action cannot be undone.'
                    : 'Final confirmation: type the exact confirmation phrase shown below to overwrite the current vault with the restored backup result. This action cannot be undone.'}
              </DialogDescription>
            </DialogHeader>
            {restoreOverwriteDialog.step === 3 ? (
              <label className="rotation-field">
                <span>{t.resetVaultPhraseLabel}</span>
                <span
                  className="locked-phrase"
                  role="note"
                  aria-label="Confirmation phrase"
                  onCopy={(event) => event.preventDefault()}
                >
                  the matrix has you
                </span>
                <Input
                  value={restoreOverwriteDialog.phrase}
                  onPaste={(event) => event.preventDefault()}
                  onCopy={(event) => event.preventDefault()}
                  onCut={(event) => event.preventDefault()}
                  onChange={(event) => setRestoreOverwriteDialog((current) => ({ ...current, phrase: event.target.value }))}
                  placeholder={t.resetVaultPhrasePlaceholder}
                  aria-label={t.resetVaultPhraseLabel}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </label>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={closeRestoreOverwriteDialog}>
                {t.resetVaultCancel}
              </Button>
              <Button
                variant="destructive"
                className="glass-button"
                onClick={confirmLoginRestoreOverwrite}
                disabled={restoreOverwriteDialog.step === 3 && restoreOverwriteDialog.phrase.trim() !== 'the matrix has you'}
              >
                {restoreOverwriteDialog.step === 3 ? 'Overwrite vault' : t.resetVaultContinue}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={vaultResetDialog.open} onOpenChange={(open) => (open ? setVaultResetDialog({ open: true, step: 1, phrase: '' }) : closeVaultResetDialog())}>
          <DialogContent className="dialog-glass">
            <DialogHeader>
              <DialogTitle>{t.resetVaultTitle}</DialogTitle>
              <DialogDescription>{t.resetVaultMessages[vaultResetDialog.step - 1]}</DialogDescription>
            </DialogHeader>
            {vaultResetDialog.step === 3 ? (
              <label className="rotation-field">
                <span>{t.resetVaultPhraseLabel}</span>
                <div
                  className="locked-phrase"
                  aria-label="Confirmation phrase"
                  onCopy={(event) => event.preventDefault()}
                  onCut={(event) => event.preventDefault()}
                  onPaste={(event) => event.preventDefault()}
                  onContextMenu={(event) => event.preventDefault()}
                >
                  the matrix has you
                </div>
                <p className="muted-copy">{t.resetVaultTypingHint}</p>
                <Input
                  value={vaultResetDialog.phrase}
                  onChange={(event) => setVaultResetDialog((current) => ({ ...current, phrase: event.target.value }))}
                  onPaste={(event) => event.preventDefault()}
                  placeholder={t.resetVaultPhrasePlaceholder}
                  aria-label={t.resetVaultPhraseLabel}
                />
              </label>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={closeVaultResetDialog}>
                {t.resetVaultCancel}
              </Button>
              <Button
                variant="destructive"
                className="glass-button"
                onClick={resetVaultFromLogin}
                disabled={vaultResetDialog.step === 3 && vaultResetDialog.phrase.trim() !== 'the matrix has you'}
              >
                {vaultResetDialog.step === 3 ? t.resetVaultConfirm : t.resetVaultContinue}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    );
  }

  return (
    <main className={`app-shell ${edgeBounce ? `edge-bounce-${edgeBounce}` : ''}`}>
      <div className="floating-lines" aria-hidden="true" />
      <div className="edge-blur edge-top" aria-hidden="true" />

      <header className="app-header glow-card">
        <div>
          <p className="eyebrow">
            <Shield size={12} aria-hidden="true" />
            {t.unlocked}
          </p>
          <h1>{t.appName}</h1>
        </div>
        <div className="header-actions">
          {!isAppInstalled ? (
            <Button size="sm" variant="outline" onClick={promptInstallApp} disabled={!installPromptEvent}>
              <Download size={14} aria-hidden="true" />
              Install app
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => setShowExtensionInstall(true)}>
            <ExternalLink size={14} aria-hidden="true" />
            Extension
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowSyncCenter(true)}>
            <Cloud size={14} aria-hidden="true" />
            Sync
          </Button>
          <Button size="sm" variant="outline" onClick={() => lockVault()}>
            <Lock size={14} aria-hidden="true" />
            {t.lockVault}
          </Button>
          {syncConflicts.length ? (
            <Button size="sm" variant="outline" onClick={() => setShowConflictCenter(true)}>
              <TriangleAlert size={14} aria-hidden="true" />
              Conflicts
            </Button>
          ) : null}
          <div className="switch-group" aria-label="Theme switcher">
            <button type="button" className={themeMode === 'system' ? 'is-active' : ''} onClick={() => setThemeMode('system')}>
              <LaptopMinimal size={15} aria-hidden="true" />
            </button>
            <button type="button" className={themeMode === 'light' ? 'is-active' : ''} onClick={() => setThemeMode('light')}>
              <SunMedium size={15} aria-hidden="true" />
            </button>
            <button type="button" className={themeMode === 'dark' ? 'is-active' : ''} onClick={() => setThemeMode('dark')}>
              <MoonStar size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="switch-group" aria-label="Language switcher">
            <span className="switch-label">
              <Languages size={14} aria-hidden="true" />
            </span>
            <button type="button" className={language === 'en' ? 'is-active' : ''} onClick={() => setLanguage('en')}>
              <span aria-hidden="true">🇺🇸</span>
            </button>
            <button type="button" className={language === 'es' ? 'is-active' : ''} onClick={() => setLanguage('es')}>
              <span aria-hidden="true">🇪🇸</span>
            </button>
          </div>
        </div>
      </header>

      <section className="breadcrumbs glow-card">
        {currentPath.map((folder, index) => (
          <React.Fragment key={folder.id}>
            <button type="button" onClick={() => setSelectedFolderId(folder.id)}>
              {folder.name === 'Root' ? t.root : folder.name}
            </button>
            {index < currentPath.length - 1 ? <ChevronRight size={14} aria-hidden="true" /> : null}
          </React.Fragment>
        ))}
      </section>

      <section className="explorer-layout">
        <aside className="explorer-sidebar">
          <FolderTree
            folders={vault.folders}
            selectedFolderId={selectedFolderId}
            credentialCounts={credentialCounts}
            favoriteFolders={favoriteFolders}
            favoriteCredentials={favoriteCredentials}
            onSelectFolder={setSelectedFolderId}
            onCreateFolder={(parentId) => openFolderDialog('create', { parentId })}
            onContextMenu={(folderId, x, y) => setContextMenu({ type: 'folder', folderId, x, y })}
            onDropCredential={moveCredential}
            onSelectFavoriteCredential={jumpToFavoriteCredential}
            onToggleFolderFavorite={toggleFolderFavorite}
          />
        </aside>

        <section className="explorer-main" onContextMenu={openWorkspaceMenu}>
          <CredentialPanel
            title={currentFolder?.name === 'Root' ? t.root : currentFolder?.name ?? t.root}
            viewMode={viewMode}
            setViewMode={setViewMode}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            sortField={sortField}
            sortOrder={sortOrder}
            setSortField={setSortField}
            setSortOrder={setSortOrder}
            visibleFolders={visibleFolders}
            visibleCredentials={visibleCredentials}
            folders={vault.folders}
            selectedFolderIds={selectedFolderCardIds}
            favoritesCount={favoritesCount}
            staleCount={staleCount}
            duplicatePasswords={duplicatePasswords}
            identityStats={identityStats}
            currentPathLabel={currentPathLabel}
            passwordStrength={passwordStrength}
            highlightedCredentialId={highlightedCredentialId}
            syncStatus={vault.sync?.syncStatus}
            conflictCount={vault.sync?.conflictCount}
            lastSnapshotAt={vault.sync?.lastSnapshotAt}
            onShareRequest={() => setShowSharingModal(true)}
            onImportRequest={() => setShowImportModal(true)}
            onGeneratePassword={() => {
              setPasswordGeneratorTarget('clipboard');
              setShowPasswordGenerator(true);
            }}
            onGeneratePasswordForComposer={() => {
              setPasswordGeneratorTarget('composer');
              setShowPasswordGenerator(true);
            }}
            onAddCredential={addCredential}
            onShowComposer={() => composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            onRotationWizardRequest={() => setShowRotationWizard(true)}
            onSnapshotRequest={() => setShowVaultSnapshotModal(true)}
            onHistoryRequest={openHistoryDialog}
            onFolderContextMenu={(folderId, x, y) => setContextMenu({ type: 'folder', folderId, x, y })}
            onCredentialContextMenu={(credentialId, x, y) => setContextMenu({ type: 'credential', credentialId, x, y })}
            onCopyCredential={copyCredential}
            onOpenFolder={setSelectedFolderId}
            onToggleFolderSelection={toggleFolderCardSelection}
            onToggleFolderFavorite={toggleFolderFavorite}
            onToggleCredentialFavorite={toggleCredentialFavorite}
            onFolderPropertiesRequest={(folderId) => openPropertiesDialog({ open: true, type: 'folder', folderId })}
            onCredentialPropertiesRequest={(credentialId) => openPropertiesDialog({ open: true, type: 'credential', credentialId })}
            selectedCredentialIds={selectedCredentialIds}
            onToggleCredentialSelection={toggleCredentialSelection}
            onBulkFavorite={bulkFavoriteSelected}
            onBulkDelete={bulkDeleteSelected}
            onBulkShare={bulkShareSelected}
            onClearSelection={() => {
              setSelectedCredentialIds([]);
              setSelectedFolderCardIds([]);
            }}
            checkPasswordStrength={checkPasswordStrength}
            composerPassword={composerPassword}
            setComposerPassword={setComposerPassword}
            composerCredentialKind={composerCredentialKind}
            setComposerCredentialKind={setComposerCredentialKind}
            composerConnectionConfig={composerConnectionConfig}
            setComposerConnectionConfig={setComposerConnectionConfig}
            composerAddressPlaceholder={composerKindMeta.addressPlaceholder}
            credentialKindOptions={CREDENTIAL_KIND_OPTIONS.map(({ value, label, usageVariants }) => ({ value, label, usageVariants }))}
          />
          <div ref={composerRef} />
        </section>
      </section>

      {contextMenu ? (
        <div
          className="context-menu glow-card"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(event) => event.stopPropagation()}
        >
          {contextActions.map((item) => (
            <button
              key={item.label}
              type="button"
              className={item.destructive ? 'is-destructive' : ''}
              onClick={() => {
                item.action();
                setContextMenu(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      <Dialog open={folderDialog.open} onOpenChange={(open) => setFolderDialog((current) => ({ ...current, open }))}>
        <DialogContent className="dialog-glass">
          <DialogHeader>
            <DialogTitle>{folderDialog.mode === 'create' ? 'Create folder' : 'Rename folder'}</DialogTitle>
            <DialogDescription>
              {folderDialog.mode === 'create'
                ? 'Add a new folder inside the current explorer location.'
                : 'Update the selected folder name.'}
            </DialogDescription>
          </DialogHeader>
          <Input
            value={folderDialog.value}
            onChange={(event) => setFolderDialog((current) => ({ ...current, value: event.target.value }))}
            placeholder="Folder name"
            aria-label="Folder name"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setFolderDialog({ open: false, mode: 'create', value: '' })}>
              Cancel
            </Button>
            <Button className="glass-button" onClick={submitFolderDialog}>
              {folderDialog.mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={credentialRenameDialog.open}
        onOpenChange={(open) => setCredentialRenameDialog((current) => ({ ...current, open }))}
      >
        <DialogContent className="dialog-glass">
          <DialogHeader>
            <DialogTitle>Rename credential</DialogTitle>
            <DialogDescription>
              Update the display name used in the explorer without changing the saved username or password.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={credentialRenameDialog.value}
            onChange={(event) => setCredentialRenameDialog((current) => ({ ...current, value: event.target.value }))}
            placeholder="Credential name"
            aria-label="Credential name"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCredentialRenameDialog({ open: false, value: '' })}>
              Cancel
            </Button>
            <Button className="glass-button" onClick={submitCredentialRename} disabled={!activeRenameCredential}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={propertiesDialog.open} onOpenChange={(open) => setPropertiesDialog(open ? propertiesDialog : { open: false })}>
        <DialogContent className="dialog-glass sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle>{propertiesDialog.open && propertiesDialog.type === 'folder' ? 'Folder properties' : 'Credential properties'}</DialogTitle>
            <DialogDescription>
              Review metadata, adjust the displayed icon, and inspect explorer details for the selected item.
            </DialogDescription>
          </DialogHeader>
          {activePropertiesFolder ? (
            <div className="history-dialog">
              <div className="history-current glow-card">
                <strong>{activePropertiesFolder.name}</strong>
                <p className="muted-copy">{getFolderPath(activePropertiesFolder.id).map((folder) => folder.name).join(' / ')}</p>
              </div>
              <label className="rotation-field">
                <span>Icon</span>
                <Input
                  value={activePropertiesFolder.icon ?? ''}
                  onChange={(event) => updatePropertiesIcon(event.target.value)}
                  placeholder="📁"
                  aria-label="Folder icon"
                />
              </label>
              <div className="favorites-list">
                {iconChoices.map((icon) => (
                  <button key={icon} type="button" className="favorite-chip" onClick={() => updatePropertiesIcon(icon)}>
                    {icon}
                  </button>
                ))}
              </div>
              <div className="history-preview glow-card">
                <div className="history-preview-row">
                  <span>Subfolders</span>
                  <strong>{folderPropertyStats?.childFolderCount ?? 0}</strong>
                </div>
                <div className="history-preview-row">
                  <span>Credentials</span>
                  <strong>{folderPropertyStats?.credentialCount ?? 0}</strong>
                </div>
                <div className="history-preview-row">
                  <span>Favorite</span>
                  <strong>{activePropertiesFolder.favorite ? 'Yes' : 'No'}</strong>
                </div>
              </div>
            </div>
          ) : null}
          {activePropertiesCredential ? (
            <div className="history-dialog">
              <div className="history-current glow-card">
                <strong>{activePropertiesCredential.name}</strong>
                <p className="muted-copy">{activePropertiesCredential.username}</p>
              </div>
              <label className="rotation-field">
                <span>Credential kind</span>
                <select
                  className="glass-select"
                  value={activePropertiesCredential.kind ?? 'generic'}
                  onChange={(event) => updateCredentialProperties({
                    kind: event.target.value as CredentialKind,
                    config: getDefaultCredentialConfig(event.target.value as CredentialKind)
                  })}
                  aria-label="Credential kind"
                >
                  {CREDENTIAL_KIND_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label className="rotation-field">
                <span>Icon</span>
                <Input
                  value={activePropertiesCredential.icon ?? ''}
                  onChange={(event) => updatePropertiesIcon(event.target.value)}
                  placeholder="🔐"
                  aria-label="Credential icon"
                />
              </label>
              <div className="favorites-list">
                {Array.from(new Set([suggestIconFromUrl(activePropertiesCredential.url), ...iconChoices])).map((icon) => (
                  <button key={icon} type="button" className="favorite-chip" onClick={() => updatePropertiesIcon(icon)}>
                    {icon}
                  </button>
                ))}
              </div>
              <label className="rotation-field">
                <span>Password</span>
                <div className="input-action-row">
                  <Input
                    type={showPropertiesPassword ? 'text' : 'password'}
                    value={activePropertiesCredential.password}
                    onChange={(event) => updateCredentialProperties({ password: event.target.value })}
                    aria-label="Credential password"
                    autoComplete="off"
                  />
                  <Button type="button" variant="outline" onClick={() => setShowPropertiesPassword((current) => !current)}>
                    {showPropertiesPassword ? 'Hide' : 'Show'}
                  </Button>
                </div>
              </label>
              {activePropertiesCredential.kind !== 'generic' ? (
                <div className="composer-grid composer-grid-connection">
                  <Input
                    placeholder="Host"
                    value={activePropertiesCredential.config?.host ?? ''}
                    onChange={(event) => updateCredentialConfig({ host: event.target.value })}
                    aria-label="Connection host"
                  />
                  <Input
                    placeholder="Port"
                    value={activePropertiesCredential.config?.port ?? ''}
                    onChange={(event) => updateCredentialConfig({ port: event.target.value })}
                    aria-label="Connection port"
                  />
                  {['postgres', 'mysql', 'mongodb'].includes(activePropertiesCredential.kind ?? 'generic') ? (
                    <Input
                      placeholder="Database"
                      value={activePropertiesCredential.config?.database ?? ''}
                      onChange={(event) => updateCredentialConfig({ database: event.target.value })}
                      aria-label="Connection database"
                    />
                  ) : null}
                  {['ssh', 'ftp', 'http-basic'].includes(activePropertiesCredential.kind ?? 'generic') ? (
                    <Input
                      placeholder="Path or endpoint"
                      value={activePropertiesCredential.config?.path ?? ''}
                      onChange={(event) => updateCredentialConfig({ path: event.target.value })}
                      aria-label="Connection path"
                    />
                  ) : null}
                  {activePropertiesCredential.kind === 'ssh' ? (
                    <Input
                      placeholder="SSH key path"
                      value={activePropertiesCredential.config?.sshKeyPath ?? ''}
                      onChange={(event) => updateCredentialConfig({ sshKeyPath: event.target.value })}
                      aria-label="SSH key path"
                    />
                  ) : null}
                  {activePropertiesCredential.kind === 'http-basic' ? (
                    <Input
                      placeholder="Protocol"
                      value={activePropertiesCredential.config?.protocol ?? ''}
                      onChange={(event) => updateCredentialConfig({ protocol: event.target.value })}
                      aria-label="Connection protocol"
                    />
                  ) : null}
                  {activePropertiesKindMeta.usageVariants?.length ? (
                    <select
                      className="glass-select"
                      value={activePropertiesCredential.config?.usageVariant ?? activePropertiesKindMeta.usageVariants[0]?.value ?? ''}
                      onChange={(event) => updateCredentialConfig({ usageVariant: event.target.value })}
                      aria-label="Usage example format"
                    >
                      {activePropertiesKindMeta.usageVariants.map((variant) => (
                        <option key={variant.value} value={variant.value}>{variant.label}</option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ) : null}
              <div className="history-preview glow-card">
                <div className="history-preview-row">
                  <span>Kind</span>
                  <strong>{activePropertiesKindMeta.label}</strong>
                </div>
                <div className="history-preview-row">
                  <span>Username</span>
                  <strong>{activePropertiesCredential.username}</strong>
                </div>
                <div className="history-preview-row">
                  <span>URL</span>
                  <strong>{activePropertiesCredential.url ?? 'Not set'}</strong>
                </div>
                <div className="history-preview-row">
                  <span>Updated</span>
                  <strong>{new Date(activePropertiesCredential.updatedAt).toLocaleString()}</strong>
                </div>
                <div className="history-preview-row">
                  <span>History entries</span>
                  <strong>{activePropertiesCredential.history?.length ?? 0}</strong>
                </div>
              </div>
              {activeUsageExample ? (
                <div className="history-preview glow-card">
                  <div className="history-preview-row">
                    <span>Usage example</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(activeUsageExample);
                        setCopyHint('Usage example copied.');
                        window.setTimeout(() => setCopyHint(''), 1800);
                      }}
                    >
                      Copy example
                    </Button>
                  </div>
                  <code className="usage-example">{activeUsageExample}</code>
                </div>
              ) : null}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPropertiesDialog({ open: false })}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showExtensionInstall} onOpenChange={setShowExtensionInstall}>
        <DialogContent className="dialog-glass sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle>Extension install</DialogTitle>
            <DialogDescription>
              Install the Noir Guard autofill bridge from inside the app, then load it as an unpacked extension in your browser.
            </DialogDescription>
          </DialogHeader>
          <div className="history-preview glow-card">
            <div className="history-preview-row">
              <span>Chrome / Edge</span>
              <strong>Open `chrome://extensions`, enable Developer mode, then Load unpacked.</strong>
            </div>
            <div className="history-preview-row">
              <span>Firefox</span>
              <strong>Open `about:debugging`, choose This Firefox, then Load Temporary Add-on.</strong>
            </div>
            <div className="history-preview-row">
              <span>Package</span>
              <strong>Download the prepared extension bundle below and extract it before loading.</strong>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExtensionInstall(false)}>
              Close
            </Button>
            <Button asChild className="glass-button">
              <a href="/noir-guard-extension.zip" download>
                <Download size={14} aria-hidden="true" />
                Download extension
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSyncCenter} onOpenChange={setShowSyncCenter}>
        <DialogContent className="dialog-glass sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle>Sync Center</DialogTitle>
            <DialogDescription>
              Choose how Noir Guard tracks sync activity and review the current vault replication status.
            </DialogDescription>
          </DialogHeader>
          <div className="sync-grid">
            <button
              type="button"
              className={`sync-option glow-card ${vault.sync?.syncProvider === 'manual-snapshot' ? 'is-selected' : ''}`}
              onClick={() => updateSyncProvider('manual-snapshot')}
            >
              <strong>Manual snapshot</strong>
              <p className="muted-copy">Use encrypted export and import snapshots when you want explicit offline backups.</p>
            </button>
            <button
              type="button"
              className={`sync-option glow-card ${vault.sync?.syncProvider === 'browser-storage' ? 'is-selected' : ''}`}
              onClick={() => updateSyncProvider('browser-storage')}
            >
              <strong>Browser storage mirror</strong>
              <p className="muted-copy">Keep using the encrypted local browser vault as the active adapter and track sync metadata automatically.</p>
            </button>
          </div>
          <div className="sync-summary glow-card">
            <div className="history-preview-row">
              <span>Adapter</span>
              <strong>{vault.sync?.syncProvider ?? 'manual-snapshot'}</strong>
            </div>
            <div className="history-preview-row">
              <span>Status</span>
              <strong>{vault.sync?.syncStatus ?? 'local-only'}</strong>
            </div>
            <div className="history-preview-row">
              <span>Last sync</span>
              <strong>{vault.sync?.lastSyncAt ? new Date(vault.sync.lastSyncAt).toLocaleString() : 'Not yet'}</strong>
            </div>
            <div className="history-preview-row">
              <span>Last snapshot</span>
              <strong>{vault.sync?.lastSnapshotAt ? new Date(vault.sync.lastSnapshotAt).toLocaleString() : 'Not yet'}</strong>
            </div>
            <div className="history-preview-row">
              <span>Pending conflicts</span>
              <strong>{syncConflicts.length}</strong>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSyncCenter(false)}>
              Close
            </Button>
            {syncConflicts.length ? (
              <Button className="glass-button" onClick={() => { setShowSyncCenter(false); setShowConflictCenter(true); }}>
                Review conflicts
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showConflictCenter} onOpenChange={setShowConflictCenter}>
        <DialogContent className="dialog-glass sm:max-w-[760px]">
          <DialogHeader>
            <DialogTitle>Conflict Resolution</DialogTitle>
            <DialogDescription>
              Review imported duplicates found during snapshot merges and decide whether to keep the local copy, use the imported one, or keep both.
            </DialogDescription>
          </DialogHeader>
          {syncConflicts.length ? (
            <div className="conflict-list">
              {syncConflicts.map((conflict) => (
                <div key={conflict.id} className="conflict-card glow-card">
                  <div className="conflict-grid">
                    <div>
                      <p className="eyebrow">Local version</p>
                      <strong>{conflict.existingName}</strong>
                      <p className="muted-copy">{conflict.username} · {conflict.hostname || 'No host'}</p>
                      <p className="muted-copy">Updated {new Date(conflict.existingUpdatedAt).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="eyebrow">Imported version</p>
                      <strong>{conflict.incomingName}</strong>
                      <p className="muted-copy">{conflict.username} · {conflict.hostname || 'No host'}</p>
                      <p className="muted-copy">Updated {new Date(conflict.incomingUpdatedAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="bulk-actions-row">
                    <Button size="sm" variant="outline" onClick={() => resolveSyncConflict(conflict.id, 'keep-local')}>
                      Keep local
                    </Button>
                    <Button size="sm" className="glass-button" onClick={() => resolveSyncConflict(conflict.id, 'use-imported')}>
                      Use imported
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => resolveSyncConflict(conflict.id, 'keep-both')}>
                      Keep both
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-copy">No unresolved conflicts remain.</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConflictCenter(false)}>
              Close
            </Button>
            {syncConflicts.length ? (
              <Button variant="outline" onClick={clearResolvedConflictState}>
                Clear resolved state
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={historyDialog.open}
        onOpenChange={(open) => setHistoryDialog((current) => ({ ...current, open }))}
      >
        <DialogContent className="dialog-glass sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle>Credential History</DialogTitle>
            <DialogDescription>
              Review previous credential versions and restore one when you need to roll back safely.
            </DialogDescription>
          </DialogHeader>
          {activeHistoryCredential ? (
            <div className="history-dialog">
              <label className="rotation-field">
                <span>Credential</span>
                <div className="history-current glow-card">
                  <strong>{activeHistoryCredential.name}</strong>
                  <p className="muted-copy">{activeHistoryCredential.username}</p>
                </div>
              </label>
              <label className="rotation-field">
                <span>Version</span>
                <select
                  className="glass-select"
                  value={selectedHistoryVersion?.id ?? ''}
                  onChange={(event) => setHistoryDialog((current) => ({ ...current, versionId: event.target.value }))}
                >
                  {(activeHistoryCredential.history ?? []).map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {new Date(entry.timestamp).toLocaleString()} - {entry.action}
                    </option>
                  ))}
                </select>
              </label>
              {selectedHistoryVersion ? (
                <div className="history-preview glow-card">
                  <div className="history-preview-row">
                    <span>Name</span>
                    <strong>{selectedHistoryVersion.name}</strong>
                  </div>
                  <div className="history-preview-row">
                    <span>User</span>
                    <strong>{selectedHistoryVersion.username}</strong>
                  </div>
                  <div className="history-preview-row">
                    <span>URL</span>
                    <strong>{selectedHistoryVersion.url ?? 'Not set'}</strong>
                  </div>
                  <div className="history-preview-row">
                    <span>Folder</span>
                    <strong>{getFolderPath(selectedHistoryVersion.folderId).map((folder) => folder.name).join(' / ')}</strong>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="muted-copy">This credential does not have any saved versions yet.</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryDialog({ open: false })}>
              Close
            </Button>
            <Button
              className="glass-button"
              onClick={restoreHistoryVersion}
              disabled={!selectedHistoryVersion}
            >
              Restore version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PasswordGeneratorModal
        visible={showPasswordGenerator}
        options={generatorOptions}
        generatedPassword={generatedPassword}
        passwordStrength={passwordStrength}
        setGeneratorOptions={setGeneratorOptions}
        generateNewPassword={generateNewPassword}
        useGeneratedPassword={useGeneratedPassword}
        close={() => setShowPasswordGenerator(false)}
        useActionLabel={passwordGeneratorTarget === 'composer' ? 'Use password input' : 'Copy & Use Password'}
        description={passwordGeneratorTarget === 'composer'
          ? 'Create a strong password and place it directly into the composer password field.'
          : 'Create a strong password and copy it back into the vault.'}
      />

      <RotationWizardModal
        visible={showRotationWizard}
        credentials={rotationCandidates}
        selectedCredentialId={activeRotationCredential?.id ?? ''}
        plannedPassword={rotationPassword}
        planSteps={rotationSteps}
        onSelectCredential={setRotationCredentialId}
        onPlannedPasswordChange={setRotationPassword}
        onClose={() => setShowRotationWizard(false)}
        onApply={applyRotationPlan}
      />

      <ShareModal
        visible={showSharingModal}
        credentials={visibleCredentials.length ? visibleCredentials : credentialsInFolder}
        selectedIds={selectedCredentialsForSharing}
        recipientPublicKey={recipientPublicKey}
        publicKey={publicKeyString}
        copyHint={copyHint}
        onSelect={(id, selected) =>
          setSelectedCredentialsForSharing((current) =>
            selected ? [...current, id] : current.filter((item) => item !== id)
          )
        }
        onRecipientChange={setRecipientPublicKey}
        onClose={() => setShowSharingModal(false)}
        onShare={shareCredentials}
        onCopyPublicKey={async () => {
          await navigator.clipboard.writeText(publicKeyString);
          setCopyHint('Public key copied.');
          window.setTimeout(() => setCopyHint(''), 2000);
        }}
      />

      <ImportModal
        visible={showImportModal}
        importPayload={importPayload}
        onPayloadChange={setImportPayload}
        onFileImport={handleFileImport}
        onClose={() => setShowImportModal(false)}
        onImport={importCredentials}
      />

      <VaultSnapshotModal
        visible={showVaultSnapshotModal}
        payload={vaultSnapshotPayload}
        importMode={vaultSnapshotMode}
        includeKeyParams={vaultSnapshotIncludeKeyParams}
        currentVaultAlgorithmLabel={vaultSession?.algorithm ?? 'rsa-oaep'}
        currentVaultKeySize={vaultSession?.keySize ?? 3072}
        importAlgorithm={vaultSnapshotImportAlgorithm}
        importKeySize={vaultSnapshotImportKeySize}
        importAlgorithmOptions={CREATION_ALGORITHM_OPTIONS.map(({ value, label, disabled }) => ({ value, label, disabled }))}
        importKeySizeOptions={availableSnapshotImportKeySizes}
        onPayloadChange={setVaultSnapshotPayload}
        onModeChange={setVaultSnapshotMode}
        onIncludeKeyParamsChange={setVaultSnapshotIncludeKeyParams}
        onImportAlgorithmChange={(value) => setVaultSnapshotImportAlgorithm(value as SupportedAsymmetricVaultAlgorithm | 'dsa')}
        onImportKeySizeChange={setVaultSnapshotImportKeySize}
        onFileImport={handleVaultSnapshotFileImport}
        onClose={() => setShowVaultSnapshotModal(false)}
        onExport={exportVaultSnapshot}
        onImport={importVaultSnapshot}
      />
      <div className="edge-blur edge-bottom" aria-hidden="true" />

      {copyHint ? <div className="floating-toast">{copyHint}</div> : null}
      {error ? <div className="floating-toast error-toast">{error}</div> : null}
    </main>
  );
}
