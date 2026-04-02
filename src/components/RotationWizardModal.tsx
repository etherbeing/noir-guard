import React from 'react';
import { Globe, KeyRound, ShieldCheck } from 'lucide-react';
import { VaultCredential } from '../models';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

type RotationWizardModalProps = {
  visible: boolean;
  credentials: VaultCredential[];
  selectedCredentialId: string;
  plannedPassword: string;
  planSteps: string[];
  onSelectCredential: (credentialId: string) => void;
  onPlannedPasswordChange: (value: string) => void;
  onClose: () => void;
  onApply: () => void;
};

const getHostname = (value?: string) => {
  if (!value) return 'No URL available';
  try {
    return new URL(value).hostname;
  } catch {
    return value;
  }
};

const RotationWizardModal: React.FC<RotationWizardModalProps> = ({
  visible,
  credentials,
  selectedCredentialId,
  plannedPassword,
  planSteps,
  onSelectCredential,
  onPlannedPasswordChange,
  onClose,
  onApply
}) => {
  const selectedCredential = credentials.find((credential) => credential.id === selectedCredentialId) ?? credentials[0];

  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="dialog-glass sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>Credential Rotation Plan</DialogTitle>
          <DialogDescription>
            Build a guided password change plan from the credential URL, then store the rotated password when you finish.
          </DialogDescription>
        </DialogHeader>

        <div className="rotation-modal">
          <label className="rotation-field">
            <span>Credential</span>
            <select
              className="glass-select"
              value={selectedCredential?.id ?? ''}
              onChange={(event) => onSelectCredential(event.target.value)}
            >
              {credentials.map((credential) => (
                <option key={credential.id} value={credential.id}>
                  {credential.name} ({credential.username})
                </option>
              ))}
            </select>
          </label>

          {selectedCredential ? (
            <>
              <div className="rotation-callout glow-card">
                <div className="rotation-meta">
                  <span className="status-pill">
                    <Globe size={14} aria-hidden="true" />
                    {getHostname(selectedCredential.url)}
                  </span>
                  <span className="status-pill">
                    <ShieldCheck size={14} aria-hidden="true" />
                    Last updated {new Date(selectedCredential.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="rotation-steps">
                  {planSteps.map((step, index) => (
                    <div key={`${step}-${index}`} className="rotation-step">
                      <span>{index + 1}</span>
                      <p>{step}</p>
                    </div>
                  ))}
                </div>
              </div>

              <label className="rotation-field">
                <span>New password</span>
                <div className="rotation-input-row">
                  <KeyRound size={16} aria-hidden="true" />
                  <Input
                    type="password"
                    value={plannedPassword}
                    onChange={(event) => onPlannedPasswordChange(event.target.value)}
                    placeholder="Paste or type the rotated password"
                  />
                </div>
              </label>
            </>
          ) : (
            <p className="muted-copy">Add a credential with a URL to build a guided rotation plan.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button className="glass-button" onClick={onApply} disabled={!selectedCredential || !plannedPassword.trim()}>
            Apply Rotation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RotationWizardModal;
