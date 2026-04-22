import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@radix-ui/react-dialog";
import { Shield, FolderClosed, Globe, Star, LaptopMinimal } from "lucide-react";
import {
  AsymmetricVaultSession,
  createAsymmetricVault,
  decryptVault,
  deriveKey,
  isAsymmetricVaultPayload,
  persistAsymmetricVault,
  SupportedAsymmetricVaultAlgorithm,
  unlockAsymmetricVault,
} from "../crypto";
import {
  AUTO_LOCK_ON_BLUR,
  AUTO_LOCK_DELAY_MS,
  BeforeInstallPromptEvent,
  ContextMenuState,
  CREATION_ALGORITHM_OPTIONS,
  CredentialRenameDialogState,
  detectLanguage,
  emptyVault,
  FolderDialogState,
  getDefaultCredentialConfig,
  getHostname,
  getSystemTheme,
  HistoryDialogState,
  Language,
  LANGUAGE_KEY,
  makeHistoryEntry,
  makeId,
  messages,
  normalizeVault,
  PasswordGeneratorTarget,
  PropertiesDialogState,
  RestoreOverwriteDialogState,
  RestoreSourceState,
  ROOT_ID,
  SortField,
  SortOrder,
  STORAGE_KEY,
  THEME_KEY,
  ThemeMode,
  VaultResetDialogState,
  ViewMode,
} from "../mixins";
import { LoginForm } from "./LoginForm";
import LoginRestoreModal from "./LoginRestoreModal";
import LoginToolbar from "./LoginToolbar";
import { Button } from "./ui/button";
import { DialogHeader, DialogFooter } from "./ui/dialog";
import { Input } from "./ui/input";
import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { pickTextFiles } from "../lib/file-system";
import { detectAppRuntime } from "../lib/runtime";
import {
  Vault,
  CredentialKind,
  CredentialConnectionConfig,
  Folder,
  VaultCredential,
} from "../models";
import {
  PasswordOptions,
  PasswordStrength,
  generatePassword,
  evaluatePassword,
} from "../password";
import useNoirContext from "./provider/hooks";

