import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

export type RestoreSourceInput = {
  id: string;
  name: string;
  passphrase: string;
  requiresKeyParams: boolean;
  algorithm: string;
  keySize: number;
};

type LoginRestoreModalProps = {
  visible: boolean;
  sources: RestoreSourceInput[];
  hasStoredVault: boolean;
  mergeWithCurrentVault: boolean;
  mergeStrategy: 'manual' | 'keep-current' | 'use-incoming';
  currentVaultPassphrase: string;
  keepSourceProtection: boolean;
  outputPassphrase: string;
  outputAlgorithm: string;
  outputKeySize: number;
  outputAlgorithmOptions: Array<{
    value: string;
    label: string;
    description: string;
    sizes: number[];
    disabled?: boolean;
  }>;
  availableOutputKeySizes: number[];
  onClose: () => void;
  fileInputRef?: React.Ref<HTMLInputElement>;
  onPickFiles: () => void;
  onFileImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onSourcePassphraseChange: (sourceId: string, value: string) => void;
  onSourceAlgorithmChange: (sourceId: string, value: string) => void;
  onSourceKeySizeChange: (sourceId: string, value: number) => void;
  onRemoveSource: (sourceId: string) => void;
  onMergeWithCurrentVaultChange: (value: boolean) => void;
  onMergeStrategyChange: (value: 'manual' | 'keep-current' | 'use-incoming') => void;
  onCurrentVaultPassphraseChange: (value: string) => void;
  onKeepSourceProtectionChange: (value: boolean) => void;
  onOutputPassphraseChange: (value: string) => void;
  onOutputAlgorithmChange: (value: string) => void;
  onOutputKeySizeChange: (value: number) => void;
  onImport: () => void;
};

