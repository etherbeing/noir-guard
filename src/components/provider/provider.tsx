import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AsymmetricVaultSession,
  SupportedAsymmetricVaultAlgorithm,
  createAsymmetricVault,
  decryptVault,
  deriveKey,
  exportPublicKey,
  generateRSAKeypair,
  isAsymmetricVaultPayload,
  persistAsymmetricVault,
  unlockAsymmetricVault,
} from "../../crypto";
import { detectAppRuntime } from "../../lib/runtime";
import {
  emptyVault,
  ROOT_ID,
  SortField,
  SortOrder,
  ViewMode,
  ContextMenuState,
  ThemeMode,
  THEME_KEY,
  getSystemTheme,
  Language,
  LANGUAGE_KEY,
  detectLanguage,
  FolderDialogState,
  HistoryDialogState,
  PropertiesDialogState,
  CredentialRenameDialogState,
  VaultResetDialogState,
  getDefaultCredentialConfig,
  PasswordGeneratorTarget,
  BeforeInstallPromptEvent,
  RestoreSourceState,
  RestoreOverwriteDialogState,
  messages,
  CREATION_ALGORITHM_OPTIONS,
  STORAGE_KEY,
  AUTO_LOCK_ON_BLUR,
  AUTO_LOCK_DELAY_MS,
  getHostname,
  AUTH_GUARD_KEY,
  StoredAuthGuard,
  normalizeVault,
  makeId,
} from "../../mixins";
import {
  Vault,
  CredentialKind,
  CredentialConnectionConfig,
  Folder,
  SyncConflict,
  VaultCredential,
} from "../../models";
import {
  PasswordOptions,
  PasswordStrength,
  generatePassword,
  evaluatePassword,
} from "../../password";
import { NoirAuthContext } from "./context";

