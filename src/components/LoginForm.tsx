import {
  Shield,
  EyeOff,
  Eye,
  FolderClosed,
  Globe,
  LaptopMinimal,
  Star,
} from "lucide-react";
import {
  createAsymmetricVault,
  isAsymmetricVaultPayload,
  SupportedAsymmetricVaultAlgorithm,
} from "../crypto";
import {
  AUTH_GUARD_KEY,
  BeforeInstallPromptEvent,
  CREATION_ALGORITHM_OPTIONS,
  emptyVault,
  INITIAL_AUTH_BACKOFF_MS,
  MAX_AUTH_BACKOFF_MS,
  STORAGE_KEY,
  StoredAuthGuard,
} from "../mixins";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dispatch, SetStateAction, useEffect, useState } from "react";
import useNoirContext from "./provider/hooks";
import { AppRuntime } from "../lib/runtime";

export function LoginForm({
  setIsAppInstalled,
  setInstallPromptEvent,
  runtime,
}: {
  setIsAppInstalled: Dispatch<SetStateAction<boolean>>;
  setInstallPromptEvent: Dispatch<
    SetStateAction<BeforeInstallPromptEvent | null>
  >;
  runtime: AppRuntime;
}) {
  const {
    failedUnlockAttempts,
    authBackoffUntil,
    hasStoredVault,
    t,
    setError,
    setAuthBackoffUntil,
    vaultAlgorithm,
    unlockStoredVaultPayload,
    passphrase,
    vaultKeySize,
    setHasStoredVault,
    setAuthenticated,
    setVault,
    setVaultSession,
    setFailedUnlockAttempts,
    bootstrapSharingKeypair,
    setVaultAlgorithm,
    selectedAlgorithmOption,
    availableVaultKeySizes,
    setVaultKeySize,
    setPassphrase,
    setShowLoginRestoreModal,
    setVaultResetDialog,
  } = useNoirContext();

  const [showLoginPassphrase, setShowLoginPassphrase] = useState(false);

  const [authBackoffRemainingMs, setAuthBackoffRemainingMs] = useState(0);

  useEffect(() => {
    const payload: StoredAuthGuard = {
      failedUnlockAttempts,
      authBackoffUntil,
    };
    localStorage.setItem(AUTH_GUARD_KEY, JSON.stringify(payload));
  }, [failedUnlockAttempts, authBackoffUntil]);

  const authActionLabel = hasStoredVault ? t.unlock : t.createVault;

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

  const handleAuth = async () => {
    if (hasStoredVault && authBackoffUntil && authBackoffUntil > Date.now()) {
      setError(t.authBackoff);
      return;
    }

    setError(null);

    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        if (vaultAlgorithm === "dsa") {
          setError(
            "DSA is not available for vault encryption. Choose RSA-OAEP or ECDH.",
          );
          return;
        }
        const created = await createAsymmetricVault(emptyVault, passphrase, {
          algorithm: vaultAlgorithm,
          keySize: vaultKeySize,
        });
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
            { algorithm: "rsa-oaep", keySize: 3072 },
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
          const delay = Math.min(
            MAX_AUTH_BACKOFF_MS,
            INITIAL_AUTH_BACKOFF_MS * 2 ** (nextAttemptCount - 4),
          );
          setAuthBackoffUntil(Date.now() + delay);
        }
        setError(
          attemptsBeforeBackoff > 0
            ? `Unable to unlock vault. Check passphrase and try again. ${attemptsBeforeBackoff} attempt${attemptsBeforeBackoff === 1 ? "" : "s"} remain before exponential backoff starts.`
            : "Unable to unlock vault. Check passphrase and try again. Exponential backoff protection is now active.",
        );
        return;
      }
      setError(
        `Unable to ${hasStoredVault ? "unlock vault" : "create vault"}. Check passphrase and try again.`,
      );
    }
  };
  return (
    <div className="login-card-wrap">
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
                onChange={(event) =>
                  setVaultAlgorithm(
                    event.target.value as
                      | SupportedAsymmetricVaultAlgorithm
                      | "dsa",
                  )
                }
                aria-label="Vault algorithm"
              >
                {CREATION_ALGORITHM_OPTIONS.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                  >
                    {option.label}
                    {option.disabled ? " (Unavailable for encryption)" : ""}
                  </option>
                ))}
              </select>
              <p className="muted-copy">
                {selectedAlgorithmOption.description}
              </p>
            </label>
            <label className="rotation-field">
              <span>Key size</span>
              <select
                className="glass-select"
                value={vaultKeySize}
                onChange={(event) =>
                  setVaultKeySize(Number(event.target.value))
                }
                aria-label="Vault key size"
              >
                {availableVaultKeySizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}
        <div className="input-action-row">
          <Input
            type={showLoginPassphrase ? "text" : "password"}
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            placeholder={t.passphrasePlaceholder}
            aria-label="passphrase"
            autoComplete="current-password"
            autoFocus
          />
          <Button
            type="button"
            variant="outline"
            className="glass-button"
            aria-label={
              showLoginPassphrase ? "Hide passphrase" : "Show passphrase"
            }
            onClick={() => setShowLoginPassphrase((current) => !current)}
          >
            {showLoginPassphrase ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </Button>
        </div>
        <Button
          type="submit"
          className="glass-button"
          disabled={hasStoredVault && authBackoffRemainingMs > 0}
        >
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
            setVaultResetDialog({ open: true, step: 1, phrase: "" });
          }}
        >
          {t.resetVault}
        </Button>
        <div className="flex justify-center w-full p-0 items-center">
          <div className="promo-badges">
            <span className="status-pill">
              <FolderClosed size={14} aria-hidden="true" />
              Explorer-native UX
            </span>
            {runtime.isNativeShell ? (
              <span className="status-pill">
                <LaptopMinimal size={14} aria-hidden="true" />
                {runtime.label === "tauri" ? "Desktop shell" : "Native shell"}
              </span>
            ) : null}
            <span className="status-pill">
              <Star size={14} aria-hidden="true" />
              Local-only encryption
            </span>
            <span className="status-pill">
              <Globe size={14} aria-hidden="true" />
              Offline-first
            </span>
          </div>
        </div>
        <p className="muted-copy">{t.securityLine}</p>
      </form>
    </div>
  );
}
