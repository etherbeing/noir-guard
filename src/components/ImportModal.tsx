import React from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';

type ImportModalProps = {
  visible: boolean;
  importPayload: string;
  importFileName: string;
  importPassphrase: string;
  importFileFormat: "noir" | "kdbx" | "kdb" | null;
  onPayloadChange: (value: string) => void;
  onPassphraseChange: (value: string) => void;
  fileInputRef?: React.Ref<HTMLInputElement>;
  onPickFile: () => void;
  onFileImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  onImport: () => void;
};

const ImportModal: React.FC<ImportModalProps> = ({
  visible,
  importPayload,
  importFileName,
  importPassphrase,
  importFileFormat,
  onPayloadChange,
  onPassphraseChange,
  fileInputRef,
  onPickFile,
  onFileImport,
  onClose,
  onImport
}) => {
  const isKeePassImport = importFileFormat === "kdbx" || importFileFormat === "kdb";

  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Import Credentials</DialogTitle>
          <DialogDescription>
            Import encrypted Noir payloads or bring entries in from KeePass files into the current folder.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-lg font-semibold">Upload Import File</h4>
            <div className="space-y-2">
              <Button type="button" variant="outline" onClick={onPickFile}>
                Choose .noir, .kdbx, or .kdb file
              </Button>
              <input
                ref={fileInputRef}
                data-testid="credential-import-file-input"
                type="file"
                accept=".noir,.kdbx,.kdb"
                onChange={onFileImport}
                className="sr-only"
              />
              {importFileName ? (
                <p className="text-sm text-muted-foreground">
                  Selected file: {importFileName}
                </p>
              ) : null}
              <p className="text-sm text-muted-foreground">
                Paste works for Noir encrypted payloads. KeePass imports use the selected file plus its passphrase.
              </p>
            </div>
          </div>

          {isKeePassImport ? (
            <div className="space-y-3">
              <input
                type={importFileFormat === "kdb" ? "text" : "password"}
                value={importPassphrase}
                onChange={(event) => onPassphraseChange(event.target.value)}
                placeholder={
                  importFileFormat === "kdb"
                    ? "Legacy .kdb import is not available in the browser build"
                    : "KeePass database passphrase"
                }
                className="glass-input"
                disabled={importFileFormat === "kdb"}
                aria-label="KeePass passphrase"
              />
              {importFileFormat === "kdb" ? (
                <p className="text-sm text-muted-foreground">
                  Legacy KeePass 1.x `.kdb` databases need to be converted to `.kdbx` before importing.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                value={importPayload}
                onChange={(e) => onPayloadChange(e.target.value)}
                placeholder="Paste the encrypted credential data here..."
                className="glass-textarea font-mono text-sm"
                rows={6}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={onImport}
            disabled={
              isKeePassImport
                ? !importFileName || (importFileFormat === "kdbx" && !importPassphrase.trim())
                : !importPayload.trim()
            }
          >
            Import Credentials
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportModal;
