import React from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';

type ImportModalProps = {
  visible: boolean;
  importPayload: string;
  onPayloadChange: (value: string) => void;
  fileInputRef?: React.Ref<HTMLInputElement>;
  onPickFile: () => void;
  onFileImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  onImport: () => void;
};

const ImportModal: React.FC<ImportModalProps> = ({
  visible,
  importPayload,
  onPayloadChange,
  fileInputRef,
  onPickFile,
  onFileImport,
  onClose,
  onImport
}) => {
  return (
    <Dialog open={visible} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Import Credentials</DialogTitle>
          <DialogDescription>Upload or paste encrypted credential payloads into the current folder.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-lg font-semibold">Upload .noir File</h4>
            <div className="space-y-2">
              <Button type="button" variant="outline" onClick={onPickFile}>
                Choose .noir file
              </Button>
              <input
                ref={fileInputRef}
                data-testid="credential-import-file-input"
                type="file"
                accept=".noir"
                onChange={onFileImport}
                className="sr-only"
              />
              <p className="text-sm text-muted-foreground">Or paste the encrypted content directly:</p>
            </div>
          </div>

          <div className="space-y-3">
            <textarea
              value={importPayload}
              onChange={(e) => onPayloadChange(e.target.value)}
              placeholder="Paste the encrypted credential data here..."
              className="w-full p-3 border rounded-md font-mono text-sm resize-none"
              rows={6}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onImport} disabled={!importPayload.trim()}>
            Import Credentials
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportModal;
