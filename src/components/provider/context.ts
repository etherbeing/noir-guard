import { createContext, Dispatch, SetStateAction } from "react";
import { messages, Translations, VaultResetDialogState } from "../../mixins";
import {
  AsymmetricVaultSession,
  SupportedAsymmetricVaultAlgorithm,
} from "../../crypto";
import { Vault } from "../../models";
export interface NoirAuthToolset {
  failedUnlockAttempts: number;
  authBackoffUntil: number | null;
  hasStoredVault: boolean;
  t: Translations;
  setError: Dispatch<SetStateAction<string | null>>;
  setAuthBackoffUntil: Dispatch<SetStateAction<number | null>>;
  vaultAlgorithm: SupportedAsymmetricVaultAlgorithm | "dsa";
  setVaultAlgorithm: Dispatch<
    SetStateAction<SupportedAsymmetricVaultAlgorithm | "dsa">
  >;
  unlockStoredVaultPayload: (
    payload: string,
    unlockPassphrase: string,
    fallbackConfig?:
      | {
          algorithm: SupportedAsymmetricVaultAlgorithm;
          keySize: number;
        }
      | undefined,
  ) => Promise<{
    vault: Vault;
    session: AsymmetricVaultSession;
  }>;
  passphrase: string;
  vaultKeySize: number;
  setHasStoredVault: Dispatch<SetStateAction<boolean>>;
  setVault: Dispatch<SetStateAction<Vault>>;
  vault: Vault;
  setVaultSession: Dispatch<SetStateAction<AsymmetricVaultSession | null>>;
  setPassphrase: Dispatch<SetStateAction<string>>;
  setShowLoginRestoreModal: Dispatch<SetStateAction<boolean>>;
  setVaultResetDialog: Dispatch<SetStateAction<VaultResetDialogState>>;
  setAuthenticated: Dispatch<SetStateAction<boolean>>;
  setFailedUnlockAttempts: Dispatch<SetStateAction<number>>;
  bootstrapSharingKeypair: () => void;
  selectedAlgorithmOption: {
    value: SupportedAsymmetricVaultAlgorithm | "dsa";
    label: string;
    description: string;
    sizes: number[];
    disabled?: boolean | undefined;
  };
  availableVaultKeySizes: number[];
  setVaultKeySize: Dispatch<SetStateAction<number>>;
  resetRestoreState: () => void;
  executeLoginRestore: () => void;
  resetVaultFromLogin: () => void;
  authenticated: boolean;
}
export const NoirAuthContext = createContext<NoirAuthToolset>({
  failedUnlockAttempts: 0,
  authBackoffUntil: null,
  t: messages["en"],
  hasStoredVault: false,
  setError: function (value: SetStateAction<string | null>): void {
    throw new Error("Function not implemented.");
  },
  setAuthBackoffUntil: function (value: SetStateAction<number | null>): void {
    throw new Error("Function not implemented.");
  },
  vaultAlgorithm: "rsa-oaep",
  unlockStoredVaultPayload: function (
    payload: string,
    unlockPassphrase: string,
    fallbackConfig?:
      | {
          algorithm: SupportedAsymmetricVaultAlgorithm;
          keySize: number;
        }
      | undefined,
  ): Promise<{
    vault: Vault;
    session: AsymmetricVaultSession;
  }> {
    throw new Error("Function not implemented.");
  },
  passphrase: "",
  vaultKeySize: 3072,
  setHasStoredVault: function (value: SetStateAction<boolean>): void {
    throw new Error("Function not implemented.");
  },
  vault: {
    folders: [],
    credentials: [],
    sync: undefined,
  },
  setVault: function (value: SetStateAction<Vault>): void {
    throw new Error("Function not implemented.");
  },
  setVaultSession: function (
    value: SetStateAction<AsymmetricVaultSession | null>,
  ): void {
    throw new Error("Function not implemented.");
  },
  setAuthenticated: function (value: SetStateAction<boolean>): void {
    throw new Error("Function not implemented.");
  },
  setFailedUnlockAttempts: function (value: SetStateAction<number>): void {
    throw new Error("Function not implemented.");
  },
  bootstrapSharingKeypair: function (): void {
    throw new Error("Function not implemented.");
  },
  setVaultAlgorithm: function (
    value: SetStateAction<SupportedAsymmetricVaultAlgorithm | "dsa">,
  ): void {
    throw new Error("Function not implemented.");
  },
  selectedAlgorithmOption: {
    value: "rsa-oaep",
    label: "",
    description: "",
    sizes: [],
    disabled: undefined,
  },
  availableVaultKeySizes: [],
  setVaultKeySize: function (value: SetStateAction<number>): void {
    throw new Error("Function not implemented.");
  },
  setPassphrase: function (value: SetStateAction<string>): void {
    throw new Error("Function not implemented.");
  },
  setShowLoginRestoreModal: function (value: SetStateAction<boolean>): void {
    throw new Error("Function not implemented.");
  },
  setVaultResetDialog: function (
    value: SetStateAction<VaultResetDialogState>,
  ): void {
    throw new Error("Function not implemented.");
  },
  resetRestoreState: function (): void {
    throw new Error("Function not implemented.");
  },
  executeLoginRestore: function (): void {
    throw new Error("Function not implemented.");
  },
  resetVaultFromLogin: function (): void {
    throw new Error("Function not implemented.");
  },
  authenticated: false,
});