export default function NoirGuardianProvider({
  children,
}: {
  children: React.JSX.Element;
}) {
  const runtime = useMemo(() => detectAppRuntime(), []);
  const [passphrase, setPassphrase] = useState("");
  const [vaultSession, setVaultSession] =
    useState<AsymmetricVaultSession | null>(null);
  const [vault, setVault] = useState<Vault>(emptyVault);

  const [authenticated, setAuthenticated] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState(ROOT_ID);
  const [error, setError] = useState<string | null>(null);
  const [copyHint, setCopyHint] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [showPasswordGenerator, setShowPasswordGenerator] = useState(false);
  const [generatorOptions, setGeneratorOptions] = useState<PasswordOptions>({
    length: 16,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: true,
    excludeSimilar: false,
    excludeAmbiguous: false,
  });
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [passwordStrength, setPasswordStrength] =
    useState<PasswordStrength | null>(null);
  const [vaultAlgorithm, setVaultAlgorithm] = useState<
    SupportedAsymmetricVaultAlgorithm | "dsa"
  >("rsa-oaep");
  const [vaultKeySize, setVaultKeySize] = useState(3072);
  const [showSharingModal, setShowSharingModal] = useState(false);
  const [selectedCredentialsForSharing, setSelectedCredentialsForSharing] =
    useState<string[]>([]);
  const [recipientPublicKey, setRecipientPublicKey] = useState("");
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPayload, setImportPayload] = useState("");
  const [showRotationWizard, setShowRotationWizard] = useState(false);
  const [rotationCredentialId, setRotationCredentialId] = useState("");
  const [rotationPassword, setRotationPassword] = useState("");
  const [showVaultSnapshotModal, setShowVaultSnapshotModal] = useState(false);
  const [vaultSnapshotPayload, setVaultSnapshotPayload] = useState("");
  const [vaultSnapshotMode, setVaultSnapshotMode] = useState<
    "replace" | "merge"
  >("replace");
  const [vaultSnapshotIncludeKeyParams, setVaultSnapshotIncludeKeyParams] =
    useState(true);
  const [vaultSnapshotImportAlgorithm, setVaultSnapshotImportAlgorithm] =
    useState<SupportedAsymmetricVaultAlgorithm | "dsa">("rsa-oaep");
  const [vaultSnapshotImportKeySize, setVaultSnapshotImportKeySize] =
    useState(3072);
  const [rsaKeypair, setRsaKeypair] = useState<{
    publicKey: CryptoKey;
    privateKey: CryptoKey;
  } | null>(null);
  const [publicKeyString, setPublicKeyString] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(
    () => (localStorage.getItem(THEME_KEY) as ThemeMode) || "system",
  );
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    getSystemTheme,
  );
  const [language, setLanguage] = useState<Language>(
    () => (localStorage.getItem(LANGUAGE_KEY) as Language) || detectLanguage(),
  );
  const [folderDialog, setFolderDialog] = useState<FolderDialogState>({
    open: false,
    mode: "create",
    value: "",
  });
  const [historyDialog, setHistoryDialog] = useState<HistoryDialogState>({
    open: false,
  });
  const [propertiesDialog, setPropertiesDialog] =
    useState<PropertiesDialogState>({ open: false });
  const [credentialRenameDialog, setCredentialRenameDialog] =
    useState<CredentialRenameDialogState>({ open: false, value: "" });
  const [vaultResetDialog, setVaultResetDialog] =
    useState<VaultResetDialogState>({ open: false, step: 1, phrase: "" });
  const [edgeBounce, setEdgeBounce] = useState<"top" | "bottom" | null>(null);
  const [selectedFolderCardIds, setSelectedFolderCardIds] = useState<string[]>(
    [],
  );
  const [selectedCredentialIds, setSelectedCredentialIds] = useState<string[]>(
    [],
  );
  const [highlightedCredentialId, setHighlightedCredentialId] = useState<
    string | null
  >(null);
  const [showSyncCenter, setShowSyncCenter] = useState(false);
  const [showConflictCenter, setShowConflictCenter] = useState(false);
  const [composerPassword, setComposerPassword] = useState("");
  const [composerCredentialKind, setComposerCredentialKind] =
    useState<CredentialKind>("generic");
  const [composerConnectionConfig, setComposerConnectionConfig] =
    useState<CredentialConnectionConfig>(getDefaultCredentialConfig("generic"));
  const [passwordGeneratorTarget, setPasswordGeneratorTarget] =
    useState<PasswordGeneratorTarget>("clipboard");
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [showExtensionInstall, setShowExtensionInstall] = useState(false);
  const [showPropertiesPassword, setShowPropertiesPassword] = useState(false);
  const [showLoginRestoreModal, setShowLoginRestoreModal] = useState(false);
  const [restoreSources, setRestoreSources] = useState<RestoreSourceState[]>(
    [],
  );
  const [restoreMergeWithCurrentVault, setRestoreMergeWithCurrentVault] =
    useState(true);
  const [restoreMergeStrategy, setRestoreMergeStrategy] = useState<
    "manual" | "keep-current" | "use-incoming"
  >("manual");
  const [restoreCurrentVaultPassphrase, setRestoreCurrentVaultPassphrase] =
    useState("");
  const [restoreKeepSourceProtection, setRestoreKeepSourceProtection] =
    useState(false);
  const [restoreOutputPassphrase, setRestoreOutputPassphrase] = useState("");
  const [restoreOutputAlgorithm, setRestoreOutputAlgorithm] = useState<
    SupportedAsymmetricVaultAlgorithm | "dsa"
  >("rsa-oaep");
  const [restoreOutputKeySize, setRestoreOutputKeySize] = useState(3072);
  const [restoreOverwriteDialog, setRestoreOverwriteDialog] =
    useState<RestoreOverwriteDialogState>({ open: false, step: 1, phrase: "" });

  const composerRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const autoLockTimerRef = useRef<number | null>(null);

  const t = messages[language];
  const selectedAlgorithmOption =
    CREATION_ALGORITHM_OPTIONS.find(
      (option) => option.value === vaultAlgorithm,
    ) ?? CREATION_ALGORITHM_OPTIONS[0];
  const availableVaultKeySizes = selectedAlgorithmOption.sizes;
  const selectedSnapshotImportAlgorithmOption =
    CREATION_ALGORITHM_OPTIONS.find(
      (option) => option.value === vaultSnapshotImportAlgorithm,
    ) ?? CREATION_ALGORITHM_OPTIONS[0];
  const availableSnapshotImportKeySizes =
    selectedSnapshotImportAlgorithmOption.sizes;
  const availableRestoreKeySizes = (
    CREATION_ALGORITHM_OPTIONS.find(
      (option) => option.value === restoreOutputAlgorithm,
    ) ?? CREATION_ALGORITHM_OPTIONS[0]
  ).sizes;

  const touchCredential = useCallback((credentialId: string) => {
    const now = new Date().toISOString();
    setVault((current) => ({
      ...current,
      credentials: current.credentials.map((credential) =>
        credential.id === credentialId
          ? { ...credential, lastUsedAt: now, updatedAt: now }
          : credential,
      ),
    }));
  }, []);

  const getFolderPath = useCallback(
    (folderId: string) => {
      const path: Folder[] = [];
      let currentId: string | null = folderId;
      while (currentId) {
        const folder = vault.folders.find((item) => item.id === currentId);
        if (!folder) break;
        path.unshift(folder);
        currentId = folder.parentId;
      }
      return path;
    },
    [vault.folders],
  );

  const rotationCandidates = useMemo(
    () =>
      vault.credentials.filter(
        (credential) => credential.url || credential.name,
      ),
    [vault.credentials],
  );
  const activeHistoryCredential = useMemo(
    () =>
      vault.credentials.find(
        (credential) => credential.id === historyDialog.credentialId,
      ) ?? null,
    [historyDialog.credentialId, vault.credentials],
  );

  useEffect(() => {
    if (!rotationCredentialId && rotationCandidates[0]) {
      setRotationCredentialId(rotationCandidates[0].id);
    }
  }, [rotationCandidates, rotationCredentialId]);

  useEffect(() => {
    if (!historyDialog.open) return;
    if (activeHistoryCredential?.history?.[0] && !historyDialog.versionId) {
      setHistoryDialog((current) => ({
        ...current,
        versionId: activeHistoryCredential.history?.[0]?.id,
      }));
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
      usageVariant: getDefaultCredentialConfig(composerCredentialKind)
        .usageVariant,
    }));
  }, [composerCredentialKind]);

  useEffect(() => {
    setSelectedFolderCardIds([]);
    setSelectedCredentialIds([]);
  }, [selectedFolderId]);

  useEffect(() => {
    if (!highlightedCredentialId) return;
    const timeoutId = window.setTimeout(
      () => setHighlightedCredentialId(null),
      2200,
    );
    return () => window.clearTimeout(timeoutId);
  }, [highlightedCredentialId]);

  useEffect(() => {
    if (!propertiesDialog.open) {
      setShowPropertiesPassword(false);
    }
  }, [propertiesDialog.open]);

  useEffect(() => {
    if (runtime.isNativeShell) {
      setIsAppInstalled(true);
      setInstallPromptEvent(null);
      return;
    }

    const media = window.matchMedia?.("(display-mode: standalone)");
    const updateInstalledState = () => {
      setIsAppInstalled(
        runtime.isStandalonePwa ||
          Boolean(media?.matches) ||
          window.matchMedia?.("(display-mode: fullscreen)").matches === true,
      );
    };
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };
    updateInstalledState();
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", updateInstalledState);
    media?.addEventListener?.("change", updateInstalledState);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", updateInstalledState);
      media?.removeEventListener?.("change", updateInstalledState);
    };
  }, [runtime.isNativeShell, runtime.isStandalonePwa]);

  useEffect(() => {
    if (showPasswordGenerator) {
      const nextPassword = generatePassword(generatorOptions);
      setGeneratedPassword(nextPassword);
      setPasswordStrength(evaluatePassword(nextPassword));
    }
  }, [showPasswordGenerator]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      setResolvedTheme(themeMode === "dark" ? "dark" : "light");
      return;
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateTheme = () =>
      setResolvedTheme(themeMode === "system" ? getSystemTheme() : themeMode);
    updateTheme();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", updateTheme);
      return () => media.removeEventListener("change", updateTheme);
    }

    media.addListener(updateTheme);
    return () => media.removeListener(updateTheme);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    document.documentElement.dataset.themeMode = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContextMenu(null);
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
        setEdgeBounce("top");
      } else if (atBottom) {
        setEdgeBounce("bottom");
      }

      scrollTimerRef.current = window.setTimeout(
        () => setEdgeBounce(null),
        450,
      );
    };

    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", handleScroll);
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);
  const [hasStoredVault, setHasStoredVault] = useState(() =>
    Boolean(localStorage.getItem(STORAGE_KEY)),
  );
  const lockVault = useCallback((message?: string) => {
    setAuthenticated(false);
    setVault(emptyVault);
    setVaultSession(null);
    setRsaKeypair(null);
    setPublicKeyString("");
    setPassphrase("");
    setSelectedFolderId(ROOT_ID);
    setSearchQuery("");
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
    setFolderDialog({ open: false, mode: "create", value: "" });
    setCredentialRenameDialog({ open: false, value: "" });
    setShowPropertiesPassword(false);
    setError(message ?? null);
    setHasStoredVault(Boolean(localStorage.getItem(STORAGE_KEY)));
  }, []);

  useEffect(() => {
    if (!authenticated || !AUTO_LOCK_ON_BLUR) return;

    const clearPendingAutoLock = () => {
      if (autoLockTimerRef.current !== null) {
        window.clearTimeout(autoLockTimerRef.current);
        autoLockTimerRef.current = null;
      }
    };

    const scheduleAutoLock = () => {
      if (autoLockTimerRef.current !== null) return;
      autoLockTimerRef.current = window.setTimeout(() => {
        autoLockTimerRef.current = null;
        lockVault(t.autoLocked);
      }, AUTO_LOCK_DELAY_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        scheduleAutoLock();
      } else {
        clearPendingAutoLock();
      }
    };

    const handleWindowFocus = () => clearPendingAutoLock();
    const handleWindowBlur = () => scheduleAutoLock();

    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("pagehide", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearPendingAutoLock();
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("pagehide", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [authenticated, lockVault, t.autoLocked]);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      if (!authenticated) return;
      const target = event.target as HTMLElement | null;
      const isTypingTarget =
        target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (isTypingTarget || event.metaKey || event.ctrlKey || event.altKey)
        return;

      if (event.key === "/") {
        event.preventDefault();
        (
          document.querySelector(
            '[aria-label="Search credentials"]',
          ) as HTMLInputElement | null
        )?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        composerRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      } else if (event.key.toLowerCase() === "g") {
        event.preventDefault();
        setPasswordGeneratorTarget("clipboard");
        setShowPasswordGenerator(true);
      } else if (event.key.toLowerCase() === "b") {
        event.preventDefault();
        setShowVaultSnapshotModal(true);
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        setShowRotationWizard(true);
      }
    };

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [authenticated]);

  useEffect(() => {
    if (!availableVaultKeySizes.some((size) => size === vaultKeySize)) {
      setVaultKeySize(availableVaultKeySizes[0]);
    }
  }, [availableVaultKeySizes, vaultKeySize]);

  useEffect(() => {
    if (
      !availableRestoreKeySizes.some((size) => size === restoreOutputKeySize)
    ) {
      setRestoreOutputKeySize(availableRestoreKeySizes[0]);
    }
  }, [availableRestoreKeySizes, restoreOutputKeySize]);

  useEffect(() => {
    if (
      !availableSnapshotImportKeySizes.some(
        (size) => size === vaultSnapshotImportKeySize,
      )
    ) {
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
        setError("Unable to persist vault.");
      }
    },
    [vaultSession],
  );

  useEffect(() => {
    if (authenticated && vaultSession) {
      persistVault(vault);
    }
  }, [authenticated, vaultSession, persistVault, vault]);

  const handleExtensionRequest = useCallback(
    async (request: {
      action: string;
      requestId: string;
      domain?: string;
      credentialId?: string;
    }) => {
      if (!authenticated || !vaultSession?.vaultKey) {
        window.postMessage(
          {
            type: "EXTENSION_RESPONSE",
            requestId: request.requestId,
            error: "Vault not unlocked",
          },
          window.location.origin,
        );
        return;
      }

      try {
        if (request.action === "getCredentialsForDomain") {
          const credentials = vault.credentials.filter(
            (credential) =>
              credential.url && getHostname(credential.url) === request.domain,
          );
          window.postMessage(
            {
              type: "EXTENSION_RESPONSE",
              requestId: request.requestId,
              credentials: credentials.map((credential) => ({
                id: credential.id,
                name: credential.name,
                username: credential.username,
                url: credential.url,
              })),
            },
            window.location.origin,
          );
          return;
        }

        if (request.action === "getCredential") {
          const credential = vault.credentials.find(
            (item) => item.id === request.credentialId,
          );
          if (!credential) {
            window.postMessage(
              {
                type: "EXTENSION_RESPONSE",
                requestId: request.requestId,
                error: "Credential not found",
              },
              window.location.origin,
            );
            return;
          }

          touchCredential(credential.id);
          window.postMessage(
            {
              type: "EXTENSION_RESPONSE",
              requestId: request.requestId,
              credential: {
                username: credential.username,
                password: credential.password,
              },
            },
            window.location.origin,
          );
          return;
        }

        window.postMessage(
          {
            type: "EXTENSION_RESPONSE",
            requestId: request.requestId,
            error: "Unknown action",
          },
          window.location.origin,
        );
      } catch (extensionError) {
        window.postMessage(
          {
            type: "EXTENSION_RESPONSE",
            requestId: request.requestId,
            error:
              extensionError instanceof Error
                ? extensionError.message
                : "Unknown error",
          },
          window.location.origin,
        );
      }
    },
    [authenticated, touchCredential, vault.credentials, vaultSession?.vaultKey],
  );

  useEffect(() => {
    const handleExtensionMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data.type === "EXTENSION_REQUEST")
        handleExtensionRequest(event.data);
    };

    window.addEventListener("message", handleExtensionMessage);
    return () => window.removeEventListener("message", handleExtensionMessage);
  }, [handleExtensionRequest]);
  const [failedUnlockAttempts, setFailedUnlockAttempts] = useState(() => {
    try {
      const stored = localStorage.getItem(AUTH_GUARD_KEY);
      if (!stored) return 0;
      const parsed = JSON.parse(stored) as StoredAuthGuard;
      return Number.isFinite(parsed.failedUnlockAttempts)
        ? parsed.failedUnlockAttempts
        : 0;
    } catch {
      return 0;
    }
  });

  const [authBackoffUntil, setAuthBackoffUntil] = useState<number | null>(
    () => {
      try {
        const stored = localStorage.getItem(AUTH_GUARD_KEY);
        if (!stored) return null;
        const parsed = JSON.parse(stored) as StoredAuthGuard;
        return typeof parsed.authBackoffUntil === "number"
          ? parsed.authBackoffUntil
          : null;
      } catch {
        return null;
      }
    },
  );

  const unlockStoredVaultPayload = useCallback(
    async (
      payload: string,
      unlockPassphrase: string,
      fallbackConfig?: {
        algorithm: SupportedAsymmetricVaultAlgorithm;
        keySize: number;
      },
    ) => {
      if (isAsymmetricVaultPayload(payload)) {
        const unlocked = await unlockAsymmetricVault(
          payload,
          unlockPassphrase,
          fallbackConfig,
        );
        return {
          vault: normalizeVault(unlocked.vault),
          session: unlocked.session,
        };
      }

      const derived = await deriveKey(unlockPassphrase);
      const decrypted = await decryptVault(payload, derived);
      const normalized = normalizeVault(decrypted);
      const migrated = await createAsymmetricVault(
        normalized,
        unlockPassphrase,
        { algorithm: "rsa-oaep", keySize: 3072 },
      );

      return {
        vault: normalized,
        session: migrated.session,
      };
    },
    [],
  );

  const mergeVaultCollections = useCallback(
    (
      baseVault: Vault,
      incomingVaults: Vault[],
      strategy: "manual" | "keep-current" | "use-incoming",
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
            parentId: folder.parentId
              ? (folderIdMap.get(folder.parentId) ?? ROOT_ID)
              : ROOT_ID,
          }));

        nextVault = {
          ...nextVault,
          folders: [...nextVault.folders, ...remappedFolders],
        };

        normalizedIncoming.credentials.forEach((credential) => {
          const incomingCredential: VaultCredential = {
            ...credential,
            id: makeId(),
            folderId: folderIdMap.get(credential.folderId) ?? ROOT_ID,
            history: credential.history ?? [],
          };

          const existing = nextVault.credentials.find(
            (item) =>
              item.username === incomingCredential.username &&
              getHostname(item.url) === getHostname(incomingCredential.url),
          );

          if (!existing) {
            nextVault = {
              ...nextVault,
              credentials: [...nextVault.credentials, incomingCredential],
            };
            return;
          }

          if (strategy === "keep-current") {
            return;
          }

          if (strategy === "use-incoming") {
            nextVault = {
              ...nextVault,
              credentials: [
                ...nextVault.credentials.filter(
                  (item) => item.id !== existing.id,
                ),
                {
                  ...incomingCredential,
                  updatedAt: now,
                },
              ],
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
            incomingUpdatedAt: incomingCredential.updatedAt,
          });
          nextVault = {
            ...nextVault,
            credentials: [...nextVault.credentials, incomingCredential],
          };
        });
      });

      return normalizeVault({
        ...nextVault,
        sync: {
          ...nextVault.sync,
          syncStatus: incomingVaults.length
            ? "snapshot-merged"
            : (nextVault.sync?.syncStatus ?? "local-only"),
          syncProvider: "manual-snapshot",
          conflictCount: conflicts.length,
          conflicts,
          lastSyncAt: now,
          lastSnapshotAt: nextVault.sync?.lastSnapshotAt ?? now,
        },
      });
    },
    [],
  );

  const bootstrapSharingKeypair = useCallback(async () => {
    const keypair = await generateRSAKeypair();
    setRsaKeypair(keypair);
    setPublicKeyString(await exportPublicKey(keypair.publicKey));
  }, []);

  const resetRestoreState = useCallback(() => {
    setShowLoginRestoreModal(false);
    setRestoreSources([]);
    setRestoreMergeWithCurrentVault(true);
    setRestoreMergeStrategy("manual");
    setRestoreCurrentVaultPassphrase("");
    setRestoreKeepSourceProtection(false);
    setRestoreOutputPassphrase("");
    setRestoreOutputAlgorithm("rsa-oaep");
    setRestoreOutputKeySize(3072);
    setRestoreOverwriteDialog({ open: false, step: 1, phrase: "" });
  }, []);
  const executeLoginRestore = async () => {
    if (!restoreSources.length) {
      setError("Upload at least one vault backup file.");
      return;
    }
    if (restoreSources.some((source) => !source.passphrase.trim())) {
      setError(
        "Unlock every uploaded backup with its passphrase before restoring.",
      );
      return;
    }
    if (
      restoreSources.some(
        (source) =>
          source.requiresKeyParams &&
          source.algorithm !== "rsa-oaep" &&
          source.algorithm !== "ecdh-p256" &&
          source.algorithm !== "ecdh-p384" &&
          source.algorithm !== "ecdh-p521",
      )
    ) {
      setError(
        "Choose valid key parameters for every backup that omitted them.",
      );
      return;
    }

    if (
      hasStoredVault &&
      restoreMergeWithCurrentVault &&
      !restoreCurrentVaultPassphrase.trim()
    ) {
      setError(
        "Unlock the current vault to merge the restored backups into it.",
      );
      return;
    }

    const canKeepSourceProtection =
      (!hasStoredVault || !restoreMergeWithCurrentVault) &&
      restoreSources.length === 1;

    if (
      (!hasStoredVault || !restoreMergeWithCurrentVault) &&
      !restoreKeepSourceProtection &&
      !restoreOutputPassphrase.trim()
    ) {
      setError("Choose the passphrase that will protect the restored vault.");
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
              ? {
                  algorithm:
                    source.algorithm as SupportedAsymmetricVaultAlgorithm,
                  keySize: source.keySize,
                }
              : undefined,
          ),
        })),
      );
      const restoredVaults = unlockedSources.map(
        (source) => source.unlocked.vault,
      );

      let targetVault = emptyVault;
      let targetSession: AsymmetricVaultSession | null = null;

      if (hasStoredVault && restoreMergeWithCurrentVault) {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) {
          setError("No current vault was found to merge into.");
          return;
        }
        const unlockedCurrent = await unlockStoredVaultPayload(
          stored,
          restoreCurrentVaultPassphrase,
        );
        targetVault = unlockedCurrent.vault;
        targetSession = unlockedCurrent.session;
      }

      const mergedVault = mergeVaultCollections(
        targetVault,
        restoredVaults,
        restoreMergeStrategy,
      );

      if (targetSession) {
        const payload = await persistAsymmetricVault(
          mergedVault,
          targetSession,
        );
        localStorage.setItem(STORAGE_KEY, payload);
        setVaultSession(targetSession);
      } else if (restoreKeepSourceProtection && canKeepSourceProtection) {
        const source = unlockedSources[0];
        const payload = await persistAsymmetricVault(
          mergedVault,
          source.unlocked.session,
        );
        localStorage.setItem(STORAGE_KEY, payload);
        setVaultSession(source.unlocked.session);
      } else {
        const restored = await createAsymmetricVault(
          mergedVault,
          restoreOutputPassphrase,
          {
            algorithm:
              restoreOutputAlgorithm === "dsa"
                ? "rsa-oaep"
                : restoreOutputAlgorithm,
            keySize: restoreOutputKeySize,
          },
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
      setCopyHint(
        `Vault backup${restoreSources.length > 1 ? "s" : ""} restored.`,
      );
      window.setTimeout(() => setCopyHint(""), 2000);
      await bootstrapSharingKeypair();
      resetRestoreState();
    } catch (restoreError) {
      console.error(restoreError);
      setError(
        "Failed to restore vault backups. Verify each file and passphrase, then try again.",
      );
    }
  };

  const advanceVaultResetDialog = () => {
    setError(null);
    setVaultResetDialog((current) => ({
      ...current,
      open: true,
      step: current.step === 1 ? 2 : 3,
    }));
  };

  const closeVaultResetDialog = () => {
    setVaultResetDialog({ open: false, step: 1, phrase: "" });
  };
  const resetVaultFromLogin = () => {
    if (vaultResetDialog.step < 3) {
      advanceVaultResetDialog();
      return;
    }

    if (vaultResetDialog.phrase.trim() !== "the matrix has you") {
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
    setPassphrase("");
    setSelectedFolderId(ROOT_ID);
    setSearchQuery("");
    setSelectedCredentialIds([]);
    setHighlightedCredentialId(null);
    setContextMenu(null);
    setHistoryDialog({ open: false });
    setCredentialRenameDialog({ open: false, value: "" });
    setFolderDialog({ open: false, mode: "create", value: "" });
    setVaultSnapshotPayload("");
    setVaultSnapshotMode("replace");
    setRotationCredentialId("");
    setRotationPassword("");
    setRsaKeypair(null);
    setPublicKeyString("");
    setCopyHint("");
    setError(null);
    closeVaultResetDialog();
  };
  return (
    <NoirAuthContext.Provider
      value={{
        setError,
        t,
        failedUnlockAttempts,
        hasStoredVault,
        authBackoffUntil,
        setAuthBackoffUntil,
        vaultAlgorithm,
        unlockStoredVaultPayload,
        passphrase,
        vaultKeySize,
        setHasStoredVault,
        setVault,
        vault,
        setVaultSession,
        setAuthenticated,
        setFailedUnlockAttempts,
        bootstrapSharingKeypair,
        setVaultAlgorithm,
        selectedAlgorithmOption,
        availableVaultKeySizes,
        setVaultKeySize,
        setPassphrase,
        setShowLoginRestoreModal,
        setVaultResetDialog,
        resetRestoreState,
        executeLoginRestore,
        resetVaultFromLogin,
        authenticated
      }}
    >
      {children}
    </NoirAuthContext.Provider>
  );
}
