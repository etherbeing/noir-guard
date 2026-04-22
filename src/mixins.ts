import { RestoreSourceInput } from "./components/LoginRestoreModal";
import { SupportedAsymmetricVaultAlgorithm } from "./crypto";
import { Vault, VaultCredential, CredentialKind, CredentialConnectionConfig, CredentialHistoryEntry } from "./models";

export const STORAGE_KEY = "noir-guard:vault";
export const THEME_KEY = "noir-guard:theme";
export const LANGUAGE_KEY = "noir-guard:language";
export const AUTH_GUARD_KEY = "noir-guard:auth-guard";
export const ROOT_ID = "root";
export const STALE_PASSWORD_DAYS = 120;
export const AUTO_LOCK_ON_BLUR = true;
export const AUTO_LOCK_DELAY_MS = 3 * 60 * 1000;
export const INITIAL_AUTH_BACKOFF_MS = 1000;
export const MAX_AUTH_BACKOFF_MS = 30000;

export type SortField = "name" | "created" | "updated";
export type SortOrder = "asc" | "desc";
export type ViewMode = "grid" | "identities";
export type ThemeMode = "system" | "light" | "dark";
export type Language = "en" | "es";
export type ContextMenuState =
  | { type: "workspace"; folderId: string; x: number; y: number }
  | { type: "folder"; folderId: string; x: number; y: number }
  | { type: "credential"; credentialId: string; x: number; y: number };

export type FolderDialogState = {
  open: boolean;
  mode: "create" | "rename";
  parentId?: string;
  folderId?: string;
  value: string;
};

export type HistoryDialogState = {
  open: boolean;
  credentialId?: string;
  versionId?: string;
};

export type PropertiesDialogState =
  | { open: false }
  | { open: true; type: "folder"; folderId: string }
  | { open: true; type: "credential"; credentialId: string };

export type CredentialRenameDialogState = {
  open: boolean;
  credentialId?: string;
  value: string;
};

export type VaultResetDialogState = {
  open: boolean;
  step: 1 | 2 | 3;
  phrase: string;
};

export type RestoreOverwriteDialogState = {
  open: boolean;
  step: 1 | 2 | 3;
  phrase: string;
};

export type RestoreSourceState = RestoreSourceInput & {
  payload: string;
  requiresKeyParams: boolean;
  algorithm: SupportedAsymmetricVaultAlgorithm | "dsa";
  keySize: number;
};

export type PasswordGeneratorTarget = "clipboard" | "composer";

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export type StoredAuthGuard = {
  failedUnlockAttempts: number;
  authBackoffUntil: number | null;
};

