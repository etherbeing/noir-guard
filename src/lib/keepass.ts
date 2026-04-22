import { argon2d, argon2id } from "hash-wasm";
import {
  Credentials,
  CryptoEngine,
  Kdbx,
  ProtectedValue,
  type KdbxEntry,
  type KdbxEntryField,
  type KdbxGroup,
} from "kdbxweb";
import { getDefaultCredentialConfig, makeHistoryEntry, makeId } from "../mixins";
import { type VaultCredential } from "../models";

let argon2Configured = false;

const STANDARD_KEEPASS_FIELDS = new Set([
  "Title",
  "UserName",
  "Password",
  "URL",
  "Notes",
]);

const bufferFromArrayBuffer = (value: ArrayBuffer) =>
  new Uint8Array(value).slice().buffer;

const bufferFromUint8Array = (value: Uint8Array) =>
  value.slice().buffer;

const decodeFieldValue = (value?: KdbxEntryField) =>
  value instanceof ProtectedValue ? value.getText() : value ?? "";

const getGroupPath = (group?: KdbxGroup) => {
  const parts: string[] = [];
  let current = group;

  while (current) {
    if (current.name) {
      parts.unshift(current.name);
    }
    current = current.parentGroup;
  }

  return parts.join(" / ");
};

const buildImportedNotes = (entry: KdbxEntry) => {
  const notes = decodeFieldValue(entry.fields.get("Notes")).trim();
  const groupPath = getGroupPath(entry.parentGroup);
  const customFields = Array.from(entry.fields.entries())
    .filter(([fieldName]) => !STANDARD_KEEPASS_FIELDS.has(fieldName))
    .map(([fieldName, value]) => `${fieldName}: ${decodeFieldValue(value)}`)
    .filter((line) => !line.endsWith(": "));

  const sections = [
    notes,
    groupPath ? `Imported from KeePass group: ${groupPath}` : "",
    customFields.length ? `KeePass fields\n${customFields.join("\n")}` : "",
  ].filter(Boolean);

  return sections.join("\n\n") || undefined;
};

const entryToVaultCredential = (
  entry: KdbxEntry,
  folderId: string,
): VaultCredential => {
  const now = new Date().toISOString();
  const title = decodeFieldValue(entry.fields.get("Title")).trim();
  const username = decodeFieldValue(entry.fields.get("UserName"));
  const password = decodeFieldValue(entry.fields.get("Password"));
  const url = decodeFieldValue(entry.fields.get("URL")).trim() || undefined;
  const notes = buildImportedNotes(entry);
  const createdAt = entry.times.creationTime?.toISOString() ?? now;
  const updatedAt = entry.times.lastModTime?.toISOString() ?? createdAt;
  const lastUsedAt = entry.times.lastAccessTime?.toISOString();
  const name =
    title ||
    username ||
    url ||
    entry.parentGroup?.name ||
    "Imported KeePass entry";

  return {
    id: makeId(),
    name,
    username,
    password,
    url,
    notes,
    createdAt,
    updatedAt,
    lastUsedAt,
    folderId,
    favorite: false,
    kind: "generic",
    config: getDefaultCredentialConfig("generic"),
    history: [
      makeHistoryEntry(
        {
          name,
          username,
          password,
          url,
          notes,
          folderId,
        },
        "imported",
        now,
      ),
    ],
  };
};

export const configureKeePassSupport = () => {
  if (argon2Configured) return;

  CryptoEngine.setArgon2Impl(
    async (
      password,
      salt,
      memory,
      iterations,
      length,
      parallelism,
      type,
    ) => {
      const runArgon2 = type === CryptoEngine.Argon2TypeArgon2d ? argon2d : argon2id;
      const result = await runArgon2({
        password: new Uint8Array(password),
        salt: new Uint8Array(salt),
        iterations,
        parallelism,
        memorySize: memory,
        hashLength: length,
        outputType: "binary",
      });

      return bufferFromUint8Array(result as Uint8Array);
    },
  );

  argon2Configured = true;
};

export const importKdbxCredentials = async (
  fileData: ArrayBuffer,
  passphrase: string,
  folderId: string,
) => {
  configureKeePassSupport();

  const credentials = new Credentials(ProtectedValue.fromString(passphrase));
  const database = await Kdbx.load(bufferFromArrayBuffer(fileData), credentials);
  const defaultGroup = database.getDefaultGroup();

  return Array.from(defaultGroup.allEntries()).map((entry) =>
    entryToVaultCredential(entry, folderId),
  );
};
