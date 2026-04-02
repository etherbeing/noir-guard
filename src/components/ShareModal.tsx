import React from 'react';
import { VaultCredential } from '../models';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';

type ShareModalProps = {
  visible: boolean;
  credentials: VaultCredential[];
  selectedIds: string[];
  recipientPublicKey: string;
  publicKey: string;
  copyHint: string;
  onSelect: (id: string, selected: boolean) => void;
  onRecipientChange: (value: string) => void;
  onClose: () => void;
  onShare: () => void;
  onCopyPublicKey: () => void;
};

const ShareModal: React.FC<ShareModalProps> = ({
  visible,
  credentials,
  selectedIds,
  recipientPublicKey,
  publicKey,
  copyHint,
  onSelect,
  onRecipientChange,
  onClose,
  onShare,
  onCopyPublicKey
}) => {
  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share Credentials</DialogTitle>
          <DialogDescription>Select vault items and export them as an encrypted `.noir` payload.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-lg font-semibold">Your Public Key</h4>
            <p className="text-sm text-muted-foreground">
              Share this key with others so they can send you encrypted credentials:
            </p>
            <textarea
              value={publicKey}
              readOnly
              className="w-full p-3 border rounded-md bg-muted font-mono text-sm resize-none"
              rows={3}
            />
            <Button onClick={onCopyPublicKey} variant="outline" size="sm">
              Copy Public Key
            </Button>
            {copyHint && <p className="text-sm text-muted-foreground">{copyHint}</p>}
          </div>

          <div className="space-y-3">
            <h4 className="text-lg font-semibold">Select Credentials to Share</h4>
            <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-3">
              {credentials.map((cred) => (
                <div key={cred.id} className="flex items-center space-x-3">
                  <Checkbox
                    id={`cred-${cred.id}`}
                    checked={selectedIds.includes(cred.id)}
                    onCheckedChange={(checked) => onSelect(cred.id, checked as boolean)}
                  />
                  <label htmlFor={`cred-${cred.id}`} className="flex-1 text-sm cursor-pointer">
                    <div className="font-medium">{cred.name}</div>
                    <div className="text-muted-foreground">{cred.username}</div>
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-lg font-semibold">Recipient's Public Key</h4>
            <textarea
              value={recipientPublicKey}
              onChange={(e) => onRecipientChange(e.target.value)}
              placeholder="Paste recipient's public key"
              className="w-full p-3 border rounded-md font-mono text-sm resize-none"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={onShare}
            disabled={selectedIds.length === 0 || !recipientPublicKey.trim()}
          >
            Share & Download .noir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
export default ShareModal;