export type Translations = {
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

export const messages: Record<Language, Translations> = {
  en: {
    appName: "Noir Guard",
    slogan: "A vault that feels like a flagship explorer, not a form.",
    loginTitle: "Unlock your private vault",
    loginBody:
      "Everything stays encrypted in the browser and only opens in memory after unlock.",
    createTitle: "Create your encrypted vault",
    passphrasePlaceholder: "Enter passphrase",
    unlock: "Unlock vault",
    createVault: "Create vault",
    lockVault: "Lock vault",
    autoLocked: "Vault auto-locked after 3 minutes without focus.",
    authBackoff: "Too many failed unlock attempts. Wait before trying again.",
    securityLine:
      "Offline-first vault, local crypto, clipboard auto-clear, and extension-safe autofill.",
    promoLead:
      "Designed for people who want strong security without sacrificing a refined desktop workflow.",
    promoBody:
      "Folders, favorites, quick rotation signals, encrypted sharing, and explorer-grade context actions all in one place.",
    copyright: "Copyright",
    mit: "MIT licensed for transparent security review and community iteration.",
    unlocked: "Vault unlocked",
    favorites: "Favorites",
    root: "Root",
    resetVault: "Reset vault",
    resetVaultTitle: "Reset local vault",
    resetVaultMessages: [
      "This will permanently erase the current local vault from this browser. This action cannot be undone.",
      "A second confirmation is required because this will destroy every stored credential on this device. This action cannot be undone.",
      "Final confirmation: type the exact confirmation phrase shown below to permanently delete the current vault and start fresh. This action cannot be undone.",
    ],
    resetVaultPhraseLabel: "Type the confirmation phrase",
    resetVaultPhrasePlaceholder: "Type the phrase exactly",
    resetVaultCancel: "Cancel",
    resetVaultContinue: "Continue",
    resetVaultConfirm: "Delete vault",
    resetVaultTypingHint:
      "Typing is required. Copy, selection, and paste are blocked for this phrase.",
  },
  es: {
    appName: "Noir Guard",
    slogan:
      "Una bóveda que se siente como un explorador insignia, no como un formulario.",
    loginTitle: "Desbloquea tu bóveda privada",
    loginBody:
      "Todo permanece cifrado en el navegador y solo se abre en memoria después del acceso.",
    createTitle: "Crea tu bóveda cifrada",
    passphrasePlaceholder: "Ingresa la frase secreta",
    unlock: "Desbloquear bóveda",
    createVault: "Crear bóveda",
    lockVault: "Bloquear bóveda",
    autoLocked:
      "La bóveda se bloqueó automáticamente después de 3 minutos sin foco.",
    authBackoff:
      "Demasiados intentos fallidos de desbloqueo. Espera antes de volver a intentarlo.",
    securityLine:
      "Bóveda offline-first, criptografía local, limpieza automática del portapapeles y autofill seguro.",
    promoLead:
      "Diseñado para quienes quieren seguridad fuerte sin sacrificar un flujo de trabajo refinado tipo escritorio.",
    promoBody:
      "Carpetas, favoritos, señales rápidas de rotación, compartición cifrada y acciones contextuales estilo explorador en un solo lugar.",
    copyright: "Copyright",
    mit: "Licencia MIT para revisión transparente de seguridad e iteración comunitaria.",
    unlocked: "Bóveda desbloqueada",
    favorites: "Favoritos",
    root: "Raíz",
    resetVault: "Restablecer bóveda",
    resetVaultTitle: "Restablecer bóveda local",
    resetVaultMessages: [
      "Esto borrará permanentemente la bóveda local actual de este navegador. Esta acción no se puede deshacer.",
      "Se requiere una segunda confirmación porque esto destruirá todas las credenciales guardadas en este dispositivo. Esta acción no se puede deshacer.",
      "Confirmación final: escribe la frase exacta que aparece abajo para eliminar permanentemente la bóveda actual y comenzar de nuevo. Esta acción no se puede deshacer.",
    ],
    resetVaultPhraseLabel: "Escribe la frase de confirmación",
    resetVaultPhrasePlaceholder: "Escribe la frase exacta",
    resetVaultCancel: "Cancelar",
    resetVaultContinue: "Continuar",
    resetVaultConfirm: "Eliminar bóveda",
    resetVaultTypingHint:
      "Es obligatorio escribirla. La copia, selección y pegado están bloqueados para esta frase.",
  },
};

export const emptyVault: Vault = {
  folders: [
    { id: ROOT_ID, name: "Root", icon: "🗂️", parentId: null, favorite: true },
  ],
  credentials: [],
  sync: {
    syncStatus: "local-only",
    syncProvider: "manual-snapshot",
    conflictCount: 0,
    conflicts: [],
  },
};

export const makeId = () =>
  typeof crypto?.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const getSystemTheme = (): "light" | "dark" => {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return "light";
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

export const detectLanguage = (): Language => {
  if (typeof navigator === "undefined") {
    return "en";
  }

  return navigator.languages.some((item) => item.toLowerCase().startsWith("es"))
    ? "es"
    : "en";
};

export const normalizeVault = (value: Vault): Vault => {
  const folders = value.folders.length
    ? value.folders.map((folder) => ({
        ...folder,
        icon: folder.icon ?? "📁",
        favorite: folder.id === ROOT_ID ? true : (folder.favorite ?? false),
      }))
    : emptyVault.folders;

  if (!folders.some((folder) => folder.id === ROOT_ID)) {
    folders.unshift({
      id: ROOT_ID,
      name: "Root",
      icon: "🗂️",
      parentId: null,
      favorite: true,
    });
  }

  return {
    folders,
    credentials: value.credentials.map((credential) => ({
      ...credential,
      icon: credential.icon ?? suggestIconFromUrl(credential.url),
      kind: credential.kind ?? "generic",
      config: {
        ...getDefaultCredentialConfig(credential.kind ?? "generic"),
        ...(credential.config ?? {}),
      },
      favorite: credential.favorite ?? false,
      history: credential.history ?? [],
    })),
    sync: {
      syncStatus: value.sync?.syncStatus ?? "local-only",
      syncProvider: value.sync?.syncProvider ?? "manual-snapshot",
      conflictCount: value.sync?.conflictCount ?? 0,
      conflicts: value.sync?.conflicts ?? [],
      lastSnapshotAt: value.sync?.lastSnapshotAt,
      lastSyncAt: value.sync?.lastSyncAt,
    },
  };
};

export const isCredentialStale = (credential: VaultCredential) => {
  const pivot =
    credential.lastUsedAt ?? credential.updatedAt ?? credential.createdAt;
  const age = Date.now() - new Date(pivot).getTime();
  return age / (1000 * 60 * 60 * 24) >= STALE_PASSWORD_DAYS;
};

export const getHostname = (value?: string) => {
  if (!value) return "";
  try {
    return new URL(value).hostname;
  } catch {
    return value;
  }
};

export const suggestIconFromUrl = (value?: string) => {
  const host = getHostname(value).toLowerCase();
  if (!host) return "🌐";
  if (host.includes("github")) return "🐙";
  if (host.includes("google") || host.includes("gmail")) return "🔎";
  if (host.includes("microsoft") || host.includes("outlook")) return "🪟";
  if (host.includes("amazon")) return "📦";
  if (
    host.includes("stripe") ||
    host.includes("paypal") ||
    host.includes("bank")
  )
    return "💳";
  if (host.includes("slack") || host.includes("discord")) return "💬";
  if (
    host.includes("cloud") ||
    host.includes("drive") ||
    host.includes("dropbox")
  )
    return "☁️";
  if (host.includes("figma") || host.includes("adobe")) return "🎨";
  return "🌐";
};

export const DEFAULT_ICON_CHOICES = [
  "📁",
  "🔐",
  "🌐",
  "💳",
  "📧",
  "🧾",
  "☁️",
  "💼",
  "💬",
  "🎨",
];
export const CREATION_ALGORITHM_OPTIONS: Array<{
  value: SupportedAsymmetricVaultAlgorithm | "dsa";
  label: string;
  description: string;
  sizes: number[];
  disabled?: boolean;
}> = [
  {
    value: "rsa-oaep",
    label: "RSA-OAEP",
    description:
      "Asymmetric encryption with OAEP padding for wrapping the vault key.",
    sizes: [2048, 3072, 4096],
  },
  {
    value: "ecdh-p256",
    label: "ECDH P-256",
    description:
      "Elliptic-curve key agreement with a derived AES-GCM wrapping key.",
    sizes: [256],
  },
  {
    value: "ecdh-p384",
    label: "ECDH P-384",
    description:
      "Higher-strength elliptic-curve key agreement with AES-GCM wrapping.",
    sizes: [384],
  },
  {
    value: "ecdh-p521",
    label: "ECDH P-521",
    description: "Largest bundled curve option for hybrid vault key wrapping.",
    sizes: [521],
  },
  {
    value: "dsa",
    label: "DSA",
    description:
      "Shown for reference only. DSA is a signing algorithm and is not safe for vault encryption.",
    sizes: [2048, 3072],
    disabled: true,
  },
] as const;

export const CREDENTIAL_KIND_OPTIONS: Array<{
  value: CredentialKind;
  label: string;
  addressPlaceholder: string;
  usageVariants?: Array<{ value: string; label: string }>;
}> = [
  {
    value: "generic",
    label: "Generic",
    addressPlaceholder: "Identifier, account URL, or hostname",
  },
  {
    value: "ssh",
    label: "SSH",
    addressPlaceholder: "ssh://host.example.com",
    usageVariants: [
      { value: "ssh", label: "ssh" },
      { value: "scp", label: "scp" },
    ],
  },
  {
    value: "http-basic",
    label: "HTTP Basic",
    addressPlaceholder: "https://api.example.com",
    usageVariants: [
      { value: "curl", label: "curl" },
      { value: "wget", label: "wget" },
      { value: "httpie", label: "httpie" },
    ],
  },
  {
    value: "postgres",
    label: "PostgreSQL",
    addressPlaceholder: "postgres://db.example.com:5432/app",
    usageVariants: [
      { value: "psql", label: "psql" },
      { value: "uri", label: "Connection URI" },
    ],
  },
  {
    value: "mysql",
    label: "MySQL",
    addressPlaceholder: "mysql://db.example.com:3306/app",
    usageVariants: [
      { value: "mysql", label: "mysql" },
      { value: "uri", label: "Connection URI" },
    ],
  },
  {
    value: "redis",
    label: "Redis",
    addressPlaceholder: "redis://cache.example.com:6379",
    usageVariants: [
      { value: "redis-cli", label: "redis-cli" },
      { value: "uri", label: "Connection URI" },
    ],
  },
  {
    value: "mongodb",
    label: "MongoDB",
    addressPlaceholder: "mongodb://db.example.com:27017/app",
    usageVariants: [
      { value: "mongosh", label: "mongosh" },
      { value: "uri", label: "Connection URI" },
    ],
  },
  {
    value: "ftp",
    label: "FTP",
    addressPlaceholder: "ftp://files.example.com",
    usageVariants: [
      { value: "curl", label: "curl" },
      { value: "lftp", label: "lftp" },
    ],
  },
  {
    value: "smtp",
    label: "SMTP",
    addressPlaceholder: "smtp://mail.example.com:587",
    usageVariants: [
      { value: "openssl", label: "openssl s_client" },
      { value: "swaks", label: "swaks" },
    ],
  },
  {
    value: "telnet",
    label: "Telnet",
    addressPlaceholder: "telnet://legacy.example.com:23",
    usageVariants: [
      { value: "telnet", label: "telnet" },
      { value: "nc", label: "netcat" },
    ],
  },
];

export const getKindMeta = (kind: CredentialKind) =>
  CREDENTIAL_KIND_OPTIONS.find((option) => option.value === kind) ??
  CREDENTIAL_KIND_OPTIONS[0];

export const getDefaultCredentialConfig = (
  kind: CredentialKind,
): CredentialConnectionConfig => ({
  port:
    kind === "ssh"
      ? "22"
      : kind === "postgres"
        ? "5432"
        : kind === "mysql"
          ? "3306"
          : kind === "redis"
            ? "6379"
            : kind === "mongodb"
              ? "27017"
              : kind === "ftp"
                ? "21"
                : kind === "smtp"
                  ? "587"
                  : kind === "telnet"
                    ? "23"
                    : "",
  usageVariant: getKindMeta(kind).usageVariants?.[0]?.value ?? "",
  tls: ["postgres", "mysql", "mongodb", "smtp", "http-basic"].includes(kind),
  protocol: kind === "http-basic" ? "https" : kind === "ftp" ? "ftp" : "",
});

export const makeHistoryEntry = (
  credential: Pick<
    VaultCredential,
    "name" | "username" | "password" | "url" | "notes" | "folderId"
  >,
  action: CredentialHistoryEntry["action"],
  timestamp = new Date().toISOString(),
): CredentialHistoryEntry => ({
  id: makeId(),
  timestamp,
  action,
  name: credential.name,
  username: credential.username,
  password: credential.password,
  url: credential.url,
  notes: credential.notes,
  folderId: credential.folderId,
});

export const buildUsageExample = (credential: VaultCredential) => {
  const kind = credential.kind ?? "generic";
  const config = credential.config ?? {};
  const host = config.host ?? getHostname(credential.url) ?? "host.example.com";
  const port = config.port ? ` -p ${config.port}` : "";
  const rawPort = config.port ? `:${config.port}` : "";
  const path = config.path ?? "/";
  const database = config.database ?? "app";
  const variant =
    config.usageVariant ?? getKindMeta(kind).usageVariants?.[0]?.value ?? "";

  switch (kind) {
    case "ssh":
      return variant === "scp"
        ? `scp${port} ./file ${credential.username}@${host}:${path}`
        : `ssh${port} ${credential.username}@${host}`;
    case "http-basic":
      return variant === "wget"
        ? `wget --user='${credential.username}' --password='${credential.password}' '${credential.url ?? `${config.protocol || "https"}://${host}${path}`}'`
        : variant === "httpie"
          ? `http -a ${credential.username}:${credential.password} GET '${credential.url ?? `${config.protocol || "https"}://${host}${path}`}'`
          : `curl -u '${credential.username}:${credential.password}' '${credential.url ?? `${config.protocol || "https"}://${host}${path}`}'`;
    case "postgres":
      return variant === "uri"
        ? `postgresql://${credential.username}:${credential.password}@${host}${rawPort}/${database}${config.tls ? "?sslmode=require" : ""}`
        : `PGPASSWORD='${credential.password}' psql -h ${host}${config.port ? ` -p ${config.port}` : ""} -U ${credential.username} -d ${database}`;
    case "mysql":
      return variant === "uri"
        ? `mysql://${credential.username}:${credential.password}@${host}${rawPort}/${database}`
        : `mysql -h ${host}${config.port ? ` -P ${config.port}` : ""} -u ${credential.username} -p'${credential.password}' ${database}`;
    case "redis":
      return variant === "uri"
        ? `redis://:${credential.password}@${host}${rawPort}`
        : `redis-cli -h ${host}${config.port ? ` -p ${config.port}` : ""} -a '${credential.password}'`;
    case "mongodb":
      return variant === "uri"
        ? `mongodb://${credential.username}:${credential.password}@${host}${rawPort}/${database}`
        : `mongosh "mongodb://${credential.username}:${credential.password}@${host}${rawPort}/${database}"`;
    case "ftp":
      return variant === "lftp"
        ? `lftp -u '${credential.username}','${credential.password}' ${host}`
        : `curl --user '${credential.username}:${credential.password}' '${credential.url ?? `ftp://${host}${path}`}'`;
    case "smtp":
      return variant === "swaks"
        ? `swaks --server ${host}${config.port ? ` --port ${config.port}` : ""} --auth LOGIN --auth-user '${credential.username}' --auth-password '${credential.password}'`
        : `openssl s_client -starttls smtp -connect ${host}${rawPort || ":587"}`;
    case "telnet":
      return variant === "nc"
        ? `nc ${host}${config.port ? ` ${config.port}` : ""}`
        : `telnet ${host}${config.port ? ` ${config.port}` : ""}`;
    default:
      return "";
  }
};