export default function LoginPage() {
  const {
    hasStoredVault,
    resetRestoreState,
    setHasStoredVault,
    executeLoginRestore,
    resetVaultFromLogin,
  } = useNoirContext();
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
  const loginRestoreFileInputRef = useRef<HTMLInputElement | null>(null);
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

  const closeVaultResetDialog = () => {
    setVaultResetDialog({ open: false, step: 1, phrase: "" });
  };

  const closeRestoreOverwriteDialog = () => {
    setRestoreOverwriteDialog({ open: false, step: 1, phrase: "" });
  };

  const handleRestoreFilesImport = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    const loadedSources = await Promise.all(
      files.map(
        (file) =>
          new Promise<RestoreSourceState>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (loadEvent) =>
              resolve(
                normalizeRestoreSource(
                  file.name,
                  String(loadEvent.target?.result ?? ""),
                ),
              );
            reader.onerror = () =>
              reject(new Error(`Failed to read ${file.name}`));
            reader.readAsText(file);
          }),
      ),
    );

    setRestoreSources((current) => [...current, ...loadedSources]);
    event.target.value = "";
  };

  const requestLoginRestore = () => {
    if (hasStoredVault && !restoreMergeWithCurrentVault) {
      setRestoreOverwriteDialog({ open: true, step: 1, phrase: "" });
      return;
    }

    void executeLoginRestore();
  };

  const confirmLoginRestoreOverwrite = () => {
    if (restoreOverwriteDialog.step < 3) {
      setRestoreOverwriteDialog((current) => ({
        ...current,
        open: true,
        step: current.step === 1 ? 2 : 3,
      }));
      return;
    }

    if (restoreOverwriteDialog.phrase.trim() !== "the matrix has you") {
      setError(
        'Type "the matrix has you" exactly to overwrite the current vault.',
      );
      return;
    }

    closeRestoreOverwriteDialog();
    void executeLoginRestore();
  };

  const promptInstallApp = async () => {
    if (runtime.isNativeShell) {
      setCopyHint(
        `Noir Guard is already installed in the ${runtime.label} shell.`,
      );
      window.setTimeout(() => setCopyHint(""), 1800);
      return;
    }

    if (!installPromptEvent) {
      setCopyHint(
        isAppInstalled
          ? "Noir Guard is already installed."
          : "Installation is not available in this browser yet.",
      );
      window.setTimeout(() => setCopyHint(""), 1800);
      return;
    }

    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setIsAppInstalled(true);
      setInstallPromptEvent(null);
      setCopyHint("Noir Guard installation started.");
    }
    window.setTimeout(() => setCopyHint(""), 1800);
  };

  const normalizeRestoreSource = (
    name: string,
    payload: string,
  ): RestoreSourceState => {
    let algorithm: SupportedAsymmetricVaultAlgorithm | "dsa" = "rsa-oaep";
    let keySize = 3072;
    let requiresKeyParams = false;

    try {
      const parsed = JSON.parse(payload) as {
        algorithm?: SupportedAsymmetricVaultAlgorithm;
        keySize?: number;
        type?: string;
      };
      if (parsed.type === "asymmetric-vault") {
        if (parsed.algorithm) algorithm = parsed.algorithm;
        if (parsed.keySize) keySize = parsed.keySize;
        requiresKeyParams = !parsed.algorithm || !parsed.keySize;
      }
    } catch {
      requiresKeyParams = false;
    }

    return {
      id: makeId(),
      name,
      passphrase: "",
      payload,
      requiresKeyParams,
      algorithm,
      keySize,
    };
  };

  const openLoginRestorePicker = async () => {
    try {
      const files = await pickTextFiles({
        multiple: true,
        description: "Noir Guard vault backups",
        accept: {
          "application/json": [".noirvault", ".noir", ".json"],
          "text/plain": [".noirvault", ".noir", ".txt"],
        },
      });
      if (files === null) {
        loginRestoreFileInputRef.current?.click();
        return;
      }
      if (!files.length) return;
      setRestoreSources((current) => [
        ...current,
        ...files.map((file) => normalizeRestoreSource(file.name, file.text)),
      ]);
    } catch (pickerError) {
      if ((pickerError as Error).name !== "AbortError") {
        setError("Unable to open the vault restore picker.");
      }
    }
  };

  return (
    <main
      className={`py-5! app-shell ${edgeBounce ? `edge-bounce-${edgeBounce}` : ""}`}
    >
      <LoginToolbar
        themeMode={themeMode}
        installPromptEvent={installPromptEvent}
        setThemeMode={setThemeMode}
        promptInstallApp={promptInstallApp}
        language={language}
        setLanguage={setLanguage}
        isAppInstalled={isAppInstalled}
        setShowExtensionInstall={setShowConflictCenter}
      />
      <LoginForm
        setIsAppInstalled={setIsAppInstalled}
        setInstallPromptEvent={setInstallPromptEvent}
        runtime={runtime}
      ></LoginForm>

      <footer className="login-footer">
        <span>
          Created by{" "}
          <a
            href="https://etherbeing.github.io"
            target="_blank"
            rel="noreferrer"
          >
            Esteban Chacon Martin (etherbeing)
          </a>{" "}
          © {t.copyright} {new Date().getFullYear()} {t.appName}
        </span>
        <span>{t.mit}</span>
      </footer>

      {error ? <div className="floating-toast error-toast">{error}</div> : null}

      <LoginRestoreModal
        visible={showLoginRestoreModal}
        sources={restoreSources.map(
          ({
            id,
            name,
            passphrase,
            requiresKeyParams,
            algorithm,
            keySize,
          }) => ({
            id,
            name,
            passphrase,
            requiresKeyParams,
            algorithm,
            keySize,
          }),
        )}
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
        fileInputRef={loginRestoreFileInputRef}
        onPickFiles={() => {
          void openLoginRestorePicker();
        }}
        onFileImport={(event) => {
          void handleRestoreFilesImport(event);
        }}
        onSourcePassphraseChange={(sourceId, value) => {
          setRestoreSources((current) =>
            current.map((source) =>
              source.id === sourceId
                ? { ...source, passphrase: value }
                : source,
            ),
          );
        }}
        onSourceAlgorithmChange={(sourceId, value) => {
          setRestoreSources((current) =>
            current.map((source) =>
              source.id === sourceId
                ? {
                    ...source,
                    algorithm: value as
                      | SupportedAsymmetricVaultAlgorithm
                      | "dsa",
                  }
                : source,
            ),
          );
        }}
        onSourceKeySizeChange={(sourceId, value) => {
          setRestoreSources((current) =>
            current.map((source) =>
              source.id === sourceId ? { ...source, keySize: value } : source,
            ),
          );
        }}
        onRemoveSource={(sourceId) => {
          setRestoreSources((current) =>
            current.filter((source) => source.id !== sourceId),
          );
        }}
        onMergeWithCurrentVaultChange={setRestoreMergeWithCurrentVault}
        onMergeStrategyChange={setRestoreMergeStrategy}
        onCurrentVaultPassphraseChange={setRestoreCurrentVaultPassphrase}
        onKeepSourceProtectionChange={setRestoreKeepSourceProtection}
        onOutputPassphraseChange={setRestoreOutputPassphrase}
        onOutputAlgorithmChange={(value) =>
          setRestoreOutputAlgorithm(
            value as SupportedAsymmetricVaultAlgorithm | "dsa",
          )
        }
        onOutputKeySizeChange={setRestoreOutputKeySize}
        onImport={requestLoginRestore}
      />

      <Dialog
        open={restoreOverwriteDialog.open}
        onOpenChange={(open) =>
          open
            ? setRestoreOverwriteDialog({ open: true, step: 1, phrase: "" })
            : closeRestoreOverwriteDialog()
        }
      >
        <DialogContent className="dialog-glass">
          <DialogHeader>
            <DialogTitle>Overwrite current vault</DialogTitle>
            <DialogDescription>
              {restoreOverwriteDialog.step === 1
                ? "This will replace the current local vault with the restored backup result. This action cannot be undone."
                : restoreOverwriteDialog.step === 2
                  ? "A second confirmation is required because skipping the current vault unlock means the restored backup will overwrite everything currently stored here. This action cannot be undone."
                  : "Final confirmation: type the exact confirmation phrase shown below to overwrite the current vault with the restored backup result. This action cannot be undone."}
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
                onChange={(event) =>
                  setRestoreOverwriteDialog((current) => ({
                    ...current,
                    phrase: event.target.value,
                  }))
                }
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
              disabled={
                restoreOverwriteDialog.step === 3 &&
                restoreOverwriteDialog.phrase.trim() !== "the matrix has you"
              }
            >
              {restoreOverwriteDialog.step === 3
                ? "Overwrite vault"
                : t.resetVaultContinue}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vaultResetDialog.open}
        onOpenChange={(open) =>
          open
            ? setVaultResetDialog({ open: true, step: 1, phrase: "" })
            : closeVaultResetDialog()
        }
      >
        <DialogContent className="dialog-glass">
          <DialogHeader>
            <DialogTitle>{t.resetVaultTitle}</DialogTitle>
            <DialogDescription>
              {t.resetVaultMessages[vaultResetDialog.step - 1]}
            </DialogDescription>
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
                onChange={(event) =>
                  setVaultResetDialog((current) => ({
                    ...current,
                    phrase: event.target.value,
                  }))
                }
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
              disabled={
                vaultResetDialog.step === 3 &&
                vaultResetDialog.phrase.trim() !== "the matrix has you"
              }
            >
              {vaultResetDialog.step === 3
                ? t.resetVaultConfirm
                : t.resetVaultContinue}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
