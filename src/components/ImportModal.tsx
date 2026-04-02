import React from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';

type ImportModalProps = {
  visible: boolean;
  importPayload: string;
  onPayloadChange: (value: string) => void;
  onFileImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  onImport: () => void;
};

const ImportModal: React.FC<ImportModalProps> = ({
  visible,
  importPayload,
  onPayloadChange,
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
              <label className="block">
                <span className="sr-only">Choose .noir file</span>
                <input
                  type="file"
                  accept=".noir"
                  onChange={onFileImport}
                  className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                />
              </label>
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
