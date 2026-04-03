import React from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

type VaultSnapshotModalProps = {
  visible: boolean;
  payload: string;
  importMode: 'replace' | 'merge';
  includeKeyParams: boolean;
  currentVaultAlgorithmLabel: string;
  currentVaultKeySize: number;
  importAlgorithm: string;
  importKeySize: number;
  importAlgorithmOptions: Array<{
    value: string;
    label: string;
    disabled?: boolean;
  }>;
  importKeySizeOptions: number[];
  onPayloadChange: (value: string) => void;
  onModeChange: (value: 'replace' | 'merge') => void;
  onIncludeKeyParamsChange: (value: boolean) => void;
  onImportAlgorithmChange: (value: string) => void;
  onImportKeySizeChange: (value: number) => void;
  fileInputRef?: React.Ref<HTMLInputElement>;
  onPickFile: () => void;
  onFileImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  onExport: () => void;
  onImport: () => void;
};

const VaultSnapshotModal: React.FC<VaultSnapshotModalProps> = ({
  visible,
  payload,
  importMode,
  includeKeyParams,
  currentVaultAlgorithmLabel,
  currentVaultKeySize,
  importAlgorithm,
  importKeySize,
  importAlgorithmOptions,
  importKeySizeOptions,
  onPayloadChange,
  onModeChange,
  onIncludeKeyParamsChange,
  onImportAlgorithmChange,
  onImportKeySizeChange,
  fileInputRef,
  onPickFile,
  onFileImport,
  onClose,
  onExport,
  onImport
}) => {
  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="dialog-glass sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle>Vault Snapshot Backup</DialogTitle>
          <DialogDescription>
            Export the entire encrypted vault for backup, or import a full snapshot into the current unlocked vault.
          </DialogDescription>
        </DialogHeader>

        <div className="snapshot-modal">
          <div className="snapshot-actions">
            <Button className="glass-button" onClick={onExport}>
              Export encrypted snapshot
            </Button>
            <Button type="button" variant="outline" onClick={onPickFile}>
              Import snapshot file
            </Button>
            <input
              ref={fileInputRef}
              data-testid="vault-snapshot-file-input"
              type="file"
              accept=".noirvault,.json,.txt"
              onChange={onFileImport}
              className="sr-only"
            />
          </div>

          <label className="composer-checkbox">
            <input
              type="checkbox"
              checked={includeKeyParams}
              onChange={(event) => onIncludeKeyParamsChange(event.target.checked)}
            />
            Include key parameters in exported backup
          </label>
          {!includeKeyParams ? (
            <p className="muted-copy">
              Save these key parameters manually for restore: {currentVaultAlgorithmLabel} / {currentVaultKeySize}
            </p>
          ) : null}

          <label className="rotation-field">
            <span>Import mode</span>
            <select className="glass-select" value={importMode} onChange={(event) => onModeChange(event.target.value as 'replace' | 'merge')}>
              <option value="replace">Replace current vault</option>
              <option value="merge">Merge into current vault</option>
            </select>
          </label>

          <label className="rotation-field">
            <span>Manual import key algorithm</span>
            <select className="glass-select" value={importAlgorithm} onChange={(event) => onImportAlgorithmChange(event.target.value)}>
              {importAlgorithmOptions.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}{option.disabled ? ' (Unavailable for encryption)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="rotation-field">
            <span>Manual import key size</span>
            <select className="glass-select" value={importKeySize} onChange={(event) => onImportKeySizeChange(Number(event.target.value))}>
              {importKeySizeOptions.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>

          <textarea
            value={payload}
            onChange={(event) => onPayloadChange(event.target.value)}
            placeholder="Paste an encrypted vault snapshot payload here"
            className="glass-textarea"
            rows={10}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button className="glass-button" onClick={onImport} disabled={!payload.trim()}>
            Import snapshot
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VaultSnapshotModal;