const LoginRestoreModal: React.FC<LoginRestoreModalProps> = ({
  visible,
  sources,
  hasStoredVault,
  mergeWithCurrentVault,
  mergeStrategy,
  currentVaultPassphrase,
  keepSourceProtection,
  outputPassphrase,
  outputAlgorithm,
  outputKeySize,
  outputAlgorithmOptions,
  availableOutputKeySizes,
  onClose,
  fileInputRef,
  onPickFiles,
  onFileImport,
  onSourcePassphraseChange,
  onSourceAlgorithmChange,
  onSourceKeySizeChange,
  onRemoveSource,
  onMergeWithCurrentVaultChange,
  onMergeStrategyChange,
  onCurrentVaultPassphraseChange,
  onKeepSourceProtectionChange,
  onOutputPassphraseChange,
  onOutputAlgorithmChange,
  onOutputKeySizeChange,
  onImport
}) => {
  const [visibleSourceIds, setVisibleSourceIds] = React.useState<string[]>([]);
  const [showCurrentVaultPassphrase, setShowCurrentVaultPassphrase] = React.useState(false);
  const [showOutputPassphrase, setShowOutputPassphrase] = React.useState(false);
  const canKeepSourceProtection = (!hasStoredVault || !mergeWithCurrentVault) && sources.length === 1;

  React.useEffect(() => {
    if (!visible) {
      setVisibleSourceIds([]);
      setShowCurrentVaultPassphrase(false);
      setShowOutputPassphrase(false);
    }
  }, [visible]);

  const toggleSourceVisibility = (sourceId: string) => {
    setVisibleSourceIds((current) =>
      current.includes(sourceId) ? current.filter((id) => id !== sourceId) : [...current, sourceId]
    );
  };

  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="dialog-glass sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>Restore Noir Guard vault backups</DialogTitle>
          <DialogDescription>
            Upload one or more encrypted vault backup files, unlock each one with its passphrase, and then merge or replace the current local vault.
          </DialogDescription>
        </DialogHeader>

        <div className="snapshot-modal">
          <div className="snapshot-actions">
            <Button type="button" variant="outline" onClick={onPickFiles}>
              Upload vault backup files
            </Button>
            <input
              ref={fileInputRef}
              data-testid="login-restore-file-input"
              type="file"
              accept=".noirvault,.noir,.json,.txt"
              multiple
              onChange={onFileImport}
              className="sr-only"
            />
          </div>

          {sources.length ? (
            <div className="restore-source-list">
              {sources.map((source) => (
                <div key={source.id} className="restore-source-card glow-card">
                  <div className="restore-source-row">
                    <strong>{source.name}</strong>
                    <Button type="button" size="sm" variant="outline" onClick={() => onRemoveSource(source.id)}>
                      Remove
                    </Button>
                  </div>
                  <div className="input-action-row">
                    <Input
                      type={visibleSourceIds.includes(source.id) ? 'text' : 'password'}
                      value={source.passphrase}
                      onChange={(event) => onSourcePassphraseChange(source.id, event.target.value)}
                      placeholder="Backup passphrase"
                      aria-label={`Passphrase for ${source.name}`}
                      autoComplete="off"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={visibleSourceIds.includes(source.id) ? `Hide passphrase for ${source.name}` : `Show passphrase for ${source.name}`}
                      onClick={() => toggleSourceVisibility(source.id)}
                    >
                      {visibleSourceIds.includes(source.id) ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </Button>
                  </div>
                  {source.requiresKeyParams ? (
                    <div className="composer-grid composer-grid-connection">
                      <label className="rotation-field">
                        <span>Backup algorithm</span>
                        <select
                          className="glass-select"
                          value={source.algorithm}
                          onChange={(event) => onSourceAlgorithmChange(source.id, event.target.value)}
                        >
                          {outputAlgorithmOptions.map((option) => (
                            <option key={option.value} value={option.value} disabled={option.disabled}>
                              {option.label}{option.disabled ? ' (Unavailable for encryption)' : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="rotation-field">
                        <span>Backup key size</span>
                        <Input
                          type="number"
                          min={128}
                          step={1}
                          value={source.keySize}
                          onChange={(event) => onSourceKeySizeChange(source.id, Number(event.target.value))}
                          aria-label={`Key size for ${source.name}`}
                        />
                      </label>
                      <p className="muted-copy">
                        This backup omitted its key parameters. Enter the exact algorithm and key size that were used when it was created.
                      </p>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-copy">Upload at least one encrypted Noir Guard vault backup file to continue.</p>
          )}

          {hasStoredVault ? (
            <label className="composer-checkbox">
              <Checkbox
                checked={mergeWithCurrentVault}
                onCheckedChange={(checked) => onMergeWithCurrentVaultChange(Boolean(checked))}
                aria-label="Merge into current local vault"
              />
              Merge into current local vault
            </label>
          ) : null}

          <label className="rotation-field">
            <span>Collision handling</span>
            <select
              className="glass-select"
              value={mergeStrategy}
              onChange={(event) => onMergeStrategyChange(event.target.value as 'manual' | 'keep-current' | 'use-incoming')}
            >
              <option value="manual">Manual pick later</option>
              <option value="keep-current">Keep current for all collisions</option>
              <option value="use-incoming">Overwrite with imported for all collisions</option>
            </select>
          </label>

          {hasStoredVault && mergeWithCurrentVault ? (
            <label className="rotation-field">
              <span>Current vault passphrase</span>
              <div className="input-action-row">
                <Input
                  type={showCurrentVaultPassphrase ? 'text' : 'password'}
                  value={currentVaultPassphrase}
                  onChange={(event) => onCurrentVaultPassphraseChange(event.target.value)}
                  placeholder="Unlock current vault for merging"
                  aria-label="Current vault passphrase"
                  autoComplete="current-password"
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-label={showCurrentVaultPassphrase ? 'Hide current vault passphrase' : 'Show current vault passphrase'}
                  onClick={() => setShowCurrentVaultPassphrase((current) => !current)}
                >
                  {showCurrentVaultPassphrase ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </Button>
              </div>
            </label>
          ) : (
            <>
              {canKeepSourceProtection ? (
                <label className="composer-checkbox">
                  <Checkbox
                    checked={keepSourceProtection}
                    onCheckedChange={(checked) => onKeepSourceProtectionChange(Boolean(checked))}
                    aria-label="Keep restored vault protection"
                  />
                  Keep the restored vault password and key protection as-is
                </label>
              ) : null}

              {!keepSourceProtection ? (
                <>
                  <label className="rotation-field">
                    <span>Restored vault algorithm</span>
                    <select
                      className="glass-select"
                      value={outputAlgorithm}
                      onChange={(event) => onOutputAlgorithmChange(event.target.value)}
                    >
                      {outputAlgorithmOptions.map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled}>
                          {option.label}{option.disabled ? ' (Unavailable for encryption)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="rotation-field">
                    <span>Restored vault key size</span>
                    <select
                      className="glass-select"
                      value={outputKeySize}
                      onChange={(event) => onOutputKeySizeChange(Number(event.target.value))}
                    >
                      {availableOutputKeySizes.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                  </label>

                  <label className="rotation-field">
                    <span>Passphrase for restored vault</span>
                    <div className="input-action-row">
                      <Input
                        type={showOutputPassphrase ? 'text' : 'password'}
                        value={outputPassphrase}
                        onChange={(event) => onOutputPassphraseChange(event.target.value)}
                        placeholder="Choose the passphrase that will protect the restored vault"
                        aria-label="Restored vault passphrase"
                        autoComplete="new-password"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={showOutputPassphrase ? 'Hide restored vault passphrase' : 'Show restored vault passphrase'}
                        onClick={() => setShowOutputPassphrase((current) => !current)}
                      >
                        {showOutputPassphrase ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </Button>
                    </div>
                  </label>
                </>
              ) : null}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button className="glass-button" onClick={onImport} disabled={!sources.length}>
            Restore vault
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LoginRestoreModal;
